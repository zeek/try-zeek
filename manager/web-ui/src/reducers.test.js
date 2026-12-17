import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import reducer from './reducers.js';
import {
  fetchingVersions, fetchedVersions, setVersion,
  fetchingExamples, fetchedExamples, hideExample, showExample, EXAMPLE_SELECTED,
  setCode, codeAddFile, codeRenameFile, codeSelectFile, codeEditFile,
  execReset, execRunning, execComplete, execFetchingFiles, execFetchedFiles, setExecErrors,
  fetchingPcaps, fetchedPcaps, pcapSelected, pcapFileChanged, pcapProgress, pcapUploaded,
} from './actions.js';

// Initial combined state, obtained by feeding an unknown action.
const initial = () => reducer(undefined, { type: '@@INIT' });

describe('versions reducer', () => {
  it('has sane defaults', () => {
    assert.deepEqual(initial().versions, { fetching: false, versions: [], version: null });
  });
  it('marks fetching', () => {
    assert.equal(reducer(undefined, fetchingVersions()).versions.fetching, true);
  });
  it('stores versions and default on fetched', () => {
    const s = reducer(undefined, fetchedVersions({ versions: ['6.0', '7.0'], default: '7.0' }));
    assert.deepEqual(s.versions, { fetching: false, versions: ['6.0', '7.0'], version: '7.0' });
  });
  it('sets the selected version', () => {
    assert.equal(reducer(undefined, setVersion('6.0')).versions.version, '6.0');
  });
});

describe('examples reducer', () => {
  const examples = [
    { path: 'hello', title: 'Hello', html: '<p>hi</p>' },
    { path: 'dns', title: 'DNS' },
  ];
  it('marks fetching', () => {
    assert.equal(reducer(undefined, fetchingExamples()).examples.fetching, true);
  });
  it('stores examples and flips fetched', () => {
    const s = reducer(undefined, fetchedExamples(examples));
    assert.deepEqual(s.examples, { fetching: false, fetched: true, examples, example: null, hidden: false });
  });
  it('selects an example by path', () => {
    let s = reducer(undefined, fetchedExamples(examples));
    s = reducer(s, { type: EXAMPLE_SELECTED, path: 'dns' });
    assert.deepEqual(s.examples.example, examples[1]);
  });
  it('ignores selection of an unknown path', () => {
    let s = reducer(undefined, fetchedExamples(examples));
    s = reducer(s, { type: EXAMPLE_SELECTED, path: 'nope' });
    assert.equal(s.examples.example, null);
  });
  it('toggles hidden via hide/show', () => {
    let s = reducer(undefined, hideExample());
    assert.equal(s.examples.hidden, true);
    s = reducer(s, showExample());
    assert.equal(s.examples.hidden, false);
  });
});

describe('code reducer', () => {
  it('starts with a single main.zeek', () => {
    assert.deepEqual(initial().code, {
      sources: [{ name: 'main.zeek', content: '' }], current: 'main.zeek', newCounter: 1,
    });
  });
  it('sets sources and selects the first', () => {
    const sources = [{ name: 'main.zeek', content: 'a' }, { name: 'b.zeek', content: 'b' }];
    const s = reducer(undefined, setCode(sources));
    assert.deepEqual(s.code, { sources, current: 'main.zeek', newCounter: 2 });
  });
  it('adds a new file with an incrementing name and selects it', () => {
    const s = reducer(undefined, codeAddFile());
    assert.deepEqual(s.code.sources.find((x) => x.name === 'new-1.zeek'), { name: 'new-1.zeek', content: '#' });
    assert.equal(s.code.current, 'new-1.zeek');
    assert.equal(s.code.newCounter, 2);
  });
  it('selects a file', () => {
    const sources = [{ name: 'main.zeek', content: 'a' }, { name: 'b.zeek', content: 'b' }];
    let s = reducer(undefined, setCode(sources));
    s = reducer(s, codeSelectFile('b.zeek'));
    assert.equal(s.code.current, 'b.zeek');
  });
  it('renames the current file, preserving content', () => {
    const sources = [{ name: 'main.zeek', content: 'a' }, { name: 'b.zeek', content: 'keep' }];
    let s = reducer(undefined, setCode(sources));
    s = reducer(s, codeSelectFile('b.zeek'));
    s = reducer(s, codeRenameFile('renamed.zeek'));
    assert.equal(s.code.current, 'renamed.zeek');
    assert.deepEqual(s.code.sources.find((x) => x.name === 'renamed.zeek'), { name: 'renamed.zeek', content: 'keep' });
    assert.equal(s.code.sources.find((x) => x.name === 'b.zeek'), undefined);
  });
  it('edits a file\'s content by name', () => {
    let s = reducer(undefined, setCode([{ name: 'main.zeek', content: 'old' }]));
    s = reducer(s, codeEditFile('main.zeek', 'new'));
    assert.deepEqual(s.code.sources, [{ name: 'main.zeek', content: 'new' }]);
  });
});

describe('exec reducer', () => {
  it('resets to the initial exec state', () => {
    let s = reducer(undefined, execRunning());
    s = reducer(s, execReset());
    assert.deepEqual(s.exec, { status: null, mode: 'text', stdout: null, stderr: null, files: null, visible: null, job: null, errors: {} });
  });
  it('marks running and clears prior output', () => {
    const s = reducer(undefined, execRunning());
    assert.deepEqual(s.exec, { status: 'Running...', mode: 'text', stdout: null, stderr: null, files: null, visible: null, job: null, errors: {} });
  });
  it('stores stdout/job on complete', () => {
    const s = reducer(undefined, execComplete({ stdout: 'out', job: 'abc123' }));
    assert.deepEqual(s.exec, { status: null, mode: 'text', stdout: 'out', stderr: null, files: null, visible: null, job: 'abc123', errors: {} });
  });
  it('marks fetching files', () => {
    assert.equal(reducer(undefined, execFetchingFiles()).exec.status, 'Fetching files...');
  });
  it('strips stdout.log/stderr.log and parses errors on fetched files', () => {
    const files = {
      'conn.log': { header: ['id'], rows: [] },
      'stdout.log': 'out',
      'stderr.log': 'error in ./try.zeek, line 3: boom',
    };
    const s = reducer(undefined, execFetchedFiles(files));
    assert.equal(s.exec.files['stdout.log'], undefined);
    assert.equal(s.exec.files['stderr.log'], undefined);
    assert.notEqual(s.exec.files['conn.log'], undefined);
    assert.equal(s.exec.stderr, 'error in ./try.zeek, line 3: boom');
    assert.deepEqual(s.exec.errors['main.zeek'], [
      { row: 2, column: 0, type: 'error', text: 'boom' },
    ]);
  });
  it('sets errors directly', () => {
    const errors = { 'main.zeek': [{ row: 0, column: 0, type: 'warning', text: 'x' }] };
    assert.deepEqual(reducer(undefined, setExecErrors(errors)).exec.errors, errors);
  });
});

describe('pcap reducer', () => {
  it('marks fetching then fetched with available list', () => {
    let s = reducer(undefined, fetchingPcaps());
    assert.equal(s.pcap.fetching, true);
    s = reducer(s, fetchedPcaps({ available: ['a.pcap', 'b.pcap'] }));
    assert.deepEqual(s.pcap, { pcap: null, file: null, fetching: false, fetched: true, available: ['a.pcap', 'b.pcap'], uploaded: false, uploading: false, upload_progress: null });
  });
  it('selects a pcap and clears any uploaded file', () => {
    const s = reducer(undefined, pcapSelected('a.pcap'));
    assert.deepEqual(s.pcap, { pcap: 'a.pcap', file: null, fetching: null, fetched: false, available: [], uploaded: false, uploading: false, upload_progress: null });
  });
  it('flags too_large above 10 MiB', () => {
    const big = reducer(undefined, pcapFileChanged({ size: 10 * 1024 * 1024 + 1 }));
    assert.equal(big.pcap.too_large, true);
    const ok = reducer(undefined, pcapFileChanged({ size: 10 * 1024 * 1024 }));
    assert.equal(ok.pcap.too_large, false);
    assert.equal(ok.pcap.pcap, null);
  });
  it('tracks upload progress', () => {
    const s = reducer(undefined, pcapProgress(42));
    assert.deepEqual(s.pcap, { pcap: null, file: null, fetching: null, fetched: false, available: [], uploaded: false, uploading: true, upload_progress: 42 });
  });
  it('records an uploaded checksum', () => {
    const s = reducer(undefined, pcapUploaded('deadbeef'));
    assert.deepEqual(s.pcap, { pcap: 'deadbeef', file: null, fetching: null, fetched: false, available: [], uploaded: true, uploading: false, upload_progress: null });
  });
});
