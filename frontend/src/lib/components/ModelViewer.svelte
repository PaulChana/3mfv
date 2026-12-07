<script lang="ts">
  import {onDestroy, onMount} from 'svelte';
  import {t} from 'svelte-i18n';
  import {themeVersion} from '$lib/theme';
  import {
    currentScene,
    selectedPlate,
    showBed,
    viewRequest,
  } from '$lib/stores/ViewerStore';
  import {SceneView} from '$lib/viewer/SceneView';
  import {viewerColours} from '$lib/viewer/themeColours';

  let container: HTMLDivElement;
  let view: SceneView | null = null;
  let failed = false;
  let shownScene: unknown = undefined;
  let lastRequest = 0;

  onMount(() => {
    try {
      view = new SceneView(container);
    } catch (error) {
      console.error('Could not start the 3D view:', error);
      failed = true;
    }
  });

  onDestroy(() => view?.dispose());

  $: if (view && $themeVersion >= 0) view.setColours(viewerColours());
  $: if (view && $currentScene !== shownScene) {
    shownScene = $currentScene;
    view.setScene($currentScene, $selectedPlate);
  }
  $: view?.setPlate($selectedPlate);
  $: view?.setBedVisible($showBed);
  $: if (view && $viewRequest.serial !== lastRequest) {
    lastRequest = $viewRequest.serial;
    view.view($viewRequest.direction);
  }
</script>

<div class="model-viewer" bind:this={container} data-testid="model-viewer">
  {#if failed}
    <p class="failed" role="alert">
      {$t('The 3D view could not be started on this Mac.')}
    </p>
  {/if}
</div>

<style>
  .model-viewer {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }

  .model-viewer :global(.scene-canvas) {
    display: block;
    width: 100%;
    height: 100%;
    outline: none;
  }

  .failed {
    margin: 0;
    padding: 2rem;
    color: var(--text-muted);
    text-align: center;
  }
</style>
