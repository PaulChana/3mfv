<script lang="ts">
  import {onMount} from 'svelte';
  import {invoke} from '@tauri-apps/api/core';
  import {t} from 'svelte-i18n';

  let body = '';
  let failed = false;
  let container: HTMLDivElement;

  onMount(async () => {
    try {
      const html = await invoke<string>('read_third_party_notices');
      body = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
    } catch (e) {
      console.error('Failed to read third-party notices:', e);
      failed = true;
    }
  });

  function routeLinks(event: MouseEvent) {
    const anchor = (event.target as Element | null)?.closest('a');
    if (!anchor) return;
    event.preventDefault();
    const href = anchor.getAttribute('href') ?? '';
    if (href.startsWith('#')) {
      container
        .querySelector(`[id="${CSS.escape(href.slice(1))}"]`)
        ?.scrollIntoView({behavior: 'smooth'});
    } else if (href.startsWith('https://')) {
      void invoke('open_external_url', {url: href}).catch(() => {});
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="notices-page"
  bind:this={container}
  on:click={routeLinks}
  aria-label={$t('Third-party notices')}
>
  {#if failed}
    <p class="error">{$t('Could not load the third-party notices.')}</p>
  {:else}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html body}
  {/if}
</div>

<style>
  .notices-page {
    position: fixed;
    inset: 0;
    overflow-y: auto;
    padding: 2rem 1.5rem 4rem;
    background: var(--panel-background);
    color: var(--text);
    font-size: 0.875rem;
    line-height: 1.5;
    user-select: text;
  }

  .error {
    color: var(--text-muted);
    text-align: center;
    margin-top: 4rem;
  }

  .notices-page :global(main) {
    max-width: 56rem;
    margin: 0 auto;
  }

  .notices-page :global(h1) {
    font-size: 1.75rem;
    margin: 0 0 0.5rem;
  }

  .notices-page :global(h2) {
    font-size: 1.25rem;
    margin: 2.5rem 0 1rem;
    padding-bottom: 0.25rem;
    border-bottom: 0.0625rem solid var(--border);
  }

  .notices-page :global(h3) {
    font-size: 1rem;
    margin: 1.5rem 0 0.25rem;
  }

  .notices-page :global(p) {
    margin: 0.25rem 0 0.75rem;
  }

  .notices-page :global(a) {
    color: var(--accent);
  }

  .notices-page :global(nav ul) {
    list-style: none;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.25rem;
  }

  .notices-page :global(.licence) {
    margin: 0 0 1.5rem;
  }

  .notices-page :global(.packages) {
    list-style: none;
    padding: 0;
    margin: 0 0 0.5rem;
    columns: 2 18rem;
  }

  .notices-page :global(.version),
  .notices-page :global(.id) {
    color: var(--text-muted);
    font-size: 0.85em;
  }

  .notices-page :global(pre) {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--overlay-1);
    border: 0.0625rem solid var(--border);
    border-radius: 0.375rem;
    padding: 0.75rem 1rem;
    margin: 0;
    font-family: ui-monospace, Menlo, monospace;
    font-size: 0.75rem;
    line-height: 1.45;
  }
</style>
