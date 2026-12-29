import { useEffect, useRef, useState } from 'react'
import Cipher from './Cipher'
import Network from './Network'
import { learn } from './learn'
import { flagFor, isDaytime, usePhone, useVisitor } from './visitor'
import { projects } from './data/projects'
import { papers, preprint } from './data/papers'

const CV = '/Ashwot_Acharya_FlowCV_Resume_2026-08-21.pdf'
const SECTIONS = [['preprint', 'Preprint'], ['projects', 'Projects'], ['about', 'About'], ['contact', 'Contact']]
const OLD_PATHS = { '/projects': 'projects', '/papers': 'preprint', '/contactme': 'contact' }

const SIZES = [2, 3, 4] // box sizes: 4×4, 9×9 and 16×16 grids
const name = (n) => `${n * n}×${n * n}`

function Nav() {
  return (
    <nav className="nav" aria-label="Sections">
      {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      <a href={CV} download>CV</a>
    </nav>
  )
}

// Trains in a worker so the page stays responsive.
function useModel() {
  const [model, setModel] = useState(null)
  useEffect(() => {
    let live = true, worker
    // Older browsers may not run the worker, so train on the page itself instead.
    const here = () => setTimeout(() => live && setModel(learn(SIZES)), 50)
    try {
      worker = new Worker(new URL('./learn.worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = (e) => setModel(e.data)
      worker.onerror = here
      worker.postMessage(SIZES)
    } catch {
      here()
    }
    return () => { live = false; if (worker) worker.terminate() }
  }, [])
  return model
}

const percent = (x) => `${Math.floor(x * 100)}%`

function narrate(model, { frame, training, size, filled, wrong, done }) {
  if (!model) return 'Learning…'
  const { right } = model.frames[frame]
  if (training) {
    if (right[0] < 0.95) return 'Still guessing. It looks everywhere.'
    if (right[1] < 0.9) return 'It can do 4×4 now, but 9×9 breaks it.'
    return '9×9 works too, and it has never seen one.'
  }
  const grid = name(model.sizes[size])
  if (!done) return `Solving ${grid}: ${filled} filled${wrong ? `, ${wrong} wrong` : ''}.`
  if (!wrong && right[size] < 0.995) return `Solved this ${grid}, but it fails on others. Tap ${grid} for another.`
  if (!wrong) return size ? `Solved ${grid} without a mistake. It only ever trained on 4×4.` : `Solved ${grid} without a mistake.`
  return `${grid} breaks it: ${wrong} of ${filled} wrong here.`
}

function Hero({ phone }) {
  const model = useModel()
  const control = useRef(null)
  const [progress, setProgress] = useState({ frame: 0, training: true, size: 0, filled: 0, wrong: 0, done: false })
  const last = model ? model.frames.length - 1 : 1
  const right = model?.frames[progress.frame].right

  return (
    <header className="hero">
      <div className="hero-text">
        <Nav />
        <div className="intro">
          <h1>Ashwot Acharya</h1>
          <p className="lede">
            Researcher in machine learning, post-quantum cryptography and graph theory. I want to know what a model has really
            learned, and which mathematics will still keep a secret when quantum computers arrive.
          </p>
        </div>
        <div className="note">
          <p className="rule">
            {phone
              ? <>This tiny neural network is learning Sudoku from 4×4 grids. <b>Will it still work on bigger ones?</b></>
              : <>This tiny neural network is learning Sudoku from 4×4 grids, without being told the rules. The lines show which cells it looks at; drag to turn it. <b>Will it still work on bigger grids?</b></>}
          </p>
          <p className="status">{narrate(model, progress)}</p>
          <div className="scores" role="group" aria-label="Cells filled correctly at each grid size. Choose one to watch it.">
            {SIZES.map((n, i) => (
              <button type="button" key={n} disabled={!model} aria-pressed={progress.size === i} onClick={() => control.current.show(i)}>
                <span>{name(n)}</span>
                <span className="bar"><i style={{ width: percent(right?.[i] ?? 0) }} /></span>
                <b>{percent(right?.[i] ?? 0)}</b>
              </button>
            ))}
          </div>
          <div className="controls">
            <button type="button" disabled={!model} onClick={() => control.current.train()}>Watch it learn again</button>
            {!phone && (
              <label className="scrub">
                <span>Training</span>
                <input id="training" type="range" min="0" max={last} value={progress.frame} disabled={!model}
                  onChange={(e) => control.current.scrub(Number(e.target.value))} />
              </label>
            )}
          </div>
        </div>
      </div>
      <Network model={model} control={control} onProgress={setProgress} />
    </header>
  )
}

function Paper({ paper, phone, open, onOpen }) {
  return (
    <article className={paper.doi ? 'lead' : undefined}>
      <h3>{paper.title}</h3>
      <p className="meta">{paper.date}, {paper.pages} pages. {paper.authors}.</p>
      <p>{paper.abstract}</p>
      {paper.doi && <p className="doi">DOI: <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noopener noreferrer">{paper.doi}</a></p>}
      {phone ? <a className="pdf" href={paper.pdf}>Open PDF</a> : (
        <button type="button" aria-expanded={open} onClick={onOpen}>{open ? 'Close' : 'Read here'}</button>
      )}
    </article>
  )
}

function Papers({ id, title, list, phone, className }) {
  const [open, setOpen] = useState(null)
  const paper = phone ? null : list.find((p) => p.pdf === open)
  return (
    <section id={id} className={`band ${className}`}>
      <h2>{title}</h2>
      <div className={paper ? 'papers reading' : 'papers'}>
        <div className="paper-list">
          {list.map((p) => (
            <Paper key={p.pdf} paper={p} phone={phone} open={open === p.pdf} onOpen={() => setOpen(open === p.pdf ? null : p.pdf)} />
          ))}
        </div>
        {paper && <iframe key={paper.pdf} src={paper.pdf} title={paper.title} />}
      </div>
    </section>
  )
}

function Now() {
  return (
    <section id="now" className="band now">
      <div>
        <h2>Working on now</h2>
        <p className="question">When a small language model solves a Sudoku, what is it actually doing?</p>
        <p>
          I’m opening up small language models to see how they represent a puzzle inside. Do they learn a general algorithm, or a
          large collection of patterns that happen to work? And if there is an algorithm, does it survive when the grid grows?
        </p>
        <p>
          The demo at the top of this page is a toy of that experiment: a network with just 49 weights, not a language model. It
          trains on 4×4 grids, then has to finish bigger ones by itself.
        </p>
      </div>
      <figure>
        <div className="grids" role="img" aria-label="Sudoku grids of growing size: 4 by 4, 9 by 9, 16 by 16 and 25 by 25">
          {[2, 3, 4, 5].map((n) => (
            <div key={n}>
              <svg viewBox="0 0 400 400" aria-hidden="true">
                {Array.from({ length: n * n + 1 }, (_, i) => {
                  const at = 3 + (394 * i) / (n * n)
                  return <path key={i} d={`M${at} 0V400M0 ${at}H400`} strokeWidth={i % n ? 1.2 : 5} opacity={i % n ? 0.6 : 1} />
                })}
              </svg>
              <span>{n * n}×{n * n}</span>
            </div>
          ))}
        </div>
        <figcaption>The rules never change, only the size. A real algorithm should carry over from one grid to the next.</figcaption>
      </figure>
    </section>
  )
}

// True once the element has scrolled into view. Always true where that can't be observed.
function useSeen() {
  const ref = useRef(null)
  const [seen, setSeen] = useState(() => !window.IntersectionObserver)
  useEffect(() => {
    if (seen) return
    const watch = new IntersectionObserver((list) => {
      if (list.some((e) => e.isIntersecting)) { setSeen(true); watch.disconnect() }
    }, { rootMargin: '0px 0px -12% 0px' })
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [seen])
  return [ref, seen]
}

function ProjectRow({ project, index }) {
  const [open, setOpen] = useState(false)
  const [ref, seen] = useSeen()
  const id = `project-${index}`
  return (
    <article ref={ref} className={`row${seen ? ' seen' : ''}${open ? ' open' : ''}`}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <b>{project.title}</b>
        <span>{project.kind}</span>
      </button>
      <div id={id} className="fold">
        <div>
          <p>{project.desc}</p>
          {project.link && <a href={project.link} target="_blank" rel="noopener noreferrer">Code on GitHub</a>}
        </div>
      </div>
    </article>
  )
}

function Projects({ phone }) {
  return (
    <section id="projects" className="band flip">
      <h2>Projects</h2>
      <div className={phone ? 'projects rows' : 'projects'}>
        {projects.map((p, i) => phone ? <ProjectRow key={p.title} project={p} index={i} /> : (
          <article key={p.title}>
            <div><h3>{p.title}</h3><span>{p.kind}</span></div>
            <div>
              <p>{p.desc}</p>
              {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer">Code on GitHub</a>}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function About() {
  return (
    <section id="about" className="about">
      <img src="/images/ashwot-1400.jpg" srcSet="/images/ashwot-800.jpg 800w, /images/ashwot-1400.jpg 1400w" sizes="(max-width: 960px) 100vw, 50vw" decoding="async" width="1400" height="1095" loading="lazy" alt="Ashwot looking out over a hillside town, with prayer flags in the background" />
      <div className="about-text">
        <h2>About</h2>
        <p>I’m a researcher in Kathmandu, Nepal. Three things hold my attention:</p>
        <dl className="interests">
          <dt>Machine learning</dt><dd>Interpretability above all: whether a model has found an algorithm or only memorised, and how to tell.</dd>
          <dt>Post-quantum cryptography</dt><dd>Lattices and the other hard problems that encryption can rest on once quantum computers break today’s.</dd>
          <dt>Graph theory</dt><dd>How much structure tells you, from Latin squares and colourings to what graph neural networks can and can’t distinguish.</dd>
        </dl>
        <p>I work mostly in Python, C, Haskell and JavaScript, with NumPy and PyTorch.</p>
        <a href={CV} download>Download my CV</a>
      </div>
    </section>
  )
}

function Contact() {
  return (
    <footer id="contact" className="band flip">
      <h2>Contact</h2>
      <a className="mail" href="mailto:ashwotacharya@gmail.com">ashwotacharya<wbr />@gmail.com</a>
      <p className="second">or <a href="mailto:ashwot1133@gmail.com">ashwot1133@gmail.com</a></p>
      <div className="social">
        <a href="https://github.com/Ashwot-Acharya">GitHub</a>
        <a href="https://linkedin.com/in/ashwot-acharya">LinkedIn</a>
        <a href="https://x.com/ashwotacharya">X</a>
      </div>
    </footer>
  )
}

export default function App() {
  const visitor = useVisitor()
  const phone = usePhone()
  const [, setMinute] = useState(0)
  const day = isDaytime(visitor)
  const flag = visitor ? flagFor(visitor.ip ?? new Date().toDateString()) : 'white'

  useEffect(() => {
    const t = setInterval(() => setMinute((m) => m + 1), 60000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.flag = flag
    root.dataset.sky = day ? 'day' : 'night'
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim()
  }, [flag, day])

  useEffect(() => {
    const id = OLD_PATHS[location.pathname.replace(/\/$/, '')] ?? location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  }, [])

  return (
    <>
      <Hero phone={phone} />
      <main>
        <Papers id="preprint" title="Preprint" list={[preprint]} phone={phone} className="flip" />
        <Now />
        <Projects phone={phone} />
        <Papers id="papers" title="Earlier papers" list={papers} phone={phone} className="earlier" />
        <Cipher ip={visitor?.ip} />
        <About />
      </main>
      <Contact />
    </>
  )
}
