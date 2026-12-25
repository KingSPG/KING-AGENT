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

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Briefcase,
  CalendarDays,
  ChevronRight,
  Command,
  Ghost,
  Home,
  Keyboard,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  NotebookPen,
  PanelLeft,
  Puzzle,
  Server,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  User as UserIcon,
  Zap,
  ChartNoAxesCombined,
  MessagesSquare,
  Bot,
  Package,
} from 'lucide-react';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import {
  startIncognitoChat,
  startNewChat,
  startNewWork,
} from '@/utils/appNavigation';
import { cn, isMac } from '@/utils';

type MenuKey = 'file' | 'edit' | 'view' | 'help';

interface MenuEntry {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  shortcut?: string;
  separatorBefore?: boolean;
  action: () => void;
}

const openSettingsTab = (tab?: string) => {
  window.dispatchEvent(
    new CustomEvent('libre:open-settings', { detail: { tab } })
  );
};

export const TopMenuBar: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    theme,
    toggleTheme,
    sidebarOpen,
    sidebarCompact,
    toggleSidebar,
    toggleSidebarCompact,
    preferences,
    setPreferences,
  } = useAppStore();
  const { isAdmin, canUseWork, canUseStrands } = useAuthStore();
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  const showWork = canUseWork();
  const showStrands = canUseStrands();
  const admin = isAdmin();
  const mod = isMac() ? '⌘' : 'Ctrl+';

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!barRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const handleToggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      if (!sidebarOpen) {
        toggleSidebar();
      } else {
        toggleSidebarCompact();
      }
    } else {
      toggleSidebar();
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const menus: Record<MenuKey, MenuEntry[]> = {
    file: [
      {
        key: 'new-chat',
        label: t('tabs.newChat', 'New Chat'),
        icon: MessageSquare,
        shortcut: `${mod}⇧O`,
        action: () => startNewChat(navigate),
      },
      {
        key: 'incognito',
        label: t('chat.session.incognito', 'Incognito Chat'),
        icon: Ghost,
        action: () => startIncognitoChat(navigate),
      },
      ...(showWork
        ? [
            {
              key: 'new-work',
              label: t('tabs.newWork', 'New Work'),
              icon: Briefcase,
              shortcut: `${mod}⇧U`,
              action: () => startNewWork(navigate),
            },
          ]
        : []),
      {
        key: 'plugins',
        label: t('settings.tabs.plugins', 'Plugins'),
        icon: Puzzle,
        separatorBefore: true,
        action: () => openSettingsTab('plugins'),
      },
      {
        key: 'settings',
        label: t('user.menu.settings', 'Settings'),
        icon: Settings,
        shortcut: `${mod},`,
        action: () => openSettingsTab('appearance'),
      },
    ],
    edit: [
      {
        key: 'command-palette',
        label: t('palette.search', 'Search & Commands'),
        icon: Command,
        shortcut: `${mod}K`,
        action: () => window.dispatchEvent(new Event('libre:open-palette')),
      },
      {
        key: 'toggle-sidebar',
        label: sidebarCompact
          ? t('sidebar.expandSidebar', 'Expand Sidebar')
          : t('sidebar.toggleSize', 'Toggle Sidebar'),
        icon: PanelLeft,
        shortcut: `${mod}B`,
        action: handleToggleSidebar,
      },
      {
        key: 'models',
        label: t('settings.tabs.model', 'Model Settings'),
        icon: Settings,
        separatorBefore: true,
        action: () => openSettingsTab('models'),
      },
    ],
    view: [
      {
        key: 'home',
        label: t('tabs.home', 'Home'),
        icon: Home,
        action: () => navigate('/'),
      },
      {
        key: 'artifacts',
        label: 'Library',
        icon: Package,
        action: () => navigate('/artifacts'),
      },
      {
        key: 'notes',
        label: t('sidebar.navigation.notes', 'Notes'),
        icon: NotebookPen,
        action: () => navigate('/notes'),
      },
      {
        key: 'calendar',
        label: t('sidebar.navigation.calendar', 'Calendar'),
        icon: CalendarDays,
        action: () => navigate('/calendar'),
      },
      {
        key: 'automations',
        label: t('sidebar.navigation.automations', 'Automations'),
        icon: Zap,
        action: () => navigate('/automations'),
      },
      {
        key: 'personas',
        label: t('sidebar.navigation.personas', 'Personas'),
        icon: UserIcon,
        action: () => navigate('/personas'),
      },
      {
        key: 'imagine',
        label: t('sidebar.navigation.imagine', 'Imagine'),
        icon: Sparkles,
        action: () => navigate('/gallery'),
      },
      {
        key: 'channels',
        label: t('sidebar.navigation.channels', 'Channels'),
        icon: MessagesSquare,
        action: () => navigate('/channels'),
      },
      ...(showStrands
        ? [
            {
              key: 'strands',
              label: t('sidebar.navigation.strands', 'Strands'),
              icon: Bot,
              action: () => navigate('/strands'),
            },
          ]
        : []),
      {
        key: 'theme',
        label: theme.mode === 'light' ? 'Switch to Dark Mode' : 'Cycle Theme',
        icon: theme.mode === 'light' ? Moon : Sun,
        shortcut: `${mod}D`,
        separatorBefore: true,
        action: toggleTheme,
      },
      {
        key: 'wide',
        label: preferences.wideMode ? 'Standard Width' : 'Wide Layout',
        icon: ChevronRight,
        action: () => setPreferences({ wideMode: !preferences.wideMode }),
      },
    ],
    help: [
      {
        key: 'shortcuts',
        label: t('settings.tabs.shortcuts', 'Keyboard Shortcuts'),
        icon: Keyboard,
        shortcut: '?',
        action: () => openSettingsTab('shortcuts'),
      },
      {
        key: 'evaluations',
        label: t('user.menu.evaluations', 'Evaluations'),
        icon: Trophy,
        action: () => navigate('/evaluations'),
      },
      ...(admin
        ? [
            {
              key: 'usage',
              label: t('user.menu.usageAnalytics', 'Usage Analytics'),
              icon: ChartNoAxesCombined,
              separatorBefore: true,
              action: () => navigate('/usage'),
            },
            {
              key: 'system',
              label: t('user.menu.system', 'System'),
              icon: Server,
              action: () => navigate('/system'),
            },
          ]
        : []),
    ],
  };

  const labels: Record<MenuKey, string> = {
    file: 'File',
    edit: 'Edit',
    view: 'View',
    help: 'Help',
  };

  return (
    <div
      ref={barRef}
      data-testid='top-menu-bar'
      className='relative z-60 hidden h-8 shrink-0 items-center justify-between border-b border-line/80 bg-[#F3F4F8] px-2.5 text-[12px] text-ink-muted select-none dark:bg-[#09090F] sm:flex'
    >
      <div className='flex items-center gap-0.5'>
        <button
          type='button'
          onClick={handleToggleSidebar}
          aria-label={t('sidebar.toggleSize', 'Toggle sidebar')}
          title={t('sidebar.toggleSize', 'Toggle sidebar')}
          className='me-2 flex h-6 w-6 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
        >
          <PanelLeft className='h-3.5 w-3.5 rtl:rotate-180' />
        </button>

        {(['file', 'edit', 'view', 'help'] as MenuKey[]).map(key => {
          const active = openMenu === key;
          return (
            <div key={key} className='relative'>
              <button
                type='button'
                aria-expanded={active}
                aria-haspopup='menu'
                onClick={() => setOpenMenu(active ? null : key)}
                onMouseEnter={() => {
                  if (openMenu) setOpenMenu(key);
                }}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500/40',
                  active
                    ? 'bg-interactive-hover text-ink'
                    : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                )}
              >
                {labels[key]}
              </button>

              {active && (
                <div
                  role='menu'
                  className='absolute inset-s-0 top-full z-100 mt-1 w-56 rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3 animate-fade-in motion-reduce:animate-none'
                >
                  {menus[key].map(entry => (
                    <React.Fragment key={entry.key}>
                      {entry.separatorBefore && (
                        <div className='mx-2 my-1 h-px bg-line' role='separator' />
                      )}
                      <button
                        type='button'
                        role='menuitem'
                        onClick={() => {
                          setOpenMenu(null);
                          entry.action();
                        }}
                        className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink'
                      >
                        <entry.icon className='h-3.5 w-3.5 shrink-0' />
                        <span className='min-w-0 flex-1 truncate text-start'>
                          {entry.label}
                        </span>
                        {entry.shortcut && (
                          <span className='font-mono text-[10px] tracking-wide text-ink-subtle'>
                            {entry.shortcut}
                          </span>
                        )}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className='flex items-center gap-1'>
        <button
          type='button'
          onClick={toggleTheme}
          aria-label='Toggle theme'
          title={`Toggle theme (${mod}D)`}
          className='flex h-6 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
        >
          {theme.mode === 'light' ? (
            <Moon className='h-3.5 w-3.5' />
          ) : (
            <Sun className='h-3.5 w-3.5' />
          )}
        </button>
        <button
          type='button'
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className='flex h-6 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
        >
          {isFullscreen ? (
            <Minimize2 className='h-3.5 w-3.5' />
          ) : (
            <Maximize2 className='h-3.5 w-3.5' />
          )}
        </button>
      </div>
    </div>
  );
};
