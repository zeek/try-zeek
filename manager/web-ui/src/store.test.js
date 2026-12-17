import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import { combineReducers, createStore } from './store.js';

function counter(state = 0, action) {
  switch (action.type) {
  case 'INC':
    return state + 1;
  default:
    return state;
  }
}

function label(state = 'a', action) {
  return action.type === 'LABEL' ? action.label : state;
}

const reducer = combineReducers({ counter, label });

describe('combineReducers', () => {
  it('builds the initial state from each reducer', () => {
    assert.deepEqual(reducer(undefined, { type: '@@INIT' }), { counter: 0, label: 'a' });
  });

  it('passes each reducer only its own slice', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    assert.deepEqual(reducer(state, { type: 'INC' }), { counter: 1, label: 'a' });
  });

  it('returns the same state object when no slice changed', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    assert.equal(reducer(state, { type: 'UNKNOWN' }), state);
  });

  it('returns a new state object when a slice changed', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    const next = reducer(state, { type: 'INC' });
    assert.notEqual(next, state);
    assert.deepEqual(state, { counter: 0, label: 'a' });
  });
});

describe('createStore', () => {
  it('starts with the reducer\'s initial state', () => {
    assert.deepEqual(createStore(reducer).getState(), { counter: 0, label: 'a' });
  });

  it('reduces plain actions and returns them from dispatch', () => {
    const store = createStore(reducer);
    const action = { type: 'INC' };
    assert.equal(store.dispatch(action), action);
    assert.equal(store.getState().counter, 1);
  });

  it('runs thunks with dispatch and getState, and returns their result', async () => {
    const store = createStore(reducer);
    const seen = [];
    const result = store.dispatch((dispatch, getState) => {
      seen.push(getState().counter);
      dispatch({ type: 'INC' });
      seen.push(getState().counter);
      return Promise.resolve('done');
    });
    assert.equal(await result, 'done');
    assert.deepEqual(seen, [0, 1]);
  });

  it('runs thunks dispatched by thunks', () => {
    const store = createStore(reducer);
    const inc = (dispatch) => dispatch({ type: 'INC' });
    store.dispatch((dispatch) => {
      dispatch(inc);
      dispatch(inc);
    });
    assert.equal(store.getState().counter, 2);
  });

  describe('subscribe', () => {
    it('calls the listener with the state right away, like a Svelte store', () => {
      const store = createStore(reducer);
      const listener = mock.fn();
      store.subscribe(listener);
      assert.equal(listener.mock.callCount(), 1);
      assert.deepEqual(listener.mock.calls[0].arguments, [store.getState()]);
    });

    it('calls the listener with the new state after each change', () => {
      const store = createStore(reducer);
      const listener = mock.fn();
      store.subscribe(listener);
      store.dispatch({ type: 'INC' });
      store.dispatch({ type: 'LABEL', label: 'b' });
      assert.equal(listener.mock.callCount(), 3);
      assert.deepEqual(listener.mock.calls[2].arguments, [{ counter: 1, label: 'b' }]);
    });

    it('does not call the listener when nothing changed', () => {
      const store = createStore(reducer);
      const listener = mock.fn();
      store.subscribe(listener);
      store.dispatch({ type: 'UNKNOWN' });
      assert.equal(listener.mock.callCount(), 1);
    });

    it('stops calling the listener once unsubscribed', () => {
      const store = createStore(reducer);
      const listener = mock.fn();
      const unsubscribe = store.subscribe(listener);
      unsubscribe();
      store.dispatch({ type: 'INC' });
      assert.equal(listener.mock.callCount(), 1);
    });

    it('keeps separate subscriptions of the same function', () => {
      const store = createStore(reducer);
      const listener = mock.fn();
      const first = store.subscribe(listener);
      store.subscribe(listener);
      first();
      store.dispatch({ type: 'INC' });
      assert.equal(listener.mock.callCount(), 3); // 2 initial calls + 1 change
    });

    it('lets a listener unsubscribe others without skipping anyone this round', () => {
      const store = createStore(reducer);
      const second = mock.fn();
      let unsubscribeSecond = () => {};
      store.subscribe((state) => {
        if (state.counter === 1) unsubscribeSecond();
      });
      unsubscribeSecond = store.subscribe(second);
      store.dispatch({ type: 'INC' });
      assert.equal(second.mock.callCount(), 2); // initial call + this change
      store.dispatch({ type: 'INC' });
      assert.equal(second.mock.callCount(), 2);
    });
  });
});
