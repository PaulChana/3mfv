<script lang="ts">
  import {modalDialog} from '$lib/actions/modalDialog';
  import {tooltip} from '$lib/actions/tooltip';
  import {aboutVisible, hideAbout} from '$lib/stores/AboutModalStore';
  import {fade} from 'svelte/transition';
  import {t} from 'svelte-i18n';
  import {invoke} from '@tauri-apps/api/core';
  import {
    licenses,
    requiredNotices,
    type LicenseEntry,
  } from '$lib/generated/licenses';
  import {ChevronDown, ChevronRight, ExternalLink} from 'lucide-svelte';
  import ProductName from './ProductName.svelte';

  const websiteLabel = 'escapement-audio.co.uk';

  let showLicenses = false;
  let expandedItems: Set<string> = new Set();

  const licenseUrls: Record<string, string> = {
    'MIT': 'https://opensource.org/licenses/MIT',
    'MIT-0': 'https://opensource.org/licenses/MIT-0',
    'Apache-2.0': 'https://opensource.org/licenses/Apache-2.0',
    'BSD-3-Clause': 'https://opensource.org/licenses/BSD-3-Clause',
    'ISC': 'https://opensource.org/licenses/ISC',
    'BSL-1.0': 'https://opensource.org/licenses/BSL-1.0',
    'Zlib': 'https://opensource.org/licenses/Zlib',
    'BSD-2-Clause': 'https://opensource.org/licenses/BSD-2-Clause',
    'MPL-2.0': 'https://opensource.org/licenses/MPL-2.0',
    'Unicode-3.0': 'https://opensource.org/license/unicode-license-v3',
    'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  };

  function toggleItem(key: string) {
    if (expandedItems.has(key)) {
      expandedItems.delete(key);
    } else {
      expandedItems.add(key);
    }
    expandedItems = expandedItems;
  }

  function handleClose() {
    showLicenses = false;
    expandedItems = new Set();
    hideAbout();
  }

  function getLicenseUrl(license: string): string | null {
    return licenseUrls[license] ?? null;
  }

  function licenseOptions(license: string): string[] {
    const options = license
      .split(/\s*(?:\/|\bOR\b)\s*/)
      .filter((option) => option.length > 0);
    return [...new Set(options)].sort((a, b) =>
      a.localeCompare(b, undefined, {sensitivity: 'base'})
    );
  }

  type KeyedLicenseEntry = LicenseEntry & {key: string};

  function openExternal(url: string) {
    void invoke('open_external_url', {url}).catch(() => {});
  }

  function openWebsite() {
    void invoke('open_website').catch(() => {});
  }

  function openAllLicenseTexts() {
    void invoke('open_third_party_notices').catch(() => {});
  }

  const groupedLicenses = (() => {
    const groups: {category: string; entries: KeyedLicenseEntry[]}[] = [];
    let currentCategory = '';
    let currentEntries: KeyedLicenseEntry[] = [];
    for (const entry of licenses) {
      if (entry.category !== currentCategory) {
        if (currentEntries.length > 0) {
          groups.push({category: currentCategory, entries: currentEntries});
        }
        currentCategory = entry.category;
        currentEntries = [];
      }
      currentEntries.push({
        ...entry,
        key: `${entry.category}-${entry.name}-${entry.version}`,
      });
    }
    if (currentEntries.length > 0) {
      groups.push({category: currentCategory, entries: currentEntries});
    }
    return groups;
  })();

  function handleEscape() {
    if ($aboutVisible) handleClose();
  }
</script>

{#if $aboutVisible}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="overlay" on:click|self={handleClose}>
    <div
      class="about-modal"
      transition:fade={{duration: 200}}
      aria-label={$t('About 3mfv')}
      use:modalDialog={{onEscape: handleEscape}}
    >
      <div class="header">
        {#if showLicenses}
          <button
            class="back-button"
            on:click={() => (showLicenses = false)}
            title=""
            use:tooltip={$t('Back')}
          >
            ←
          </button>
          {$t('Open source licences')}
        {:else}
          {$t('About 3mfv')}
        {/if}
        <button
          class="close"
          on:click={handleClose}
          title=""
          use:tooltip={$t('Close')}>✕</button
        >
      </div>

      {#if showLicenses}
        <div class="license-content">
          {#if requiredNotices.length > 0}
            <div class="license-category">
              <span class="category-title">{$t('Required notices')}</span>
            </div>
          {/if}
          {#each requiredNotices as notice (notice.id)}
            {@const key = `notice-${notice.id}`}
            {@const expanded = expandedItems.has(key)}
            <button
              class="license-item"
              class:expanded
              on:click={() => toggleItem(key)}
              title=""
              use:tooltip={$t('Show or hide this notice')}
            >
              <span class="license-chevron">
                {#if expanded}
                  <ChevronDown size={14} />
                {:else}
                  <ChevronRight size={14} />
                {/if}
              </span>
              <span class="license-name">{notice.title}</span>
            </button>
            {#if expanded}
              <div class="license-details" transition:fade={{duration: 100}}>
                <p class="notice-summary">{notice.summary}</p>
                {#if notice.text}
                  <pre class="notice-text">{notice.text}</pre>
                {/if}
              </div>
            {/if}
          {/each}
          {#each groupedLicenses as group, groupIdx (groupIdx)}
            <div class="license-category">
              <span class="category-title">{group.category}</span>
            </div>
            {#each group.entries as entry (entry.key)}
              {@const expanded = expandedItems.has(entry.key)}
              <button
                class="license-item"
                class:expanded
                on:click={() => toggleItem(entry.key)}
                title=""
                use:tooltip={$t('Show or hide the details')}
              >
                <span class="license-chevron">
                  {#if expanded}
                    <ChevronDown size={14} />
                  {:else}
                    <ChevronRight size={14} />
                  {/if}
                </span>
                <span class="license-name">
                  {entry.name}
                </span>
                {#each licenseOptions(entry.license) as option (option)}
                  <span class="license-badge">{option}</span>
                {/each}
              </button>
              {#if expanded}
                <div class="license-details" transition:fade={{duration: 100}}>
                  <div class="license-detail-row">
                    <span class="detail-label">{$t('Version')}</span>
                    <span class="detail-value">{entry.version}</span>
                  </div>
                  <div class="license-detail-row">
                    <span class="detail-label">{$t('Repository')}</span>
                    <!-- eslint-disable svelte/no-navigation-without-resolve -->
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="detail-link"
                      title=""
                      use:tooltip={entry.url}
                      on:click|preventDefault={() => openExternal(entry.url)}
                    >
                      {entry.url.replace('https://', '')}
                      <ExternalLink size={11} />
                    </a>
                    <!-- eslint-enable svelte/no-navigation-without-resolve -->
                  </div>
                  <div class="license-detail-row">
                    <span class="detail-label">{$t('Licence')}</span>
                    <span class="license-options">
                      {#each licenseOptions(entry.license) as option (option)}
                        {@const optionUrl = getLicenseUrl(option)}
                        {#if optionUrl}
                          <!-- eslint-disable svelte/no-navigation-without-resolve -->
                          <a
                            href={optionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="detail-link"
                            title=""
                            use:tooltip={optionUrl}
                            on:click|preventDefault={() =>
                              openExternal(optionUrl)}
                          >
                            {option}
                            <ExternalLink size={11} />
                          </a>
                          <!-- eslint-enable svelte/no-navigation-without-resolve -->
                        {:else}
                          <span class="detail-value">{option}</span>
                        {/if}
                      {/each}
                    </span>
                  </div>
                </div>
              {/if}
            {/each}
          {/each}
          <button
            class="all-texts-link"
            on:click={openAllLicenseTexts}
            title=""
            use:tooltip={$t(
              'Open the full text of every licence in a separate window'
            )}
          >
            {$t('View all licence texts')}
            <ExternalLink size={11} />
          </button>
        </div>
      {:else}
        <div class="content">
          <div class="icon-section">
            <img src="/app-icon.png" alt="3mfv" class="app-icon" />
          </div>

          <div class="details-section">
            <h2 class="app-name"><ProductName /></h2>
            <p class="app-company">Escapement Audio</p>

            <div class="info-group">
              <div class="info-row">
                <span class="info-label">{$t('Version')}</span>
                <span class="info-value">{__APP_VERSION__}</span>
              </div>
              <div class="info-row">
                <span class="info-label">{$t('Website')}</span>
                <button
                  type="button"
                  class="info-link"
                  on:click={openWebsite}
                  title=""
                  use:tooltip={$t('Open the Escapement Audio website')}
                >
                  {websiteLabel}
                  <ExternalLink size={11} />
                </button>
              </div>
            </div>
            <p class="copyright">© 2026 Escapement Audio</p>
          </div>
        </div>

        <button
          class="licenses-link"
          on:click={() => (showLicenses = true)}
          title=""
          use:tooltip={$t('View open source licences')}
        >
          {$t('Open source licence information')}
        </button>
      {/if}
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

  .about-modal {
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
    min-width: 28rem;
    max-width: 90%;
    max-height: 80vh;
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
    gap: 0.5rem;
  }

  .close {
    background: none;
    border: none;
    font-size: 1.125rem;
    color: var(--text);
    cursor: pointer;
    margin-left: auto;
  }

  .back-button {
    background: none;
    border: none;
    font-size: 1.25rem;
    color: var(--text);
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
  }

  .back-button:hover {
    color: var(--accent);
  }

  .content {
    padding: 1.5rem;
    display: flex;
    flex-direction: row;
    align-items: flex-start;
    gap: 1.5rem;
  }

  .icon-section {
    flex-shrink: 0;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    position: relative;
  }

  .app-icon {
    width: 6rem;
    height: 6rem;
    border-radius: 1rem;
    margin-top: -0.55rem;
  }

  .details-section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
  }

  .app-name {
    font-size: 1.5rem;
    font-weight: 600;
    letter-spacing: -0.005em;
    margin: 0;
    line-height: 1;
    white-space: nowrap;
  }

  .app-company {
    font-family: 'Momo Trust Display', 'Outfit', sans-serif;
    font-size: 1rem;
    font-weight: 400;
    color: var(--text-muted);
    opacity: 0.85;
    margin: 0.35rem 0 0;
    white-space: nowrap;
  }

  .info-group {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .info-row {
    display: flex;
    gap: 0.75rem;
    font-size: 0.875rem;
  }

  .info-label {
    width: 4rem;
    flex-shrink: 0;
    color: var(--text-muted);
  }

  .info-value {
    color: var(--text);
  }

  .info-link {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0;
    border: none;
    background: none;
    color: var(--accent-readable);
    font: inherit;
    cursor: pointer;
  }

  .info-link:hover {
    text-decoration: underline;
  }

  .copyright {
    margin: 0;
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .licenses-link {
    background: none;
    border: none;
    border-top: 0.0625rem solid var(--border);
    color: var(--accent);
    font-size: 0.875rem;
    padding: 0.75rem;
    cursor: pointer;
    text-align: center;
    width: 100%;
    font-family: inherit;
  }

  .licenses-link:hover {
    background: var(--overlay-1);
  }

  .license-content {
    overflow-y: auto;
    flex: 1;
    min-height: 0;
  }

  .notice-summary {
    margin: 0;
    font-size: 0.75rem;
    line-height: 1.5;
    color: var(--text);
    max-width: 36rem;
  }

  .notice-text {
    margin: 0.5rem 0 0;
    max-width: 36rem;
    max-height: 16rem;
    overflow-y: auto;
    white-space: pre-wrap;
    font-family: ui-monospace, Menlo, monospace;
    font-size: 0.6875rem;
    line-height: 1.45;
    color: var(--text-muted);
  }

  .all-texts-link {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    width: 100%;
    background: none;
    border: none;
    border-top: 0.0625rem solid var(--border);
    color: var(--accent);
    font-size: 0.875rem;
    font-family: inherit;
    padding: 0.75rem;
    cursor: pointer;
  }

  .all-texts-link:hover {
    background: var(--overlay-1);
  }

  .license-category {
    padding: 0.5rem 0.75rem 0.25rem;
    position: sticky;
    top: 0;
    background: var(--panel-background);
    z-index: 1;
  }

  .category-title {
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted);
  }

  .license-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    width: 100%;
    background: none;
    border: none;
    border-bottom: 0.0625rem solid var(--border);
    color: var(--text);
    cursor: pointer;
    font-size: 0.875rem;
    font-family: inherit;
    text-align: left;
  }

  .license-item:hover {
    background: var(--overlay-1);
  }

  .license-item.expanded {
    border-bottom: none;
  }

  .license-chevron {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    color: var(--text-muted);
  }

  .license-name {
    flex: 1;
    min-width: 0;
  }

  .license-badge {
    font-size: 0.7rem;
    padding: 0.125rem 0.375rem;
    border-radius: 0.25rem;
    background: var(--overlay-2);
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .license-details {
    padding: 0.375rem 0.75rem 0.75rem 2.25rem;
    border-bottom: 0.0625rem solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    background: rgba(0, 0, 0, 0.15);
  }

  .license-detail-row {
    display: flex;
    gap: 0.75rem;
    font-size: 0.8rem;
  }

  .detail-label {
    width: 5rem;
    flex-shrink: 0;
    color: var(--text-muted);
  }

  .detail-value {
    color: var(--text);
  }

  .license-options {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .detail-link {
    color: var(--accent);
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  .detail-link:hover {
    text-decoration: underline;
  }
</style>
