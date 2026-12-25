/*
 * KING AGENT
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

import React, { useState } from 'react';
import { Link } from 'react-router';
import { Check, Copy, ArrowRight } from 'lucide-react';
import { useAppStore } from '@/store/appStore';

type PlatformKey = 'linux' | 'windows' | 'macos' | 'android';

interface PlatformSpec {
  label: string;
  title: string;
  description: string;
  points: string[];
  commandTitle: string;
  command: string;
}

const PLATFORMS: Record<PlatformKey, PlatformSpec> = {
  linux: {
    label: 'Linux (.AppImage / .image)',
    title: 'Linux Desktop — Native AppImage Launcher & Self-Extracting Image',
    description:
      'Includes a compiled 64-bit ELF launcher alongside a self-extracting runnable bundle and full Electron builder configuration.',
    points: [
      'Executable launcher: king-agent-apps/dist/linux/KING-AGENT-linux-x64.AppImage',
      'Self-extracting image: king-agent-apps/dist/linux/KING-AGENT-linux-x64.image',
      'Supports Electron 35 and Python 3 GUI (pywebview with tkinter fallback)',
    ],
    commandTitle: 'Build & launch Linux package',
    command:
      'python3 king-agent-apps/build_all.py\n./king-agent-apps/dist/linux/KING-AGENT-linux-x64.image --url http://localhost:3000',
  },
  windows: {
    label: 'Windows (.exe)',
    title: 'Windows Desktop — Electron NSIS / Portable & PyInstaller (.exe)',
    description:
      'Preconfigured Electron Builder NSIS and portable targets paired with a PyInstaller specification for native Windows installers.',
    points: [
      'Package archive: king-agent-apps/dist/windows/KING-AGENT-Setup-win-x64.exe',
      'Electron builder manifest: king-agent-apps/electron/package.json',
      'Python executable spec: king-agent-apps/python-desktop/king_agent_desktop.spec',
    ],
    commandTitle: 'Compile native Windows .exe installer',
    command: 'cd king-agent-apps/electron\nnpm install\nnpm run dist:win',
  },
  macos: {
    label: 'macOS (.dmg)',
    title: 'macOS Desktop — Universal Apple Silicon & Intel (.dmg)',
    description:
      'Universal Electron desktop bundle configured with hidden-inset title bar support and macOS disk image packaging.',
    points: [
      'Package archive: king-agent-apps/dist/macos/KING-AGENT-mac-universal.dmg',
      'Bundle identifier: com.kingagent.desktop',
      'Supports Electron desktop window controls and Python pywebview',
    ],
    commandTitle: 'Build macOS .dmg bundle',
    command: 'cd king-agent-apps/electron\nnpm install\nnpm run dist:mac',
  },
  android: {
    label: 'Android (.apk)',
    title: 'Android Mobile — Python Kivy Client & Buildozer (.apk)',
    description:
      'Touch-ready mobile client connecting directly to KING AGENT Guest Chat, Sign-In, and Account Creation APIs.',
    points: [
      'Package container: king-agent-apps/dist/android/KING-AGENT-android-universal.apk',
      'Application ID: com.kingagent.kingagent (API 34, arm64-v8a / armeabi-v7a)',
      'Build configuration: king-agent-apps/python-mobile/buildozer.spec',
    ],
    commandTitle: 'Compile Android .apk with Buildozer',
    command:
      'cd king-agent-apps/python-mobile\npip install -r requirements.txt\nbuildozer android debug',
  },
};

const QUICKSTART_DEV = 'npm install\nnpm run dev';
const QUICKSTART_PROD =
  'npm run build\npython3 king-agent-apps/build_all.py\nnpm start';

const LandingPage: React.FC = () => {
  const [activePlatform, setActivePlatform] = useState<PlatformKey>('linux');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const { toggleTheme } = useAppStore();

  const currentPlatform = PLATFORMS[activePlatform];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId(prev => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className='min-h-dvh overflow-y-auto bg-canvas text-ink'>
      <header className='sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md'>
        <div className='mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6'>
          <Link
            to='/'
            className='shrink-0 whitespace-nowrap text-base font-bold tracking-wide text-ink'
          >
            KING AGENT
          </Link>
          <nav
            aria-label='Overview navigation'
            className='hidden items-center gap-7 text-sm font-medium text-ink-muted md:flex'
          >
            <a
              href='#capabilities'
              className='shrink-0 whitespace-nowrap transition-colors hover:text-ink hover:underline hover:underline-offset-4'
            >
              Capabilities
            </a>
            <a
              href='#platforms'
              className='shrink-0 whitespace-nowrap transition-colors hover:text-ink hover:underline hover:underline-offset-4'
            >
              Platforms
            </a>
            <a
              href='#architecture'
              className='shrink-0 whitespace-nowrap transition-colors hover:text-ink hover:underline hover:underline-offset-4'
            >
              Architecture
            </a>
            <a
              href='#quick-start'
              className='shrink-0 whitespace-nowrap transition-colors hover:text-ink hover:underline hover:underline-offset-4'
            >
              Quick Start
            </a>
          </nav>
          <Link
            to='/'
            className='inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500'
          >
            <span>Open Workspace</span>
            <ArrowRight className='h-4 w-4' aria-hidden='true' />
          </Link>
        </div>
      </header>

      <main>
        <section className='border-b border-line py-16 lg:py-20'>
          <div className='mx-auto max-w-6xl px-6'>
            <div className='mb-4 flex flex-wrap items-center gap-2.5 text-sm text-ink-muted'>
              <span>Self-Hosted AI Workspace</span>
              <span aria-hidden='true'>·</span>
              <span>Guest Chat + Isolated Sandboxes</span>
              <span aria-hidden='true'>·</span>
              <span>Web, Desktop &amp; Mobile</span>
            </div>
            <h1 className='max-w-3xl text-balance text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl lg:leading-[1.06]'>
              One workspace for AI chat, isolated coding tasks, and desktop
              builds.
            </h1>
            <p className='mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg'>
              KING AGENT combines immediate guest chat, authenticated workspace
              governance, document retrieval, scheduled automations, and
              cross-platform Electron and Python clients in a repository you
              control end to end.
            </p>
            <div className='mt-7 flex flex-wrap items-center gap-3'>
              <Link
                to='/'
                className='inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-ink-inverse transition-opacity hover:opacity-90'
              >
                Start Guest Chat
              </Link>
              <Link
                to='/login'
                className='inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong'
              >
                Sign In or Create Account
              </Link>
              <button
                type='button'
                onClick={toggleTheme}
                className='inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink'
              >
                Switch Theme
              </button>
            </div>

            <div className='mt-11 overflow-hidden rounded-2xl border border-line bg-surface'>
              {imageFailed ? (
                <div className='flex aspect-video flex-col items-center justify-center bg-surface-raised p-8 text-center'>
                  <p className='text-lg font-semibold text-ink'>
                    KING AGENT Workspace
                  </p>
                  <p className='mt-2 max-w-md text-sm text-ink-muted'>
                    Unified sidebar, recent projects, quick actions, and
                    multi-model prompt composer.
                  </p>
                </div>
              ) : (
                <img
                  src='/assets/aistudio/3e3cbf84-956e-4302-898f-56b1db813cc7_36820d68.jpg'
                  alt='KING AGENT AI workspace showing sidebar navigation, quick start actions, recent projects, and prompt composer'
                  referrerPolicy='no-referrer'
                  onError={() => setImageFailed(true)}
                  className='aspect-video w-full object-cover object-top'
                />
              )}
            </div>
          </div>
        </section>

        <section className='border-b border-line py-10'>
          <dl className='mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 lg:grid-cols-4'>
            <div>
              <dt className='font-mono text-2xl font-semibold tabular-nums text-ink'>
                2 Modes
              </dt>
              <dd className='mt-1 text-sm text-ink-muted'>
                Instant Guest Chat plus full authenticated workspace controls
              </dd>
            </div>
            <div>
              <dt className='font-mono text-2xl font-semibold tabular-nums text-ink'>
                20+ Providers
              </dt>
              <dd className='mt-1 text-sm text-ink-muted'>
                Gemini, OpenAI, Anthropic, DeepSeek, Groq, and local Ollama
              </dd>
            </div>
            <div>
              <dt className='font-mono text-2xl font-semibold tabular-nums text-ink'>
                4 Platforms
              </dt>
              <dd className='mt-1 text-sm text-ink-muted'>
                Web workspace plus Windows, Linux, macOS, and Android apps
              </dd>
            </div>
            <div>
              <dt className='font-mono text-2xl font-semibold tabular-nums text-ink'>
                25 Locales
              </dt>
              <dd className='mt-1 text-sm text-ink-muted'>
                English, Bengali, and RTL Arabic language coverage
              </dd>
            </div>
          </dl>
        </section>

        <section id='capabilities' className='border-b border-line py-16'>
          <div className='mx-auto max-w-6xl px-6'>
            <div className='mb-10 max-w-2xl'>
              <p className='text-sm text-ink-muted'>Core Capabilities</p>
              <h2 className='mt-2 text-balance text-3xl font-semibold tracking-tight text-ink'>
                Structured for open access and governed team operations.
              </h2>
            </div>

            <div className='grid gap-5 md:grid-cols-3'>
              <article className='rounded-2xl border border-line bg-surface p-6 md:col-span-2'>
                <p className='font-mono text-xs text-ink-muted'>
                  01. Guest Chat &amp; Account Governance
                </p>
                <h3 className='mt-2 text-lg font-semibold text-ink'>
                  Zero-friction entry with full admin approval workflows
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                  Guests can ask questions and draft local notes immediately on
                  arrival. The first registered account becomes the workspace
                  administrator, with subsequent sign-ups held cleanly for admin
                  review and session-backed access control.
                </p>
                <p className='mt-4 text-xs text-ink-muted'>
                  Guest Chat · Local Notes · bcrypt + JWT Sessions
                </p>
              </article>

              <article className='rounded-2xl border border-line bg-surface p-6'>
                <p className='font-mono text-xs text-ink-muted'>
                  02. Isolated Work
                </p>
                <h3 className='mt-2 text-lg font-semibold text-ink'>
                  Dedicated sandboxes per project task
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                  Edit files, review code diffs, inspect terminal logs, and
                  launch live web previews inside bounded project workspaces.
                </p>
                <p className='mt-4 text-xs text-ink-muted'>
                  Files · Terminal · Preview
                </p>
              </article>

              <article className='rounded-2xl border border-line bg-surface p-6'>
                <p className='font-mono text-xs text-ink-muted'>
                  03. Knowledge &amp; Search
                </p>
                <h3 className='mt-2 text-lg font-semibold text-ink'>
                  Hybrid document retrieval
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                  Upload PDF, Markdown, CSV, and code documents for cited
                  retrieval alongside encrypted notebooks and calendars.
                </p>
                <p className='mt-4 text-xs text-ink-muted'>
                  RAG · AES-256-GCM · Revision History
                </p>
              </article>

              <article className='rounded-2xl border border-line bg-surface p-6 md:col-span-2'>
                <p className='font-mono text-xs text-ink-muted'>
                  04. Personas, Automations &amp; Media
                </p>
                <h3 className='mt-2 text-lg font-semibold text-ink'>
                  Scheduled workflows, custom assistants, and voice tools
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                  Configure reusable assistant personas, run scheduled jobs
                  directly into chat threads, transcribe speech, and generate or
                  edit images from one interface.
                </p>
                <p className='mt-4 text-xs text-ink-muted'>
                  Personas · Automations · Imagine · Voice Mode
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id='platforms' className='border-b border-line py-16'>
          <div className='mx-auto max-w-6xl px-6'>
            <div className='mb-8 max-w-2xl'>
              <p className='text-sm text-ink-muted'>
                Cross-Platform Client Suite
              </p>
              <h2 className='mt-2 text-balance text-3xl font-semibold tracking-tight text-ink'>
                Electron and Python builds in king-agent-apps/
              </h2>
            </div>

            <div
              role='tablist'
              aria-label='Target platform packages'
              className='mb-6 inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1.5'
            >
              {(Object.keys(PLATFORMS) as PlatformKey[]).map(key => (
                <button
                  key={key}
                  type='button'
                  role='tab'
                  aria-selected={activePlatform === key}
                  onClick={() => setActivePlatform(key)}
                  className={`min-h-9 shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                    activePlatform === key
                      ? 'bg-primary-600 text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {PLATFORMS[key].label}
                </button>
              ))}
            </div>

            <div className='grid gap-6 rounded-2xl border border-line bg-surface p-6 lg:grid-cols-2 lg:p-8'>
              <div>
                <h3 className='text-xl font-semibold text-ink'>
                  {currentPlatform.title}
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                  {currentPlatform.description}
                </p>
                <ul className='mt-5 divide-y divide-line border-t border-line text-sm text-ink-muted'>
                  {currentPlatform.points.map(point => (
                    <li key={point} className='py-2.5 font-mono text-xs'>
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div className='rounded-xl border border-line bg-canvas p-4'>
                <div className='mb-3 flex items-center justify-between gap-4'>
                  <span className='font-mono text-xs text-ink-muted'>
                    {currentPlatform.commandTitle}
                  </span>
                  <button
                    type='button'
                    onClick={() =>
                      handleCopy('platform', currentPlatform.command)
                    }
                    className='inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-line-strong'
                  >
                    {copiedId === 'platform' ? (
                      <>
                        <Check className='h-3.5 w-3.5' aria-hidden='true' />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className='h-3.5 w-3.5' aria-hidden='true' />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className='overflow-x-auto font-mono text-xs leading-relaxed text-ink'>
                  {currentPlatform.command}
                </pre>
              </div>
            </div>
          </div>
        </section>

        <section id='architecture' className='border-b border-line py-16'>
          <div className='mx-auto max-w-6xl px-6'>
            <div className='mb-8 max-w-2xl'>
              <p className='text-sm text-ink-muted'>Architecture</p>
              <h2 className='mt-2 text-balance text-3xl font-semibold tracking-tight text-ink'>
                Modular stack from browser UI to native client packages.
              </h2>
            </div>
            <div className='grid gap-5 md:grid-cols-3'>
              <div className='rounded-2xl border border-line bg-surface p-6'>
                <p className='font-mono text-xs text-ink-muted'>Frontend</p>
                <h3 className='mt-2 text-base font-semibold text-ink'>
                  React 19 + TypeScript + Vite
                </h3>
                <p className='mt-2 text-sm text-ink-muted'>
                  Zustand stores, Tailwind CSS v4 tokens, sandboxed artifacts,
                  and keyboard-accessible navigation across 25 locales.
                </p>
              </div>
              <div className='rounded-2xl border border-line bg-surface p-6'>
                <p className='font-mono text-xs text-ink-muted'>Backend</p>
                <h3 className='mt-2 text-base font-semibold text-ink'>
                  Express 5 + SQLite / PostgreSQL
                </h3>
                <p className='mt-2 text-sm text-ink-muted'>
                  Parameterized persistence repositories, rate-limited auth,
                  AES-256-GCM encryption, and Gemini/plugin provider routing.
                </p>
              </div>
              <div className='rounded-2xl border border-line bg-surface p-6'>
                <p className='font-mono text-xs text-ink-muted'>Clients</p>
                <h3 className='mt-2 text-base font-semibold text-ink'>
                  Electron 35 + Python 3.11+
                </h3>
                <p className='mt-2 text-sm text-ink-muted'>
                  Context-isolated desktop window bridge, pywebview/tkinter
                  desktop client, and Kivy/Buildozer Android specification.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id='quick-start' className='border-b border-line py-16'>
          <div className='mx-auto max-w-6xl px-6'>
            <div className='mb-8 max-w-2xl'>
              <p className='text-sm text-ink-muted'>Quick Start</p>
              <h2 className='mt-2 text-balance text-3xl font-semibold tracking-tight text-ink'>
                Run from source or package clients locally.
              </h2>
            </div>
            <div className='grid gap-5 md:grid-cols-2'>
              <div className='rounded-2xl border border-line bg-surface p-5'>
                <div className='mb-3 flex items-center justify-between gap-4'>
                  <span className='font-mono text-xs text-ink-muted'>
                    Development Mode (Port 3000)
                  </span>
                  <button
                    type='button'
                    onClick={() => handleCopy('dev', QUICKSTART_DEV)}
                    className='inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-line-strong'
                  >
                    {copiedId === 'dev' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className='overflow-x-auto font-mono text-xs leading-relaxed text-ink'>
                  {QUICKSTART_DEV}
                </pre>
              </div>
              <div className='rounded-2xl border border-line bg-surface p-5'>
                <div className='mb-3 flex items-center justify-between gap-4'>
                  <span className='font-mono text-xs text-ink-muted'>
                    Production Build &amp; Client Packaging
                  </span>
                  <button
                    type='button'
                    onClick={() => handleCopy('prod', QUICKSTART_PROD)}
                    className='inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-line-strong'
                  >
                    {copiedId === 'prod' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className='overflow-x-auto font-mono text-xs leading-relaxed text-ink'>
                  {QUICKSTART_PROD}
                </pre>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className='py-10 text-sm text-ink-muted'>
        <div className='mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6'>
          <p>© 2026 KING AGENT. All rights reserved.</p>
          <div className='flex flex-wrap items-center gap-5'>
            <Link to='/' className='transition-colors hover:text-ink'>
              Guest Workspace
            </Link>
            <Link to='/login' className='transition-colors hover:text-ink'>
              Sign In
            </Link>
            <Link to='/notes' className='transition-colors hover:text-ink'>
              Notes
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
