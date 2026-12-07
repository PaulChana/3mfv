<script lang="ts">
  import {t} from 'svelte-i18n';
  import {LayoutGrid} from 'lucide-svelte';
  import {tooltip} from '$lib/actions/tooltip';
  import {selectPlate, selectedPlate} from '$lib/stores/ViewerStore';
  import type {ScenePlate} from '$lib/types/scene';
  import Thumbnail from './Thumbnail.svelte';

  export let plates: ScenePlate[];
  export let path: string;
  export let modified: number;

  function plateLabel(plate: ScenePlate): string {
    return $t('Plate {number}', {values: {number: plate.number}});
  }
</script>

<div class="plate-strip" role="tablist" aria-label={$t('Plates')}>
  {#each plates as plate (plate.number)}
    <button
      type="button"
      role="tab"
      class="plate"
      class:active={$selectedPlate === plate.number}
      aria-selected={$selectedPlate === plate.number}
      on:click={() => selectPlate(plate.number)}
      title=""
      use:tooltip={plate.name
        ? `${plateLabel(plate)} · ${plate.name}`
        : plateLabel(plate)}
    >
      <span class="plate-thumbnail">
        <Thumbnail {path} {modified} plate={plate.number} iconSize={14} />
      </span>
      <span class="number">{plate.number}</span>
      {#if plate.name}
        <span class="name">{plate.name}</span>
      {/if}
    </button>
  {/each}
  <button
    type="button"
    role="tab"
    class="plate all"
    class:active={$selectedPlate === 'all'}
    aria-selected={$selectedPlate === 'all'}
    on:click={() => selectPlate('all')}
    title=""
    use:tooltip={$t('Show every plate (A)')}
  >
    <LayoutGrid size={14} />
    <span class="name">{$t('All plates')}</span>
  </button>
</div>

<style>
  .plate-strip {
    display: flex;
    gap: 0.375rem;
    max-width: 100%;
    padding: 0.375rem;
    overflow-x: auto;
    border: 0.0625rem solid var(--border-subtle);
    border-radius: 0.625rem;
    background: color-mix(in srgb, var(--panel-background) 88%, transparent);
    backdrop-filter: blur(8px);
  }

  .plate {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    height: 2.75rem;
    padding: 0 0.625rem 0 0.25rem;
    border: 0.0625rem solid transparent;
    border-radius: 0.375rem;
    background: var(--surface-raised);
    color: var(--text-secondary);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }

  .plate:hover {
    background: var(--surface-hover);
    color: var(--text);
  }

  .plate.active {
    border-color: var(--accent);
    background: var(--accent-wash-2);
    color: var(--text);
  }

  .plate-thumbnail {
    display: inline-flex;
    width: 2.25rem;
    height: 2.25rem;
  }

  .number {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .name {
    max-width: 10rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
