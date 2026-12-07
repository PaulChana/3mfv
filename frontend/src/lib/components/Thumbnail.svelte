<script lang="ts">
  import {Box} from 'lucide-svelte';
  import {whenVisible} from '$lib/actions/whenVisible';
  import {thumbnailUrl} from '$lib/services/ThumbnailService';

  export let path: string;
  export let modified: number;
  export let plate = 0;
  export let iconSize = 20;

  let url: string | null = null;
  let requested = '';

  function load() {
    const wanted = `${path}\u0000${modified}\u0000${plate}`;
    if (wanted === requested) return;
    requested = wanted;
    url = null;
    void thumbnailUrl(path, modified, plate).then((result) => {
      if (requested === wanted) url = result;
    });
  }

  $: if (requested && `${path}\u0000${modified}\u0000${plate}` !== requested)
    load();
</script>

<span class="thumbnail" data-testid="thumbnail" use:whenVisible={load}>
  {#if url}
    <img src={url} alt="" draggable="false" />
  {:else}
    <Box size={iconSize} strokeWidth={1.5} />
  {/if}
</span>

<style>
  .thumbnail {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    color: var(--text-faint);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
