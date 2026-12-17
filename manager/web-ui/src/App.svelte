<script>
  import { onMount } from 'svelte';
  import { fetchExamples, fetchVersions, fetchPcaps } from './actions.js';
  import ExampleBar from './ExampleBar.svelte';
  import ExampleReadme from './ExampleReadme.svelte';
  import CodeEditor from './CodeEditor.svelte';
  import RunControls from './RunControls.svelte';
  import LogViewer from './LogViewer.svelte';
  import './App.css';

  export let store;
  $: example = $store.examples.example;
  $: showReadme = !!(example?.html && !$store.examples.hidden);
  $: execution = $store.exec;

  onMount(() => {
    store.dispatch(fetchExamples());
    store.dispatch(fetchVersions());
    store.dispatch(fetchPcaps());
  });
</script>

<main class="container-fluid">
  <ExampleBar {store} />
  <br />
  <div class="row show-container">
    {#if showReadme}<div class="col-sm-4"><ExampleReadme {store} {example} /></div>{/if}
    <div class={showReadme ? 'col-sm-8' : 'col-sm-12'}>
      <div class="container-fluid">
        <div class="row"><CodeEditor {store} /></div>
        <RunControls {store} />
      </div>
    </div>
  </div>
  {#if execution.stderr}<div><h2>Errors</h2><pre data-testid="errors" class="alert alert-danger">{execution.stderr}</pre></div>{/if}
  {#if execution.stdout}<div><h2>Output</h2><pre data-testid="output">{execution.stdout}</pre></div>{/if}
  <LogViewer files={execution.files} />
</main>
