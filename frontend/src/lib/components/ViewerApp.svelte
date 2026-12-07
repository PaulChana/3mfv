<script lang="ts">
  import {onDestroy, onMount} from 'svelte';
  import {get} from 'svelte/store';
  import {listen} from '@tauri-apps/api/event';
  import {open} from '@tauri-apps/plugin-dialog';
  import {t} from 'svelte-i18n';
  import TitleBar from './TitleBar.svelte';
  import Sidebar from './Sidebar.svelte';
  import EmptyViewer from './EmptyViewer.svelte';
  import ViewerPane from './ViewerPane.svelte';
  import {showFile} from '$lib/stores/ViewerStore';
  import {lastFolder, loadPreferences} from '$lib/stores/PreferencesStore';
  import {showSettings} from '$lib/stores/SettingsModalStore';
  import {showAbout} from '$lib/stores/AboutModalStore';
  import {
    library,
    openFolder,
    refreshFolder,
    selectedFile,
  } from '$lib/stores/LibraryStore';

  const teardowns: (() => void)[] = [];

  async function chooseFolder() {
    const chosen = await open({
      multiple: false,
      directory: true,
      title: $t('Choose a folder of 3MF files'),
      defaultPath: get(lastFolder) ?? undefined,
    });
    if (typeof chosen === 'string') await openFolder(chosen);
  }

  onMount(async () => {
    teardowns.push(
      await listen<string>('menu', ({payload}) => {
        if (payload === 'open-folder') void chooseFolder();
        if (payload === 'show-settings') showSettings();
        if (payload === 'show-about') showAbout();
      }),
      await listen('folder-changed', () => void refreshFolder())
    );
    await loadPreferences();
    const folder = get(lastFolder);
    if (folder) await openFolder(folder);
  });

  onDestroy(() => teardowns.forEach((teardown) => teardown()));

  $: void showFile(
    $selectedFile
      ? {path: $selectedFile.path, modified: $selectedFile.modified}
      : null
  );
</script>

<TitleBar />
<div class="workspace">
  <Sidebar onChooseFolder={chooseFolder} />
  <main class="viewer">
    {#if $selectedFile}
      <ViewerPane file={$selectedFile} />
    {:else}
      <EmptyViewer
        message={$library
          ? $t('Select a 3MF file to view it')
          : $t('Open a folder to browse its 3MF files')}
      />
    {/if}
  </main>
</div>

<style>
  .workspace {
    flex: 1;
    display: flex;
    min-height: 0;
  }

  .viewer {
    flex: 1;
    display: flex;
    min-width: 0;
    background: var(--background);
  }
</style>
