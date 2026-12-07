<script lang="ts">
  import {contextMenuStore} from '$lib/stores/ContextMenuStore';
  import type {ContextMenuItem} from '$lib/stores/ContextMenuStore';
  import {scale} from 'svelte/transition';
  import {tick} from 'svelte';
  import {t} from 'svelte-i18n';
  import {Check, ChevronRight} from 'lucide-svelte';

  let menuEl: HTMLDivElement;
  let adjustedX = 0;
  let adjustedY = 0;

  let openSubmenuIndex: number | null = null;
  let submenuEl: HTMLDivElement | null = null;
  let submenuAnchorRect: DOMRect | null = null;
  let submenuX = 0;
  let submenuY = 0;

  $: if ($contextMenuStore.visible) {
    adjustedX = $contextMenuStore.x;
    adjustedY = $contextMenuStore.y;
    openSubmenuIndex = null;
    tick().then(() => {
      if (!menuEl) return;
      const rect = menuEl.getBoundingClientRect();
      if (rect.bottom > window.innerHeight) {
        const anchor = $contextMenuStore.anchor;
        if (anchor && anchor.top - rect.height - 4 >= 4) {
          // eslint-disable-next-line svelte/infinite-reactive-loop
          adjustedY = anchor.top - rect.height - 4;
        } else {
          // eslint-disable-next-line svelte/infinite-reactive-loop
          adjustedY = Math.max(4, window.innerHeight - rect.height - 4);
        }
      }
      if (rect.right > window.innerWidth) {
        // eslint-disable-next-line svelte/infinite-reactive-loop
        adjustedX = Math.max(4, window.innerWidth - rect.width - 4);
      }
    });
  } else {
    openSubmenuIndex = null;
  }

  $: if (submenuEl && submenuAnchorRect) {
    tick().then(() => positionSubmenu());
  }

  function positionSubmenu() {
    if (!submenuEl || !submenuAnchorRect) return;
    const rect = submenuEl.getBoundingClientRect();
    const anchor = submenuAnchorRect;
    let x = anchor.right;
    let y = anchor.top;
    if (x + rect.width > window.innerWidth) {
      x = anchor.left - rect.width;
    }
    if (y + rect.height > window.innerHeight) {
      y = window.innerHeight - rect.height - 4;
    }
    submenuX = x;
    submenuY = y;
  }

  function handleItemEnter(
    event: MouseEvent | FocusEvent,
    index: number,
    item: ContextMenuItem
  ) {
    if (item.type === 'divider' || item.type === 'header') {
      openSubmenuIndex = null;
      return;
    }
    if (item.children && item.children.length > 0 && !item.disabled) {
      const target = event.currentTarget as HTMLElement;
      submenuAnchorRect = target.getBoundingClientRect();
      openSubmenuIndex = index;
    } else {
      openSubmenuIndex = null;
    }
  }

  function handleItemClick(item: ContextMenuItem) {
    if (item.type === 'divider' || item.type === 'header') return;
    if (item.disabled) return;
    if (item.children && item.children.length > 0) {
      return;
    }
    if (item.onClick) item.onClick();
    contextMenuStore.hide();
  }

  function handleSubmenuItemClick(item: ContextMenuItem) {
    if (item.type === 'divider' || item.type === 'header') return;
    if (item.disabled) return;
    if (item.onClick) item.onClick();
    contextMenuStore.hide();
  }

  function isDivider(item: ContextMenuItem): item is {type: 'divider'} {
    return item.type === 'divider';
  }

  function isHeader(
    item: ContextMenuItem
  ): item is {type: 'header'; label: string} {
    return item.type === 'header';
  }

  function hasChildren(item: ContextMenuItem): boolean {
    if (isDivider(item) || isHeader(item)) return false;
    return item.children !== undefined && item.children.length > 0;
  }

  $: anyItemHasChildren = $contextMenuStore.items.some(hasChildren);
</script>

<svelte:window
  on:keydown={(e) => {
    if (e.key === 'Escape' && $contextMenuStore.visible) {
      e.preventDefault();
      contextMenuStore.hide();
    }
  }}
  on:click|stopPropagation={() => {
    if ($contextMenuStore.visible) {
      contextMenuStore.hide();
    }
  }}
/>

{#if $contextMenuStore.visible}
  <div
    class="context-menu"
    bind:this={menuEl}
    style="left: {adjustedX}px; top: {adjustedY}px;"
    transition:scale={{duration: 100, start: 0.95}}
    on:click|stopPropagation
    on:keydown|stopPropagation
    role="menu"
    tabindex="-1"
  >
    {#each $contextMenuStore.items as item, index (index)}
      {#if isDivider(item)}
        <div class="context-menu-divider"></div>
      {:else if isHeader(item)}
        <div class="context-menu-header">{$t(item.label)}</div>
      {:else}
        <button
          type="button"
          class="context-menu-item"
          class:danger={item.variant === 'danger'}
          class:disabled={item.disabled}
          class:has-children={item.children && item.children.length > 0}
          class:submenu-open={openSubmenuIndex === index}
          disabled={item.disabled}
          data-testid={item.children && item.children.length > 0
            ? 'context-menu-submenu-parent'
            : undefined}
          on:mouseenter={(e) => handleItemEnter(e, index, item)}
          on:focus={(e) => handleItemEnter(e, index, item)}
          on:click|stopPropagation={() => handleItemClick(item)}
        >
          {#if item.checked !== undefined}
            <span class="context-menu-check">
              {#if item.checked}
                <Check size="1em" />
              {/if}
            </span>
          {/if}
          {#if item.icon}
            <svelte:component this={item.icon} size="1.25em" />
          {/if}
          <span class="context-menu-label">{$t(item.label)}</span>
          {#if anyItemHasChildren}
            <span class="context-menu-chevron" class:empty={!hasChildren(item)}>
              <ChevronRight size="1em" />
            </span>
          {/if}
        </button>
      {/if}
    {/each}
  </div>

  {#if openSubmenuIndex !== null}
    {@const parent = $contextMenuStore.items[openSubmenuIndex]}
    {#if parent && !isDivider(parent) && !isHeader(parent) && parent.children}
      <div
        class="context-menu context-submenu"
        data-testid="context-menu-submenu"
        bind:this={submenuEl}
        style="left: {submenuX}px; top: {submenuY}px;"
        role="menu"
        tabindex="-1"
        on:mouseenter={() => (openSubmenuIndex = openSubmenuIndex)}
        on:click|stopPropagation
        on:keydown|stopPropagation
      >
        {#each parent.children as child, childIndex (childIndex)}
          {#if isDivider(child)}
            <div class="context-menu-divider"></div>
          {:else if isHeader(child)}
            <div class="context-menu-header">{$t(child.label)}</div>
          {:else}
            <button
              type="button"
              class="context-menu-item"
              class:danger={child.variant === 'danger'}
              class:disabled={child.disabled}
              disabled={child.disabled}
              on:click|stopPropagation={() => handleSubmenuItemClick(child)}
            >
              {#if child.checked !== undefined}
                <span class="context-menu-check">
                  {#if child.checked}
                    <Check size="1em" />
                  {/if}
                </span>
              {/if}
              {#if child.icon}
                <svelte:component this={child.icon} size="1.25em" />
              {/if}
              <span class="context-menu-label">{$t(child.label)}</span>
            </button>
          {/if}
        {/each}
      </div>
    {/if}
  {/if}
{/if}

<style>
  .context-menu {
    position: fixed;
    background: var(--panel-background);
    border: 0.0625rem solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 0.25rem 1rem rgba(0, 0, 0, 0.4);
    padding: 0.25rem;
    z-index: 50000;
    min-width: 9.375rem;
    max-height: calc(100vh - 1rem);
    overflow-y: auto;
    overflow-x: hidden;
  }

  .context-menu-item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.625rem 0.875rem;
    border: none;
    background: transparent;
    color: var(--text);
    cursor: pointer;
    font-size: 0.9rem;
    text-align: left;
    border-radius: var(--radius-control);
    transition: background-color 0.1s ease;
  }

  .context-menu-item:hover:not(:disabled),
  .context-menu-item.submenu-open {
    background-color: var(--overlay-1);
  }

  .context-menu-item.disabled {
    opacity: 0.4;
    cursor: default;
  }

  .context-menu-item.danger:hover {
    color: var(--error);
  }

  .context-menu-label {
    flex: 1;
  }

  .context-menu-chevron {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    opacity: 0.6;
    flex-shrink: 0;
  }

  .context-menu-chevron.empty {
    visibility: hidden;
  }

  .context-menu-check {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.25em;
    flex-shrink: 0;
  }

  .context-menu-divider {
    height: 0.0625rem;
    background: var(--border);
    margin: 0.25rem 0.5rem;
  }

  .context-menu-header {
    padding: 0.375rem 0.875rem 0.25rem;
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text);
    opacity: 0.85;
  }

  .context-submenu {
    z-index: 50001;
  }
</style>
