/*
 * KING AGENT
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

import { ShieldCheck, Sparkles, Cpu } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { LogoMark } from '@/components/LogoMark';

interface SettingsAboutTabProps {
  appVersion: string;
}

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Private by Design',
    description:
      'Built exclusively for KING AGENT. Your conversations, workspaces, and credentials remain securely managed under your control.',
  },
  {
    icon: Sparkles,
    title: 'Unified AI Workspace',
    description:
      'Chat, code review, notes, calendar, automations, personas, image generation, and sandboxed projects inside one streamlined interface.',
  },
  {
    icon: Cpu,
    title: 'Flexible Model Providers',
    description:
      'Connect Gemini, local Ollama models, and your preferred AI providers with full administrative governance.',
  },
];

export function SettingsAboutTab({ appVersion: _appVersion }: SettingsAboutTabProps) {
  return (
    <div className='space-y-6'>
      <div>
        <div className='mb-4 flex items-center gap-2.5 text-ink'>
          <LogoMark size='md' label={null} />
          <Logo />
        </div>
        <div className='mb-6 text-sm text-ink-muted'>
          <span>
            KING AGENT — Your private AI workspace for building, researching,
            and automating.
          </span>
        </div>

        <div className='rounded-xl border border-line bg-surface p-6'>
          <div className='space-y-5 text-sm text-ink-muted'>
            {FEATURES.map(item => {
              const Icon = item.icon;
              return (
                <div key={item.title} className='flex items-start gap-3'>
                  <span className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/15 text-[#7C7BFF]'>
                    <Icon className='h-4 w-4' />
                  </span>
                  <div>
                    <p className='mb-1 font-semibold text-ink'>{item.title}</p>
                    <p className='leading-relaxed'>{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className='mt-6 rounded-xl border border-line bg-surface p-4'>
          <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-ink-muted'>
            <span className='font-mono'>KING AGENT · Proprietary Edition</span>
            <span>© 2026 KING AGENT. All rights reserved.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
