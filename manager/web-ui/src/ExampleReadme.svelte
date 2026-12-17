<script>
  import { execReset } from './actions.js';
  import { setHistoryToExample } from './tbhistory.js';

  export let store;
  export let example;

  function select(path) {
    setHistoryToExample(path);
    store.dispatch(execReset());
  }
</script>

{#if example?.html}
  <div data-testid="example-readme">
    <ul class="pagination" style="margin-top: 0">
      {#if example.prev}<li class="page-item"><button class="page-link" data-testid="example-prev" on:click={() => select(example.prev.path)}>Previous</button></li>{/if}
      {#if example.next}<li class="page-item"><button class="page-link" data-testid="example-next" on:click={() => select(example.next.path)}>Next</button></li>{/if}
    </ul>
    <div style="height: 500px; overflow-y: auto">{@html example.html}</div>
  </div>
{/if}
