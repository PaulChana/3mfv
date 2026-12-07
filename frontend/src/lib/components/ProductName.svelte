<script lang="ts">
  export let name = __APP_NAME__;

  const SPLIT = 3;

  $: head = name.slice(0, SPLIT);
  $: tail = name.slice(SPLIT);
</script>

<span class="product-name"
  ><span class="product-head">{head}</span><span class="product-tail"
    >{tail}</span
  ></span
>

<style>
  .product-name {
    font-weight: 600;
    letter-spacing: -0.005em;
    line-height: 1;
    white-space: nowrap;
  }

  .product-head {
    color: var(--accent);
  }

  .product-tail {
    color: var(--text-secondary);
  }

  :global(html[data-theme-type='light']) .product-tail {
    color: var(--text-faint);
  }
</style>
