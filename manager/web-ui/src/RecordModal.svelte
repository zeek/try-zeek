<script>
  export let file;
  export let recordNum;
  export let onClose;
  export let onRecordChange;
  let dialog;

  $: if (dialog && !dialog.open) dialog.showModal();
  $: row = file.rows[recordNum] || [];
</script>

<dialog bind:this={dialog} class="record-dialog" aria-labelledby="contained-modal-title-lg" on:close={onClose}>
  <div class="modal-header">
    <h5 class="modal-title" id="contained-modal-title-lg">
      <span class="btn-group">
        <button class="btn btn-primary" data-testid="modal-prev" disabled={recordNum === 0} on:click={() => onRecordChange(recordNum - 1)}>Prev</button>
        <button class="btn btn-primary" data-testid="modal-next" disabled={recordNum === file.rows.length - 1} on:click={() => onRecordChange(recordNum + 1)}>Next</button>
      </span>
      Viewing record {recordNum + 1} of {file.rows.length}
    </h5>
    <button type="button" class="btn-close" aria-label="Close" on:click={() => dialog.close()}></button>
  </div>
  <div class="modal-body" data-testid="detail-modal">
    <div class="table-responsive">
      <table class="table table-striped">
        <thead><tr><th>Field</th><th>Type</th><th>Value</th></tr></thead>
        <tbody>
          {#each file.header as heading, index}
            <tr><td>{heading}</td><td>{file.types[index]}</td><td>{row[index]}</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
  <div class="modal-footer"><button class="btn btn-primary" data-testid="modal-close" on:click={() => dialog.close()}>Close</button></div>
</dialog>

<style>
  .record-dialog { border: 0; border-radius: .375rem; padding: 0; width: min(500px, calc(100vw - 2rem)); max-height: calc(100vh - 2rem); }
  .record-dialog::backdrop { background: rgba(0, 0, 0, .5); }
  .modal-title { display: flex; align-items: center; gap: 1rem; }
</style>
