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

import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Trophy,
  Camera,
  ChartNoAxesCombined,
  ChevronRight,
  LogIn,
  LogOut,
  Pin,
  PinOff,
  Server,
  Settings,
  Shield,
} from 'lucide-react';
import type { User } from '@/types';
import { cn } from '@/utils';

interface SidebarUserSectionProps {
  requiresAuth?: boolean;
  user: User | null;
  isAdmin: boolean;
  pendingApprovalCount: number;
  sidebarCompact: boolean;
  userMenuOpen: boolean;
  userMenuRef: RefObject<HTMLDivElement | null>;
  pinnedShortcuts: string[];
  onToggleShortcutPin: (id: string) => void;
  onToggleUserMenu: () => void;
  onOpenSettings: () => void;
  onOpenAvatar: (avatar: string) => void;
  onLogout: () => void;
  onMobileNavigate: () => void;
  onCloseUserMenu: () => void;
}

// Admin destinations that can be pinned out of the avatar menu into the
// sidebar footer, so reaching them doesn't require opening the menu.
const ADMIN_SHORTCUTS = [
  { id: 'system', to: '/system', icon: Server, labelKey: 'user.menu.system' },
  {
    id: 'usage',
    to: '/usage',
    icon: ChartNoAxesCombined,
    labelKey: 'user.menu.usageAnalytics',
  },
  {
    id: 'evaluations',
    to: '/evaluations',
    icon: Trophy,
    labelKey: 'user.menu.evaluations',
  },
] as const;

function UserAvatar({ user, size }: { user: User; size: 'sm' | 'md' }) {
  const dimension = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-[11px]' : 'text-xs';
  const initials = user.username
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('') || user.username.slice(0, 2).toUpperCase();

  return user.avatar ? (
    <img
      src={user.avatar}
      alt={user.username}
      className={`${dimension} rounded-full object-cover ring-1 ring-white/15`}
      title={`${user.username} (${user.role})`}
    />
  ) : (
    <div
      className={`${dimension} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] shadow-[0_2px_10px_rgba(99,102,241,0.35)]`}
      title={`${user.username} (${user.role})`}
    >
      <span className={`font-semibold tracking-tight text-white ${textSize}`}>
        {initials}
      </span>
    </div>
  );
}

export function SidebarUserSection({
  requiresAuth,
  user,
  isAdmin,
  pendingApprovalCount,
  sidebarCompact,
  userMenuOpen,
  userMenuRef,
  pinnedShortcuts,
  onToggleShortcutPin,
  onToggleUserMenu,
  onOpenSettings,
  onOpenAvatar,
  onLogout,
  onMobileNavigate,
  onCloseUserMenu,
}: SidebarUserSectionProps) {
  const { t } = useTranslation();
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuFocusableSelector = 'a[href], button:not(:disabled)';

  // Move focus into the menu when it opens so keyboard users land on it.
  useEffect(() => {
    if (userMenuOpen) {
      menuPanelRef.current
        ?.querySelector<HTMLElement>(menuFocusableSelector)
        ?.focus();
    }
  }, [userMenuOpen]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!userMenuOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      triggerRef.current?.focus();
      onCloseUserMenu();
      return;
    }
    const panel = menuPanelRef.current;
    if (!panel || !panel.contains(event.target as Node)) return;
    const items = Array.from(
      panel.querySelectorAll<HTMLElement>(menuFocusableSelector)
    );
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
        next = (index + 1) % items.length;
        break;
      case 'ArrowUp':
        next = (index - 1 + items.length) % items.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    items[next].focus();
  };

  if (!requiresAuth) return null;
  if (!user) {
    if (sidebarCompact) {
      return (
        <div className='flex flex-col items-center p-2'>
          <Link
            to='/login'
            onClick={onMobileNavigate}
            title={t('auth.signIn', 'Sign in')}
            aria-label={t('auth.signIn', 'Sign in')}
            data-testid='sidebar-signin-button'
            className='flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#5B6CF9] to-[#7C3AED] text-white shadow-[0_2px_10px_rgba(99,102,241,0.35)] transition-all hover:brightness-110'
          >
            <LogIn className='h-4 w-4' />
          </Link>
        </div>
      );
    }
    return (
      <div className='px-2.5 pb-3 pt-1'>
        <Link
          to='/login'
          onClick={onMobileNavigate}
          data-testid='sidebar-signin-button'
          className='flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-3 text-[13px] font-semibold text-white shadow-[0_2px_12px_rgba(99,102,241,0.3)] transition-all hover:brightness-110 active:scale-[0.98]'
        >
          <LogIn className='h-4 w-4 shrink-0' />
          <span>{t('auth.signIn', 'Sign in')}</span>
        </Link>
        <p className='mt-2 text-center text-[10.5px] text-ink-subtle'>
          © 2026 KING AGENT
        </p>
      </div>
    );
  }
  // The badge is decorative for assistive tech, so its count has to live in
  // the trigger's own accessible name.
  const approvalLabel =
    pendingApprovalCount > 0
      ? t('userManager.approval.notificationBadge', {
          count: pendingApprovalCount,
        })
      : null;
  const triggerLabel = approvalLabel
    ? `${user.username}, ${approvalLabel}`
    : user.username;

  const pinnedItems = isAdmin
    ? ADMIN_SHORTCUTS.filter(shortcut => pinnedShortcuts.includes(shortcut.id))
    : [];

  // One row per admin destination inside the menu, with a pin toggle that
  // promotes it to the sidebar footer without navigating.
  const renderMenuShortcuts = () =>
    isAdmin &&
    ADMIN_SHORTCUTS.map(shortcut => {
      const pinned = pinnedShortcuts.includes(shortcut.id);
      const pinLabel = pinned
        ? t('user.menu.unpinShortcut')
        : t('user.menu.pinShortcut');
      return (
        <div key={shortcut.id} className='group/shortcut relative'>
          <Link
            to={shortcut.to}
            onClick={() => {
              onCloseUserMenu();
              onMobileNavigate();
            }}
            className='flex w-full items-center gap-3 px-3 py-2.5 pe-9 text-[13px] text-ink transition-colors duration-150 hover:bg-interactive-hover'
          >
            <shortcut.icon className='h-4 w-4 shrink-0' />
            <span className='min-w-0 flex-1 text-start'>
              {t(shortcut.labelKey)}
            </span>
          </Link>
          <button
            type='button'
            onClick={() => onToggleShortcutPin(shortcut.id)}
            className={cn(
              'absolute inset-e-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-subtle transition-[color,opacity] hover:text-ink focus-visible:opacity-100',
              pinned
                ? 'opacity-100 text-primary-600 dark:text-primary-400 hover:text-primary-500'
                : 'opacity-0 group-hover/shortcut:opacity-100'
            )}
            title={pinLabel}
            aria-label={`${pinLabel}: ${t(shortcut.labelKey)}`}
            aria-pressed={pinned}
            data-testid={`sidebar-shortcut-pin-${shortcut.id}`}
          >
            {pinned ? (
              <PinOff className='h-3.5 w-3.5' />
            ) : (
              <Pin className='h-3.5 w-3.5' />
            )}
          </button>
        </div>
      );
    });

  return (
    <div className={cn('px-2 pb-2.5 pt-0.5', sidebarCompact && 'p-2')}>
      {sidebarCompact ? (
        <div
          className='relative flex flex-col items-center gap-1'
          ref={userMenuRef}
          onKeyDown={handleMenuKeyDown}
        >
          {pinnedItems.map(shortcut => (
            <Link
              key={shortcut.id}
              to={shortcut.to}
              onClick={onMobileNavigate}
              className='relative flex h-9 w-9 items-center justify-center rounded-full text-ink outline-hidden transition-colors hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-primary-500/30'
              title={t(shortcut.labelKey)}
              aria-label={t(shortcut.labelKey)}
              data-testid={`sidebar-rail-pinned-${shortcut.id}`}
            >
              <shortcut.icon className='h-[18px] w-[18px]' />
            </Link>
          ))}
          <button
            type='button'
            onClick={onOpenSettings}
            className='flex h-9 w-9 items-center justify-center rounded-full text-ink outline-hidden transition-colors hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-primary-500/30'
            title={t('user.menu.settings')}
            aria-label={t('user.menu.settings')}
            data-testid='sidebar-rail-settings-button'
          >
            <Settings className='h-[18px] w-[18px]' />
          </button>
          <button
            ref={triggerRef}
            type='button'
            onClick={onToggleUserMenu}
            className='relative flex h-9 w-9 items-center justify-center rounded-full outline-hidden transition-colors hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-primary-500'
            aria-label={triggerLabel}
            aria-expanded={userMenuOpen}
            aria-haspopup='true'
            title={triggerLabel}
            data-testid='sidebar-rail-user-menu-button'
          >
            <UserAvatar user={user} size='sm' />
            {pendingApprovalCount > 0 && (
              <span
                data-testid='pending-user-notification-badge'
                className='absolute -inset-e-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-md bg-error-500 px-1 text-[9px] font-semibold text-white shadow-xs'
                aria-hidden='true'
              >
                {pendingApprovalCount > 99 ? '99+' : pendingApprovalCount}
              </span>
            )}
          </button>

          {userMenuOpen && (
            <div
              ref={menuPanelRef}
              data-testid='sidebar-user-menu'
              className='scroll-region absolute bottom-0 inset-s-full z-70 ms-3 w-64 max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-xl border border-black/4 bg-surface-overlay py-1 shadow-lv3 animate-scale-in scrollbar-thin dark:border-white/6'
            >
              <button
                type='button'
                onClick={() => {
                  onOpenAvatar(user.avatar || '');
                  onCloseUserMenu();
                }}
                className='flex w-full items-center gap-2.5 border-b border-gray-100 px-3 py-2.5 text-start transition-colors hover:bg-gray-100/70 dark:border-dark-200/50 dark:hover:bg-dark-200/70'
              >
                <UserAvatar user={user} size='md' />
                <span className='min-w-0 flex-1'>
                  <span className='block truncate text-sm font-medium text-gray-900 dark:text-gray-100'>
                    {user.username}
                  </span>
                  <span className='block truncate text-xs text-gray-500 dark:text-gray-400'>
                    {t('user.menu.changePicture')}
                  </span>
                </span>
                <Camera className='h-4 w-4 shrink-0 text-gray-400' />
              </button>

              <div className='py-1'>
                {renderMenuShortcuts()}
                <div className='my-1 border-t border-gray-100 dark:border-dark-200/50' />
                <button
                  type='button'
                  onClick={() => {
                    onOpenSettings();
                    onCloseUserMenu();
                  }}
                  className='flex w-full items-center gap-3 px-3 py-2.5 text-start text-[13px] text-ink transition-colors hover:bg-interactive-hover'
                >
                  <Settings className='h-4 w-4 shrink-0' />
                  {t('user.menu.settings')}
                </button>
                <button
                  type='button'
                  onClick={() => {
                    onLogout();
                    onCloseUserMenu();
                  }}
                  className='flex w-full items-center gap-3 px-3 py-2.5 text-start text-[13px] text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20'
                >
                  <LogOut className='h-4 w-4 shrink-0' />
                  {t('user.menu.logout')}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          className='relative'
          ref={userMenuRef}
          onKeyDown={handleMenuKeyDown}
        >
          {pinnedItems.map(shortcut => (
            <Link
              key={shortcut.id}
              to={shortcut.to}
              onClick={onMobileNavigate}
              className='flex h-[34px] w-full items-center gap-2 rounded-xl px-2.5 text-start text-sm text-ink transition-colors duration-150 hover:bg-interactive-hover touch-manipulation outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/30'
              data-testid={`sidebar-pinned-${shortcut.id}`}
            >
              <shortcut.icon className='h-4 w-4 shrink-0 text-ink-muted' />
              <span className='min-w-0 flex-1 truncate'>
                {t(shortcut.labelKey)}
              </span>
            </Link>
          ))}
          <button
            type='button'
            onClick={onOpenSettings}
            className='flex h-[34px] w-full items-center gap-2.5 rounded-lg px-2.5 text-start text-[13px] text-ink-muted transition-colors duration-150 hover:bg-interactive-hover hover:text-ink touch-manipulation outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
            data-testid='sidebar-settings-button'
          >
            <Settings className='h-4 w-4 shrink-0' />
            {t('user.menu.settings')}
          </button>
          <button
            ref={triggerRef}
            type='button'
            onClick={onToggleUserMenu}
            aria-label={isAdmin ? triggerLabel : user.username}
            aria-expanded={userMenuOpen}
            aria-haspopup='true'
            className='relative mt-1 h-11 w-full rounded-xl px-2 hover:bg-interactive-hover transition-colors duration-150 text-start touch-manipulation outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500'
          >
            <div className='flex items-center gap-2.5'>
              <UserAvatar user={user} size='sm' />
              <div className='flex min-w-0 flex-1 items-center gap-1.5'>
                <p className='truncate text-sm text-ink'>{user.username}</p>
                {user.role === 'admin' && (
                  <Shield size={11} className='shrink-0 text-ink-subtle' />
                )}
              </div>
              <ChevronRight
                className={cn(
                  'h-4 w-4 text-ink-subtle transition-transform duration-150 rtl:rotate-180',
                  userMenuOpen && 'rotate-90 rtl:rotate-90'
                )}
              />
            </div>
            {isAdmin && pendingApprovalCount > 0 && (
              <span
                data-testid='pending-user-notification-badge'
                className='absolute -inset-e-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error-500 px-1 text-[10px] font-semibold text-white shadow-subtle'
                aria-hidden='true'
              >
                {pendingApprovalCount > 99 ? '99+' : pendingApprovalCount}
              </span>
            )}
          </button>

          {userMenuOpen && (
            <div
              ref={menuPanelRef}
              data-testid='sidebar-user-menu'
              className='scroll-region absolute bottom-full left-0 right-0 z-50 mb-2 max-h-[calc(100dvh-1rem)] rounded-xl border border-black/4 bg-surface-overlay py-1 shadow-lv3 animate-scale-in scrollbar-thin dark:border-white/6'
            >
              <div className='px-3 py-2 border-b border-gray-100 dark:border-dark-200/50'>
                <div className='flex items-center gap-2.5'>
                  <UserAvatar user={user} size='md' />
                  <div className='flex-1 min-w-0'>
                    <p className='text-sm font-medium text-gray-900 dark:text-gray-100 truncate'>
                      {user.username}
                    </p>
                    <p className='text-xs text-gray-500 dark:text-gray-400 truncate'>
                      {user.email || t('user.profile.noEmail')}
                    </p>
                  </div>
                </div>
              </div>

              <div className='py-1'>
                <button
                  type='button'
                  onClick={() => {
                    onOpenAvatar(user.avatar || '');
                    onCloseUserMenu();
                  }}
                  className='w-full flex items-center gap-3 px-3 py-2.5 text-[13px] text-ink hover:bg-interactive-hover transition-colors duration-150 text-start'
                >
                  <Camera className='h-4 w-4 shrink-0' />
                  {t('user.menu.changePicture')}
                </button>

                {renderMenuShortcuts()}

                <div className='border-t border-gray-100 dark:border-dark-200/50 my-1'></div>

                <button
                  type='button'
                  onClick={() => {
                    onOpenSettings();
                    onCloseUserMenu();
                  }}
                  className='w-full flex items-center gap-3 px-3 py-2.5 text-[13px] text-ink hover:bg-interactive-hover transition-colors duration-150 text-start'
                >
                  <Settings className='h-4 w-4 shrink-0' />
                  {t('user.menu.settings')}
                </button>

                <button
                  type='button'
                  onClick={() => {
                    onLogout();
                    onCloseUserMenu();
                  }}
                  className='w-full flex items-center gap-3 px-3 py-2.5 text-[13px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-150 text-start'
                >
                  <LogOut className='h-4 w-4 shrink-0' />
                  {t('user.menu.logout')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
