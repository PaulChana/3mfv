<script lang="ts">
  import {currentPlatform} from '$lib/stores/PlatformStore';

  const overlaysContent = currentPlatform() === 'macos';
</script>

{#if overlaysContent}
  <div class="title-bar" data-tauri-drag-region data-testid="title-bar"></div>
{/if}

<style>
  .title-bar {
    height: 1.75rem;
    flex-shrink: 0;
    background: var(--background);
    user-select: none;
    -webkit-user-select: none;
  }
</style>
