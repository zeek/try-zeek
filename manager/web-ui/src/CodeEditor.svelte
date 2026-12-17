<script>
  import { codeAddFile, codeSelectFile, codeRenameFile, codeEditFile } from './actions.js';
  import { icons } from './icons.js';
  import AceEditor from './AceEditor.svelte';

  export let store;
  $: code = $store.code;
  $: errors = $store.exec.errors;

  function select(name) {
    if (name === code.current && name !== 'main.zeek') {
      const next = prompt(`Rename ${name} to`, name);
      if (next && next !== name) store.dispatch(codeRenameFile(next));
    } else if (name !== code.current) {
      store.dispatch(codeSelectFile(name));
    }
  }
</script>

<div data-testid="editor">
  <ul class="nav nav-tabs" role="tablist">
    {#each code.sources as source (source.name)}
      <li class="nav-item" role="presentation">
        <button type="button" role="tab" class:active={code.current === source.name} class="nav-link" aria-selected={code.current === source.name} on:click={() => select(source.name)}>{source.name}</button>
      </li>
    {/each}
    <li class="nav-item" role="presentation"><button type="button" role="tab" class="nav-link" aria-selected="false" on:click={() => store.dispatch(codeAddFile())}>{@html icons.plus} Add File</button></li>
  </ul>
  <AceEditor sources={code.sources} current={code.current} {errors} onChange={(name, content) => store.dispatch(codeEditFile(name, content))} />
</div>
