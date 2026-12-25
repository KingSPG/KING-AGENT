/*
 * Libre WebUI
 * Copyright (C) 2025 Kroonen AI, Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at:
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { useTranslation } from 'react-i18next';
import { Briefcase, MessageSquare, PanelLeft, Search } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { LogoMark } from '@/components/LogoMark';
import { cn, isMac } from '@/utils';
import { compactSidebarButtonClass } from './compactSidebarStyles';

interface SidebarHeaderProps {
  sidebarCompact: boolean;
  isElectron: boolean;
  showWork: boolean;
  activeMode: 'chat' | 'work' | null;
  selectedModel: string;
  modelCount: number;
  onToggleCompact: () => void;
  onStartWork: () => void;
  onCreateSession: () => void;
}

/** The last control in the compact rail's scrollable navigation. */
export function CompactSidebarSearch() {
  const { t } = useTranslation();
  return (
    <div className='flex shrink-0 justify-center px-2'>
      <button
        type='button'
        data-testid='sidebar-search-button'
        onClick={() => window.dispatchEvent(new Event('libre:open-palette'))}
        title={t('palette.search', 'Search')}
        aria-label={t('palette.search', 'Search')}
        className={compactSidebarButtonClass}
      >
        <Search aria-hidden='true' className='h-[18px] w-[18px]' />
      </button>
    </div>
  );
}

/**
 * Sidebar top block matching the KING AGENT layout: glowing crown brand row,
 * side-by-side gradient "New Chat" and outlined "New Work" buttons, and a
 * full-width rounded search field triggering the command palette.
 */
export function SidebarHeader({
  sidebarCompact,
  isElectron,
  showWork,
  activeMode,
  selectedModel,
  modelCount,
  onToggleCompact,
  onStartWork,
  onCreateSession,
}: SidebarHeaderProps) {
  const { t } = useTranslation();
  const createDisabled = !selectedModel || modelCount === 0;
  const disabledTitle = createDisabled ? t('chat.model.noModelsTooltip') : '';

  if (sidebarCompact) {
    return (
      <div
        className={cn(
          'flex shrink-0 flex-col items-center gap-1.5 px-2 pt-3',
          isElectron && 'pt-10'
        )}
      >
        <button
          type='button'
          onClick={onToggleCompact}
          className={cn(compactSidebarButtonClass, 'group')}
          title={t('sidebar.expandSidebar')}
          aria-label={t('sidebar.expandSidebar')}
          data-testid='sidebar-rail-expand'
        >
          <LogoMark
            size='sm'
            label={null}
            className='h-6 w-6 group-hover:hidden'
          />
          <PanelLeft className='hidden h-[18px] w-[18px] group-hover:block rtl:rotate-180' />
        </button>

        <button
          type='button'
          onClick={onCreateSession}
          disabled={createDisabled}
          className={cn(
            compactSidebarButtonClass,
            'bg-gradient-to-br from-[#5B6CF9] to-[#7C3AED] text-white hover:brightness-110',
            createDisabled && 'opacity-40'
          )}
          title={createDisabled ? disabledTitle : t('tabs.newChat', 'New Chat')}
          aria-label={t('tabs.newChat', 'New Chat')}
          aria-pressed={activeMode === 'chat'}
          data-testid='sidebar-chat-button'
        >
          <MessageSquare className='h-[17px] w-[17px]' />
        </button>

        {showWork && (
          <button
            type='button'
            onClick={onStartWork}
            className={compactSidebarButtonClass}
            title={t('tabs.newWork', 'New Work')}
            aria-label={t('tabs.newWork', 'New Work')}
            aria-pressed={activeMode === 'work'}
            data-testid='sidebar-work-button'
          >
            <Briefcase className='h-[17px] w-[17px]' />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cn('px-3 pb-2 pt-3', isElectron && 'pt-10')}>
      <div className='mb-3 flex h-10 min-w-0 items-center justify-between px-0.5'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <LogoMark size='md' label={null} className='h-8 w-8' />
          <Logo size='sm' />
        </div>
        <button
          type='button'
          onClick={onToggleCompact}
          className='flex h-7 w-7 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 md:opacity-60 md:hover:opacity-100'
          title={t('sidebar.toggleSize')}
          aria-label={t('sidebar.toggleSize')}
          data-testid='sidebar-toggle-size'
        >
          <PanelLeft className='h-4 w-4 rtl:rotate-180' />
        </button>
      </div>

      <div
        className={cn(
          'grid w-full gap-2',
          !showWork && 'grid-cols-1',
          showWork && 'grid-cols-2'
        )}
        data-testid='sidebar-create-actions'
      >
        <button
          type='button'
          onClick={onCreateSession}
          disabled={createDisabled}
          className={cn(
            'flex h-9 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-2.5 text-[12.5px] font-semibold text-white shadow-[0_2px_10px_rgba(99,102,241,0.3)] transition-all hover:brightness-110 active:scale-[0.98] touch-manipulation outline-hidden focus-visible:ring-2 focus-visible:ring-primary-400 whitespace-nowrap',
            createDisabled && 'opacity-50'
          )}
          title={createDisabled ? disabledTitle : t('tabs.newChat', 'New Chat')}
          aria-label={t('tabs.newChat', 'New Chat')}
          aria-pressed={activeMode === 'chat'}
          data-testid='sidebar-chat-button'
        >
          <MessageSquare className='h-3.5 w-3.5 shrink-0' />
          <span className='truncate'>{t('tabs.newChat', 'New Chat')}</span>
        </button>

        {showWork && (
          <button
            type='button'
            onClick={onStartWork}
            className={cn(
              'flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors touch-manipulation outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 whitespace-nowrap',
              activeMode === 'work'
                ? 'border-primary-500/50 bg-primary-500/12 text-ink'
                : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-raised'
            )}
            title={t('tabs.newWork', 'New Work')}
            aria-label={t('tabs.newWork', 'New Work')}
            aria-pressed={activeMode === 'work'}
            data-testid='sidebar-work-button'
          >
            <Briefcase className='h-3.5 w-3.5 shrink-0' />
            <span className='truncate'>{t('tabs.newWork', 'New Work')}</span>
          </button>
        )}
      </div>

      <button
        type='button'
        data-testid='sidebar-search-button'
        onClick={() => window.dispatchEvent(new Event('libre:open-palette'))}
        title={t('palette.search', 'Search')}
        aria-label={t('palette.search', 'Search')}
        className='mt-2.5 flex h-9 w-full items-center gap-2 rounded-lg border border-line bg-surface/80 px-2.5 text-[12.5px] text-ink-muted transition-colors hover:border-line-strong hover:bg-surface hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 touch-manipulation'
      >
        <Search className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
        <span className='flex-1 text-start'>
          {t('palette.search', 'Search')}
        </span>
        <span className='font-mono text-[10px] tracking-wide text-ink-subtle'>
          {isMac() ? '⌘K' : 'Ctrl+K'}
        </span>
      </button>
    </div>
  );
}
