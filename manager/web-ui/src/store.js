// A small replacement for Redux's createStore and combineReducers, with
// redux-thunk's behavior built in.
//
// subscribe() meets two contracts. Like a Svelte store, it calls the listener
// with the state right away, then after every change, and returns an
// unsubscribe function, so Svelte components can use `$store`. react-redux's
// Provider also subscribes with it: it ignores the argument, and the first
// call is harmless.

// Like Redux's combineReducers: each key's reducer handles its own slice, and
// the same state object comes back when no slice changed, so subscribers
// aren't notified for nothing.
export function combineReducers(reducers) {
  const keys = Object.keys(reducers);
  return function combination(state = {}, action) {
    let changed = false;
    const next = {};
    for (const key of keys) {
      next[key] = reducers[key](state[key], action);
      changed = changed || next[key] !== state[key];
    }
    return changed ? next : state;
  };
}

export function createStore(reducer) {
  let state = reducer(undefined, { type: '@@INIT' });
  const listeners = new Set();

  function getState() {
    return state;
  }

  // A function is run as a thunk with (dispatch, getState), and dispatch
  // returns whatever it returns; callers chain on the promises that the API
  // thunks return. A plain action is reduced, and returned.
  function dispatch(action) {
    if (typeof action === 'function') {
      return action(dispatch, getState);
    }
    const next = reducer(state, action);
    if (next !== state) {
      state = next;
      for (const listener of [...listeners]) {
        listener(state);
      }
    }
    return action;
  }

  function subscribe(listener) {
    // Wrap it, so subscribing the same function twice needs two unsubscribes.
    const entry = (s) => listener(s);
    listeners.add(entry);
    listener(state);
    return () => listeners.delete(entry);
  }

  return { getState, dispatch, subscribe };
}
