<script>
  import { hideExample, showExample, execReset } from './actions.js';
  import { setHistoryToExample } from './tbhistory.js';
  import { icons } from './icons.js';

  export let store;
  $: examples = $store.examples;

  function select(event) {
    setHistoryToExample(event.currentTarget.value);
    store.dispatch(execReset());
  }
</script>

<div class="row">
  <div class="col-sm-12">
    Example:
    <select data-testid="example-select" value={examples.example?.path || ''} on:change={select}>
      {#each examples.examples as example (example.path)}
        <option value={example.path}>{example.parent ? `${example.parent}:` : ''} {example.title}</option>
      {/each}
    </select>
    <button class="btn btn-primary" data-testid="toggle-text" on:click={() => store.dispatch(examples.example?.html && examples.hidden ? showExample() : hideExample())}>
      {#if examples.example?.html && examples.hidden}Show Text {@html icons.eye}{:else}Hide Text {@html icons.xmark}{/if}
    </button>
  </div>
</div>
