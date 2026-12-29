import { useEffect, useRef } from 'react'
import { player, relation } from './learn'

const TRAIN_MS = 14000
const PACE = { 2: 1100, 3: 300, 4: 75 } // milliseconds per cell filled
const REST_MS = 2600
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => x * x * (3 - 2 * x)

// Draws the grid as a network: every cell is a node, and lines show which filled cells
// the model weighs up before filling the ringed one.
// `control` is a ref the page calls into: train(), scrub(frame), show(size index).
export default function Network({ model, control, onProgress }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!model) return
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const touch = matchMedia('(pointer: coarse)').matches
    const last = model.frames.length - 1
    // Slow devices drop to a lighter mode: fewer pixels and fainter lines left out.
    let lite = false, slow = 0, dirty = true, styled = 0, colours = null
    let raf = 0, before = 0, visible = true, sent = '', width = 0, height = 0, look = -1
    // Set by begin() below.
    let frame = still ? last : 0, training = !still, tour = !still
    let size = 0, game, pick, t = 0, rest = 0, filled = 0, wrong = 0, bad = new Set(), grow = 1

    // Each size steps through its own list of puzzles.
    const turn = model.sizes.map(() => 0)
    const puzzle = () => model.puzzles[size][turn[size]]

    const begin = (index) => {
      if (index !== size) grow = 0
      size = index
      game = player(puzzle(), model.frames[Math.floor(frame)].scores)
      pick = game.choose()
      t = rest = filled = wrong = 0
      bad = new Set()
      look = -1
      dirty = true
      if (still) while (pick) commit()
    }
    const commit = () => {
      game.fill(pick)
      filled++
      if (pick.value !== puzzle().solution[pick.cell]) { wrong++; bad.add(pick.cell) }
      pick = game.choose()
      t = 0
    }
    begin(0)
    control.current = {
      train: () => { frame = 0; training = tour = true; begin(0) },
      scrub: (f) => { frame = f; training = tour = false; begin(size) },
      show: (i) => {
        if (training) frame = last
        else if (i === size) turn[i] = (turn[i] + 1) % model.puzzles[i].length
        training = tour = false
        begin(i)
      },
    }

    const measure = () => {
      const box = canvas.getBoundingClientRect()
      const dpr = Math.min(lite ? 1 : touch ? 1.5 : 2, window.devicePixelRatio || 1)
      dirty = true
      width = box.width
      height = box.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    // Boxes sit slightly apart, so the grid's structure is visible without any ruling.
    const scene = (n) => {
      const N = n * n
      const gap = 0.42
      const span = N + gap * (n - 1)
      const unit = (Math.min(width, height) * 0.94) / span
      const place = (k) => (k + 0.5 + gap * Math.floor(k / n) - span / 2) * unit
      const nodes = Array.from({ length: N * N }, (_, i) => [width / 2 + place(i % N), height / 2 + place(Math.floor(i / N))])
      return { N, unit, nodes }
    }

    const update = (dt) => {
      grow = clamp(grow + dt / 500)
      if (training) {
        const { right } = model.frames[Math.floor(frame)]
        // Linger where small grids work and bigger ones don't.
        frame = Math.min(last, frame + (dt / TRAIN_MS) * last * (right[0] > 0.95 && right[1] < 0.9 ? 0.45 : 1))
        t += dt / 900
        if (t >= 1) {
          // While learning, just move on to another empty cell.
          const holes = model.puzzles[0][turn[0]].grid.flatMap((x, i) => (x < 0 ? [i] : []))
          pick = { cell: holes[(holes.indexOf(pick.cell) + 3) % holes.length], value: -1 }
          t = 0
        }
        if (frame >= last) { training = false; begin(0) }
        return
      }
      if (pick) {
        for (t += dt / PACE[model.sizes[size]]; t >= 1 && pick;) { const extra = t - 1; commit(); t = extra }
      } else if (tour && size < model.sizes.length - 1) {
        rest += dt
        if (rest > REST_MS) begin(size + 1)
      }
    }

    const active = () => training || pick || grow < 1 || (tour && size < model.sizes.length - 1)

    const draw = (now) => {
      raf = requestAnimationFrame(draw)
      if (!visible || !width) return
      const passed = now - (before || now)
      if ((touch || lite) && before && passed < 30) return
      before = now
      const dt = Math.min(60, passed)
      if (!still) {
        // Checked before the update too, so the very last step still gets drawn.
        if (active()) dirty = true
        update(dt)
      }
      if (now < styled) dirty = true
      if (!dirty) return
      dirty = false
      const begun = performance.now()

      if (!colours || now < styled) {
        const css = getComputedStyle(document.documentElement)
        colours = ['--ink', '--bg', '--mark', '--on-mark'].map((x) => css.getPropertyValue(x).trim())
      }
      const [ink, bg, mark, onMark] = colours
      const n = model.sizes[size]
      const { N, unit, nodes } = scene(n)
      const { state } = game
      const { grid } = puzzle()
      const lo = model.frames[Math.floor(frame)].scores, hi = model.frames[Math.min(last, Math.floor(frame) + 1)].scores
      const scores = lo.map((x, i) => x + (hi[i] - x) * (frame % 1))
      ctx.clearRect(0, 0, width, height)
      const asking = look >= 0 ? look : pick ? pick.cell : -1

      if (asking >= 0) {
        const [x0, y0] = nodes[asking]
        const strongest = Math.max(...scores.slice(0, 15).map(Math.abs)) || 1
        for (let j = 0; j < N * N; j++) {
          if (j === asking || state[j] < 0) continue
          const w = Math.abs(scores[relation(n, asking, j)]) / strongest
          if (w < (lite || n > 3 ? 0.12 : 0.03)) continue
          const [x1, y1] = nodes[j]
          // Bow the line so it doesn't hide behind the cells in between.
          const cx = (x0 + x1) / 2 - (y1 - y0) * 0.16, cy = (y0 + y1) / 2 + (x1 - x0) * 0.16
          ctx.strokeStyle = w > 0.35 ? mark : ink
          ctx.globalAlpha = (w > 0.35 ? 0.35 + 0.65 * w : 0.18 + w) * ease(grow)
          ctx.lineWidth = Math.max(0.6, unit * 0.13 * w)
          ctx.beginPath()
          ctx.moveTo(x1, y1)
          ctx.quadraticCurveTo(cx, cy, x0, y0)
          ctx.stroke()
          if (n < 4 && look < 0 && w > 0.35 && !still && !lite) {
            const s = ease(clamp(t * 1.25)), r = 1 - s
            ctx.globalAlpha = 1
            ctx.fillStyle = mark
            ctx.beginPath()
            ctx.arc(r * r * x1 + 2 * r * s * cx + s * s * x0, r * r * y1 + 2 * r * s * cy + s * s * y0, unit * 0.085, 0, 7)
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1
      }

      const R = unit * 0.39 * (0.6 + 0.4 * ease(grow))
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      for (let i = 0; i < N * N; i++) {
        const [x, y] = nodes[i]
        const given = grid[i] >= 0, has = state[i] >= 0, off = bad.has(i), now = i === asking
        ctx.beginPath()
        ctx.arc(x, y, R, 0, 7)
        ctx.fillStyle = given ? ink : off ? mark : bg
        ctx.fill()
        ctx.strokeStyle = now ? mark : ink
        ctx.globalAlpha = has || now ? 1 : 0.45
        ctx.lineWidth = Math.max(1, unit * (now ? 0.09 : 0.03))
        ctx.stroke()
        ctx.globalAlpha = 1
        if (has || now) {
          const px = R * (N > 9 ? 1.02 : 1.15)
          ctx.font = `${given || off ? 700 : 600} ${px}px 'Anek Devanagari', sans-serif`
          ctx.fillStyle = given ? bg : off ? onMark : ink
          ctx.fillText(has ? state[i] + 1 : '?', x, y + px * 0.34)
        }
        if (off) {
          ctx.strokeStyle = onMark
          ctx.lineWidth = Math.max(1.2, unit * 0.05)
          ctx.beginPath()
          ctx.moveTo(x - R * 0.7, y + R * 0.7)
          ctx.lineTo(x + R * 0.7, y - R * 0.7)
          ctx.stroke()
        }
      }

      const progress = { frame: Math.floor(frame), training, size, filled, wrong, done: !training && !pick }
      const key = JSON.stringify(progress)
      if (key !== sent) { sent = key; onProgress(progress) }

      // A run of slow frames means this device needs the lighter mode.
      slow = performance.now() - begun > 14 || passed > 70 ? slow + 1 : Math.max(0, slow - 0.5)
      if (!lite && slow > 12) { lite = true; measure() }
    }

    const find = (e) => {
      const box = canvas.getBoundingClientRect()
      const { unit, nodes } = scene(model.sizes[size])
      look = nodes.findIndex(([x, y]) => Math.hypot(x - e.clientX + box.left, y - e.clientY + box.top) < unit * 0.5)
      dirty = true
    }
    const leave = () => { if (look >= 0) { look = -1; dirty = true } }
    const events = { pointerdown: find, pointermove: find, pointerleave: leave }
    Object.keys(events).forEach((k) => canvas.addEventListener(k, events[k]))
    // Colours fade when the visitor's theme arrives, so keep redrawing for a moment.
    const theme = new MutationObserver(() => { styled = performance.now() + 700 })
    theme.observe(document.documentElement, { attributes: true })
    window.addEventListener('resize', measure)
    const resize = window.ResizeObserver && new ResizeObserver(measure)
    if (resize) resize.observe(canvas)
    const seen = window.IntersectionObserver && new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting })
    if (seen) seen.observe(canvas)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true })
    measure()
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
      if (resize) resize.disconnect()
      if (seen) seen.disconnect()
      theme.disconnect()
      Object.keys(events).forEach((k) => canvas.removeEventListener(k, events[k]))
    }
  }, [model, control, onProgress])

  return (
    <canvas
      ref={ref}
      className="network"
      role="img"
      aria-label="A Sudoku grid drawn as a network. Lines run from the filled cells to the cell being solved, thicker where the model pays more attention"
    />
  )
}
