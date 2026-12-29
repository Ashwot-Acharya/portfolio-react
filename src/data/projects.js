const repo = (name) => `https://github.com/Ashwot-Acharya/${name}`

export const projects = [
  {
    title: 'SysSec',
    kind: 'Intrusion detection in the kernel',
    desc: "Learns the normal grammar of a program's Linux syscalls and flags sequences that don't parse. The grammar is induced with SEQUITUR, written from scratch, then scored as a probabilistic context-free grammar. Tested against remote code execution, path traversal, SSRF and reverse shells on a deliberately vulnerable Node.js server.",
    link: repo('SysSec'),
  },
  {
    title: 'Multi-Agent IDS',
    kind: 'Intrusion detection for banks',
    desc: "Five agents watch a banking network, using TLS/JA3 fingerprints, a BiLSTM model of behaviour and isolation forests. Their findings combine into one risk score, mapped to Nepal Rastra Bank's cybersecurity framework.",
    link: repo('Multi-Agent-IDS'),
  },
  {
    title: 'Sudoku SAT',
    kind: 'Constraint solving',
    desc: 'Turns n²×n² Sudoku into Boolean satisfiability and solves it with my own CDCL solver in C, benchmarked against plain backtracking. The work grew into the preprint above.',
    link: repo('Sudoku_SAT'),
  },
  {
    title: 'SnapseX',
    kind: 'Bioinformatics',
    desc: "Finds and classifies CAG repeat expansions in the HTT gene with a custom grammar parser, then estimates Huntington's disease risk and onset age. Includes pedigree simulation and protein accessibility scores from ESMFold.",
    link: repo('SnapseX'),
  },
  {
    title: 'Monte Carlo Simulator',
    kind: 'Statistics',
    desc: "Metropolis–Hastings sampling with adaptive step sizes, R-hat and effective sample size diagnostics, and awkward test distributions such as the Rosenbrock banana and Neal's funnel.",
    link: repo('Monte-carlo-Simulator'),
  },
  {
    title: 'MendelySync',
    kind: 'Research tooling',
    desc: 'Keeps a Mendeley library readable offline and on a phone: a browser extension, a local SQLite server and a React Native app.',
    link: repo('MendelySync-Suit'),
  },
  {
    title: 'WFA–GNN',
    kind: 'Side project, theory',
    desc: 'Looking for formal links between weighted finite automata and graph neural networks, through spectral learning: fill a Hankel matrix, factor it with an SVD and read an automaton off the factors.',
  },
]
