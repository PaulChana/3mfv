<script lang="ts">
  import {Box} from 'lucide-svelte';

  export let message: string;
</script>

<section class="empty-viewer" data-testid="empty-viewer">
  <Box size={48} strokeWidth={1.25} />
  <p>{message}</p>
</section>

<style>
  .empty-viewer {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    padding: 2rem;
    color: var(--text-faint);
    text-align: center;
  }

  p {
    margin: 0;
  }
</style>
