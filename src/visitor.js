import { useEffect, useState } from 'react'
import { hash } from './random'

const FLAGS = ['blue', 'white', 'red', 'green', 'yellow']
const number = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null)

async function get(url, signal) {
  const res = await fetch(url, { signal, cache: 'no-store' })
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  return res
}

async function lookUp(signal) {
  try {
    const v = await (await get('/api/visitor', signal)).json()
    if (v.ip) return { ip: v.ip, lat: number(v.lat), lon: number(v.lon) }
  } catch {
    // Not deployed with functions; Cloudflare's own trace still has the address.
  }
  try {
    const ip = /^ip=([0-9a-f.:]+)$/m.exec(await (await get('/cdn-cgi/trace', signal)).text())?.[1]
    if (ip) return { ip }
  } catch {
    // Not on Cloudflare at all, such as local development.
  }
  return {}
}

// null until the lookup settles.
export function useVisitor() {
  const [visitor, setVisitor] = useState(null)
  useEffect(() => {
    let live = true
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 1800)
    lookUp(stop.signal).then((v) => live && setVisitor(v))
    return () => { live = false; clearTimeout(timer); stop.abort() }
  }, [])
  return visitor
}

export const flagFor = (seed) => FLAGS[hash(seed) % FLAGS.length]

// Sun's altitude in degrees; good to about a degree, plenty for day or night.
export function sunAltitude({ lat, lon }, date = new Date()) {
  const rad = Math.PI / 180
  const d = date / 86400000 - 10957.5
  const g = (357.529 + 0.98560028 * d) * rad
  const q = 280.459 + 0.98564736 * d
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = 23.439 * rad
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l))
  const dec = Math.asin(Math.sin(e) * Math.sin(l))
  const sidereal = (280.46061837 + 360.98564736629 * d + lon) * rad
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(sidereal - ra)) / rad
}

export function isDaytime(where) {
  if (where?.lat != null && where?.lon != null) return sunAltitude(where) > -0.8
  const h = new Date().getHours()
  return h >= 6 && h < 18
}

const PHONE = '(max-width: 699px), (max-height: 500px) and (pointer: coarse)'

export function usePhone() {
  const [phone, setPhone] = useState(() => matchMedia(PHONE).matches)
  useEffect(() => {
    const list = matchMedia(PHONE)
    const update = () => setPhone(list.matches)
    // Safari before 14 only has the older pair of names.
    if (!list.addEventListener) { list.addListener(update); return () => list.removeListener(update) }
    list.addEventListener('change', update)
    return () => list.removeEventListener('change', update)
  }, [])
  return phone
}
