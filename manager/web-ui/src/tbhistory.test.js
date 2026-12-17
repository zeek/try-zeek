import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import './fake-window.js';
import { tbhistory, setHistoryToExample } from './tbhistory.js';

beforeEach(() => {
  window.location.hash = '';
});

describe('tbhistory.location (parseHash)', () => {
  it('defaults to root when the hash is empty', () => {
    assert.deepEqual(tbhistory.location, { pathname: '/', search: '', hash: '' });
  });

  it('parses a bare pathname', () => {
    window.location.hash = '#/tryzeek/saved/abc123';
    assert.deepEqual(tbhistory.location, {
      pathname: '/tryzeek/saved/abc123', search: '', hash: '',
    });
  });

  it('splits pathname and search on the first ?', () => {
    window.location.hash = '#/?example=hello';
    assert.deepEqual(tbhistory.location, {
      pathname: '/', search: '?example=hello', hash: '',
    });
  });
});

describe('tbhistory.push', () => {
  it('writes pathname only when there is no search', () => {
    tbhistory.push({ pathname: '/tryzeek/saved/xyz' });
    assert.equal(window.location.hash, '#/tryzeek/saved/xyz');
  });

  it('joins pathname and search with ?', () => {
    tbhistory.push({ pathname: '/', search: 'example=dns' });
    assert.equal(window.location.hash, '#/?example=dns');
  });

  it('defaults pathname to /', () => {
    tbhistory.push({ search: 'version=6.0' });
    assert.equal(window.location.hash, '#/?version=6.0');
  });
});

describe('tbhistory.listen', () => {
  it('invokes the callback on hashchange and can be unsubscribed', () => {
    const cb = mock.fn();
    const unlisten = tbhistory.listen(cb);
    window.dispatchEvent(new Event('hashchange'));
    assert.equal(cb.mock.callCount(), 1);
    assert.deepEqual(cb.mock.calls[0].arguments[0],
      { action: 'PUSH', location: { pathname: '/', search: '', hash: '' } });
    unlisten();
    window.dispatchEvent(new Event('hashchange'));
    assert.equal(cb.mock.callCount(), 1);
  });
});

describe('setHistoryToExample', () => {
  it('pushes the example as a query param on the root path', () => {
    setHistoryToExample('hello');
    assert.equal(window.location.hash, '#/?example=hello');
  });
});
