// Toy Learning With Errors encryption, one bit per column. Far too small to be secure.
export const Q = 257
export const DIM = 16

const below = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n
const gauss = () => Math.sqrt(-2 * Math.log((below(1e9) + 1) / 1e9)) * Math.cos((2 * Math.PI * below(1e9)) / 1e9)
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const mod = (x) => ((x % Q) + Q) % Q
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)

export const makeKey = () => list(DIM, () => below(Q))

// The random parts are kept apart so the noise can be turned up without redrawing them.
export const makeMask = (length) => list(length, () => ({ a: list(DIM, () => below(Q)), e: gauss() }))

export const encrypt = (bits, key, mask, noise) =>
  mask.map(({ a, e }, i) => ({ a, b: mod(dot(a, key) + Math.round(e * noise) + bits[i] * 128) }))

export const decrypt = (columns, key) =>
  columns.map(({ a, b }) => { const d = mod(b - dot(a, key)); return d > 64 && d < 193 ? 1 : 0 })

const toBits = (x, n) => [...x.toString(2).padStart(n, '0')].map(Number)
const chunks = (bits, n) => list(bits.length / n, (i) => parseInt(bits.slice(i * n, i * n + n).join(''), 2))

// Turns an address into bits and back: all of IPv4, the network half of IPv6.
export function encode(ip) {
  if (/^\d+(\.\d+){3}$/.test(ip ?? '')) {
    return { bits: ip.split('.').flatMap((x) => toBits(Number(x), 8)), show: (b) => chunks(b, 8).join('.') }
  }
  if (ip?.includes(':')) {
    const [head, tail] = ip.split('::').map((x) => (x ? x.split(':') : []))
    const groups = (tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head).slice(0, 4)
    if (groups.length === 4 && groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) {
      return { bits: groups.flatMap((g) => toBits(parseInt(g, 16), 16)), show: (b) => chunks(b, 16).map((x) => x.toString(16)).join(':') }
    }
  }
  return null
}
