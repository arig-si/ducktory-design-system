<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import ScrollFrame from '../../atoms/scroll-frame/ScrollFrame.svelte'
  import Tooltip from '../../atoms/tooltip/Tooltip.svelte'
  import { cn } from '../../utils'
  import {
    BAR_HEIGHT,
    formatClock,
    formatDate,
    formatDuration,
    layoutGantt,
    MIN_AXIS_WIDTH,
    type GanttGap,
    type GanttWorker,
    type PlacedBar,
    type PlacedPart,
    type PlacedRow,
    type PlacedWorker,
  } from './layout'

  interface Props extends HTMLAttributes<HTMLElement> {
    workers: GanttWorker[]
    gaps?: GanttGap[]
    label?: string
    now?: string
    slotMinutes?: number
    slotWidth?: number
    cornerLabel?: string
  }

  const uid = $props.id()

  let {
    workers,
    gaps = [],
    label = 'Schedule',
    now,
    slotMinutes = 15,
    slotWidth = 28,
    cornerLabel,
    class: className,
    ...rest
  }: Props = $props()

  let toggled = $state<Record<string, boolean>>({})
  let hoveredId = $state<string | null>(null)
  let scroller = $state<HTMLDivElement>()
  let scrolledToNow = false

  const layout = $derived(layoutGantt(workers, { slotMinutes, slotWidth, minAxisWidth: MIN_AXIS_WIDTH }, now, gaps, toggled))
  const toggle = (row: PlacedRow) => (toggled[row.id] = !row.open)

  $effect(() => {
    if (!scroller || scrolledToNow || !layout.now || !scroller.clientWidth) return
    scroller.scrollLeft = layout.now.x - scroller.clientWidth / 3
    scrolledToNow = true
  })

  const HEADER_HEIGHT = 56
  const SCROLL_STRIP = 14
  const FADE = 'width:31px;mask-image:linear-gradient(to right,black 3px,transparent)'
  const slotGrid = (shade: string) => `linear-gradient(to right, var(--dt-neutral-${shade}) 0 1px, transparent 1px)`
  const gridOffset = (from: number) => -((((from % slotMinutes) + slotMinutes) % slotMinutes) * layout.pxPerMinute)

  const rowLink = (row: PlacedRow) =>
    row.kind === 'worker' && !row.folds && row.bars.length === 1 ? row.bars[0].bar.link : undefined
  const isSelected = (row: PlacedRow) => row.kind === 'worker' && row.bars.some(({ bar }) => bar.selected)

  const rowTone = (row: PlacedRow) => {
    if (isSelected(row)) return 'bg-sand-200'
    if (hoveredId === row.id && rowLink(row)) return 'bg-sand-200/60'
    return row.tinted && 'bg-sand-100'
  }

  const separated = (row: PlacedRow, i: number) => i > 0 && row.kind === 'part' && 'border-t border-sand-200'

  const barTones = (open: boolean) =>
    open ? { full: 'bg-brand', faded: 'bg-brand/30' } : { full: 'bg-ink', faded: 'bg-ink/25' }

  const toneAtNow = ({ width, working }: PlacedBar) => {
    const last = working.at(-1)
    return last && last.x + last.width >= width - 0.5 ? 'bg-brand' : 'bg-brand/30'
  }

  const workedFor = ({ working, worked }: PlacedBar) => (working.length ? [`Working ${formatDuration(worked)}`] : [])

  const tip = (placed: PlacedBar) =>
    [placed.bar.name, `${formatClock(placed.start)}–${formatClock(placed.end)}`, ...workedFor(placed)].join(' · ')

  const describeBar = ({ worker }: PlacedWorker, placed: PlacedBar) =>
    [
      ...new Set([placed.bar.name, worker.name]),
      worker.detail,
      `${formatDate(placed.start)}, ${formatClock(placed.start)} to ${
        formatDate(placed.end) === formatDate(placed.start) ? '' : `${formatDate(placed.end)}, `
      }${formatClock(placed.end)}`,
      placed.bar.end ? 'Done' : 'In progress',
      ...workedFor(placed),
    ]
      .filter(Boolean)
      .join(', ')
</script>

{#snippet chevron(open: boolean, className: string)}
  <svg viewBox="2 0 8 12" class={cn('inline-block h-3 w-2 align-[-0.125rem] text-muted-foreground', className)} aria-hidden="true">
    <path d={open ? 'M2.5 4.5 6 8l3.5-3.5' : 'M4 2.5 7.5 6 4 9.5'} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
{/snippet}

{#snippet title(row: PlacedPart)}
  {#if !row.line}<span class="inline-block w-1"></span>{/if}{#if row.folds}{@render chevron(row.open, 'mr-1')}{/if}{row.part.title}{#if row.note}<span class="ml-1.5 text-xs font-normal text-muted-foreground">{row.note}</span>{/if}
{/snippet}

<ScrollFrame element="figure" aria-label={label} class={cn('m-0', className)} {...rest}>
  {#if layout.gaps.length}
    <ul class="sr-only" aria-label="Idle time">
      {#each layout.gaps as gap (gap.x)}
        <li>{formatDate(gap.from)}, {formatClock(gap.from)} to {formatClock(gap.to)}, {gap.duration}</li>
      {/each}
    </ul>
  {/if}

  <div class="flex min-w-0">
    <div class="relative shrink-0 border-r border-sand-200 whitespace-nowrap">
      <div class="flex h-14 items-end border-b-2 border-sand-200 px-3 pb-1 text-xs font-semibold text-muted-foreground">
        {cornerLabel}
      </div>
      {#each layout.rails as rail (rail.id)}
        <div
          class="pointer-events-none absolute z-[1] w-px bg-sand-400"
          style="left:calc({rail.level}rem + 13px);top:{HEADER_HEIGHT + rail.top}px;height:{rail.bottom - rail.top}px"
          aria-hidden="true"
        ></div>
      {/each}
      {#each layout.rows as row, i (row.id)}
        {#if row.kind === 'part'}
          <div class={cn(rowTone(row), separated(row, i))} style="height:{row.height}px"></div>
        {:else}
          {@const { worker } = row}
          {@const link = rowLink(row)}
          <svelte:element
            this={link ? 'a' : row.folds ? 'button' : 'div'}
            {...link ?? {}}
            type={row.folds ? 'button' : undefined}
            aria-expanded={row.folds ? row.open : undefined}
            onclick={row.folds ? () => toggle(row) : undefined}
            role={link || row.folds ? undefined : 'presentation'}
            aria-hidden={link || row.folds ? undefined : 'true'}
            aria-label={link ? describeBar(row, row.bars[0]) : undefined}
            aria-current={link && isSelected(row) ? 'true' : undefined}
            title={[worker.name, worker.detail].filter(Boolean).join(' · ')}
            class={cn(
              'flex w-full max-w-40 items-center border-l-4 border-l-transparent px-2 text-left text-muted-foreground no-underline focus-visible:-outline-offset-2 sm:max-w-64 lg:max-w-80',
              row.folds && 'cursor-pointer',
              rowTone(row),
              isSelected(row) && 'border-l-ink',
            )}
            style="height:{row.height}px"
            onmouseenter={() => (hoveredId = row.id)}
            onmouseleave={() => (hoveredId = null)}
            onfocusin={() => (hoveredId = row.id)}
            onfocusout={() => (hoveredId = null)}
          >
            <span class="min-w-0 leading-3.5" style:margin-left="{row.level}rem">
              <span class={cn('block truncate text-[0.8125rem]', worker.detail && 'text-foreground', isSelected(row) && 'font-bold')}>
                {worker.name}{#if row.folds}{@render chevron(row.open, 'ml-1')}{/if}
              </span>
              {#if worker.detail}<span class="block truncate text-xs leading-3.5">{worker.detail}</span>{/if}
            </span>
          </svelte:element>
        {/if}
      {/each}
    </div>

    <div bind:this={scroller} class="min-w-0 flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain" tabindex="0" role="region" aria-label="{label}, scrolls sideways" data-scroll-area>
      <div class="relative w-max" style:min-width="max(100%, {layout.pictureWidth}px)">
        <div class="relative h-14 overflow-x-clip border-b-2 border-sand-200">
          {#each layout.days as day (day.x)}
            <div class="absolute top-0 h-7 overflow-clip border-l border-sand-300 first:border-l-0" style:left="{day.x}px" style:width="{day.width}px" aria-hidden={day.x < layout.pictureWidth ? undefined : 'true'}>
              <span class="sticky left-0 inline-block px-2 pt-1.5 text-xs font-semibold whitespace-nowrap text-muted-foreground">
                {day.label}
              </span>
            </div>
          {/each}
          {#each layout.linear as piece (piece.x)}
            <div
              class="absolute bottom-0 h-2"
              style:left="{piece.x}px"
              style:width="{piece.width}px"
              style:background-image={slotGrid('200')}
              style:background-size="{slotWidth}px 100%"
              style:background-position-x="{gridOffset(piece.from)}px"
            ></div>
          {/each}
          {#each layout.ticks as tick (tick.x)}
            <div
              class={cn(
                'absolute top-7 h-5 border-l border-sand-300 pl-2 text-[0.6875rem] leading-5 font-semibold whitespace-nowrap text-foreground tabular-nums',
                layout.now && tick.x > layout.now.x - 44 && tick.x < layout.now.x + 84 && 'text-transparent',
              )}
              style:left="{tick.x}px"
              aria-hidden={tick.x < layout.pictureWidth ? undefined : 'true'}
            >
              {tick.label}
            </div>
          {/each}
          <div class="sticky left-0 h-full w-2 bg-background" aria-hidden="true"></div>
          {#each layout.gaps as gap (gap.x)}
            <div
              class="absolute top-7 flex h-7 items-center justify-center overflow-hidden border-x-2 border-dashed border-sand-400 bg-sand-100 text-[0.6875rem] font-bold whitespace-nowrap text-muted-foreground tabular-nums"
              style:left="{gap.x}px"
              style:width="{gap.width}px"
              aria-hidden="true"
            >
              {gap.duration}
            </div>
          {/each}
          {#if layout.now}
            <div
              class="now-flag absolute top-7 flex h-5 items-center bg-duck pr-1.5 pl-3 text-[0.6875rem] leading-none font-bold whitespace-nowrap text-ink tabular-nums"
              style:left="{layout.now.x - 1}px"
            >
              Now {layout.now.label}
            </div>
          {/if}
        </div>

        <div class="relative" style:height="{layout.height + SCROLL_STRIP}px">
          {#each layout.rows as row, i (row.id)}
            {@const link = rowLink(row)}
            {@const folds = row.kind === 'worker' && row.folds}
            <svelte:element
              this={link ? 'a' : 'div'}
              {...link ?? {}}
              role="presentation"
              tabindex={link ? -1 : undefined}
              aria-hidden="true"
              onclick={folds ? () => toggle(row) : undefined}
              class={cn('absolute inset-x-0', rowTone(row), separated(row, i), folds && 'cursor-pointer')}
              style="top:{row.y}px;height:{row.height}px"
              onmouseenter={() => (hoveredId = row.id)}
              onmouseleave={() => (hoveredId = null)}
            ></svelte:element>
          {/each}

          <div class="pointer-events-none absolute inset-0 overflow-x-clip">
            {#each layout.linear as piece (piece.x)}
              <div
                class="absolute inset-y-0"
                style:left="{piece.x}px"
                style:width="{piece.width}px"
                style:background-image={slotGrid('100')}
                style:background-size="{slotWidth}px 100%"
                style:background-position-x="{gridOffset(piece.from)}px"
              ></div>
            {/each}
            {#each layout.tickLines as line (line)}
              <div class="absolute inset-y-0 w-px bg-sand-300" style:left="{line}px"></div>
            {/each}
          </div>

          {#each layout.gaps as gap (gap.x)}
            <div
              class="pointer-events-none absolute inset-y-0 z-[11] border-x-2 border-dashed border-sand-400 bg-sand-100"
              style:left="{gap.x}px"
              style:width="{gap.width}px"
              aria-hidden="true"
            ></div>
          {/each}

          <svg class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <defs>
              <marker id="{uid}-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M1 1 L7 4 L1 7" fill="none" stroke="var(--dt-neutral-500)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
              </marker>
            </defs>
            {#each layout.arrows as arrow (arrow.id)}
              <path d={arrow.d} fill="none" stroke="var(--dt-neutral-500)" stroke-width="1" opacity="0.7" marker-end="url(#{uid}-arrow)" />
            {/each}
          </svg>

          <div class="pointer-events-none sticky left-0 h-full w-2 bg-background" aria-hidden="true">
            {#each layout.rows as row, i (row.id)}
              <div class={cn('absolute inset-x-0', rowTone(row), separated(row, i))} style="top:{row.y}px;height:{row.height}px"></div>
            {/each}
          </div>

          {#each layout.rows as row (row.id)}
            {#if row.kind === 'part' && row.line}
              {@const started = row.part.state === 'started'}
              {@const top = row.y + row.height - 8}
              <div
                class={cn('pointer-events-none absolute h-1 rounded-full', started ? 'rounded-r-none bg-brand/30' : 'bg-ink/25')}
                style="left:{row.x}px;top:{top}px;width:{row.line.width}px"
              ></div>
              {#if started}
                <div class="pointer-events-none absolute h-1 bg-brand/30" style="left:{row.x + row.line.width}px;top:{top}px;{FADE}"></div>
              {/if}
            {/if}
          {/each}

          {#if layout.now}
            <div class="pointer-events-none absolute inset-y-0 z-[12] w-0.5 -translate-x-1/2 bg-ink" style:left="{layout.now.x}px"></div>
          {/if}

          <div class="pointer-events-none relative z-[13] grid h-full grid-cols-[auto] content-start justify-items-start" style="margin-top:-{layout.height + SCROLL_STRIP}px">
            {#each layout.rows as row (row.id)}
              {#if row.kind === 'part'}
                <span class="invisible col-start-1 row-start-1 h-0 self-start overflow-hidden pr-1 text-[0.8125rem] font-bold whitespace-nowrap" style="margin-left:{row.x}px" aria-hidden="true">
                  {@render title(row)}
                </span>
                <div class="col-start-1 row-start-1 h-4 self-start" style="margin-left:{row.x}px;margin-top:{row.y + (row.line ? 8 : 10)}px;width:{Math.max(16, row.line?.width ?? 0)}px">
                  <div class={cn('relative size-4', row.line && 'sticky left-2')}>
                    <svelte:element
                      this={row.folds ? 'button' : 'span'}
                      type={row.folds ? 'button' : undefined}
                      aria-expanded={row.folds ? row.open : undefined}
                      onclick={row.folds ? () => toggle(row) : undefined}
                      role={row.folds ? 'button' : 'presentation'}
                      class={cn(
                        'absolute top-0 left-0 block pr-1 text-left text-[0.8125rem] leading-4 font-bold whitespace-nowrap text-ink',
                        row.tinted ? 'bg-sand-100' : 'bg-background',
                        row.folds && 'pointer-events-auto cursor-pointer',
                      )}
                    >
                      {@render title(row)}{#if row.line}<span class="sr-only">{row.part.state === 'cancelled' ? '' : `, ${row.part.state}`}, {formatClock(row.line.start)} to {formatClock(row.line.end)}</span>{/if}
                    </svelte:element>
                  </div>
                </div>
              {/if}
            {/each}
          </div>

          {#each layout.rows as row (row.id)}
            {#if row.kind === 'worker'}
              {@const shared = !!rowLink(row)}
              {#each row.bars as placed (placed.bar.id)}
                {@const { link, selected } = placed.bar}
                {@const open = !placed.bar.end}
                {@const tones = barTones(open)}
                <Tooltip content={tip(placed)}>
                  {#snippet children({ props })}
                    <svelte:element
                      this={link ? 'a' : 'span'}
                      {...props}
                      {...link ?? {}}
                      role={link ? 'link' : 'img'}
                      tabindex={shared ? -1 : 0}
                      aria-hidden={shared ? 'true' : undefined}
                      aria-label={describeBar(row, placed)}
                      aria-current={link && selected ? 'true' : undefined}
                      class={cn(
                        'absolute z-10 overflow-hidden rounded-md bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        open && 'rounded-r-none',
                      )}
                      style="left:{placed.x}px;top:{placed.y}px;width:{placed.width}px;height:{BAR_HEIGHT}px"
                      onmouseenter={() => (hoveredId = row.id)}
                      onmouseleave={() => (hoveredId = null)}
                    >
                      <span class={cn('absolute inset-0', tones.faded)}></span>
                      {#each placed.working as stretch (stretch.x)}
                        <span class={cn('absolute inset-y-0', tones.full)} style="left:{stretch.x}px;width:{stretch.width}px"></span>
                      {/each}
                    </svelte:element>
                  {/snippet}
                </Tooltip>
                {#if open}
                  <div
                    class={cn('pointer-events-none absolute z-10', toneAtNow(placed))}
                    style="left:{placed.x + placed.width}px;top:{placed.y}px;height:{BAR_HEIGHT}px;{FADE}"
                  ></div>
                {/if}
              {/each}
            {/if}
          {/each}
        </div>
      </div>
    </div>
  </div>
</ScrollFrame>

<style>
  .now-flag {
    clip-path: polygon(calc(1.25rem * 0.7265) 0, 100% 0, 100% 100%, 0 100%);
  }
</style>
