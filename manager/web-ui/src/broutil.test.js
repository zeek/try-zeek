import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parse_errors } from './broutil.js';

describe('parse_errors', () => {
  it('returns an empty object when there is nothing to parse', () => {
    assert.deepEqual(parse_errors(''), {});
    assert.deepEqual(parse_errors('all good, nothing to see here'), {});
  });

  it('parses an error line into a 0-based annotation', () => {
    const errors = parse_errors('error in /foo.zeek, line 5: something broke');
    assert.deepEqual(errors['foo.zeek'], [
      { row: 4, column: 0, type: 'error', text: 'something broke' },
    ]);
  });

  it('parses warnings too', () => {
    const errors = parse_errors('warning in /foo.zeek, line 1: heads up');
    assert.deepEqual(errors['foo.zeek'], [{ type: 'warning', text: 'heads up', row: 0, column: 0 }]);
  });

  it('rewrites try.zeek to main.zeek and strips leading slashes/dots', () => {
    const errors = parse_errors('error in ./try.zeek, line 2: oops');
    assert.deepEqual(errors['main.zeek'], [
      { row: 1, column: 0, type: 'error', text: 'oops' },
    ]);
  });

  it('groups multiple errors by file', () => {
    const stderr = [
      'error in /a.zeek, line 1: first',
      'error in /a.zeek, line 3: second',
      'warning in /b.zeek, line 9: third',
    ].join('\n');
    const errors = parse_errors(stderr);
    assert.deepEqual(errors['a.zeek'], [
      { row: 0, column: 0, type: 'error', text: 'first' },
      { row: 2, column: 0, type: 'error', text: 'second' },
    ]);
    assert.deepEqual(errors['b.zeek'], [
      { row: 8, column: 0, type: 'warning', text: 'third' },
    ]);
  });
});
