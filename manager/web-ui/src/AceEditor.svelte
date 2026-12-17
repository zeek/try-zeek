<script>
  import { onMount } from 'svelte';
  import ace from 'ace-builds/src-noconflict/ace';
  import 'ace-builds/src-noconflict/theme-tomorrow';
  import 'ace-builds/src-noconflict/mode-text';
  import './folding-cstyle.js';
  import './mode-zeek.js';

  export let sources;
  export let current;
  export let errors;
  export let onChange;

  let element;
  let editor;
  const sessions = new Map();
  let updating = false;

  function sync() {
    if (!editor) return;
    const names = new Set(sources.map(source => source.name));
    for (const [name] of sessions) if (!names.has(name)) sessions.delete(name);
    for (const source of sources) {
      let session = sessions.get(source.name);
      if (!session) {
        session = ace.createEditSession(source.content);
        session.setMode('ace/mode/zeek');
        session.setUseSoftTabs(false);
        const name = source.name;
        session.on('change', () => {
          if (!updating) onChange(name, session.getValue());
        });
        sessions.set(name, session);
      } else if (session.getValue() !== source.content) {
        updating = true;
        session.setValue(source.content);
        updating = false;
      }
      session.setAnnotations(errors[source.name] || []);
    }
    const session = sessions.get(current);
    if (session && editor.getSession() !== session) {
      editor.setSession(session);
      editor.resize();
    }
  }

  onMount(() => {
    editor = ace.edit(element);
    editor.setTheme('ace/theme/tomorrow');
    editor.setShowPrintMargin(false);
    editor.$blockScrolling = Infinity;
    sync();
    return () => {
      editor.destroy();
      editor.container.remove();
    };
  });

  $: sync(sources, current, errors);
</script>

<div bind:this={element} class="ace-editor"></div>

<style>
  .ace-editor { width: 100%; height: 500px; }
</style>
