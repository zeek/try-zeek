<script>
  import LogTable from './LogTable.svelte';
  import RecordModal from './RecordModal.svelte';

  export let files;
  let selected;
  let detailRecordNum = null;
  $: names = files ? Object.keys(files) : [];
  $: if (!names.includes(selected)) selected = names.includes('conn.log') ? 'conn.log' : names[0];
  $: file = files?.[selected];

  function select(name) {
    selected = name;
    detailRecordNum = null;
  }
</script>

{#if names.length}
  <div data-testid="output-logs">
    <h2>Output Logs</h2>
    <ul class="nav nav-tabs" role="tablist">
      {#each names as name (name)}
        <li class="nav-item" role="presentation"><button type="button" role="tab" class="nav-link" class:active={selected === name} aria-selected={selected === name} on:click={() => select(name)}>{name.replace(/.log$/, '')}</button></li>
      {/each}
    </ul>
    {#if file?.header}
      <LogTable {file} onRowSelected={(index) => detailRecordNum = index} />
      {#if detailRecordNum !== null}<RecordModal {file} recordNum={detailRecordNum} onRecordChange={(index) => detailRecordNum = index} onClose={() => detailRecordNum = null} />{/if}
    {:else if file}
      <pre>{file}</pre>
    {/if}
  </div>
{/if}
