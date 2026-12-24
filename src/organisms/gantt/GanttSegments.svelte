<script lang="ts">
  import { PauseIcon } from '@lucide/svelte'
  import { cn } from '../../utils'
  import type { GanttSegmentKind, GanttStatus } from './layout'

  interface Props {
    segments: { kind: GanttSegmentKind; left: string; width: string }[]
    status?: GanttStatus
  }

  let { segments, status }: Props = $props()

  const order: GanttSegmentKind[] = ['working', 'on-hold']
  const sorted = $derived([...segments].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)))
  const kindClass: Record<GanttSegmentKind, string> = {
    working: 'bg-ink',
    'on-hold': 'on-hold bg-popover',
  }
  const statusTones: Record<GanttStatus, { full: string; faded: string }> = {
    todo: { full: 'bg-sand-500', faded: 'bg-sand-500/25' },
    doing: { full: 'bg-brand', faded: 'bg-brand/30' },
    done: { full: 'bg-ink', faded: 'bg-ink/25' },
  }
  const tones = $derived(status && statusTones[status])
</script>

{#if tones}
  <span class={cn('pointer-events-none absolute inset-0', tones.faded)}></span>
{/if}
{#each tones ? sorted.filter((s) => s.kind === 'working') : sorted as segment, i (i)}
  <span
    data-segment={segment.kind}
    class={cn(
      'pointer-events-none absolute inset-y-0 flex min-w-px items-center justify-center overflow-hidden',
      tones ? tones.full : kindClass[segment.kind],
      segment.kind === 'on-hold' && 'border-2 border-dashed border-ink',
    )}
    style:left={segment.left}
    style:width={segment.width}
  >
    {#if segment.kind === 'on-hold'}
      <span class="flex shrink-0 rounded-sm bg-popover p-px text-ink"><PauseIcon class="size-3" /></span>
    {/if}
  </span>
{/each}

<style>
  .on-hold {
    background-image: repeating-linear-gradient(135deg, var(--dt-neutral-700) 0 2px, transparent 2px 6px);
  }
</style>
