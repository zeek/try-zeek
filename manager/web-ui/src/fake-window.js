// A minimal browser `window` for unit tests under node:test: just the hash part
// of `location`, and events. Import it before the code under test.
//
// Like a browser, setting location.hash adds the leading '#', and an empty
// hash reads back as ''. Unlike a browser, setting it doesn't fire
// 'hashchange'; tests that need one dispatch it themselves.

class FakeLocation {
  #hash = '';

  get hash() {
    return this.#hash;
  }

  set hash(value) {
    const fragment = String(value).replace(/^#/, '');
    this.#hash = fragment ? `#${fragment}` : '';
  }
}

class FakeWindow extends EventTarget {
  location = new FakeLocation();
}

globalThis.window = new FakeWindow();
