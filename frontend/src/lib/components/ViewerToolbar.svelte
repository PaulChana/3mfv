<script lang="ts">
  import {t} from 'svelte-i18n';
  import {Focus, Grid3x3} from 'lucide-svelte';
  import {tooltip} from '$lib/actions/tooltip';
  import {requestView, showBed, viewRequest} from '$lib/stores/ViewerStore';
  import type {ViewDirection} from '$lib/types/scene';

  $: views = [
    {
      direction: 'iso' as const,
      label: $t('3D'),
      tip: $t('Angled view from the front (1)'),
    },
    {
      direction: 'top' as const,
      label: $t('Top'),
      tip: $t('View from above (2)'),
    },
    {
      direction: 'front' as const,
      label: $t('Front'),
      tip: $t('View from the front (3)'),
    },
    {
      direction: 'right' as const,
      label: $t('Side'),
      tip: $t('View from the right (4)'),
    },
  ];

  function isCurrent(direction: ViewDirection): boolean {
    return $viewRequest.direction === direction;
  }
</script>

<div class="toolbar" data-testid="viewer-toolbar">
  <div class="segmented" role="group" aria-label={$t('Camera view')}>
    {#each views as view (view.direction)}
      <button
        type="button"
        class:active={isCurrent(view.direction)}
        aria-pressed={isCurrent(view.direction)}
        on:click={() => requestView(view.direction)}
        title=""
        use:tooltip={view.tip}>{view.label}</button
      >
    {/each}
  </div>
  <button
    type="button"
    class="icon-button"
    on:click={() => requestView($viewRequest.direction)}
    title=""
    use:tooltip={$t('Fit the plate in view (F)')}
    aria-label={$t('Fit to view')}
  >
    <Focus size={16} />
  </button>
  <button
    type="button"
    class="icon-button"
    class:active={$showBed}
    aria-pressed={$showBed}
    on:click={() => showBed.update((shown) => !shown)}
    title=""
    use:tooltip={$showBed
      ? $t('Hide the build plate (B)')
      : $t('Show the build plate (B)')}
    aria-label={$t('Build plate')}
  >
    <Grid3x3 size={16} />
  </button>
</div>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.25rem;
    border: 0.0625rem solid var(--border-subtle);
    border-radius: 0.5rem;
    background: color-mix(in srgb, var(--panel-background) 88%, transparent);
    backdrop-filter: blur(8px);
  }

  .segmented {
    display: flex;
    gap: 0.125rem;
  }

  .segmented button,
  .icon-button {
    border: none;
    background: none;
    color: var(--text-secondary);
    border-radius: 0.3125rem;
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }

  .segmented button {
    padding: 0.25rem 0.625rem;
  }

  .icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
  }

  .segmented button:hover,
  .icon-button:hover {
    background: var(--surface-hover);
    color: var(--text);
  }

  .segmented button.active,
  .icon-button.active {
    background: var(--accent-wash-2);
    color: var(--text);
  }
</style>
