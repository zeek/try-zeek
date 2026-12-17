import { combineReducers, createStore } from './store';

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
    expect(reducer(undefined, { type: '@@INIT' })).toEqual({ counter: 0, label: 'a' });
  });

  it('passes each reducer only its own slice', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    expect(reducer(state, { type: 'INC' })).toEqual({ counter: 1, label: 'a' });
  });

  it('returns the same state object when no slice changed', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    expect(reducer(state, { type: 'UNKNOWN' })).toBe(state);
  });

  it('returns a new state object when a slice changed', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    const next = reducer(state, { type: 'INC' });
    expect(next).not.toBe(state);
    expect(state).toEqual({ counter: 0, label: 'a' });
  });
});

describe('createStore', () => {
  it('starts with the reducer\'s initial state', () => {
    expect(createStore(reducer).getState()).toEqual({ counter: 0, label: 'a' });
  });

  it('reduces plain actions and returns them from dispatch', () => {
    const store = createStore(reducer);
    const action = { type: 'INC' };
    expect(store.dispatch(action)).toBe(action);
    expect(store.getState().counter).toBe(1);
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
    await expect(result).resolves.toBe('done');
    expect(seen).toEqual([0, 1]);
  });

  it('runs thunks dispatched by thunks', () => {
    const store = createStore(reducer);
    const inc = (dispatch) => dispatch({ type: 'INC' });
    store.dispatch((dispatch) => {
      dispatch(inc);
      dispatch(inc);
    });
    expect(store.getState().counter).toBe(2);
  });

  describe('subscribe', () => {
    it('calls the listener with the state right away, like a Svelte store', () => {
      const store = createStore(reducer);
      const listener = jest.fn();
      store.subscribe(listener);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(store.getState());
    });

    it('calls the listener with the new state after each change', () => {
      const store = createStore(reducer);
      const listener = jest.fn();
      store.subscribe(listener);
      store.dispatch({ type: 'INC' });
      store.dispatch({ type: 'LABEL', label: 'b' });
      expect(listener).toHaveBeenCalledTimes(3);
      expect(listener).toHaveBeenLastCalledWith({ counter: 1, label: 'b' });
    });

    it('does not call the listener when nothing changed', () => {
      const store = createStore(reducer);
      const listener = jest.fn();
      store.subscribe(listener);
      store.dispatch({ type: 'UNKNOWN' });
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('stops calling the listener once unsubscribed', () => {
      const store = createStore(reducer);
      const listener = jest.fn();
      const unsubscribe = store.subscribe(listener);
      unsubscribe();
      store.dispatch({ type: 'INC' });
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('keeps separate subscriptions of the same function', () => {
      const store = createStore(reducer);
      const listener = jest.fn();
      const first = store.subscribe(listener);
      store.subscribe(listener);
      first();
      store.dispatch({ type: 'INC' });
      expect(listener).toHaveBeenCalledTimes(3); // 2 initial calls + 1 change
    });

    it('lets a listener unsubscribe others without skipping anyone this round', () => {
      const store = createStore(reducer);
      const second = jest.fn();
      let unsubscribeSecond = () => {};
      store.subscribe((state) => {
        if (state.counter === 1) unsubscribeSecond();
      });
      unsubscribeSecond = store.subscribe(second);
      store.dispatch({ type: 'INC' });
      expect(second).toHaveBeenCalledTimes(2); // initial call + this change
      store.dispatch({ type: 'INC' });
      expect(second).toHaveBeenCalledTimes(2);
    });
  });
});
