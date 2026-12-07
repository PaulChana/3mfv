<script lang="ts">
  import {modalDialog} from '$lib/actions/modalDialog';
  import {tooltip} from '$lib/actions/tooltip';
  import {fade, scale} from 'svelte/transition';
  import {t} from 'svelte-i18n';
  import {
    messageSegments,
    type MessageValues,
  } from '$lib/utils/messageSegments';

  export let visible = false;
  export let title: string;
  export let message: string;
  export let values: MessageValues = {};
  export let warningText: string | null = null;
  export let confirmLabel = 'Confirm';
  export let cancelLabel = 'Cancel';
  export let confirmVariant: 'default' | 'danger' = 'default';
  export let showCancel = true;
  export let onConfirm: () => void;
  export let onCancel: () => void;

  $: segments = messageSegments($t, message, values);

  function handleEscape() {
    if (visible) onCancel();
  }
</script>

{#if visible}
  <div class="modal-overlay" transition:fade={{duration: 200}}>
    <div
      class="modal"
      transition:scale={{duration: 200, start: 0.9}}
      aria-label={$t(title, {values})}
      use:modalDialog={{onEscape: handleEscape}}
    >
      <div class="modal-header">
        <div class="modal-title">
          {$t(title, {values})}
        </div>
      </div>

      <div class="modal-content">
        <p class="message">
          {#each segments as segment, index (index)}
            {#if segment.kind === 'break'}
              <br />
            {:else if segment.strong}
              <strong>{segment.text}</strong>
            {:else}
              {segment.text}
            {/if}
          {/each}
        </p>

        {#if warningText}
          <p class="warning">
            {$t(warningText)}
          </p>
        {/if}

        <div class="modal-buttons">
          {#if showCancel}
            <button
              type="button"
              class="modal-btn cancel"
              on:click={onCancel}
              title=""
              use:tooltip={$t(cancelLabel)}
            >
              {$t(cancelLabel)}
            </button>
          {/if}
          <button
            type="button"
            class="modal-btn {confirmVariant}"
            on:click={onConfirm}
            title=""
            use:tooltip={$t(confirmLabel)}
          >
            {$t(confirmLabel)}
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal {
    max-width: 28.125rem;
  }

  .message {
    margin: 0;
    line-height: 1.5;
  }

  .warning {
    font-size: 0.9rem;
    color: var(--text-muted, var(--overlay-6));
    font-style: italic;
    margin: 0;
  }
</style>
