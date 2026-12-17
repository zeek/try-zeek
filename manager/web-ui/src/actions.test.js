import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import './fake-window.js';
import { handleLocationChange, execSubmit, formatSubmit, setCode, setVersion, pcapSelected } from './actions.js';
import { createStore } from './store.js';
import tryBroApp from './reducers.js';
import { tbhistory } from './tbhistory.js';

function makeStore() {
  return createStore(tryBroApp);
}

function location({ pathname = '/', search = '', hash = '' } = {}) {
  return { pathname, search, hash };
}

// Route a mocked fetch by URL substring; record every call for payload assertions.
function mockFetch(routes = {}) {
  const calls = [];
  const fn = mock.fn((url, opts) => {
    calls.push({ url, opts });
    const key = Object.keys(routes).find((k) => url.includes(k));
    const body = key ? routes[key] : {};
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
  });
  fn.calls = calls;
  return fn;
}

beforeEach(() => {
  global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  window.location.hash = '';
});

describe('handleLocationChange routing', () => {
  it('dispatches pcapSelected for ?pcap= query param', () => {
    const store = makeStore();
    handleLocationChange(store.dispatch, location({ search: '?pcap=test.pcap' }));
    assert.equal(store.getState().pcap.pcap, 'test.pcap');
  });

  it('dispatches setVersion for ?version= query param', () => {
    const store = makeStore();
    handleLocationChange(store.dispatch, location({ search: '?version=6.0' }));
    assert.equal(store.getState().versions.version, '6.0');
  });

  it('defaults to the hello example on empty root path', () => {
    const pushSpy = mock.method(tbhistory, 'push');
    const store = makeStore();
    handleLocationChange(store.dispatch, location());
    assert.equal(pushSpy.mock.callCount(), 1);
    assert.deepEqual(pushSpy.mock.calls[0].arguments, [{ pathname: '/', search: 'example=hello' }]);
    pushSpy.mock.restore();
  });

  it('loads a saved job from /tryzeek/saved/<job>', async () => {
    global.fetch = mockFetch({
      '/saved/abc123': {
        sources: [{ name: 'main.zeek', content: 'saved!' }],
        version: '7.0',
        pcap: 'saved.pcap',
      },
    });
    const store = makeStore();
    await handleLocationChange(store.dispatch, location({ pathname: '/tryzeek/saved/abc123' }));
    assert.ok(global.fetch.calls.some((c) => c.url.includes('/saved/abc123')));
    assert.deepEqual(store.getState().code.sources, [{ name: 'main.zeek', content: 'saved!' }]);
    assert.equal(store.getState().versions.version, '7.0');
    assert.equal(store.getState().pcap.pcap, 'saved.pcap');
  });
});

describe('execSubmit request payload (API contract)', () => {
  it('POSTs {sources, version, pcap} as JSON to /run', async () => {
    global.fetch = mockFetch({
      '/run': { job: 'job1', stdout: 'hi' },
      '/files/job1.json': { files: {} },
    });
    const store = makeStore();
    store.dispatch(setCode([{ name: 'main.zeek', content: 'event zeek_init(){}' }]));
    store.dispatch(setVersion('6.0'));
    store.dispatch(pcapSelected('demo.pcap'));

    await store.dispatch(execSubmit());

    const runCall = global.fetch.calls.find((c) => c.url.includes('/run'));
    assert.ok(runCall);
    assert.equal(runCall.opts.method, 'post');
    assert.equal(runCall.opts.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(runCall.opts.body), {
      sources: [{ name: 'main.zeek', content: 'event zeek_init(){}' }],
      version: '6.0',
      pcap: 'demo.pcap',
    });
  });
});

describe('formatSubmit request payload (API contract)', () => {
  it('POSTs {sources} to /format and applies the response', async () => {
    global.fetch = mockFetch({
      '/format': {
        sources: [{ name: 'main.zeek', content: 'formatted' }],
        errors: { 'main.zeek': [{ row: 0, column: 0, type: 'warning', text: 'w' }] },
      },
    });
    const store = makeStore();
    store.dispatch(setCode([{ name: 'main.zeek', content: 'messy' }]));

    await store.dispatch(formatSubmit());

    const call = global.fetch.calls.find((c) => c.url.includes('/format'));
    assert.equal(call.opts.method, 'post');
    assert.deepEqual(JSON.parse(call.opts.body), {
      sources: [{ name: 'main.zeek', content: 'messy' }],
    });
    assert.deepEqual(store.getState().code.sources, [{ name: 'main.zeek', content: 'formatted' }]);
    const [error] = store.getState().exec.errors['main.zeek'];
    assert.equal(error.type, 'warning');
    assert.equal(error.text, 'w');
  });
});
