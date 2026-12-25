<script lang="ts" module>
  export type DuckMood =
    | 'default'
    | 'wink'
    | 'sleepy'
    | 'happy'
    | 'grumpy'
    | 'unimpressed'
    | 'bored'
    | 'mischievous'
    | 'dizzy'
    | 'smitten'
    | 'starstruck'
    | 'cool'
    | 'pirate'
    | 'festive'
  export type DuckVariant = 'outline' | 'inverted'

  /**
   * Geometry, in a 222 × 180 box. Every curve is a circle and the beak's
   * left edge is the brand cut: 54° from horizontal (tan 36° = 0.7265).
   * outer: head (dome r89, corners r45) joined to the nub (r32) at crisp corners.
   * inner: the face, inset by the 22-unit head outline.
   * beak: fills the nub (r19) and cuts into the face.
   * The frame is always the duck's head and beak. Something it wears may rise above
   * the frame, by up to a third of the duck's height, and never past the sides or the
   * bottom. Layout ignores it.
   */
  export const DUCK_PATHS = {
    outer:
      'M0 89 A89 89 0 0 1 176.36 72 L190 72 A32 32 0 0 1 190 136 L178 136 A45 45 0 0 1 133 180 L45 180 A45 45 0 0 1 0 135 Z',
    inner: 'M22 89 A67 67 0 0 1 156 89 L156 135 A23 23 0 0 1 133 158 L45 158 A23 23 0 0 1 22 135 Z',
    beak: 'M156 85 L190 85 A19 19 0 0 1 190 123 L128.39 123 Z',
  }
</script>

<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements'

  interface Props extends SVGAttributes<SVGSVGElement> {
    mood?: DuckMood
    /** outline: ink lines on a paper face. inverted: paper lines on an ink face, for dark grounds. */
    variant?: DuckVariant
    /** Accessible name. Leave empty when the duck sits next to visible text. */
    title?: string
  }

  let { mood = 'default', variant = 'outline', title = '', class: className, ...rest }: Props = $props()

  const eyes = {
    default: ['M83.5 67.5 V91.5', 'M123 67.5 V91.5'],
    wink: ['M68.5 88 Q83.5 62 98.5 88', 'M123 67.5 V91.5'],
    sleepy: ['M68.5 78 Q83.5 98 98.5 78', 'M108 78 Q123 98 138 78'],
    happy: ['M68.5 88 Q83.5 62 98.5 88', 'M108 88 Q123 62 138 88'],
  } satisfies Partial<Record<DuckMood, [string, string]>>

  const orange = 'var(--dt-orange)'

  const points = (count: number, x: number, y: number, polar: (i: number) => [angle: number, radius: number]) =>
    Array.from({ length: count }, (_, i) => {
      const [angle, radius] = polar(i)
      return `${i ? 'L' : 'M'}${(x + radius * Math.cos(angle)).toFixed(1)} ${(y + radius * Math.sin(angle)).toFixed(1)}`
    }).join('')

  const spiral = (x: number) => points(61, x, 80, (i) => [i * 0.175 - 1, 2 + i * 0.29])
  const star = (x: number) => `${points(10, x, 81, (i) => [-Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 8.5 : 18])}Z`
  const heart = (x: number) => `M${x} 99C${x - 33} 76 ${x - 15} 54 ${x} 70C${x + 15} 54 ${x + 33} 76 ${x} 99Z`

  const line = $derived(variant === 'outline' ? 'var(--dt-ink)' : 'var(--dt-paper)')
  const face = $derived(variant === 'outline' ? 'var(--dt-paper)' : 'var(--dt-ink)')
</script>

{#snippet stroked(d: string, width = 15, color = line)}
  <path {d} fill="none" stroke={color} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" />
{/snippet}

{#snippet filled(d: string, width = 0, color = line, edge = color)}
  <path {d} fill={color} stroke={edge} stroke-width={width} stroke-linejoin="round" />
{/snippet}

{#snippet dot(cx: number, cy: number, r: number, color = line)}
  <circle {cx} {cy} {r} fill={color} />
{/snippet}

<svg
  viewBox="0 0 222 180"
  overflow="visible"
  xmlns="http://www.w3.org/2000/svg"
  role={title ? 'img' : undefined}
  aria-hidden={title ? undefined : 'true'}
  class={className}
  {...rest}
>
  {#if title}<title>{title}</title>{/if}
  <path d={DUCK_PATHS.outer} fill={line} />
  <path d={DUCK_PATHS.inner} fill={face} />
  {#each eyes[mood === 'festive' ? 'happy' : mood] ?? [] as d (d)}
    <path {d} fill="none" stroke={line} stroke-width={d.includes('V') ? 18 : 15} stroke-linecap="round" />
  {/each}
  {#if mood === 'grumpy'}
    {@render filled('M65 72H102A18.5 18.5 0 0 1 65 72ZM107 72H141A17 17 0 0 1 107 72Z')}
    {@render stroked('M64 66H142', 14)}
  {:else if mood === 'unimpressed'}
    {@render filled('M65 74H102A18.5 18.5 0 0 1 65 74ZM108 74H142A17 17 0 0 1 108 74Z', 7)}
    {@render dot(74, 82, 5.5, face)}
    {@render dot(116, 82, 5.5, face)}
  {:else if mood === 'bored'}
    {@render stroked('M80 74V87M123 74V87', 30)}
    {@render dot(76, 69, 6.5, face)}
    {@render dot(119, 69, 6.5, face)}
  {:else if mood === 'mischievous'}
    <ellipse cx="80" cy="79" rx="14" ry="20" fill={line} />
    {@render dot(86, 73, 6, face)}
    {@render filled('M107 80H142A17.5 17.5 0 0 1 107 80Z', 7)}
    {@render dot(131, 86, 5, face)}
  {:else if mood === 'dizzy'}
    {@render stroked(spiral(77), 6)}
    {@render stroked(spiral(124), 6)}
  {:else if mood === 'smitten'}
    {@render filled(heart(78))}
    {@render filled(heart(123))}
  {:else if mood === 'starstruck'}
    {@render filled(star(78), 5, orange)}
    {@render filled(star(123), 5, orange)}
  {:else if mood === 'cool'}
    {@render filled('M58 62H147V80A20 20 0 0 1 107 80V74H98V80A20 20 0 0 1 58 80Z', 7)}
    {@render stroked('M58 64H18', 11)}
    {@render stroked('M82 72L73 84M131 72L122 84', 6, face)}
  {:else if mood === 'pirate'}
    {@render stroked('M22 92L146 40', 9)}
    {@render filled('M58 79L99 62V81A20.5 20.5 0 0 1 58 84Z', 6)}
    {@render stroked('M123 72V92', 18)}
  {/if}
  <path d={DUCK_PATHS.beak} fill={orange} />
  {#if mood === 'festive'}
    <g transform="rotate(-14 89 89)">
      {@render filled('M42 20L89 -48L136 20Q89 -2 42 20Z', 11, orange, line)}
      {@render dot(89, -50, 12)}
      {@render dot(88, -22, 5, face)}
      {@render dot(74, -3, 5, face)}
      {@render dot(102, -5, 5, face)}
    </g>
  {/if}
</svg>
