import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createApi } from './api.js';

// The e2e mocks match requests to any host, so the URLs, including the API
// host prefix, are checked here.

let calls;

beforeEach(() => {
  calls = [];
  global.fetch = (url, opts) => {
    calls.push({ url, opts });
    return Promise.resolve({ json: () => Promise.resolve({ url }) });
  };
});

const GETS = [
  ['versions', [], '/versions.json'],
  ['examples', [], '/static/examples/examples.json'],
  ['pcaps', [], '/pcaps.json'],
  ['files', ['abc123'], '/files/abc123.json'],
  ['saved', ['abc123'], '/saved/abc123'],
  ['pcapExists', ['d41d8cd98f00b204e9800998ecf8427e'], '/pcap/d41d8cd98f00b204e9800998ecf8427e'],
];

for (const host of ['', 'http://api.example']) {
  describe(`with host ${JSON.stringify(host)}`, () => {
    const api = createApi(host);

    for (const [name, args, path] of GETS) {
      it(`${name} GETs ${path} and returns the parsed JSON`, async () => {
        assert.deepEqual(await api[name](...args), { url: host + path });
        assert.deepEqual(calls, [{ url: host + path, opts: undefined }]);
      });
    }

    it('run POSTs {sources, version, pcap} as JSON to /run', async () => {
      const sources = [{ name: 'main.zeek', content: '# hi' }];
      await api.run({ sources, version: '7.0', pcap: 'http.pcap' });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, `${host}/run`);
      assert.equal(calls[0].opts.method, 'post');
      assert.deepEqual(calls[0].opts.headers, {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      });
      assert.deepEqual(JSON.parse(calls[0].opts.body), { sources, version: '7.0', pcap: 'http.pcap' });
    });

    it('format POSTs {sources} as JSON to /format', async () => {
      const sources = [{ name: 'main.zeek', content: '# hi' }];
      await api.format(sources);
      assert.equal(calls[0].url, `${host}/format`);
      assert.equal(calls[0].opts.method, 'post');
      assert.deepEqual(JSON.parse(calls[0].opts.body), { sources });
    });
  });
}

describe('uploadPcap', () => {
  let xhrs;

  // Just enough of XMLHttpRequest for uploadPcap.
  class FakeXHR {
    static DONE = 4;
    constructor() {
      this.readyState = 0;
      this.status = 0;
      this.listeners = {};
      this.upload = { addEventListener: (type, fn) => { this.listeners[type] = fn; } };
      xhrs.push(this);
    }
    open(method, url) { Object.assign(this, { method, url }); }
    send(body) { this.body = body; }
    progress(loaded, total) {
      this.listeners.progress({ lengthComputable: true, loaded, total });
    }
    finish(status) {
      this.readyState = FakeXHR.DONE;
      this.status = status;
      this.onreadystatechange();
    }
  }

  beforeEach(() => {
    xhrs = [];
    global.XMLHttpRequest = FakeXHR;
  });

  it('POSTs the file as multipart form data, reporting progress', async () => {
    const progress = [];
    const file = new Blob(['pcap bytes']);
    const done = createApi('http://api.example').uploadPcap(file, 'abc123', (pct) => progress.push(pct));

    assert.equal(xhrs.length, 1);
    const xhr = xhrs[0];
    assert.equal(xhr.method, 'POST');
    assert.equal(xhr.url, 'http://api.example/pcap/upload/abc123');
    assert.ok(xhr.body.get('pcap') instanceof Blob);

    xhr.progress(1, 3);
    xhr.progress(3, 3);
    xhr.finish(200);
    assert.equal(await done, undefined);
    assert.deepEqual(progress, [33, 100]);
  });

  it('rejects when the server does not answer 200', async () => {
    const done = createApi('').uploadPcap(new Blob(['x']), 'abc123', () => {});
    assert.equal(xhrs[0].url, '/pcap/upload/abc123');
    xhrs[0].finish(500);
    await assert.rejects(done, /HTTP 500/);
  });
});
