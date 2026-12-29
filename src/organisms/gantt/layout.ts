import type { HTMLAnchorAttributes } from 'svelte/elements'

export interface GanttStretch {
  start: string
  end: string
}

export interface GanttBar {
  id: string
  name: string
  start: string
  end?: string
  working: GanttStretch[]
  link?: HTMLAnchorAttributes
  selected?: boolean
}

export interface GanttWorker {
  id: string
  name: string
  detail?: string
  bars: GanttBar[]
  parts?: GanttPart[]
  workers?: GanttWorker[]
}

export type GanttPart = {
  id: string
  title: string
  detail?: string
  after?: string[]
  workers?: GanttWorker[]
} & ({ state: 'planned' } | { state: 'started'; start: string } | { state: 'done' | 'cancelled'; start: string; end: string })

export interface GanttGap {
  start: string
  end: string
}

export interface PlacedBar {
  bar: GanttBar
  start: number
  end: number
  worked: number
  working: { x: number; width: number }[]
  x: number
  y: number
  width: number
}

interface Row {
  id: string
  level: number
  tinted: boolean
  folds: boolean
  open: boolean
}

interface WorkerRow extends Row {
  kind: 'worker'
  worker: GanttWorker
  planRows: number
}

interface PartRow extends Row {
  kind: 'part'
  part: GanttPart
}

interface Placed {
  y: number
  height: number
}

export type PlacedWorker = WorkerRow & Placed & { bars: PlacedBar[] }
export type PlacedPart = PartRow & Placed & { x: number; line: { width: number; start: number; end: number } | null; note: string }
export type PlacedRow = PlacedWorker | PlacedPart

interface Scale {
  slotMinutes: number
  slotWidth: number
  minAxisWidth?: number
}

interface Piece {
  from: number
  to: number
  x: number
  width: number
}

export const BAR_HEIGHT = 20
const NOW_FLAG_ROOM = 88
export const MIN_AXIS_WIDTH = 4096
const BAR_ROW_HEIGHT = 32
const PART_HEIGHT = 36
const LINE_MIDDLE = 30
const LINE_CAP = 2
const ARROW_RUN = 10
const GAP_WIDTH = 72
const INSET = 3
const MIN_BAR = 6
const MIN_STRETCH = 2
const TICK_SPACING = 90
const TICK_LABEL_ROOM = 40
const DAY_TICK_LABEL_ROOM = 84
const TICK_MINUTES = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440]
const DAY = 1440

function parseTime(iso: string): number {
  const local = iso.trim().replace(/(Z|[+-]\d{2}:?\d{2})$/, '')
  const [date, time = '00:00'] = local.split(/[T ]/)
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi, s = 0] = time.split(':').map(Number)
  return Date.UTC(y, mo - 1, d, h, mi) / 60_000 + s / 60
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const toDate = (min: number) => new Date(Math.round(min * 60_000))
const twoDigits = (value: number) => String(value).padStart(2, '0')

export function formatClock(min: number): string {
  const date = toDate(min)
  return `${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())}`
}

const formatShortDate = (min: number) => {
  const date = toDate(min)
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`
}

export const formatDate = (min: number) => `${WEEKDAYS[toDate(min).getUTCDay()]}, ${formatShortDate(min)}`
const dayOf = (min: number) => Math.floor(min / DAY)

export function formatDuration(minutes: number): string {
  const total = Math.floor(minutes + 1e-6)
  if (total < 1) return 'under a minute'
  const d = Math.floor(total / DAY)
  const h = Math.floor((total % DAY) / 60)
  const m = total % 60
  if (d) return h ? `${d} d ${h} h` : `${d} d`
  if (h) return m ? `${h} h ${m} min` : `${h} h`
  return `${m} min`
}

type Toggled = Record<string, boolean>

const isWorkOpen = ({ bars, parts = [], workers = [] }: GanttWorker): boolean =>
  bars.some((bar) => !bar.end) || workers.some(isWorkOpen) || parts.some(isPartOpen)

const isPartOpen = ({ state, workers = [] }: GanttPart): boolean => state === 'started' || workers.some(isWorkOpen)

function workerRows(worker: GanttWorker, toggled: Toggled, level = 0, tinted = false, root = true): (WorkerRow | PartRow)[] {
  const folds = !!worker.parts?.length
  const open = !folds || (toggled[worker.id] ?? (root || isWorkOpen(worker)))
  const plan = open ? (worker.parts ?? []).flatMap((part) => partRows(part, toggled, root ? 0 : level + 1, tinted)) : []
  const others = open ? (worker.workers ?? []).flatMap((other) => workerRows(other, toggled, level + 1, tinted, false)) : []
  return [
    { kind: 'worker', id: worker.id, worker, level, tinted, folds, open, planRows: root ? 0 : plan.length },
    ...plan,
    ...others,
  ]
}

function partRows(part: GanttPart, toggled: Toggled, level: number, tinted: boolean): (WorkerRow | PartRow)[] {
  const workers = part.workers ?? []
  const open = toggled[part.id] ?? isPartOpen(part)
  return [
    { kind: 'part', id: part.id, part, level, tinted, folds: workers.length > 0, open },
    ...(open ? workers.flatMap((worker) => workerRows(worker, toggled, level, true, false)) : []),
  ]
}

const allParts = (workers: GanttWorker[]): GanttPart[] =>
  workers.flatMap(({ parts = [], workers = [] }) => [
    ...parts.flatMap((part) => [part, ...allParts(part.workers ?? [])]),
    ...allParts(workers),
  ])

const allBars = (workers: GanttWorker[]): GanttBar[] =>
  workers.flatMap(({ bars, parts = [], workers = [] }) => [
    ...bars,
    ...allBars(parts.flatMap((part) => part.workers ?? [])),
    ...allBars(workers),
  ])

export function layoutGantt(
  workers: GanttWorker[],
  { slotMinutes, slotWidth, minAxisWidth = 0 }: Scale,
  now?: string,
  gaps: GanttGap[] = [],
  toggled: Toggled = {},
) {
  const pxPerMinute = slotWidth / slotMinutes
  const tickMinutes = TICK_MINUTES.find((i) => i * pxPerMinute >= TICK_SPACING) ?? DAY

  const parts = allParts(workers)
  const titles = new Map(parts.map((part) => [part.id, part.title]))
  const nowAt = now ? parseTime(now) : null
  const times = [
    ...allBars(workers).flatMap((bar) => [bar, ...bar.working]),
    ...parts.map((part) => ({ start: undefined, end: undefined, ...part })),
    ...gaps,
  ].flatMap(({ start, end }) => [start, end].flatMap((time) => (time ? [parseTime(time)] : [])))
  if (nowAt !== null) times.push(nowAt)
  const anchor = times.length ? Math.min(...times) : parseTime(new Date().toISOString().slice(0, 16))
  const latest = times.length ? Math.max(...times) : anchor
  const horizon = nowAt ?? latest
  const first = Math.floor(anchor / tickMinutes) * tickMinutes
  const last = Math.max(Math.ceil(latest / tickMinutes) * tickMinutes, first + tickMinutes)

  const pieces: Piece[] = []
  const placedGaps: (Piece & { duration: string })[] = []
  let cursor = first
  let offset = 0
  const addPiece = (to: number, width: number) => {
    const piece = { from: cursor, to, x: offset, width }
    pieces.push(piece)
    cursor = to
    offset += width
    return piece
  }
  const idle = gaps.map((gap) => ({ from: parseTime(gap.start), to: parseTime(gap.end) }))
  for (const gap of idle.sort((a, b) => a.from - b.from)) {
    const from = Math.max(gap.from, cursor)
    if (gap.to <= from) continue
    if (from > cursor) addPiece(from, (from - cursor) * pxPerMinute)
    const piece = addPiece(gap.to, GAP_WIDTH)
    placedGaps.push({ ...piece, duration: formatDuration(piece.to - piece.from) })
  }
  if (last > cursor) addPiece(last, (last - cursor) * pxPerMinute)

  const x = (t: number) => {
    const piece = pieces.find((p) => t <= p.to) ?? pieces[pieces.length - 1]
    const within = Math.min(Math.max(t, piece.from), piece.to) - piece.from
    return piece.x + (within / (piece.to - piece.from)) * piece.width
  }
  const placedNow = nowAt === null ? null : { x: x(nowAt), label: formatClock(nowAt) }
  const pictureWidth = Math.max(offset, placedNow ? placedNow.x + NOW_FLAG_ROOM : 0)
  const width = Math.max(pictureWidth, minAxisWidth)
  if (width > offset) addPiece(cursor + (width - offset) / pxPerMinute, width - offset)
  const linear = pieces.filter((piece) => !placedGaps.some((gap) => gap.x === piece.x))

  const extent = (start: number, end: number) => ({
    x: x(start) + INSET,
    width: Math.max(MIN_BAR, x(end) - x(start) - INSET * 2),
  })

  const placeBar = (bar: GanttBar): Omit<PlacedBar, 'y'> => {
    const start = parseTime(bar.start)
    const end = Math.max(start, bar.end ? parseTime(bar.end) : horizon)
    const place = extent(start, end)
    const spans = bar.working.map((stretch) => {
      const from = parseTime(stretch.start)
      return { from, to: Math.max(from, parseTime(stretch.end)) }
    })
    const working = spans.map(({ from, to }) => {
      const left = Math.min(Math.max(x(from), place.x), place.x + place.width - MIN_STRETCH)
      const right = Math.min(Math.max(x(to), left + MIN_STRETCH), place.x + place.width)
      return { x: left - place.x, width: right - left }
    })
    return {
      bar,
      start,
      end,
      ...place,
      worked: spans.reduce((sum, { from, to }) => sum + to - from, 0),
      working: joinStretches(working),
    }
  }

  const placeWorker = (row: WorkerRow, y: number): PlacedWorker => {
    const lineEnds: number[] = []
    const bars = row.worker.bars
      .map(placeBar)
      .sort((a, b) => a.start - b.start || a.end - b.end)
      .map((placed) => {
        const left = placed.x - INSET
        const right = placed.x + placed.width + INSET
        const free = lineEnds.findIndex((end) => end <= left + 0.01)
        const line = free === -1 ? lineEnds.length : free
        lineEnds[line] = right
        return { ...placed, y: y + line * BAR_ROW_HEIGHT + (BAR_ROW_HEIGHT - BAR_HEIGHT) / 2 }
      })
    return { ...row, y, height: Math.max(1, lineEnds.length) * BAR_ROW_HEIGHT, bars }
  }

  const placePart = (row: PartRow, y: number): PlacedPart => {
    const { part } = row
    const placed = { ...row, y, height: PART_HEIGHT }
    const noted = (state: string) => [state, row.open && part.detail].filter(Boolean).join(' · ')
    if (part.state === 'planned') return { ...placed, x: x(horizon) + 1, line: null, note: noted(waitsFor(part, titles)) }
    const start = parseTime(part.start)
    const end = part.state === 'started' ? horizon : parseTime(part.end)
    const line = extent(start, end)
    return { ...placed, x: line.x, line: { width: line.width, start, end }, note: noted(part.state === 'cancelled' ? 'cancelled' : '') }
  }

  const rows: PlacedRow[] = []
  let height = 0
  for (const row of workers.flatMap((worker) => workerRows(worker, toggled))) {
    const placed = row.kind === 'worker' ? placeWorker(row, height) : placePart(row, height)
    rows.push(placed)
    height += placed.height
  }

  const rails = rows.flatMap((row, i) => {
    if (row.kind === 'part' || !row.planRows) return []
    const end = rows[i + row.planRows]
    return [{ id: row.id, level: row.level, top: row.y + row.height - 6, bottom: end.y + end.height - 6 }]
  })

  const lines = new Map(rows.flatMap((row) => (row.kind === 'part' && row.line ? [[row.id, row] as const] : [])))
  const arrows = [...lines.values()].flatMap((to) =>
    (to.part.after ?? []).flatMap((id) => {
      const from = lines.get(id)
      if (!from) return []
      const start: Point = [from.x + from.line!.width, from.y + LINE_MIDDLE]
      return [{ id: `${id}>${to.id}`, d: routeArrow(from.x, start, [to.x - 1, to.y + LINE_MIDDLE]) }]
    }),
  )

  const days: { label: string; x: number; width: number }[] = []
  const ticks: { x: number; label: string }[] = []
  const tickLines: number[] = []
  let labelledDay = dayOf(first)
  for (const piece of linear) {
    for (let t = piece.from; t < piece.to; t = (dayOf(t) + 1) * DAY) {
      const label = formatDate(t)
      if (days.at(-1)?.label !== label) days.push({ label, x: days.length ? x(t) : 0, width: 0 })
    }
    const at: number[] = []
    for (let t = Math.ceil(piece.from / tickMinutes) * tickMinutes; t < piece.to; t += tickMinutes) {
      at.push(t)
      tickLines.push(x(t))
    }
    if (at[0] !== piece.from && (!at.length || (at[0] - piece.from) * pxPerMinute > TICK_SPACING)) at.unshift(piece.from)
    for (const t of at) {
      const tickX = x(t)
      const changed = dayOf(t) !== labelledDay
      if (piece.x + piece.width - tickX < (changed ? DAY_TICK_LABEL_ROOM : TICK_LABEL_ROOM)) continue
      labelledDay = dayOf(t)
      ticks.push({ x: tickX, label: changed ? `${formatShortDate(t)} ${formatClock(t)}` : formatClock(t) })
    }
  }
  days.forEach((day, i) => (day.width = (days[i + 1]?.x ?? width) - day.x))

  return {
    days,
    ticks,
    tickLines,
    linear,
    gaps: placedGaps,
    rows,
    rails,
    arrows,
    pictureWidth,
    height,
    pxPerMinute,
    now: placedNow,
  }
}

function waitsFor({ after = [] }: GanttPart, titles: Map<string, string>): string {
  const known = after.flatMap((id) => titles.get(id) ?? [])
  if (!known.length) return 'planned'
  return known.length === 1 ? `after ${known[0]}` : `after ${known.length} parts`
}

function joinStretches(stretches: { x: number; width: number }[]) {
  const joined: { x: number; width: number }[] = []
  for (const stretch of stretches.sort((a, b) => a.x - b.x)) {
    const last = joined.at(-1)
    if (last && stretch.x - (last.x + last.width) < 1) {
      last.width = Math.max(last.width, stretch.x + stretch.width - last.x)
    } else {
      joined.push(stretch)
    }
  }
  return joined
}

type Point = [x: number, y: number]

function routeArrow(left: number, [x1, y1]: Point, [x2, y2]: Point): string {
  const down = y2 > y1 ? 1 : -1
  const turn = Math.min(x1 + ARROW_RUN, x2 - ARROW_RUN)
  if (turn >= x1) return roundedPath([[x1, y1], [turn, y1], [turn, y2], [x2, y2]], 6)
  if (turn >= left + LINE_CAP) return roundedPath([[turn, y1 + down * LINE_CAP], [turn, y2], [x2, y2]], 6)
  const between = y1 + down * (BAR_ROW_HEIGHT / 2)
  return roundedPath([[x1, y1], [x1 + ARROW_RUN, y1], [x1 + ARROW_RUN, between], [turn, between], [turn, y2], [x2, y2]], 6)
}

function roundedPath(pts: Point[], r: number) {
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]
    const [cx, cy] = pts[i]
    const [nx, ny] = pts[i + 1]
    const inLen = Math.hypot(cx - px, cy - py)
    const outLen = Math.hypot(nx - cx, ny - cy)
    const k = Math.min(r, inLen / 2, outLen / 2)
    const ax = cx - ((cx - px) / (inLen || 1)) * k
    const ay = cy - ((cy - py) / (inLen || 1)) * k
    const bx = cx + ((nx - cx) / (outLen || 1)) * k
    const by = cy + ((ny - cy) / (outLen || 1)) * k
    d += ` L${ax} ${ay} Q${cx} ${cy} ${bx} ${by}`
  }
  const [lx, ly] = pts[pts.length - 1]
  return d + ` L${lx} ${ly}`
}
