<script lang="ts">
  import { cn } from '../../utils'
  import type { GanttSegmentKind, GanttStatus } from './layout'

  interface Props {
    segments: { kind: GanttSegmentKind; left: string; width: string }[]
    status?: Exclude<GanttStatus, 'todo'>
  }

  let { segments, status }: Props = $props()

  const statusTones: Record<Exclude<GanttStatus, 'todo'>, { full: string; faded: string }> = {
    doing: { full: 'bg-brand', faded: 'bg-brand/30' },
    done: { full: 'bg-ink', faded: 'bg-ink/25' },
  }
  const tones = $derived(status && statusTones[status])
</script>

{#if tones}
  <span class={cn('pointer-events-none absolute inset-0', tones.faded)}></span>
{/if}
{#each segments as segment, i (i)}
  <span
    data-segment={segment.kind}
    class={cn('pointer-events-none absolute inset-y-0 min-w-px', tones ? tones.full : 'bg-ink')}
    style:left={segment.left}
    style:width={segment.width}
  ></span>
{/each}
