<script lang="ts">
  import {contextMenuStore} from '$lib/stores/ContextMenuStore';
  import {tooltip} from '$lib/actions/tooltip';
  import {ChevronDown} from 'lucide-svelte';
  import {t} from 'svelte-i18n';

  type Option = {value: string | number; label: string; disabled?: boolean};
  type OptionEntry = Option | {header: string} | {divider: true};

  export let value: string | number | null | undefined;
  export let options: OptionEntry[];
  export let onChange: (value: string | number) => void;
  export let disabled = false;
  export let compact = false;
  export let muted = false;
  export let ariaLabel = '';
  export let tooltipText = '';
  export let testid = '';
  let className = '';
  export {className as class};

  let triggerEl: HTMLButtonElement;

  function isValueOption(o: OptionEntry): o is Option {
    return 'value' in o;
  }

  $: current = options.find(
    (o): o is Option => isValueOption(o) && o.value === value
  );

  function openMenu() {
    if (disabled || !triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    contextMenuStore.show(
      rect.left,
      rect.bottom + 4,
      options.map((o) => {
        if ('header' in o) return {type: 'header' as const, label: o.header};
        if ('divider' in o) return {type: 'divider' as const};
        return {
          label: o.label,
          checked: o.value === value,
          disabled: o.disabled,
          onClick: () => onChange(o.value),
        };
      }),
      {top: rect.top, bottom: rect.bottom}
    );
  }
</script>

<button
  type="button"
  bind:this={triggerEl}
  class="select-menu {className}"
  class:compact
  class:muted
  {disabled}
  aria-haspopup="menu"
  aria-label={ariaLabel}
  data-testid={testid || undefined}
  title=""
  use:tooltip={tooltipText}
  on:click|stopPropagation={openMenu}
  on:contextmenu
  on:keydown
>
  <span class="select-menu-value">{current ? $t(current.label) : ''}</span>
  <ChevronDown size="1em" class="select-menu-chevron" />
</button>

<style>
  .select-menu {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    width: 100%;
    box-sizing: border-box;
    background-color: var(--panel-background);
    color: var(--text);
    border: 0.0625rem solid var(--border);
    border-radius: var(--radius-control);
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
    font-family: var(--font-family, Outfit), sans-serif;
    cursor: pointer;
    text-align: left;
  }

  .select-menu.compact {
    padding: 0.25rem 0.5rem;
    font-size: 0.8rem;
    border-radius: var(--radius-control);
  }

  .select-menu:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .select-menu.muted .select-menu-value {
    color: var(--text-muted, var(--overlay-5));
    font-style: italic;
  }

  .select-menu:hover:not(:disabled) {
    border-color: var(--accent);
  }

  .select-menu-value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .select-menu :global(.select-menu-chevron) {
    flex-shrink: 0;
    opacity: 0.6;
  }
</style>
