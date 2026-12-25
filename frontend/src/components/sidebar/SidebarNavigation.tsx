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

import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Bot,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  Code2,
  Folder,
  Ghost,
  Image as ImageIcon,
  Lock,
  MessagesSquare,
  MoreHorizontal,
  NotebookPen,
  Puzzle,
  Server,
  Trophy,
  User as UserIcon,
  Users,
  Zap,
} from 'lucide-react';
import { cn } from '@/utils';
import { useAuthStore } from '@/store/authStore';
import { startIncognitoChat } from '@/utils/appNavigation';
import { compactSidebarButtonClass } from './compactSidebarStyles';

interface SidebarNavigationProps {
  sidebarCompact: boolean;
  activePath: string;
  /** Whether this account may use the embedded Strands engine. */
  showStrands: boolean;
  /** Finished automation runs not yet acknowledged; badges the Zap icon. */
  unseenRunCount?: number;
  onMobileNavigate: () => void;
}

const openSettingsPlugins = () => {
  window.dispatchEvent(
    new CustomEvent('libre:open-settings', { detail: { tab: 'plugins' } })
  );
};

/**
 * Vertical tool navigation matching the reference sidebar structure while
 * keeping every existing Libre WebUI destination reachable (Channels, Strands,
 * Incognito Chat, Evaluations, Analytics, System, and Users sit under "More").
 */
export function SidebarNavigation({
  sidebarCompact,
  activePath,
  showStrands,
  unseenRunCount = 0,
  onMobileNavigate,
}: SidebarNavigationProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAdmin, canUseWork, isAuthenticated, systemInfo } = useAuthStore();
  const [moreOpen, setMoreOpen] = useState(false);

  const isGuest = systemInfo?.requiresAuth === true && !isAuthenticated;
  const showWork = canUseWork();
  const admin = isAdmin();

  const handleCodeReview = () => {
    navigate('/?intent=code-review');
    onMobileNavigate();
  };

  type NavItem = {
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    to?: string;
    onClick?: () => void;
    active?: boolean;
    badge?: number;
    requiresLogin?: boolean;
  };

  const primaryItems: NavItem[] = [
    {
      key: 'library',
      label: 'Library',
      icon: BookOpen,
      to: '/artifacts',
      active: activePath === '/artifacts',
    },
    {
      key: 'code-review',
      label: 'Code Review',
      icon: Code2,
      onClick: handleCodeReview,
    },
    ...(showWork
      ? [
          {
            key: 'projects',
            label: 'Projects',
            icon: Folder,
            to: '/work',
            active: activePath === '/work' || activePath.startsWith('/work/'),
          },
        ]
      : []),
    {
      key: 'notes',
      label: t('sidebar.navigation.notes', 'Notes'),
      icon: NotebookPen,
      to: '/notes',
      active: activePath === '/notes' || activePath.startsWith('/notes/'),
    },
    {
      key: 'calendar',
      label: t('sidebar.navigation.calendar', 'Calendar'),
      icon: CalendarDays,
      to: '/calendar',
      active: activePath === '/calendar' || activePath.startsWith('/calendar/'),
      requiresLogin: isGuest,
    },
    {
      key: 'automations',
      label: t('sidebar.navigation.automations', 'Automations'),
      icon: Zap,
      to: '/automations',
      active:
        activePath === '/automations' ||
        activePath.startsWith('/automations/'),
      badge: unseenRunCount,
      requiresLogin: isGuest,
    },
    {
      key: 'personas',
      label: t('sidebar.navigation.personas', 'Personas'),
      icon: UserIcon,
      to: '/personas',
      active: activePath === '/personas' || activePath.startsWith('/personas/'),
      requiresLogin: isGuest,
    },
    {
      key: 'imagine',
      label: t('sidebar.navigation.imagine', 'Imagine'),
      icon: ImageIcon,
      to: '/gallery',
      active: activePath === '/gallery' || activePath.startsWith('/gallery/'),
      requiresLogin: isGuest,
    },
    {
      key: 'plugins',
      label: t('settings.tabs.plugins', 'Plugins'),
      icon: Puzzle,
      requiresLogin: isGuest,
      onClick: () => {
        openSettingsPlugins();
        onMobileNavigate();
      },
    },
  ];

  const moreItems: NavItem[] = [
    {
      key: 'channels',
      label: t('sidebar.navigation.channels', 'Channels'),
      icon: MessagesSquare,
      to: '/channels',
      active: activePath === '/channels' || activePath.startsWith('/channels/'),
    },
    {
      key: 'incognito',
      label: t('chat.session.incognito', 'Incognito Chat'),
      icon: Ghost,
      onClick: () => {
        startIncognitoChat(navigate);
        onMobileNavigate();
      },
    },
    ...(showStrands
      ? [
          {
            key: 'strands',
            label: t('sidebar.navigation.strands', 'Strands'),
            icon: Bot,
            to: '/strands',
            active:
              activePath === '/strands' || activePath.startsWith('/strands/'),
          },
        ]
      : []),
    {
      key: 'evaluations',
      label: t('user.menu.evaluations', 'Evaluations'),
      icon: Trophy,
      to: '/evaluations',
      active: activePath === '/evaluations',
    },
    ...(admin
      ? [
          {
            key: 'usage',
            label: t('user.menu.usageAnalytics', 'Usage Analytics'),
            icon: ChartNoAxesCombined,
            to: '/usage',
            active: activePath === '/usage',
          },
          {
            key: 'system',
            label: t('user.menu.system', 'System'),
            icon: Server,
            to: '/system',
            active: activePath === '/system',
          },
          {
            key: 'users',
            label: t('user.menu.users', 'Users'),
            icon: Users,
            to: '/users',
            active: activePath === '/users',
          },
        ]
      : []),
  ];

  if (sidebarCompact) {
    return (
      <div className='shrink-0 px-2 pt-1'>
        <nav
          data-testid='sidebar-navigation'
          aria-label={t('sidebar.navigation.exploreLabel', 'Explore')}
          className='flex flex-col items-center gap-1'
        >
          {primaryItems.map(item => {
            const Icon = item.icon;
            const cls = cn(
              compactSidebarButtonClass,
              item.active && 'bg-nav-active text-ink'
            );
            if (item.to) {
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  onClick={onMobileNavigate}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={item.active ? 'page' : undefined}
                  className={cls}
                >
                  <Icon aria-hidden='true' className='h-[17px] w-[17px]' />
                  {item.badge && item.badge > 0 ? (
                    <span
                      data-testid='automations-unseen-badge'
                      className='absolute -inset-e-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary-600 px-0.5 text-[9px] font-semibold leading-none text-white'
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            }
            return (
              <button
                key={item.key}
                type='button'
                onClick={item.onClick}
                title={item.label}
                aria-label={item.label}
                className={cls}
              >
                <Icon aria-hidden='true' className='h-[17px] w-[17px]' />
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  const rowClass = (active?: boolean) =>
    cn(
      'relative flex h-[33px] w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors duration-150 outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 whitespace-nowrap',
      active
        ? 'bg-nav-active font-medium text-ink'
        : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
    );

  return (
    <div className='shrink-0 px-2.5 pt-1 pb-2'>
      <nav
        data-testid='sidebar-navigation'
        aria-label={t('sidebar.navigation.exploreLabel', 'Explore')}
        className='flex flex-col gap-0.5'
      >
        {primaryItems.map(item => {
          const Icon = item.icon;
          if (item.to) {
            return (
              <Link
                key={item.key}
                to={item.to}
                onClick={onMobileNavigate}
                aria-current={item.active ? 'page' : undefined}
                className={rowClass(item.active)}
              >
                <Icon
                  aria-hidden='true'
                  className={cn(
                    'h-[16px] w-[16px] shrink-0',
                    item.active ? 'text-[#7C7BFF]' : 'text-ink-muted'
                  )}
                />
                <span className='min-w-0 flex-1 truncate'>{item.label}</span>
                {item.requiresLogin ? (
                  <Lock
                    aria-hidden='true'
                    className='h-3 w-3 shrink-0 text-ink-subtle/70'
                  />
                ) : item.badge && item.badge > 0 ? (
                  <span
                    data-testid='automations-unseen-badge'
                    className='flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-semibold leading-none text-white tabular-nums'
                  >
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          }
          return (
            <button
              key={item.key}
              type='button'
              onClick={item.onClick}
              className={rowClass(false)}
            >
              <Icon
                aria-hidden='true'
                className='h-[16px] w-[16px] shrink-0 text-ink-muted'
              />
              <span className='min-w-0 flex-1 truncate text-start'>
                {item.label}
              </span>
              {item.requiresLogin && (
                <Lock
                  aria-hidden='true'
                  className='h-3 w-3 shrink-0 text-ink-subtle/70'
                />
              )}
            </button>
          );
        })}

        <button
          type='button'
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(open => !open)}
          className={rowClass(false)}
        >
          <MoreHorizontal
            aria-hidden='true'
            className='h-[16px] w-[16px] shrink-0 text-ink-muted'
          />
          <span className='min-w-0 flex-1 truncate text-start'>More</span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 text-ink-subtle transition-transform duration-150',
              moreOpen && 'rotate-180'
            )}
          />
        </button>

        {moreOpen && (
          <div className='ms-2 mt-0.5 flex flex-col gap-0.5 border-s border-line ps-2'>
            {moreItems.map(item => {
              const Icon = item.icon;
              if (item.to) {
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    onClick={onMobileNavigate}
                    aria-current={item.active ? 'page' : undefined}
                    className={rowClass(item.active)}
                  >
                    <Icon
                      aria-hidden='true'
                      className={cn(
                        'h-[15px] w-[15px] shrink-0',
                        item.active ? 'text-[#7C7BFF]' : 'text-ink-subtle'
                      )}
                    />
                    <span className='min-w-0 flex-1 truncate'>
                      {item.label}
                    </span>
                  </Link>
                );
              }
              return (
                <button
                  key={item.key}
                  type='button'
                  onClick={item.onClick}
                  className={rowClass(false)}
                >
                  <Icon
                    aria-hidden='true'
                    className='h-[15px] w-[15px] shrink-0 text-ink-subtle'
                  />
                  <span className='min-w-0 flex-1 truncate text-start'>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );
}
