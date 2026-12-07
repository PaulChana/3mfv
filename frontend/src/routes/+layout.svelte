<script lang="ts">
  import '$lib/styles/shared.css';
  import '$lib/stores/LanguageStore';
  import {isLoading} from 'svelte-i18n';
  import {onMount} from 'svelte';
  import {getCurrentWindow} from '@tauri-apps/api/window';
  import {reloadStoredTheme} from '$lib/theme';
  import {initWindowFocusTracking} from '$lib/stores/WindowFocusStore';
  import ContextMenu from '$lib/components/ContextMenu.svelte';
  import SettingsModal from '$lib/components/SettingsModal.svelte';
  import AboutModal from '$lib/components/AboutModal.svelte';

  onMount(async () => {
    void document.fonts?.load('10px "Roboto Mono"');
    await reloadStoredTheme();
    await getCurrentWindow().show();
    void initWindowFocusTracking();
  });
</script>

<svelte:window on:contextmenu|preventDefault />

{#if !$isLoading}
  <div class="app-container">
    <slot />
  </div>
  <SettingsModal />
  <AboutModal />
  <ContextMenu />
{/if}

<style>
  @font-face {
    font-family: 'Outfit';
    src: url('/fonts/Outfit-VariableFont_wght.ttf')
      format('truetype-variations');
    font-weight: 1 900;
    font-display: swap;
  }

  @font-face {
    font-family: 'Momo Trust Display';
    src: url('/fonts/MomoTrustDisplay.woff2') format('woff2');
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }

  @font-face {
    font-family: 'Roboto Mono';
    src: url('/fonts/RobotoMono-VariableFont_wght.ttf')
      format('truetype-variations');
    font-weight: 100 700;
    font-display: swap;
  }

  :root {
    font-family: 'Outfit', sans-serif;
    --ui-scale: 1rem;
  }

  .app-container {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--background);
    color: var(--text);
  }

  :global(html, body) {
    height: 100%;
    margin: 0;
    overflow: hidden;
    font-size: var(--ui-scale);
    background-color: var(--panel-background);
    user-select: none;
    -webkit-user-select: none;
  }
</style>
