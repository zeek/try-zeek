import React from 'react';
import { render } from 'react-dom';
import App from './App';

import { Provider } from 'react-redux';

import { tbhistory } from './tbhistory';
import { handleLocationChange } from './actions';

import tryBroApp from './reducers';
import { createStore } from './store';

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
