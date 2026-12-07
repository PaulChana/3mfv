<script lang="ts">
  import {modalDialog} from '$lib/actions/modalDialog';
  import {tooltip} from '$lib/actions/tooltip';
  import {Settings2, Palette} from 'lucide-svelte';
  import {
    settingsVisible,
    settingsTab,
    hideSettings,
    type SettingsTab,
  } from '$lib/stores/SettingsModalStore';
  import {fade} from 'svelte/transition';
  import {
    accentPresets,
    changeAccent,
    changePalette,
    currentAccent,
    currentPalette,
    palettes,
  } from '$lib/theme';
  import {normaliseHex} from '$lib/colour';
  import type {PaletteId} from '$lib/types/theme';
  import {onMount} from 'svelte';
  import {
    selectedLanguage,
    languages,
    listLanguages,
  } from '$lib/stores/LanguageStore';
  import {t} from 'svelte-i18n';
  import SelectMenu from './SelectMenu.svelte';

  function handleLanguageChange(value: string) {
    selectedLanguage.set(value);
  }

  const paletteLabels: Record<PaletteId, string> = {
    'super-dark': 'Super dark',
    'dark': 'Dark',
    'light': 'Light',
    'super-light': 'Super light',
  };

  let customAccent = '';
  let customAccentInvalid = false;

  function selectPalette(id: PaletteId) {
    changePalette(id);
  }

  function selectAccent(value: string) {
    customAccent = '';
    customAccentInvalid = false;
    changeAccent(value);
  }

  function applyCustomAccent() {
    const hex = normaliseHex(customAccent);
    customAccentInvalid = hex === null;
    if (hex) changeAccent(hex);
  }

  function isAccentActive(accent: string, value: string): boolean {
    return accent.toLowerCase() === value.toLowerCase();
  }

  async function loadLanguages() {
    const langs = await listLanguages();
    languages.set(langs);
  }

  onMount(async () => {
    await loadLanguages();
  });

  function handleEscape() {
    if ($settingsVisible) hideSettings();
  }

  $: tabs = [
    {
      id: 'general' as const,
      label: $t('General'),
      tooltip: $t('Language'),
      icon: Settings2,
    },
    {
      id: 'theme' as const,
      label: $t('Theme'),
      tooltip: $t('Colours and accent'),
      icon: Palette,
    },
  ];

  $: activeTab = $settingsTab;

  let measured: HTMLElement | undefined;
  let panelHeight: string | undefined;

  function availableHeight(): number {
    return Math.max(200, window.innerHeight * 0.85 - 120);
  }

  function remeasure() {
    if (measured === undefined) {
      return;
    }
    const wanted = measured.offsetHeight + 32;
    panelHeight = `${Math.min(wanted, availableHeight())}px`;
  }

  function selectTab(id: SettingsTab) {
    settingsTab.set(id);
    queueMicrotask(remeasure);
  }

  function watchMeasuredSize(node: HTMLElement) {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const watcher = new ResizeObserver(remeasure);
    watcher.observe(node);
    return {destroy: () => watcher.disconnect()};
  }
</script>

{#if $settingsVisible}
  <div class="overlay">
    <div
      class="settings-modal"
      transition:fade={{duration: 200}}
      aria-label={$t('Settings')}
      use:modalDialog={{onEscape: handleEscape}}
    >
      <div class="header">
        {$t('Settings')}
        <button
          class="close"
          on:click={hideSettings}
          title=""
          use:tooltip={$t('Close')}>✕</button
        >
      </div>

      <div class="content">
        <div class="content">
          <nav class="tab-rail" aria-label={$t('Settings sections')}>
            {#each tabs as tab (tab.id)}
              <button
                type="button"
                class="tab"
                class:selected={activeTab === tab.id}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                on:click={() => selectTab(tab.id)}
                title=""
                use:tooltip={tab.tooltip}
              >
                <svelte:component this={tab.icon} size={18} />
                <span>{tab.label}</span>
              </button>
            {/each}
          </nav>

          <div class="tab-panel" style:height={panelHeight}>
            <div class="tab-measure" bind:this={measured} use:watchMeasuredSize>
              {#if activeTab === 'general'}
                <div class="settings-row">
                  <label for="language-select">{$t('Language')}</label>
                  <div class="select-wrap">
                    <SelectMenu
                      value={$selectedLanguage}
                      options={($languages ?? []).map((lang) => ({
                        value: lang.code,
                        label: lang.label,
                      }))}
                      onChange={(v) => handleLanguageChange(String(v))}
                      ariaLabel={$t('Language')}
                      tooltipText={$t('Select language')}
                      testid="language-select"
                    />
                  </div>
                </div>
              {:else}
                <div class="settings-row settings-row-stacked">
                  <span class="settings-label">{$t('Palette')}</span>
                  <div class="palette-row">
                    {#each palettes as palette (palette.id)}
                      <button
                        class="palette-swatch"
                        class:active={$currentPalette === palette.id}
                        style="--swatch-bg: {palette.background}; --swatch-panel: {palette.panel}; --swatch-border: {palette.border}; --swatch-text: {palette.text}"
                        on:click={() => selectPalette(palette.id)}
                        title=""
                        use:tooltip={$t(paletteLabels[palette.id])}
                        aria-label={$t(paletteLabels[palette.id])}
                        aria-pressed={$currentPalette === palette.id}
                      >
                        <span class="palette-preview" aria-hidden="true">
                          <span class="palette-side">
                            <span class="palette-line"></span>
                            <span class="palette-line short"></span>
                            <span class="palette-line"></span>
                          </span>
                          <span class="palette-body">
                            <span class="palette-line"></span>
                            <span class="palette-line short"></span>
                            <span class="palette-line accent"></span>
                            <span class="palette-foot"></span>
                          </span>
                        </span>
                        <span class="palette-name"
                          >{$t(paletteLabels[palette.id])}</span
                        >
                      </button>
                    {/each}
                  </div>
                </div>

                <div class="settings-row settings-row-stacked">
                  <span class="settings-label">{$t('Accent colour')}</span>
                  <div class="accent-field">
                    <div class="accent-grid">
                      {#each accentPresets as preset (preset.value)}
                        <button
                          class="accent-swatch"
                          class:active={isAccentActive(
                            $currentAccent,
                            preset.value
                          )}
                          style="--swatch: {preset.value}"
                          on:click={() => selectAccent(preset.value)}
                          title=""
                          use:tooltip={$t(preset.key)}
                          aria-label={$t(preset.key)}
                          aria-pressed={isAccentActive(
                            $currentAccent,
                            preset.value
                          )}
                        ></button>
                      {/each}
                    </div>
                    <div class="accent-custom">
                      <label class="accent-custom-label" for="custom-accent"
                        >{$t('Custom')}</label
                      >
                      <input
                        id="custom-accent"
                        class="accent-custom-input"
                        class:invalid={customAccentInvalid}
                        type="text"
                        placeholder="#94c7b6"
                        bind:value={customAccent}
                        on:input={() => (customAccentInvalid = false)}
                        on:change={applyCustomAccent}
                        on:keydown={(e) =>
                          e.key === 'Enter' && applyCustomAccent()}
                        title=""
                        use:tooltip={$t(
                          'Enter a custom accent colour as a hex value'
                        )}
                      />
                      <span
                        class="accent-current"
                        style="--swatch: {$currentAccent}"
                        title=""
                        use:tooltip={$t('Current accent colour')}
                      ></span>
                    </div>
                  </div>
                </div>
              {/if}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
  }

  .settings-modal {
    background: var(--panel-background);
    color: var(--text);
    border: 0.0625rem solid var(--border);
    border-radius: 0.75rem;
    display: flex;
    flex-direction: column;
    position: relative;
    box-shadow: 0 0 1.875rem rgba(0, 0, 0, 0.3);
    overflow: hidden;
    width: auto;
    min-width: 44rem;
    max-width: 90vw;
    max-height: 85vh;
  }

  .header {
    font-size: 1.75em;
    height: 2em;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--panel-background);
    padding: 0 0.75rem;
    border-bottom: 0.0625rem solid var(--border);
    flex-shrink: 0;
  }

  .close {
    background: none;
    border: none;
    font-size: 1.125rem;
    color: var(--text);
    cursor: pointer;
  }

  .content {
    display: flex;
    align-items: stretch;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  .tab-rail {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    padding: 1rem 0.5rem;
    border-right: 0.0625rem solid var(--border);
    flex: 0 0 auto;
    min-width: 9rem;
  }

  .tab {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.5rem 0.75rem;
    border: none;
    border-radius: var(--radius-control);
    background: none;
    color: var(--text-muted);
    font: inherit;
    text-align: left;
    cursor: pointer;
    white-space: nowrap;
  }

  .tab:hover {
    background: var(--surface-hover);
    color: var(--text);
  }

  .tab.selected {
    background: var(--accent-overlay-2);
    color: var(--accent);
  }

  .tab:focus-visible {
    outline: 0.125rem solid var(--accent);
    outline-offset: -0.125rem;
  }

  .tab-panel {
    flex: 1;
    min-width: 0;
    padding: 1rem;
    overflow-y: auto;
    transition: height 260ms cubic-bezier(0.22, 0.61, 0.36, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .tab-panel {
      transition: none;
    }
  }

  .settings-row.settings-row-stacked {
    grid-template-columns: 1fr;
    align-items: start;
    row-gap: 0.625rem;
  }

  .settings-row.settings-row-stacked .settings-label {
    justify-self: start;
    justify-content: flex-start;
    text-align: left;
    font-weight: 600;
  }

  .palette-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.75rem;
  }

  .palette-swatch {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    font: inherit;
    font-size: 0.75rem;
    color: var(--text-muted);
    text-align: center;
  }

  .palette-swatch.active {
    color: var(--text);
  }

  .palette-preview {
    display: flex;
    height: 5rem;
    border-radius: 0.375rem;
    overflow: hidden;
    background: var(--swatch-bg);
    box-shadow: inset 0 0 0 0.0625rem var(--swatch-border);
    transition: box-shadow 0.12s ease;
  }

  .palette-swatch:hover .palette-preview {
    box-shadow:
      inset 0 0 0 0.0625rem var(--swatch-border),
      0 0 0 0.125rem var(--surface-active);
  }

  .palette-swatch.active .palette-preview {
    box-shadow:
      inset 0 0 0 0.0625rem var(--swatch-border),
      0 0 0 0.125rem var(--accent);
  }

  .palette-side {
    width: 28%;
    background: var(--swatch-panel);
    border-right: 0.0625rem solid var(--swatch-border);
    display: flex;
    flex-direction: column;
    gap: 0.1875rem;
    padding: 0.3125rem 0.25rem;
  }

  .palette-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.1875rem;
    padding: 0.3125rem 0.3125rem 0;
  }

  .palette-line {
    height: 0.1875rem;
    border-radius: 0.09375rem;
    background: var(--swatch-text);
    opacity: 0.55;
  }

  .palette-side .palette-line {
    opacity: 0.35;
  }

  .palette-line.short {
    width: 55%;
  }

  .palette-line.accent {
    width: 72%;
    background: var(--accent);
    opacity: 1;
  }

  .palette-foot {
    margin-top: auto;
    margin-inline: -0.3125rem;
    height: 0.5rem;
    background: var(--accent);
  }

  .accent-field {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    background: var(--surface-raised);
    border: 0.0625rem solid var(--border);
    border-radius: 0.5rem;
    padding: 1rem;
  }

  .accent-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(2rem, 1fr));
    gap: 0.75rem;
    justify-items: center;
    justify-items: center;
  }

  .accent-swatch {
    width: 1.75rem;
    height: 1.75rem;
    border: none;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: inset 0 0 0 0.0625rem var(--overlay-4);
    cursor: pointer;
    padding: 0;
    transition: box-shadow 0.12s ease;
  }

  .accent-swatch:hover {
    box-shadow:
      inset 0 0 0 0.0625rem var(--overlay-4),
      0 0 0 0.125rem var(--surface-active);
  }

  .accent-swatch.active {
    box-shadow:
      0 0 0 0.125rem var(--surface-raised),
      0 0 0 0.21875rem var(--swatch);
  }

  .accent-custom {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    border-top: 0.0625rem solid var(--surface-line);
    padding-top: 1rem;
  }

  .accent-custom-label {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .accent-custom-input {
    flex: 1;
    min-width: 0;
    background: var(--background);
    border: 0.0625rem solid var(--border);
    border-radius: 0.375rem;
    padding: 0.375rem 0.5rem;
    color: var(--text);
    font-size: 0.8125rem;
    font-family: var(--font-family, Outfit), sans-serif;
  }

  .accent-custom-input:focus {
    outline: none;
    border-color: var(--accent);
  }

  .accent-custom-input.invalid {
    border-color: var(--error);
  }

  .accent-current {
    width: 1.75rem;
    height: 1.75rem;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: inset 0 0 0 0.0625rem var(--overlay-4);
  }

  .settings-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 1.25rem;
    align-items: center;
    margin-bottom: 1rem;
  }

  .settings-row label {
    text-align: right;
    white-space: nowrap;
    color: var(--text);
    font-size: 0.875rem;
    line-height: 1;
    padding-top: 0.5rem;
    padding-bottom: 0.5rem;
  }

  .select-wrap {
    width: 14rem;
    justify-self: start;
  }

  .settings-label {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    text-align: right;
    white-space: nowrap;
    color: var(--text);
    font-size: 0.875rem;
    line-height: 1;
    padding-top: 0.5rem;
    padding-bottom: 0.5rem;
  }
</style>
