<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '../../utils'
  import { surfaceClasses } from '../surface/roles'

  interface Props extends HTMLAttributes<HTMLElement> {
    element?: 'div' | 'figure'
  }

  let { element = 'div', class: className, children, ...rest }: Props = $props()
</script>

<svelte:element this={element} class={cn('max-w-full min-w-0 overflow-clip', surfaceClasses.table, className)} {...rest} data-scroll-frame>
  {@render children?.()}
</svelte:element>
