<script lang="ts">
  import {t, locale} from 'svelte-i18n';
  import {
    currentScene,
    loadError,
    loadStatus,
    requestView,
    selectPlate,
    showBed,
    viewRequest,
  } from '$lib/stores/ViewerStore';
  import {settingsVisible} from '$lib/stores/SettingsModalStore';
  import type {ViewDirection} from '$lib/types/scene';
  import {triangleCount} from '$lib/services/SceneService';
  import type {LibraryNode} from '$lib/types/library';
  import ModelViewer from './ModelViewer.svelte';
  import ViewerToolbar from './ViewerToolbar.svelte';
  import PlateStrip from './PlateStrip.svelte';

  export let file: LibraryNode;

  const viewKeys: Record<string, ViewDirection> = {
    '1': 'iso',
    '2': 'top',
    '3': 'front',
    '4': 'right',
  };

  function isTyping(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
    );
  }

  function onKeydown(event: KeyboardEvent) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      $settingsVisible ||
      isTyping(event.target)
    )
      return;
    const key = event.key.toLowerCase();
    if (key in viewKeys) requestView(viewKeys[key]);
    else if (key === 'f') requestView($viewRequest.direction);
    else if (key === 'b') showBed.update((shown) => !shown);
    else if (key === 'a' && plates.length > 1) selectPlate('all');
    else return;
    event.preventDefault();
  }

  $: scene = $currentScene;
  $: plates = scene?.summary.plates ?? [];
  $: details = scene
    ? [
        scene.summary.application.split('-')[0],
        $t('{count} triangles', {
          values: {
            count: new Intl.NumberFormat($locale ?? 'en').format(
              triangleCount(scene)
            ),
          },
        }),
      ].filter(Boolean)
    : [];
</script>

<svelte:window on:keydown={onKeydown} />

<section class="viewer-pane" data-testid="viewer-pane">
  <header>
    <h2>{scene?.summary.title || file.name}</h2>
    {#if scene?.summary.title}
      <span class="file-name">{file.name}</span>
    {/if}
    <span class="spacer"></span>
    {#each details as detail (detail)}
      <span class="detail">{detail}</span>
    {/each}
  </header>

  <div class="stage">
    <ModelViewer />
    <div class="toolbar-slot">
      <ViewerToolbar />
    </div>
    {#if $loadStatus === 'loading'}
      <p class="overlay-message" data-testid="loading">{$t('Loading…')}</p>
    {:else if $loadStatus === 'failed'}
      <p class="overlay-message error" role="alert">{$loadError}</p>
    {/if}
    {#if plates.length > 1}
      <div class="plates-slot">
        <PlateStrip {plates} path={file.path} modified={file.modified} />
      </div>
    {/if}
  </div>
</section>

<style>
  .viewer-pane {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  header {
    display: flex;
    align-items: baseline;
    gap: 0.625rem;
    height: 2.125rem;
    padding: 0 1rem;
    flex-shrink: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  h2 {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .file-name,
  .detail {
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .file-name {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .spacer {
    flex: 1;
  }

  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
  }

  .toolbar-slot {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
  }

  .plates-slot {
    position: absolute;
    left: 0.75rem;
    right: 0.75rem;
    bottom: 0.75rem;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .plates-slot > :global(*) {
    pointer-events: auto;
  }

  .overlay-message {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0;
    padding: 2rem;
    color: var(--text-muted);
    text-align: center;
    pointer-events: none;
  }

  .overlay-message.error {
    color: var(--text);
  }
</style>
