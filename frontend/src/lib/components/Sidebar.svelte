<script lang="ts">
  import {tick} from 'svelte';
  import {t} from 'svelte-i18n';
  import {
    ChevronsDownUp,
    ChevronsUpDown,
    FolderOpen,
    FolderSearch,
    Pencil,
    Printer,
    RefreshCw,
    Search,
    Trash2,
    X,
  } from 'lucide-svelte';
  import {invoke} from '@tauri-apps/api/core';
  import {tooltip} from '$lib/actions/tooltip';
  import {contextMenuStore} from '$lib/stores/ContextMenuStore';
  import {
    expanded,
    filterText,
    library,
    openFolders,
    visibleTree,
    refreshFolder,
    renameItem,
    rows,
    scanError,
    scanStatus,
    select,
    selectedPath,
    setExpanded,
    setSubtreeExpanded,
    toggleExpanded,
    trashItem,
  } from '$lib/stores/LibraryStore';
  import type {LibraryNode, LibraryRow as Row} from '$lib/types/library';
  import type {MessageValues} from '$lib/utils/messageSegments';
  import ConfirmModal from './ConfirmModal.svelte';
  import LibraryRow from './LibraryRow.svelte';

  export let onChooseFolder: () => void;

  let tree: HTMLDivElement | undefined;
  let filterInput: HTMLInputElement | undefined;
  let renamingPath: string | null = null;
  let pendingTrash: LibraryNode | null = null;
  let failure: {title: string; message: string; values: MessageValues} | null =
    null;

  function failureMessage(error: unknown): string {
    switch (String(error)) {
      case 'exists':
        return 'An item named “{name}” already exists in this folder.';
      case 'invalid-name':
        return 'Names can’t be empty or contain “/” or “:”.';
      case 'missing':
        return '“{name}” no longer exists.';
      case 'bambu-missing':
        return 'Bambu Studio isn’t installed.';
      default:
        return 'macOS reported: {reason}';
    }
  }

  function startRename(row: Row | undefined) {
    if (!row || row.depth === 0) return;
    select(row.node.path);
    renamingPath = row.node.path;
  }

  async function commitRename(node: LibraryNode, name: string) {
    try {
      const target = await renameItem(node.path, name);
      renamingPath = null;
      await tick();
      tree?.focus();
      void selectAndShow(target);
      return true;
    } catch (error) {
      renamingPath = null;
      failure = {
        title: 'Couldn’t rename “{name}”',
        message: failureMessage(error),
        values: {name: name.trim(), reason: String(error)},
      };
      return true;
    }
  }

  function cancelRename() {
    renamingPath = null;
    tree?.focus();
  }

  function askToTrash(row: Row | undefined) {
    if (!row || row.depth === 0) return;
    select(row.node.path);
    pendingTrash = row.node;
  }

  async function confirmTrash() {
    const node = pendingTrash;
    pendingTrash = null;
    if (!node) return;
    try {
      await trashItem(node.path);
      tree?.focus();
    } catch (error) {
      failure = {
        title: 'Couldn’t move “{name}” to the Trash',
        message: failureMessage(error),
        values: {name: node.name, reason: String(error)},
      };
    }
  }

  async function openInBambuStudio(node: LibraryNode) {
    try {
      await invoke('open_in_bambu_studio', {path: node.path});
    } catch (error) {
      failure = {
        title: 'Couldn’t open “{name}” in Bambu Studio',
        message: failureMessage(error),
        values: {name: node.name, reason: String(error)},
      };
    }
  }

  function dismissFailure() {
    failure = null;
    tree?.focus();
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.metaKey && event.key.toLowerCase() === 'f' && $library) {
      event.preventDefault();
      filterInput?.focus();
      filterInput?.select();
    }
  }

  function onFilterKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      filterText.set('');
      tree?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      tree?.focus();
      onKeydown(event);
    }
  }

  async function selectAndShow(path: string) {
    select(path);
    await tick();
    const element = tree?.querySelector<HTMLElement>(
      `[data-path="${CSS.escape(path)}"]`
    );
    element?.scrollIntoView?.({block: 'nearest'});
  }

  function toggle(path: string, recursive: boolean) {
    const node = $rows.find((row) => row.node.path === path)?.node;
    if (!node) return;
    if ($filterText.trim()) filterText.set('');
    if (recursive) setSubtreeExpanded(node, !$expanded.has(path));
    else toggleExpanded(path);
  }

  function onKeydown(event: KeyboardEvent) {
    const index = $rows.findIndex((row) => row.node.path === $selectedPath);
    const current = $rows[index];
    const move = (row: Row | undefined) => {
      if (!row) return;
      event.preventDefault();
      void selectAndShow(row.node.path);
    };
    switch (event.key) {
      case 'ArrowDown':
        move(index < 0 ? $rows[0] : $rows[index + 1]);
        break;
      case 'ArrowUp':
        move(index < 0 ? $rows[0] : $rows[Math.max(0, index - 1)]);
        break;
      case 'Home':
        move($rows[0]);
        break;
      case 'End':
        move($rows[$rows.length - 1]);
        break;
      case 'ArrowRight':
        if (!current?.node.isDir) break;
        event.preventDefault();
        if (!$openFolders.has(current.node.path))
          setExpanded(current.node.path, true);
        else move($rows[index + 1]);
        break;
      case 'ArrowLeft':
        if (!current) break;
        event.preventDefault();
        if (current.node.isDir && $openFolders.has(current.node.path))
          setExpanded(current.node.path, false);
        else if (current.parent) void selectAndShow(current.parent);
        break;
      case 'Enter':
        if (current && current.depth > 0) {
          event.preventDefault();
          startRename(current);
        } else if (current?.node.isDir) {
          event.preventDefault();
          toggleExpanded(current.node.path);
        }
        break;
      case 'Backspace':
      case 'Delete':
        if (event.metaKey && current && current.depth > 0) {
          event.preventDefault();
          askToTrash(current);
        }
        break;
    }
  }

  function showRowMenu(event: MouseEvent, row: Row) {
    select(row.node.path);
    const reveal = {
      label: $t('Reveal in Finder'),
      icon: FolderSearch,
      onClick: () => void invoke('reveal_path', {path: row.node.path}),
    };
    const changes =
      row.depth > 0
        ? [
            {type: 'divider' as const},
            {
              label: $t('Rename'),
              icon: Pencil,
              onClick: () => startRename(row),
            },
            {
              label: $t('Move to Trash'),
              icon: Trash2,
              variant: 'danger' as const,
              onClick: () => askToTrash(row),
            },
          ]
        : [];
    const folderItems = row.node.isDir
      ? [
          {type: 'divider' as const},
          {
            label: $t('Expand all'),
            icon: ChevronsUpDown,
            onClick: () => setSubtreeExpanded(row.node, true),
          },
          {
            label: $t('Collapse all'),
            icon: ChevronsDownUp,
            onClick: () => setSubtreeExpanded(row.node, false),
          },
        ]
      : [];
    const openers = row.node.isDir
      ? []
      : [
          {
            label: $t('Open in Bambu Studio'),
            icon: Printer,
            onClick: () => void openInBambuStudio(row.node),
          },
        ];
    const items = [...openers, reveal, ...changes, ...folderItems];
    contextMenuStore.show(event.clientX, event.clientY, items);
  }
</script>

<svelte:window on:keydown={onWindowKeydown} />

<aside class="sidebar" data-testid="sidebar">
  <div class="header">
    <span class="section-title">{$t('Library')}</span>
    <span class="spacer"></span>
    <button
      type="button"
      class="icon-button"
      on:click={onChooseFolder}
      title=""
      use:tooltip={$t('Choose a folder of 3MF files')}
      aria-label={$t('Open Folder…')}
      data-testid="choose-folder"
    >
      <FolderOpen size={15} />
    </button>
    <button
      type="button"
      class="icon-button"
      disabled={!$library}
      on:click={() => void refreshFolder()}
      title=""
      use:tooltip={$t('Scan the folder again')}
      aria-label={$t('Refresh')}
      data-testid="refresh-folder"
    >
      <RefreshCw size={15} />
    </button>
  </div>

  {#if $scanStatus === 'scanning'}
    <p class="status" data-testid="scanning">{$t('Scanning…')}</p>
  {:else if $scanStatus === 'failed'}
    <div class="empty">
      <p class="error" role="alert">{$scanError}</p>
      <button
        type="button"
        class="modal-btn confirm"
        on:click={onChooseFolder}
        title=""
        use:tooltip={$t('Choose a folder of 3MF files')}
      >
        <FolderSearch size={14} />
        <span>{$t('Open Folder…')}</span>
      </button>
    </div>
  {:else if $library}
    <label class="filter">
      <Search size={14} />
      <input
        type="search"
        placeholder={$t('Filter files')}
        bind:value={$filterText}
        bind:this={filterInput}
        on:keydown={onFilterKeydown}
        title=""
        use:tooltip={$t('Show only files whose names contain this text (⌘F)')}
        data-testid="filter"
      />
      {#if $filterText}
        <button
          type="button"
          class="clear"
          on:click={() => filterText.set('')}
          title=""
          use:tooltip={$t('Clear the filter (Esc)')}
          aria-label={$t('Clear filter')}
        >
          <X size={13} />
        </button>
      {/if}
    </label>
    <div
      class="tree"
      role="tree"
      tabindex="0"
      aria-label={$t('Library')}
      bind:this={tree}
      on:keydown={onKeydown}
      data-testid="library-tree"
    >
      {#each $rows as row (row.node.path)}
        <LibraryRow
          {row}
          isExpanded={$openFolders.has(row.node.path)}
          isSelected={$selectedPath === row.node.path}
          onSelect={(path) => {
            select(path);
            tree?.focus();
          }}
          onToggle={toggle}
          onContextMenu={showRowMenu}
          isRenaming={renamingPath === row.node.path}
          onRename={(name) => commitRename(row.node, name)}
          onCancelRename={cancelRename}
        />
      {/each}
      {#if $library.fileCount === 0}
        <p class="status">{$t('No 3MF files in this folder.')}</p>
      {:else if $visibleTree?.fileCount === 0}
        <p class="status">{$t('No files match the filter.')}</p>
      {/if}
    </div>
  {:else}
    <div class="empty">
      <p>{$t('No folder chosen.')}</p>
      <button
        type="button"
        class="modal-btn confirm"
        on:click={onChooseFolder}
        title=""
        use:tooltip={$t('Choose a folder of 3MF files')}
      >
        <FolderSearch size={14} />
        <span>{$t('Open Folder…')}</span>
      </button>
    </div>
  {/if}
</aside>

<ConfirmModal
  visible={pendingTrash !== null}
  title="Move to Trash"
  message={pendingTrash?.isDir
    ? 'Move the folder <strong>{name}</strong> and everything in it to the Trash?'
    : 'Move <strong>{name}</strong> to the Trash?'}
  values={{name: pendingTrash?.name ?? ''}}
  confirmLabel="Move to Trash"
  cancelLabel="Cancel"
  confirmVariant="danger"
  onConfirm={() => void confirmTrash()}
  onCancel={() => (pendingTrash = null)}
/>

<ConfirmModal
  visible={failure !== null}
  title={failure?.title ?? ''}
  message={failure?.message ?? ''}
  values={failure?.values ?? {}}
  confirmLabel="OK"
  showCancel={false}
  onConfirm={dismissFailure}
  onCancel={dismissFailure}
/>

<style>
  .sidebar {
    width: 20rem;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--panel-background);
    border-right: 0.0625rem solid var(--border-subtle);
  }

  .header {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    height: 2.125rem;
    padding: 0 0.5rem 0 0.875rem;
    flex-shrink: 0;
  }

  .section-title {
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .spacer {
    flex: 1;
  }

  .icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.625rem;
    height: 1.625rem;
    padding: 0;
    border: none;
    border-radius: 0.3125rem;
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .icon-button:hover:not(:disabled) {
    background: var(--surface-hover);
    color: var(--text);
  }

  .icon-button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .filter {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    margin: 0 0.5rem 0.375rem;
    padding: 0 0.375rem 0 0.5rem;
    height: 1.75rem;
    border: 0.0625rem solid var(--border-subtle);
    border-radius: 0.375rem;
    background: var(--surface);
    color: var(--text-muted);
  }

  .filter:focus-within {
    border-color: var(--accent);
  }

  .filter input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text);
    font: inherit;
    font-size: 0.8125rem;
  }

  .filter input::-webkit-search-cancel-button {
    display: none;
  }

  .clear {
    display: inline-flex;
    padding: 0.125rem;
    border: none;
    border-radius: 0.25rem;
    background: none;
    color: inherit;
    cursor: pointer;
  }

  .clear:hover {
    background: var(--surface-hover);
    color: var(--text);
  }

  .tree {
    flex: 1;
    overflow: auto;
    padding-bottom: 0.75rem;
    outline: none;
  }

  .status {
    margin: 0;
    padding: 0.75rem 0.875rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 1.25rem 0.875rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .empty p {
    margin: 0;
  }

  .error {
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .empty button {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }
</style>
