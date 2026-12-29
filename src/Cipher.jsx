import { useMemo, useState } from 'react'
import { Q, decrypt, encode, encrypt, makeKey, makeMask } from './lattice'

export default function Cipher({ ip }) {
  const message = useMemo(() => encode(ip) ?? encode('127.0.0.1'), [ip])
  const known = encode(ip) !== null
  const [round, setRound] = useState(0)
  const [noise, setNoise] = useState(8)
  const [open, setOpen] = useState(false)
  const { key, mask } = useMemo(() => ({ key: makeKey(), mask: makeMask(message.bits.length) }), [message, round])
  const columns = useMemo(() => encrypt(message.bits, key, mask, noise), [message, key, mask, noise])
  const result = decrypt(columns, key)
  const wrong = result.filter((b, i) => b !== message.bits[i]).length

  let verdict = 'Locked. Without the key, this is all anyone sees.'
  if (open) {
    verdict = wrong
      ? `Too much noise: ${wrong} of ${result.length} bits came out wrong, even with the key.`
      : noise ? 'The key cancels the noise and the address comes back.' : 'It works, but with no noise a thief could solve for the key with school algebra.'
  }

  return (
    <section id="cipher" className="band flip cipher">
      <div>
        <h2>{known ? 'Your address, encrypted' : 'An address, encrypted'}</h2>
        <p>
          Every site you visit sees your IP address. Here is {known ? 'yours' : 'a sample one'}, locked with a toy version of the lattice maths behind
          post-quantum encryption. Each column hides one bit under a little random noise. That noise is what is believed to make the full-size
          version hard to break, even for a quantum computer.
        </p>
        <p className="secret">{open ? message.show(result) : '•••••••••'}</p>
        <p className="verdict" aria-live="polite">{verdict}</p>
        <div className="controls">
          <button type="button" onClick={() => setOpen(!open)}>{open ? 'Lock it' : 'Use the key'}</button>
          <button type="button" onClick={() => setRound(round + 1)}>Encrypt again</button>
          <label className="scrub">
            <span>Noise</span>
            <input id="noise" type="range" min="0" max="80" value={noise} onChange={(e) => setNoise(Number(e.target.value))} />
          </label>
        </div>
      </div>
      <figure>
        <div className="lattice" role="img" aria-label="Encrypted address shown as a field of shaded squares">
          {columns.map(({ a, b }, i) => (
            <div key={i}>
              {a.map((x, j) => <i key={j} style={{ opacity: x / Q }} />)}
              <i className="sum" style={{ opacity: 0.15 + (0.85 * b) / Q }} />
            </div>
          ))}
        </div>
        <figcaption>Encrypt again and the whole picture changes, though the address inside stays the same. It happens in your browser and nothing is saved.</figcaption>
      </figure>
    </section>
  )
}
