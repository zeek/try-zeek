<script>
  import { setVersion, pcapSelected, pcapFileChanged, formatSubmit, execSubmit } from './actions.js';
  import { icons } from './icons.js';

  export let store;
  let fileInput;
  $: versions = $store.versions;
  $: pcap = $store.pcap;
  $: status = $store.exec.status;
  $: disabled = !!(pcap.too_large || pcap.uploading || status);
  $: label = pcap.too_large ? 'The selected PCAP is too large to upload' : pcap.uploading ? 'Uploading pcap: {pcap.upload_progress}%' : status;
</script>

<div class="row show-container">
  <div class="col-sm-12">
    Zeek Version
    <select data-testid="version-select" value={versions.version || ''} on:change={(event) => store.dispatch(setVersion(event.currentTarget.value))}>
      {#each versions.versions as version (version)}<option value={version}>{version}</option>{/each}
    </select>
    Use PCAP
    <select data-testid="pcap-select" value={pcap.pcap || ''} on:change={(event) => { if (fileInput) fileInput.value = ''; store.dispatch(pcapSelected(event.currentTarget.value)); }}>
      <option value=""></option>
      {#each pcap.available as name (name)}<option value={name}>{name}</option>{/each}
    </select>
    Or <label><input type="file" bind:this={fileInput} data-testid="pcap-file" on:change={() => store.dispatch(pcapFileChanged(fileInput.files[0]))} /></label>
    <button class="btn btn-secondary" data-testid="format-btn" on:click={() => store.dispatch(formatSubmit())}>Format</button>
    <button class="btn btn-primary" data-testid="run-btn" {disabled} on:click={() => store.dispatch(execSubmit())}>
      {#if label}{label}{:else}Run {@html icons.play}{/if}
    </button>
  </div>
</div>
