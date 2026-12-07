<script lang="ts">
  import {t, locale} from 'svelte-i18n';
  import {ChevronRight, Folder, FolderOpen} from 'lucide-svelte';
  import {tooltip} from '$lib/actions/tooltip';
  import type {LibraryRow} from '$lib/types/library';
  import {formatSize} from '$lib/utils/format';
  import Thumbnail from './Thumbnail.svelte';
  import RenameField from './RenameField.svelte';

  export let row: LibraryRow;
  export let isExpanded: boolean;
  export let isSelected: boolean;
  export let onSelect: (path: string) => void;
  export let onToggle: (path: string, recursive: boolean) => void;
  export let onContextMenu: (event: MouseEvent, row: LibraryRow) => void;
  export let isRenaming = false;
  export let onRename: (name: string) => Promise<boolean> = async () => false;
  export let onCancelRename: () => void = () => {};

  $: node = row.node;
  $: indent = `${0.375 + row.depth * 0.875}rem`;
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
  class="row"
  class:file={!node.isDir}
  class:selected={isSelected}
  style:padding-left={indent}
  data-path={node.path}
  role="treeitem"
  aria-selected={isSelected}
  aria-expanded={node.isDir ? isExpanded : undefined}
  aria-level={row.depth + 1}
  tabindex="-1"
  on:click={() => onSelect(node.path)}
  on:dblclick={() => node.isDir && onToggle(node.path, false)}
  on:contextmenu|preventDefault={(event) => onContextMenu(event, row)}
>
  {#if node.isDir}
    <button
      type="button"
      class="chevron"
      class:open={isExpanded}
      tabindex="-1"
      on:click|stopPropagation={(event) => onToggle(node.path, event.altKey)}
      title=""
      use:tooltip={isExpanded
        ? $t('Collapse folder (←)')
        : $t('Expand folder (→)')}
    >
      <ChevronRight size={12} strokeWidth={2.5} />
    </button>
    <span class="folder-icon">
      {#if isExpanded}
        <FolderOpen size={15} />
      {:else}
        <Folder size={15} />
      {/if}
    </span>
    {#if isRenaming}
      <RenameField
        name={node.name}
        isDir
        onCommit={onRename}
        onCancel={onCancelRename}
      />
    {:else}
      <span class="name">{node.name}</span>
    {/if}
    <span
      class="count"
      title=""
      use:tooltip={$t('3MF files: {count}', {values: {count: node.fileCount}})}
      >{node.fileCount}</span
    >
  {:else}
    <span class="thumbnail-tile">
      <Thumbnail path={node.path} modified={node.modified} />
    </span>
    <span class="details">
      {#if isRenaming}
        <RenameField
          name={node.name}
          isDir={false}
          onCommit={onRename}
          onCancel={onCancelRename}
        />
      {:else}
        <span class="name">{node.name}</span>
      {/if}
      <span class="meta">{formatSize(node.size, $locale ?? 'en')}</span>
    </span>
  {/if}
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: 0.3125rem;
    height: 1.75rem;
    padding-right: 0.5rem;
    margin: 0 0.375rem;
    border-radius: 0.3125rem;
    font-size: 0.875rem;
    cursor: default;
    outline: none;
  }

  .row.file {
    height: 3.25rem;
    gap: 0.5rem;
  }

  .row:hover {
    background: var(--surface-hover);
  }

  .row.selected {
    background: var(--accent-wash-2);
  }

  :global(.tree:focus-within) .row.selected {
    background: var(--accent);
    color: var(--accent-contrast);
  }

  :global(.tree:focus-within) .row.selected .folder-icon,
  :global(.tree:focus-within) .row.selected .count,
  :global(.tree:focus-within) .row.selected .meta {
    color: var(--accent-contrast);
  }

  .chevron {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 0.875rem;
    height: 0.875rem;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    opacity: 0.6;
    transition: transform 0.12s;
  }

  .chevron.open {
    transform: rotate(90deg);
  }

  .folder-icon {
    flex-shrink: 0;
    display: inline-flex;
    color: var(--accent-readable);
  }

  .thumbnail-tile {
    flex-shrink: 0;
    display: inline-flex;
    width: 2.75rem;
    height: 2.75rem;
    margin-left: 1.1875rem;
    padding: 0.125rem;
    box-sizing: border-box;
    border-radius: 0.375rem;
    background: var(--surface-raised-2);
  }

  .details {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 0.125rem;
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta,
  .count {
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .count {
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
</style>
