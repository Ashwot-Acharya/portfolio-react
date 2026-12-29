// A 49-weight network that learns Sudoku from 4×4 grids only.
//
// For one empty cell it looks at every filled cell and gives each a score, then adds up
// the scores for each number and picks the highest. All it knows about a pair of cells is
// how their coordinates match (same band? same line within the band? likewise across), so
// it has to discover rows, columns and boxes by itself. Those four facts exist at any
// size, which is why the same weights can be tried on bigger grids.
import { hash, random } from './random.js'

const HIDDEN = 8
const SIZE = 6 * HIDDEN + 1
const STEPS = 800
const FRAMES = 45
const range = (n) => Array.from({ length: n }, (_, i) => i)

function shuffle(list, rnd) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// How two cells relate, as four yes/no facts packed into one number from 0 to 15.
export function relation(n, i, j) {
  const N = n * n
  const r = Math.floor(i / N), c = i % N, s = Math.floor(j / N), d = j % N
  return (Math.floor(r / n) === Math.floor(s / n) ? 1 : 0) | (r % n === s % n ? 2 : 0) |
    (Math.floor(c / n) === Math.floor(d / n) ? 4 : 0) | (c % n === d % n ? 8 : 0)
}
// The true rule: same row, same column or same box. Used for marking, never for training.
const linked = (t) => (t & 3) === 3 || (t & 12) === 12 || (t & 5) === 5

function solvedGrid(n, rnd) {
  const N = n * n
  const lines = () => shuffle(range(n), rnd).flatMap((b) => shuffle(range(n), rnd).map((i) => b * n + i))
  const rows = lines(), cols = lines(), names = shuffle(range(N), rnd)
  return range(N * N).map((i) => {
    const r = rows[Math.floor(i / N)]
    return names[(n * (r % n) + Math.floor(r / n) + cols[i % N]) % N]
  })
}

// A training question: one empty cell whose answer the rules settle, because every other
// number is already in its row, column or box.
function question(n, clues, rnd) {
  const N = n * n
  for (;;) {
    const grid = solvedGrid(n, rnd)
    const cell = Math.floor(rnd() * N * N)
    const counts = range(N).map(() => new Float64Array(16))
    const ruledOut = new Set()
    for (let j = 0; j < N * N; j++) {
      if (j === cell || rnd() > clues) continue
      const t = relation(n, cell, j)
      counts[grid[j]][t]++
      if (linked(t)) ruledOut.add(grid[j])
    }
    if (ruledOut.size === N - 1) return { counts, answer: grid[cell] }
  }
}

// A puzzle that can be finished one settled cell at a time.
function puzzle(n, rnd) {
  const N = n * n
  const solution = solvedGrid(n, rnd)
  const peers = range(N * N).map((i) => range(N * N).filter((j) => j !== i && linked(relation(n, i, j))))
  const finishes = (start) => {
    const g = [...start]
    let empty = range(N * N).filter((i) => g[i] < 0)
    while (empty.length) {
      const left = empty.filter((i) => {
        if (new Set(peers[i].map((j) => g[j]).filter((v) => v >= 0)).size < N - 1) return true
        g[i] = solution[i]
        return false
      })
      if (left.length === empty.length) return false
      empty = left
    }
    return true
  }
  let grid = [...solution]
  const order = shuffle(range(N * N), rnd)
  const batch = Math.max(1, Math.round((N * N) / 40))
  const target = N * N * 0.5
  let gone = 0
  for (let i = 0; i < order.length && gone < target; i += batch) {
    const next = [...grid]
    const cells = order.slice(i, i + batch)
    cells.forEach((c) => { next[c] = -1 })
    if (finishes(next)) { grid = next; gone += cells.length }
  }
  return { n, grid, solution }
}

const FACTS = range(16).map((t) => range(4).map((b) => (t >> b) & 1 ? 1 : -1))

// The network: 4 facts in, 8 hidden units, 1 score out.
function forward(p) {
  return FACTS.map((x) => {
    const h = range(HIDDEN).map((k) => {
      let s = p[4 * HIDDEN + k]
      for (let q = 0; q < 4; q++) s += p[4 * k + q] * x[q]
      return Math.tanh(s)
    })
    return { h, score: h.reduce((s, y, k) => s + p[5 * HIDDEN + k] * y, p[SIZE - 1]) }
  })
}
const totals = (scores, counts) => counts.map((row) => row.reduce((s, c, t) => s + c * scores[t], 0))

// Share of empty cells filled correctly when the network finishes whole puzzles on its own.
function marks(set, scores) {
  let right = 0, all = 0
  for (const p of set) {
    const play = player(p, scores)
    for (let pick = play.choose(); pick; pick = play.choose()) {
      play.fill(pick)
      right += pick.value === p.solution[pick.cell]
      all++
    }
  }
  return right / all
}

export function learn(sizes, seed = 'a') {
  const rnd = random(hash(seed))
  const tests = sizes.map((n) => range({ 2: 30, 3: 10, 4: 4 }[n]).map(() => puzzle(n, rnd)))
  const p = Float64Array.from({ length: SIZE }, () => (rnd() * 2 - 1) * 0.7)
  const m = new Float64Array(SIZE), v = new Float64Array(SIZE)
  const at = [...new Set(range(FRAMES + 1).map((i) => Math.round(STEPS * (i / FRAMES) ** 2.2)))]
  const frames = []
  for (let t = 0; t <= STEPS; t++) {
    const out = forward(p)
    if (at.includes(t)) {
      const scores = out.map((o) => o.score)
      frames.push({ step: t, scores, right: tests.map((set) => marks(set, scores)) })
    }
    const pull = new Float64Array(16)
    for (let b = 0; b < 32; b++) {
      const { counts, answer } = question(2, 0.6, rnd)
      const sums = totals(out.map((o) => o.score), counts)
      const top = Math.max(...sums)
      const e = sums.map((x) => Math.exp(x - top))
      const z = e.reduce((s, x) => s + x, 0)
      counts.forEach((row, d) => row.forEach((c, k) => { pull[k] += ((e[d] / z - (d === answer)) * c) / 32 }))
    }
    const g = new Float64Array(SIZE)
    out.forEach(({ h }, t16) => {
      g[SIZE - 1] += pull[t16]
      h.forEach((y, k) => {
        g[5 * HIDDEN + k] += pull[t16] * y
        const d = pull[t16] * p[5 * HIDDEN + k] * (1 - y * y)
        g[4 * HIDDEN + k] += d
        for (let q = 0; q < 4; q++) g[4 * k + q] += d * FACTS[t16][q]
      })
    })
    for (let i = 0; i < SIZE; i++) {
      m[i] = 0.9 * m[i] + 0.1 * g[i]
      v[i] = 0.99 * v[i] + 0.01 * g[i] * g[i]
      p[i] -= (0.02 * (m[i] / (1 - 0.9 ** (t + 1)))) / (Math.sqrt(v[i] / (1 - 0.99 ** (t + 1))) + 1e-8)
    }
  }
  // Show the most typical puzzle of each size first, not the most flattering.
  const { scores, right } = frames[frames.length - 1]
  const off = (p, i) => Math.abs(marks([p], scores) - right[i])
  return { frames, sizes, puzzles: tests.map((set, i) => [...set].sort((a, b) => off(a, i) - off(b, i))) }
}

const tables = {}
function relations(n) {
  if (tables[n]) return tables[n]
  const cells = n ** 4
  const table = new Uint8Array(cells * cells)
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) table[i * cells + j] = relation(n, i, j)
  return (tables[n] = table)
}

// Lets the network fill a puzzle, always taking the cell it is most sure about.
export function player({ n, grid }, scores) {
  const N = n * n, cells = N * N
  const table = relations(n)
  const state = [...grid]
  const sums = new Float64Array(cells * N)
  const first = new Uint8Array(cells), second = new Uint8Array(cells)
  const rank = (i) => {
    let a = 0, b = 1
    if (sums[i * N + 1] > sums[i * N]) { a = 1; b = 0 }
    for (let d = 2; d < N; d++) {
      const x = sums[i * N + d]
      if (x > sums[i * N + a]) { b = a; a = d } else if (x > sums[i * N + b]) b = d
    }
    first[i] = a
    second[i] = b
  }
  const tell = (j) => {
    const d = state[j]
    for (let i = 0; i < cells; i++) if (state[i] < 0) sums[i * N + d] += scores[table[i * cells + j]]
  }
  state.forEach((x, j) => { if (x >= 0) tell(j) })
  for (let i = 0; i < cells; i++) if (state[i] < 0) rank(i)
  return {
    state,
    choose() {
      let cell = -1, sure = -1
      for (let i = 0; i < cells; i++) {
        if (state[i] >= 0) continue
        const lead = sums[i * N + first[i]] - sums[i * N + second[i]]
        if (lead > sure) { sure = lead; cell = i }
      }
      return cell < 0 ? null : { cell, value: first[cell] }
    },
    fill({ cell, value }) {
      state[cell] = value
      tell(cell)
      for (let i = 0; i < cells; i++) {
        if (state[i] >= 0) continue
        // Only one number's total moved, so most rankings still stand.
        if (value === first[i] || value === second[i] || sums[i * N + value] > sums[i * N + second[i]]) rank(i)
      }
    },
  }
}
