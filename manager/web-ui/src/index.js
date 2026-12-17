import React from 'react';
import { render } from 'react-dom';
import App from './App.js';

import { Provider } from 'react-redux';

import { tbhistory } from './tbhistory.js';
import { handleLocationChange } from './actions.js';

import tryBroApp from './reducers.js';
import { createStore } from './store.js';

import 'bootstrap/dist/css/bootstrap.css';


const store = createStore(tryBroApp);

tbhistory.listen(function (location) {
    if(location.action !== 'REPLACE')
        handleLocationChange(store.dispatch, location.location, false)
})
handleLocationChange(store.dispatch, tbhistory.location, true)

let rootElement = document.getElementById('root');
render(
  <Provider store={store}>
    <App />
  </Provider>,
  rootElement
);
