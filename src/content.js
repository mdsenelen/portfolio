// All site content lives here. Replace every placeholder with your own details.
// Lists are ordered newest first; the hero's commit graph is built from them.

export const profile = {
  name: 'Merve Deniz Senelen',
  role: 'Frontend engineer',
  intro:
    'Frontend-focused full-stack engineer building React, Next.js and TypeScript products, with backend work in Node.js, AWS Lambda and FastAPI.',
  location: 'Berlin, Germany',
  email: 'mervedenizsenlen@gmail.com',
  mediumHref: 'https://medium.com/@mdsenelen',
  links: [
    { label: 'GitHub', href: 'https://github.com/mdsenelen' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/mdenizsenelen' },
  ],
  resumeHref: '/Merve-Deniz-Senelen_CV.pdf',
  portfolioHref: 'https://merve-deniz-senelen-portfolio.vercel.app',
};

// Songs for the guitar's mini player. Files live in public/audio.
export const tracks = [
  { title: 'Sivrisinek', kind: 'My original song', src: '/audio/sivrisinek.mp3' },
];

export const githubProjects = [
  {
    id: 'melody-generator-ai',
    name: 'Melodia',
    href: 'https://github.com/mdsenelen/melody-generator-ai',
    bookHref: 'https://melody-generator-ai.vercel.app',
    live: 'https://melody-generator-ai.vercel.app',
    description: 'Turns a piece of audio into new, playable melody variants and chord progressions.',
    language: 'Jupyter Notebook',
    technologies: ['Next.js 15', 'React 19', 'TypeScript', 'Tailwind CSS', 'FastAPI', 'PyTorch', 'librosa', 'Basic Pitch', 'pretty_midi'],
    cardOnHover: true,
  },
  {
    id: 'opslens',
    name: 'OpsLens',
    href: 'https://github.com/mdsenelen/opslens',
    bookHref: 'https://github.com/mdsenelen/opslens',
    live: 'https://opslens-sigma.vercel.app',
    description: 'A small-fleet observability dashboard for investigating whether a deployment caused a service regression.',
    language: 'TypeScript',
    technologies: ['Next.js 16', 'React 19', 'Fastify 5', 'TypeScript', 'Zod', 'PostgreSQL', 'uPlot'],
    cardOnHover: true,
  },
  {
    id: 'ai-diff-review',
    name: 'AI Diff Checker',
    href: 'https://github.com/mdsenelen/ai-diff-review',
    bookHref: 'https://github.com/mdsenelen/ai-diff-review',
    description: 'Reviews code changes and lists possible problems, each with its file, line and severity.',
    language: 'TypeScript',
    technologies: ['Node.js', 'TypeScript', 'Fastify 5', 'Zod', 'Gemini API'],
    cardOnHover: false,
  },
  {
    id: 'url-inspector-main',
    name: 'URL Inspector',
    href: 'https://github.com/mdsenelen/url-inspector-main',
    bookHref: 'https://github.com/mdsenelen/url-inspector-main',
    description: 'Checks a web page and shows its headings, HTML version, and internal, external and broken links.',
    language: 'TypeScript',
    technologies: ['React 19', 'TypeScript', 'Tailwind CSS', 'Go', 'MySQL'],
    cardOnHover: false,
  },
];

export const about = [
  "I'm a software engineer in Berlin with 3+ years of experience building web products in React and TypeScript. Most of my work has been on the frontend, but I'm comfortable going down the stack into Node.js, Python and PostgreSQL when a feature needs it.",
  'The part I enjoy most is when something technically works but still feels slow or awkward to use. At Continuous Software, that meant figuring out why our largest table (12,000 rows) took 4.5 seconds to load and getting it down to 1.1. It also meant fixing 60+ UI bugs and making the app fully usable with a keyboard.',
  'At BONFRY there was no frontend when I joined, so I built one from scratch as a working student during my MSc. I wrote tests from day one and shipped 7 features in 4 months. I also built the AWS Lambda workflows behind those features and set up Slack alerts, so failures showed up in under a minute instead of hours.',
  "I recently finished my MSc in Data Science with Distinction. For my thesis, Melodia, I built a system that generates melodies with a Conditional VAE and PPO reinforcement learning in PyTorch, and shipped it as a FastAPI and Next.js web app. I've always made music and built ML projects in my free time, so this was a good excuse to do both. My BSc thesis used an LSTM to predict ALS from EMG signals.",
  'I also built OpsLens, a real-time monitoring dashboard with Next.js, Fastify and PostgreSQL that streams live metrics over Server-Sent Events.',
  "I'm looking for frontend, full-stack or AI-focused engineering roles in Berlin or remote across Europe. I speak English (C2), German (B1) and Turkish (native).",
];

export const skills = [
  'React', 'Next.js', 'TypeScript', 'Redux', 'Tailwind CSS', 'AG Grid', 'Salesforce LWC',
  'Node.js', 'Fastify', 'NestJS', 'FastAPI', 'PostgreSQL', 'GraphQL',
  'Jest', 'Vitest', 'Playwright',
  'AWS Lambda', 'Docker', 'GitHub Actions', 'Vercel',
  'PyTorch', 'scikit-learn', 'Claude Code', 'Codex',
];

// kind: 'role' sits on the main line of the graph; 'study' too.
export const experience = [
  {
    id: 'msc',
    kind: 'study',
    title: 'MSc in Data Science',
    org: 'Berlin',
    period: 'Sept 2024 – Oct 2026',
    points: ['Completed an MSc in Data Science. Built machine-learning projects before and during the degree; thesis project: Melodia, an AI melody generator using a conditional VAE fine-tuned with PPO on MAESTRO v3.'],
    tech: ['Python', 'PyTorch', 'scikit-learn', 'pandas'],
  },
  {
    id: 'bonfry',
    kind: 'role',
    title: 'Software Engineer (Working Student)',
    org: 'BONFRY, Berlin, Germany',
    period: 'Nov 2025 – Mar 2026',
    points: [
      'Built the product frontend from scratch in Salesforce LWC and JavaScript as the only frontend engineer.',
      'Delivered 7 features from stakeholder requirements to release in a small Scrum team, test-first with Jest.',
      'Built 5 AWS Lambda workflows in Node.js that check incoming data and reject bad input, and set up Slack alerts so failures were spotted in under a minute instead of hours.',
    ],
    tech: ['Salesforce LWC', 'JavaScript', 'Node.js', 'AWS Lambda', 'Jest'],
  },
  {
    id: 'continuous',
    kind: 'role',
    title: 'Frontend Developer',
    org: 'Continuous Software, Dublin, Ireland (remote)',
    period: 'Oct 2022 – Sept 2024',
    points: [
      'Shipped 14 customer-facing features in React and TypeScript for Aangine, a portfolio planning platform used by large companies, with reusable Ant Design components.',
      'Made the largest data table (12,000 rows) load 4 times faster, from 4.5 to 1.1 seconds.',
      'Made the app fully usable with a keyboard (navigation, ARIA labels, focus states) and fixed 60+ UI bugs.',
    ],
    tech: ['React', 'Next.js', 'TypeScript', 'Redux', 'AG Grid'],
  },
  {
    id: 'provera',
    kind: 'role',
    title: 'Software Engineer Intern',
    org: 'Provera TBT, Adana, Türkiye',
    period: 'Feb 2021 – Oct 2021',
    points: [
      'Built a responsive React and Redux UI and 18 Java (Spring Boot) REST endpoints for a project planning app.',
    ],
    tech: ['React', 'JavaScript', 'Redux', 'Java'],
  },
  {
    id: 'bsc',
    kind: 'study',
    title: 'BSc in Computer Engineering',
    org: '',
    period: 'Sept 2017 – June 2022',
    points: [],
    tech: [],
  },
];

// `after` is the id of the experience entry this project branched from,
// so the graph can draw it as a side branch at the right point in time.
export const projects = [
  {
    id: 'melodia',
    title: 'Melodia',
    after: 'msc',
    year: '2026–ongoing',
    summary:
      'AI melody generator and MSc thesis: turns an audio clip into new melodies, with live in-browser pitch visualization and a FastAPI backend. Generation uses a conditional VAE fine-tuned with PPO on about 200 hours of piano.',
    tech: ['Next.js', 'TypeScript', 'FastAPI', 'PyTorch'],
    repo: 'https://github.com/mdsenelen/melody-generator-ai',
    live: 'https://melody-generator-ai.vercel.app',
    // files in public/projects: <file>.webp and <file>-small.webp; size is needed when it is not 1600 x 813
    shots: [
      { file: 'melodia-home', label: 'Home' },
      { file: 'melodia-analyse', label: 'Analyse' },
      { file: 'melodia-progressions', label: 'Progressions' },
      { file: 'melodia-compose', label: 'Compose' },
      { file: 'melodia-variants', label: 'Variants' },
    ],
  },
  {
    id: 'opslens',
    featured: true,
    title: 'OpsLens',
    after: 'bonfry',
    year: '2026',
    summary:
      'Real-time service monitoring dashboard: a Fastify and PostgreSQL API with Zod contracts shared with the frontend, an alert-evaluation job and a Server-Sent Events stream feeding live charts in Next.js. Tested with Vitest and Playwright, CI on GitHub Actions.',
    tech: ['Next.js', 'TypeScript', 'Fastify', 'PostgreSQL', 'Zod', 'SSE', 'Playwright'],
    repo: 'https://github.com/mdsenelen/opslens',
    live: 'https://opslens-sigma.vercel.app',
    shots: [
      { file: 'opslens-fleet', label: 'Fleet' },
      { file: 'opslens-alerts', label: 'Alerts' },
      { file: 'opslens-deployments', label: 'Deployments' },
      { file: 'opslens-how-it-works', label: 'How it works' },
    ],
  },
  {
    id: 'ai-diff-review',
    title: 'AI Diff Checker',
    after: 'bonfry',
    year: '2026',
    summary:
      'Reviews code changes automatically: send it a diff and get back a list of possible problems, each with its file, line and severity. It uses either fixed rules, for things like passwords left in the code, or Google Gemini, and sends the results live.',
    tech: ['TypeScript', 'Node.js', 'Fastify', 'Zod', 'Gemini API', 'SSE'],
    repo: 'https://github.com/mdsenelen/ai-diff-review',
    live: '',
    shots: [
      { file: 'ai-diff-change', label: 'Code change' },
      { file: 'ai-diff-findings', label: 'Problems found' },
      { file: 'ai-diff-live', label: 'Live results' },
    ],
  },
  {
    id: 'url-inspector',
    title: 'URL Inspector',
    after: 'continuous',
    year: '2025',
    summary:
      'Checks a web page for you: enter its address and see its title, HTML version, how many headings it has, and its internal, external and broken links. Checks run in the background and can be stopped, resumed or run again, and every user has their own history.',
    tech: ['React', 'TypeScript', 'Tailwind CSS', 'Go', 'MySQL'],
    repo: 'https://github.com/mdsenelen/url-inspector-main',
    live: '',
    shots: [
      { file: 'url-inspector-home', label: 'Home', size: [1600, 1000] },
      { file: 'url-inspector-sign-in-needed', label: 'Sign-in needed', size: [1600, 1000] },
      { file: 'url-inspector-sign-up', label: 'Sign up', size: [1600, 1000] },
      { file: 'url-inspector-sign-in', label: 'Sign in', size: [1600, 1000] },
      { file: 'url-inspector-empty-history', label: 'Empty history', size: [1600, 1000] },
      { file: 'url-inspector-history', label: 'History', size: [1600, 1133] },
      { file: 'url-inspector-statuses', label: 'Statuses', size: [1600, 1000] },
      { file: 'url-inspector-statistics', label: 'Statistics', size: [1600, 1409] },
      { file: 'url-inspector-failed-page', label: 'Failed page', size: [1600, 1316] },
      { file: 'url-inspector-phone-history', label: 'Phone: history', size: [780, 1980] },
      { file: 'url-inspector-phone-statistics', label: 'Phone: statistics', size: [780, 2800] },
      { file: 'url-inspector-not-found', label: 'Not found', size: [1600, 1000] },
    ],
  },
  {
    id: 'als-prediction',
    title: 'ALS Prediction with EMG Signals',
    after: 'provera',
    year: '2022',
    summary: 'Classifies EMG signals to predict ALS, using a bidirectional LSTM model.',
    tech: ['Python', 'Jupyter Notebook', 'TensorFlow', 'Keras'],
    repo: 'https://github.com/mdsenelen/ALS-Prediction-with-EMG-Signals',
    live: '',
  },
  {
    id: 'detecting-binaries',
    title: 'Detecting Binaries',
    after: 'provera',
    year: '2022',
    summary: 'Detects binary files using entropy analysis and machine learning.',
    tech: ['Python', 'Jupyter Notebook', 'Machine Learning'],
    repo: 'https://github.com/mdsenelen/DetectingBinaries',
    live: '',
  },
];
