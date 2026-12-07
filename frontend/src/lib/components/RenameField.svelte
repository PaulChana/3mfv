<script lang="ts">
  import {onMount} from 'svelte';
  import {t} from 'svelte-i18n';
  import {tooltip} from '$lib/actions/tooltip';

  export let name: string;
  export let isDir: boolean;
  export let onCommit: (name: string) => Promise<boolean>;
  export let onCancel: () => void;

  let value = name;
  let input: HTMLInputElement;
  let finished = false;

  onMount(() => {
    input.focus();
    const dot = isDir ? -1 : name.lastIndexOf('.');
    input.setSelectionRange(0, dot > 0 ? dot : name.length);
  });

  async function commit() {
    if (finished) return;
    finished = true;
    if (!value.trim() || value.trim() === name) {
      onCancel();
      return;
    }
    if (!(await onCommit(value))) {
      finished = false;
      input?.focus();
    }
  }

  function cancel() {
    finished = true;
    onCancel();
  }

  function onKeydown(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      void commit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
    }
  }
</script>

<input
  class="rename"
  bind:this={input}
  bind:value
  on:keydown={onKeydown}
  on:blur={() => void commit()}
  on:click|stopPropagation
  on:dblclick|stopPropagation
  spellcheck="false"
  autocomplete="off"
  aria-label={$t('New name')}
  title=""
  use:tooltip={$t('New name: Return to rename, Esc to cancel')}
  data-testid="rename-field"
/>

<style>
  .rename {
    flex: 1 1 auto;
    width: 100%;
    box-sizing: border-box;
    min-width: 0;
    height: 1.375rem;
    padding: 0 0.25rem;
    border: 0.0625rem solid var(--accent);
    border-radius: 0.25rem;
    outline: none;
    background: var(--background);
    color: var(--text);
    font: inherit;
  }
</style>
