import { mount } from 'svelte';
import App from './App.svelte';
import { tbhistory } from './tbhistory.js';
import { handleLocationChange } from './actions.js';
import tryBroApp from './reducers.js';
import { createStore } from './store.js';
import 'bootstrap/dist/css/bootstrap.css';

const store = createStore(tryBroApp);

tbhistory.listen(function (location) {
    if(location.action !== 'REPLACE')
        handleLocationChange(store.dispatch, location.location, false);
})
handleLocationChange(store.dispatch, tbhistory.location, true);

mount(App, { target: document.getElementById('root'), props: { store } });
