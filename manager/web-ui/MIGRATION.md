# web-ui migration plan: React → Svelte + Vite

## Goal

Replace the React / Create React App frontend with **Svelte 5 + Vite**. The main
motivation is dependency maintenance: today's stack couples many npm packages
through peer dependencies, so updating any one of them is difficult. A smaller
bundle is a secondary benefit.

## Why the current stack is hard to update

Most of the coupling comes from React-specific wrappers around libraries that
work fine on their own. Each one peer-depends on React's version:

- `react-bootstrap` wraps Bootstrap.
- `react-ace` wraps Ace.
- `@fortawesome/react-fontawesome` wraps FontAwesome and has its own peer
  dependency on `fontawesome-svg-core`. This caused the blank-page crash when
  that package was pruned.
- `react-redux` wraps Redux. A dependabot bump to `redux@5` conflicted with
  `react-redux@8` and had to be reverted (`b966d75`). (Phase 1 removed Redux
  itself; `react-redux` goes in Phase 2.)
- `react-scripts` (Create React App) is deprecated and pins webpack, Babel, Jest
  and ESLint all at once. Most of the lockfile's **1,465 packages** (1,469
  before Phase 1) come from it.

## Target stack

| Role | Package | Coupling |
|---|---|---|
| UI | `svelte` (dev) | compiled away; no runtime package to keep in sync |
| Build | `vite`, `@sveltejs/vite-plugin-svelte` (dev) | the plugin peer-depends on both `vite` and `svelte` |
| Editor | `ace-builds` | no dependencies; used directly, with no wrapper |
| Styles | `bootstrap` (CSS only) | no framework coupling |
| Hashing | `md5` (or `spark-md5`) | none |
| Unit tests | `node:test` (built into Node) | none |
| E2E tests | `@playwright/test` | none |

A scratch install of this stack (including Vitest and jsdom) came to **119
packages**. Without Vitest and jsdom it's **74**, compared with 1,465 today.

### Coupling that remains

- `@sveltejs/vite-plugin-svelte` requires matching Vite and Svelte majors (the
  current release requires `vite ^8` and `svelte ^5.46`). A Vite major bump
  means bumping Vite and the plugin together. The Svelte and Vite teams
  coordinate these releases closely.
- Svelte's own major versions can be disruptive (4→5 introduced "runes";
  Svelte 5 still compiles the old syntax).

### Dependabot

`.github/dependabot.yml` only bumps **production** dependencies. `svelte`,
`vite` and the plugin are dev dependencies, so they'd be updated by hand. The
runtime dependencies (`ace-builds`, `bootstrap`, `md5`) are independent of each
other, so dependabot PRs for them should never conflict. If dev dependencies are
added to dependabot later, put `svelte`, `vite` and
`@sveltejs/vite-plugin-svelte` in one `groups:` entry so they arrive as one PR.

### Alternatives considered

- **Plain JS (no framework).** This removes the Svelte/plugin pair, leaving only
  Vite or esbuild, or even native ES modules with vendored Ace and Bootstrap.
  The cost is hand-written DOM updates for the file tabs, the log table, the
  modal, and keeping Ace instances alive across re-renders. The framework-free
  core from Phase 1 supports either choice, so this can be decided at the start
  of Phase 2.
- **Vitest instead of `node:test`.** Vitest would be a smaller change from Jest,
  but it peer-depends on Vite and needs jsdom. The logic under test was already
  plain JS (only `App.test.js` rendered React), so `node:test` is enough, with
  a small fake `window` (`src/fake-window.js`) in place of jsdom.

## Bundle size

Before the migration, the main bundle was 221 kB gzipped (220 kB after
Phase 1):

- The Ace core is about 127 kB.
- `mode-java` is about 11 kB and is unused (`mode-zeek.js` doesn't depend on it).
- React, react-bootstrap, FontAwesome and Redux together are about 70–80 kB.

Replacing those with Svelte (about 15 kB) should give **about 150 kB, roughly
30% smaller**. Going much smaller would mean replacing Ace (see Phase 5).

The Phase 2 Vite build is **159.5 kB gzipped** for the main JavaScript file,
about 28% below the 220 kB Phase 1 build. The CSS is 27.2 kB gzipped.

## Guiding rules

- **The Playwright suite in `../tests/e2e/` is the oracle.** It selects only by
  `data-testid`, ARIA role and visible text, and must pass *unchanged* against
  the new app. It has its own `package.json`, so replacing the web UI's
  dependencies doesn't touch it.
- **Port behavior as it is, then fix bugs.** Known bugs (Phase 4) are kept
  during the port, so a failing e2e test always means the port is wrong. Each
  fix goes in its own commit with a test.
- **One branch per phase, one commit per checklist item,** with all tests
  passing after each commit.
- **Change the test setup before the code it tests.** Phase 1 ported the unit
  tests to `node:test` last, so the new store and API tests were written for
  Jest and then converted. The port didn't depend on the store or API changes,
  so doing it first would have meant writing those tests once, and changing
  the runner while the code under test stood still. Write any new unit tests
  in later phases directly for `node:test`.

---

## Phase 0: Strengthen the safety net (against React, before porting)

Add e2e specs for behavior that isn't covered yet:

- [x] **Pcap upload:** file → `GET /pcap/<md5>` → `POST /pcap/upload/<md5>` →
      `/run` carrying the checksum. Add a fixture variant where the pcap already
      exists on the server, so no upload happens.
- [x] **Autorun:** a saved-job deep link and `?example=dns&run=1` each trigger a
      `/run` POST.
- [x] **Error annotations:** a stderr error appears in Ace's gutter (`.ace_error`).
      This first seemed to turn up a bug where a hidden file's markers were
      never drawn. With the realistic post-run reload (below), they do appear,
      about a second late; see Phase 4 bug 7.
- [x] **Log tabs:** `conn.log` is the default tab, clicking the `weird` tab shows a
      `<pre>`, and the detail modal closes. (This added `data-testid="modal-close"`
      to the modal's footer button.)
- [x] **Run button:** shows "Running..." and is disabled during a run (delay the
      mocked `/run`).
- [x] **Old links:** `#/trybro?example=…` still loads the example. `pack.py`
      rewrites tutorial links into this form, so clicking one inside a readme is
      also covered.
- [x] Record the baselines (bundle size, load timing) in
      `../tests/e2e/README.md`, using `../tests/e2e/measure.js` so the Svelte
      build can be measured the same way.

Added after Phase 0, to guard the wiring Phase 1 changes. Each was checked by
disabling the code it guards:

- [x] **Edits reach `/run`:** typed edits, added and renamed files, and a
      changed version are in the request body, not just on screen
      (`run-payload.spec.js`).
- [x] **Post-run reload:** the mock `/run` returns a hex job id like the real
      backend, so the reload of `/saved/<job>` that follows every run is
      exercised (`saved-reload.spec.js`). Before this, the app never matched the
      mock's `job1` as a saved job, so the reload never happened in tests.
- [x] **Back and forward** between examples and saved jobs
      (`navigation.spec.js`).
- [x] **Changing examples clears the output** (`example-reset.spec.js`). This
      turned up Phase 4 bug 8, recorded with `test.fail()`.

## Phase 1: Framework-free core

**Done** (branch `topic/timw/phase1`). The React UI stayed in place, and the
full e2e suite passed unchanged after each commit. What came out of it:

- `src/store.js` runs the app, with `react-redux` on top until Phase 2. The
  console warnings the app logs all come from code this phase didn't touch
  (`ReactDOM.render`, the Bootstrap 3 props in Phase 4 bug 2, and Ace's
  dynamic mode loading, which Phase 2 replaces).
- `redux`, `redux-thunk` and `redux-logger` are gone: four packages left the
  lockfile, and the main bundle is about 1 kB smaller.
- `src/api.js` holds every backend request. `uploadPcap` is now a promise
  that rejects unless the server answers 200; nothing handles that yet (Phase
  4 bug 10).
- `npm test` runs 77 unit tests on `node:test` in about 0.1 s. They need
  Node 22.7 or later, for ES module syntax detection; CI uses 24. The
  Dockerfile's `node:22.12` image only builds the app, so it isn't affected.
  The first CI run on Node 24 failed: given a directory (`--test src/`), Node
  24 runs it as a script, which loads `src/index.js` (JSX), while Node 26
  searches it for test files. `npm test` now passes a glob,
  `'src/**/*.test.js'`, which means the same on both.

- [x] Replace `redux` and `redux-thunk` with a small `src/store.js` (about 20
      lines):
  - one combined reducer. `reducers.js` swaps `combineReducers` from `redux`
    for a local one, which, like Redux's, returns the same state object when no
    slice changed, so `react-redux` doesn't re-render for nothing;
  - a `dispatch` that runs functions as thunks with `(dispatch, getState)`, and
    returns what they return (`loadExample` chains on `dispatch(...).then`);
  - a `subscribe(listener)` that meets both contracts. Like a Svelte store, it
    calls the listener with the state right away, then after every dispatch,
    and returns an unsubscribe function, so Svelte components can use `$store`
    directly. `react-redux` ignores the argument, and the first call is
    harmless: its `Provider` (the only direct subscriber) sets its change
    handler before subscribing;
  - unit tests for all of the above.

  **Keep `react-redux` until Phase 2.** `App.js` uses `connect`, and
  `Provider`/`connect` work with any store that has `getState`, `subscribe` and
  `dispatch`, so they run on the new store unchanged. Drop `redux-logger`
  (development-only logging in `index.js`).
- [x] Leave `actions.js`, `broutil.js` and `tbhistory.js` mostly unchanged. That
      keeps the existing unit tests valid.
- [x] Move the network calls into `src/api.js`. Read the API host in one place,
      `src/config.js`, still from `process.env.REACT_APP_TRY_BRO_API_HOST`.
      `import.meta.env` doesn't work while Create React App builds the app, so
      the switch to `VITE_TRY_BRO_API_HOST` waits for Phase 3. The e2e mocks
      match any host, so add unit tests for the URLs `api.js` builds, with and
      without a host.
- [x] Port the unit tests from Jest (`react-scripts test`) to `node:test` and
      `node:assert`:
  - `npm test` becomes
    `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test 'src/**/*.test.js'`
    (a glob, not a directory: see the note above);
  - the source files need to be valid ESM for Node:
    - relative imports need explicit extensions (`./tbhistory.js`), which CRA
      also accepts;
    - **don't** add `"type": "module"` yet. Under CRA it makes webpack require
      full file names on package subpath imports too
      (`react-bootstrap/Container`, `ace-builds/src-noconflict/ace`), so the
      build fails. Node (22.7 and later; CI uses 24) detects ES module syntax
      in `.js` files by itself. Run the tests with
      `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON`, so it doesn't print a
      warning for every file. Phase 3 adds `"type": "module"` with Vite;
  - `jest.fn` and `jest.spyOn` become `mock.fn` and `mock.method` from
    `node:test`;
  - stub `fetch`, `window.location` and `FileReader` where the tests need
    them. Node has a built-in `fetch`, and the `tbhistory` tests can use a
    minimal `window` stub;
  - drop `App.test.js`. It renders the React app, which `node:test` can't do
    without a DOM and JSX, and the e2e suite covers rendering;
  - in the same commit, update the "Run Jest tests" step in
    `.github/workflows/web-ui.yml`.

## Phase 2: Svelte components (replace `App.js`)

**Implemented on `topic/timw/phase2`.** The components use the Phase 1 store
and keep the browser test selectors and existing URL behavior. Ace now has one
editor with a session per file. The Vite build changes from Phase 3 are included
in this branch so the components can be compiled and tested.

| Component | Replaces | Notes |
|---|---|---|
| `App.svelte` | `App` | Layout and the initial fetches in `onMount` |
| `ExampleBar.svelte` | `ExampleDropDown` and the show/hide button | |
| `ExampleReadme.svelte` | `BroExampleReadme` | `{@html}` plus Bootstrap pagination markup |
| `CodeEditor.svelte` | `BroEditor` | Hand-written `nav-tabs` with `role="tab"` (the e2e tests rely on it); keeps the rename-by-clicking-the-active-tab behavior |
| `AceEditor.svelte` | `react-ace` | About 50 lines: create the editor on mount, `setValue` only when content changes from outside (format, example load), and annotations through `session.setAnnotations` |
| `RunControls.svelte` | version/pcap selects, file input, Format, `RunButton` | `bind:this` replaces the deprecated string refs |
| `LogViewer.svelte`, `LogTable.svelte`, `RecordModal.svelte` | `BroFileViewer*` | Rows remain plain objects in the external store, without deep reactivity; the modal uses `<dialog>` with Bootstrap classes |
| `icons.js` | FontAwesome | Inline SVG for the 4 icons used (plus, play, xmark, eye) |

- [x] Keep Bootstrap's CSS and drop react-bootstrap. Write the Bootstrap markup
      by hand.
- [x] Components read state with `$store` and act with `store.dispatch`, using
      the existing action creators and thunks in `actions.js`. Keep state out of
      components, except purely visual state (which log row's detail is open),
      so the reducers' unit tests keep covering the app's behavior.
- [x] Remove `react-redux` along with `App.js`; the Svelte components read the
      Phase 1 store directly.
- [x] Move `public/index.html` to the Vite root (`index.html`) and fix its
      malformed `<div>` nesting.
- [x] Ace:
  - import `ace-builds` directly (today it's only a transitive dependency of
    `react-ace`);
  - import `mode-zeek.js` into the bundle after Ace, instead of letting Ace fetch
    `/mode-zeek.js` at runtime (keep the Flask route for now);
  - drop the unused `mode-java` import;
  - use one editor with one `EditSession` per file. This keeps undo history per
    file and avoids one Ace instance per tab.

## Phase 3: Build, CI and deploy

- [x] Add `vite.config.js` with `build.outDir: 'build'` and
      `build.assetsDir: 'static'`. The output then has the layout the Dockerfile
      already copies and rsyncs (`build/*.*` → `static/`,
      `build/static/` → `static/`), so **the Dockerfile shouldn't need changes**.
- [x] Update `package.json`:
  - remove what's left of the React stack: `react`, `react-dom`, `react-ace`,
    `react-bootstrap`, `@fortawesome/*` and `react-scripts`, which takes Jest
    with it (`redux`, `redux-thunk` and `redux-logger` went in Phase 1,
    `react-redux` goes in Phase 2);
  - add the stack listed above.

  This also removes the need for `--legacy-peer-deps` and for the explicit
  `fontawesome-svg-core` dependency.
- [x] The e2e suite's `npm start` command now invokes
      `vite --port 3000 --strictPort` through `package.json`.
- [x] Add `"type": "module"` to `package.json`, and drop the
      `--disable-warning` flag from `npm test` (see Phase 1).
- [x] Switch `src/config.js` from `process.env.REACT_APP_TRY_BRO_API_HOST` to
      `import.meta.env.VITE_TRY_BRO_API_HOST`, or drop it in favor of a Vite dev
      proxy.
- [x] Update the `Makefile` `dev` target (use the `VITE_` env var).
- [x] Update `.github/workflows/web-ui.yml`: remove the stale
      `--legacy-peer-deps` comment. (The unit-test step already runs
      `node:test`, since Phase 1.)
- [ ] Switch over only when the full e2e suite passes **unchanged** in CI. Then
      check manually against the real Docker stack: an actual Zeek run, a pcap
      upload, and stepping through the tutorial pages.

## Phase 4: Fix existing bugs (separate commits, each with a test)

1. [ ] The upload label is a literal string, so it shows
       `"Uploading pcap: {pcap.upload_progress}%"` instead of the percentage.
2. [ ] `bsStyle`, `bsSize` and `condensed` are Bootstrap 3 props that
       react-bootstrap 2 ignores. The red "too large" button, the large modal, the
       pill-style log tabs and the compact tables never actually render. Decide
       whether to apply these styles or drop them.
3. [ ] `VERSIONS_FETCHED` overwrites the version from a saved job. This race is
       noted in `../tests/e2e/routing.spec.js`.
4. [ ] The `EXEC_FETCHED_FILES` reducer `delete`s keys from `action.files` in
       place, mutating the action.
5. [ ] `?run=0` still triggers autorun because the string `"0"` is truthy.
6. [ ] md5 is computed with `readAsBinaryString` on files up to 10 MB. Use an
       ArrayBuffer with `spark-md5` instead (WebCrypto has no MD5).
7. [ ] A hidden file's error markers appear about a second late when its tab
       is shown. After a run, the reload of the saved job always shows
       `main.zeek`, so errors in any other file arrive while its editor is
       hidden. The annotations are stored at once, but Ace only redraws the
       gutter after the resize. `../tests/e2e/editor.spec.js` checks that they
       do appear, for both orders of the logs and the reload. A single Ace
       editor with one `EditSession` per file (Phase 2) may fix it naturally;
       otherwise call `editor.resize()` when a tab is shown.
8. [ ] Going back in the browser to a different example doesn't clear the
       previous run's output, so it stays on screen with the wrong example.
       Choosing an example in the page calls `execReset`; the hash change path
       (`handleLocationChange` → `loadExample`) doesn't. Recorded with
       `test.fail()` in `../tests/e2e/example-reset.spec.js`.
9. [ ] The post-run reload of the saved job (`setCode`) always switches to the
       first file, even if you ran from another file's tab or switched tabs
       while the run was in progress. Decide whether the reload should keep the
       current tab, or skip replacing sources that haven't changed.
10. [ ] Failed requests leave the UI stuck. Nothing checks the response
        status, and no request has an error handler. Since Phase 1, every
        request goes through `src/api.js`, which is the place to check the
        status, and `uploadPcap` already rejects on failure, for the action to
        catch:
    - a `/run` that fails (500, or 502 when gunicorn times out) leaves the
      button on "Running..." for good;
    - an upload that fails leaves it on "Uploading" for good. One that
      returns `status: false` (a checksum mismatch) isn't checked at all: the
      run goes ahead without the pcap;
    - `/run` now returns a 400 with an `error` message for invalid requests
      (for example, a file renamed to `sub/x.zeek`). The UI ignores it and
      shows an empty result.

    Show the error message, and re-enable Run.

## Phase 5 (optional): Shrink further

- [ ] Replace Ace with CodeMirror 6: roughly 60–90 kB gzipped smaller. This
      means porting the zeek highlighter to a `StreamLanguage` and updating the
      one e2e selector that uses `.ace_content`. CodeMirror 6 is split into
      several `@codemirror/*` packages that are versioned together, so this
      brings back a little of the coupling.
- [ ] Trim Bootstrap's CSS (currently 28 kB gzipped) by importing only the Sass
      partials that are used. This adds `sass` as a dev dependency.

## Unchanged

- The Flask backend and API contract: `/run`, `/files/<job>.json`, `/format`,
  `/saved/<job>`, `/pcap/<checksum>`, `/pcap/upload/<checksum>`,
  `/versions.json`, `/pcaps.json`, `/static/examples/examples.json`. The one
  recent change: `/run` returns a 400 with `{"error": "..."}` for invalid
  requests (unsafe file names or pcaps, malformed bodies). The new UI should
  show that message (Phase 4 bug 10).
- Hash URLs: `#/tryzeek/saved/<job>`, `#/?example=…&pcap=…&version=…&run=…`.
- The examples and tutorial pipeline (`static/examples/pack.py`).
- The jQuery embed in `client/`, which only calls `/run_simple`.

## Effort

Probably 2–4 focused days for Phases 0–3, with Phase 2 as the bulk. Phases 4
and 5 are independent and can be scheduled separately.
