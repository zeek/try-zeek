<script>
  export let file;
  export let onRowSelected;
</script>

<div class="table-responsive">
  <table class="table table-striped">
    <thead><tr>{#each file.header as heading}<th>{heading}</th>{/each}</tr></thead>
    <tbody class="Pointer">
      {#each file.rows as row, index}
        <tr data-testid="log-row" on:click={() => onRowSelected(index)}>
          {#each row as cell}<td><div class="overflow">{cell}</div></td>{/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
