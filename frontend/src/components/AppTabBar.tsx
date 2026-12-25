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

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Bot,
  Briefcase,
  ChartNoAxesCombined,
  ChevronDown,
  Crown,
  Ghost,
  Home,
  ListX,
  LogIn,
  MessageSquare,
  CalendarDays,
  NotebookPen,
  Package,
  PanelRightClose,
  Plus,
  Rocket,
  Server,
  Sparkles,
  SquareX,
  User as UserIcon,
  X,
  Zap,
  MessagesSquare,
} from 'lucide-react';
import { useTabStore, AppTab } from '@/store/tabStore';
import { useChatStore } from '@/store/chatStore';
import { useWorkStore } from '@/store/workStore';
import { useAuthStore } from '@/store/authStore';
import { useGuestChatStore } from '@/store/guestChatStore';
import { cn, isMac } from '@/utils';
import { CelestialClock } from '@/components/CelestialClock';
import { formatModelName } from '@/utils/modelNames';
import { chatModelSelectionFromModel } from '@/utils/chatModelSelection';
import {
  startIncognitoChat,
  startNewChat,
  startNewWork,
} from '@/utils/appNavigation';

type IconComponent = React.ComponentType<{ className?: string }>;

const PAGE_META: Record<string, { icon: IconComponent; labelKey: string }> = {
  '/notes': { icon: NotebookPen, labelKey: 'sidebar.navigation.notes' },
  '/calendar': { icon: CalendarDays, labelKey: 'sidebar.navigation.calendar' },
  '/automations': { icon: Zap, labelKey: 'sidebar.navigation.automations' },
  '/channels': {
    icon: MessagesSquare,
    labelKey: 'sidebar.navigation.channels',
  },
  '/personas': { icon: UserIcon, labelKey: 'sidebar.navigation.personas' },
  '/gallery': { icon: Sparkles, labelKey: 'sidebar.navigation.imagine' },
  '/strands': { icon: Bot, labelKey: 'sidebar.navigation.strands' },
  '/usage': { icon: ChartNoAxesCombined, labelKey: 'usageAnalytics.title' },
  '/system': { icon: Server, labelKey: 'systemPage.title' },
  '/artifacts': { icon: Package, labelKey: 'tabs.artifacts' },
};

const tabIcon = (tab: AppTab): IconComponent => {
  if (tab.kind === 'home') return Home;
  if (tab.kind === 'chat') return MessageSquare;
  if (tab.kind === 'work') return Briefcase;
  return PAGE_META[tab.path]?.icon ?? Package;
};

const modKey = () => (isMac() ? '⌘' : 'Ctrl');

const ADMIN_ONLY_TAB_PATHS = new Set(['/usage', '/system']);

// Work and Strands tabs follow their access modes (admins, or everyone once
// an administrator opens them up); the listed paths stay admin-only.
const isRestrictedTab = (
  tab: AppTab,
  access: { work: boolean; strands: boolean }
) => {
  if (tab.kind === 'work') return !access.work;
  if (tab.path === '/strands') return !access.strands;
  return ADMIN_ONLY_TAB_PATHS.has(tab.path);
};

interface NewTabMenuItem {
  key: string;
  label: string;
  icon: IconComponent;
  shortcut?: string;
  separatorBefore?: boolean;
  action: () => void;
}

interface TabContextMenuState {
  tabId: string;
  x: number;
  y: number;
}

interface NewTabMenuPosition {
  left: number;
  top: number;
  width: number;
}

export const AppTabBar: React.FC = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const tabs = useTabStore(state => state.tabs);
  const activeTabId = useTabStore(state => state.activeTabId);
  const syncWithPath = useTabStore(state => state.syncWithPath);
  const closeTab = useTabStore(state => state.closeTab);
  const closeTabs = useTabStore(state => state.closeTabs);
  const sessions = useChatStore(state => state.sessions);
  const currentSession = useChatStore(state => state.currentSession);
  const models = useChatStore(state => state.models);
  const selectedModel = useChatStore(state => state.selectedModel);
  const setSelectedModel = useChatStore(state => state.setSelectedModel);
  const updateCurrentSessionModel = useChatStore(
    state => state.updateCurrentSessionModel
  );
  const workTasks = useWorkStore(state => state.tasks);
  const { systemInfo, isAdmin, isAuthenticated, canUseWork, canUseStrands } =
    useAuthStore();
  const isGuest = systemInfo?.requiresAuth === true && !isAuthenticated;
  const guestModels = useGuestChatStore(state => state.models);
  const guestSelectedModel = useGuestChatStore(state => state.selectedModel);
  const setGuestSelectedModel = useGuestChatStore(
    state => state.setSelectedModel
  );
  const loadGuestModels = useGuestChatStore(state => state.loadModels);
  const guestModelsLoaded = useGuestChatStore(state => state.modelsLoaded);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<NewTabMenuPosition | null>(
    null
  );
  const [contextMenu, setContextMenu] = useState<TabContextMenuState | null>(
    null
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const newTabMenuRef = useRef<HTMLDivElement>(null);
  const newTabButtonRef = useRef<HTMLButtonElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const tabButtonsRef = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocusTabRef = useRef<string | null>(null);

  const admin = isAdmin();
  const showAdminWorkspace = systemInfo?.requiresAuth === false || admin;
  const showWork = canUseWork();
  const showStrands = canUseStrands();
  const tabAccess = useMemo(
    () => ({ work: showWork, strands: showStrands }),
    [showStrands, showWork]
  );
  const accessibleTabs = showAdminWorkspace
    ? tabs
    : tabs.filter(tab => !isRestrictedTab(tab, tabAccess));

  useEffect(() => {
    syncWithPath(location.pathname);
  }, [location.pathname, syncWithPath]);

  useEffect(() => {
    if (isGuest && !guestModelsLoaded) {
      void loadGuestModels();
    }
  }, [guestModelsLoaded, isGuest, loadGuestModels]);

  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    let frame: number | null = null;
    const updateFade = () => {
      frame = null;
      const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
      // RTL scrollLeft starts at zero on the right and decreases leftward.
      const left =
        getComputedStyle(strip).direction === 'rtl'
          ? maxScroll + strip.scrollLeft
          : strip.scrollLeft;
      const right = maxScroll - left;
      strip.style.setProperty(
        '--tab-fade-left',
        `${left <= 1 ? 0 : Math.min(24, left)}px`
      );
      strip.style.setProperty(
        '--tab-fade-right',
        `${right <= 1 ? 0 : Math.min(24, right)}px`
      );
    };
    const scheduleUpdate = () => {
      if (frame === null) frame = requestAnimationFrame(updateFade);
    };

    updateFade();
    strip.addEventListener('scroll', scheduleUpdate, { passive: true });
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(strip);
    // Titles can grow after loading or renaming without resizing the strip.
    for (const tab of strip.children) observer.observe(tab);

    return () => {
      strip.removeEventListener('scroll', scheduleUpdate);
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [accessibleTabs.length, i18n.resolvedLanguage, tabs]);

  // Keep the complete tab visible, including its sibling close control.
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const focusId = pendingFocusTabRef.current;
    const focusTarget = focusId ? tabButtonsRef.current.get(focusId) : null;
    if (focusTarget) {
      pendingFocusTabRef.current = null;
      focusTarget.focus({ preventScroll: true });
      focusTarget
        .closest('[data-tab-item]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return;
    }
    const active = strip?.querySelector<HTMLElement>('[data-active="true"]');
    active
      ?.closest('[data-tab-item]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [accessibleTabs.length, activeTabId]);

  useEffect(() => {
    if (!systemInfo || showAdminWorkspace) return;
    const restrictedTabIds = tabs
      .filter(tab => isRestrictedTab(tab, tabAccess))
      .map(tab => tab.id);
    if (restrictedTabIds.length === 0) return;
    const fallback = closeTabs(restrictedTabIds, 'home');
    if (fallback) navigate(fallback.path, { replace: true });
  }, [closeTabs, navigate, showAdminWorkspace, systemInfo, tabAccess, tabs]);

  useEffect(() => {
    if (!menuOpen && !contextMenu && !modelMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !newTabMenuRef.current?.contains(target) &&
        !contextMenuRef.current?.contains(target) &&
        !modelMenuRef.current?.contains(target)
      ) {
        setMenuOpen(false);
        setContextMenu(null);
        setModelMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (menuOpen) newTabButtonRef.current?.focus();
        setMenuOpen(false);
        setContextMenu(null);
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [contextMenu, menuOpen, modelMenuOpen]);

  useEffect(() => {
    if (!menuOpen) return;

    const positionMenu = () => {
      const button = newTabButtonRef.current;
      if (!button) return;

      const buttonRect = button.getBoundingClientRect();
      const contentRect = button
        .closest<HTMLElement>('[data-testid="app-shell-content"]')
        ?.getBoundingClientRect();
      const boundaryLeft = contentRect?.left ?? 0;
      const boundaryRight = contentRect?.right ?? window.innerWidth;
      const viewportPadding = 8;
      const leftLimit = boundaryLeft + viewportPadding;
      const rightLimit = boundaryRight - viewportPadding;
      const width = Math.max(0, Math.min(224, rightLimit - leftLimit));
      const roomOnRight = rightLimit - buttonRect.left;
      const preferredLeft =
        roomOnRight >= width ? buttonRect.left : buttonRect.right - width;
      const left = Math.max(
        leftLimit,
        Math.min(preferredLeft, rightLimit - width)
      );

      setMenuPosition({
        left,
        top: buttonRect.bottom + 4,
        width,
      });
    };

    positionMenu();
    window.addEventListener('resize', positionMenu);
    return () => window.removeEventListener('resize', positionMenu);
  }, [menuOpen]);

  useEffect(() => {
    if (!contextMenu) return;
    contextMenuRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus();
  }, [contextMenu]);

  const newTabMenuVisible = menuOpen && menuPosition !== null;
  useEffect(() => {
    if (!newTabMenuVisible) return;
    newTabMenuRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus();
  }, [newTabMenuVisible]);

  const tabTitle = (tab: AppTab): string => {
    if (tab.kind === 'home') return t('tabs.home', 'Home');
    if (tab.kind === 'chat') {
      if (tab.id === 'chat:new') {
        return currentSession?.isPrivate
          ? t('chat.session.incognito', 'Incognito Chat')
          : t('tabs.newChat', 'New Chat');
      }
      const sessionId = tab.id.slice('chat:'.length);
      return (
        sessions.find(session => session.id === sessionId)?.title ||
        t('tabs.chat', 'Chat')
      );
    }
    if (tab.kind === 'work') {
      if (tab.id === 'work:new') return t('tabs.work', 'Work');
      const taskId = tab.id.slice('work:'.length);
      return (
        workTasks.find(task => task.id === taskId)?.title ||
        t('tabs.work', 'Work')
      );
    }
    const meta = PAGE_META[tab.path];
    return meta ? t(meta.labelKey, tab.path.slice(1)) : tab.path.slice(1);
  };

  // Name the browser tab after the active view so screen reader users hear
  // where they landed. Only app-defined names are used: chat and Work titles
  // are user content, and document.title leaks into browser history, window
  // lists and screen sharing, so those views get a generic label.
  const activeTab = accessibleTabs.find(tab => tab.id === activeTabId);
  const activeDocumentTitle = !activeTab
    ? ''
    : activeTab.kind === 'chat'
      ? currentSession?.isPrivate
        ? t('chat.session.incognito', 'Incognito Chat')
        : t('tabs.chat', 'Chat')
      : activeTab.kind === 'work'
        ? t('tabs.work', 'Work')
        : tabTitle(activeTab);
  useEffect(() => {
    const brand = 'KING AGENT';
    document.title =
      activeDocumentTitle && activeDocumentTitle !== brand
        ? `${activeDocumentTitle} · ${brand}`
        : brand;
    return () => {
      document.title = brand;
    };
  }, [activeDocumentTitle]);

  const closeSingleTab = (tab: AppTab, restoreFocus: boolean) => {
    const index = accessibleTabs.findIndex(item => item.id === tab.id);
    if (restoreFocus) {
      pendingFocusTabRef.current =
        accessibleTabs[index + 1]?.id ??
        accessibleTabs[index - 1]?.id ??
        'home';
    }
    const fallback = closeTab(tab.id);
    if (restoreFocus && fallback) pendingFocusTabRef.current = fallback.id;
    if (fallback) navigate(fallback.path);
  };

  const handleClose = (event: React.MouseEvent<HTMLElement>, tab: AppTab) => {
    event.stopPropagation();
    event.preventDefault();
    const item = event.currentTarget.closest('[data-tab-item]');
    closeSingleTab(
      tab,
      tab.id === activeTabId ||
        event.detail === 0 ||
        Boolean(item?.contains(document.activeElement))
    );
  };

  const openContextMenu = (tab: AppTab, x: number, y: number) => {
    const viewportPadding = 8;
    const menuWidth = 224;
    const menuHeight = 176;
    setMenuOpen(false);
    setContextMenu({
      tabId: tab.id,
      x: Math.max(
        viewportPadding,
        Math.min(x, window.innerWidth - menuWidth - viewportPadding)
      ),
      y: Math.max(
        viewportPadding,
        Math.min(y, window.innerHeight - menuHeight - viewportPadding)
      ),
    });
  };

  const handleTabContextMenu = (
    event: React.MouseEvent<HTMLElement>,
    tab: AppTab
  ) => {
    event.preventDefault();
    event.stopPropagation();
    openContextMenu(tab, event.clientX, event.clientY);
  };

  const handleTabContextKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    tab: AppTab
  ) => {
    if (
      event.key !== 'ContextMenu' &&
      !(event.shiftKey && event.key === 'F10')
    ) {
      return;
    }
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    openContextMenu(tab, rect.left + 12, rect.bottom + 4);
  };

  // Shared by both menus: the handler lives on the menu element itself.
  const handleContextMenuKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>
  ) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)'
      ) ?? []
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(
      document.activeElement as HTMLButtonElement
    );
    let nextIndex: number;
    if (event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1 + items.length) % items.length;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    items[nextIndex]?.focus();
  };

  const closeTabSet = (ids: string[], preferredTabId?: string) => {
    pendingFocusTabRef.current = preferredTabId ?? activeTabId;
    const fallback = closeTabs(ids, preferredTabId);
    if (fallback) pendingFocusTabRef.current = fallback.id;
    setContextMenu(null);
    if (fallback) navigate(fallback.path);
  };

  const menuItems: NewTabMenuItem[] = [
    {
      key: 'chat',
      label: t('tabs.newChat', 'New Chat'),
      icon: MessageSquare,
      shortcut: `${modKey()}⇧O`,
      action: () => startNewChat(navigate),
    },
    {
      key: 'incognito-chat',
      label: t('chat.session.incognito', 'Incognito Chat'),
      icon: Ghost,
      action: () => startIncognitoChat(navigate),
    },
    ...(showWork
      ? [
          {
            key: 'work',
            label: t('tabs.newWork', 'New Work'),
            icon: Briefcase,
            shortcut: `${modKey()}⇧U`,
            action: () => startNewWork(navigate),
          },
        ]
      : []),
    ...[
      '/channels',
      '/notes',
      '/calendar',
      '/automations',
      '/personas',
      '/gallery',
    ].map(path => ({
      key: path,
      label: t(PAGE_META[path].labelKey, path.slice(1)),
      icon: PAGE_META[path].icon,
      action: () => navigate(path),
    })),
    ...(showStrands
      ? [
          {
            key: '/strands',
            label: t(PAGE_META['/strands'].labelKey, 'Strands'),
            icon: PAGE_META['/strands'].icon,
            separatorBefore: true,
            action: () => navigate('/strands'),
          },
        ]
      : []),
    ...(admin
      ? ['/system', '/usage'].map(path => ({
          key: path,
          label: t(PAGE_META[path].labelKey, path.slice(1)),
          icon: PAGE_META[path].icon,
          action: () => navigate(path),
        }))
      : []),
  ];

  const contextTab = contextMenu
    ? accessibleTabs.find(tab => tab.id === contextMenu.tabId)
    : undefined;
  const contextTabIndex = contextTab
    ? accessibleTabs.findIndex(tab => tab.id === contextTab.id)
    : -1;
  const otherTabIds = contextTab
    ? accessibleTabs
        .filter(tab => tab.id !== 'home' && tab.id !== contextTab.id)
        .map(tab => tab.id)
    : [];
  const rightTabIds =
    contextTabIndex >= 0
      ? accessibleTabs
          .slice(contextTabIndex + 1)
          .filter(tab => tab.id !== 'home')
          .map(tab => tab.id)
      : [];
  const allClosableTabIds = accessibleTabs
    .filter(tab => tab.id !== 'home')
    .map(tab => tab.id);

  const currentModelObj = models.find(m => m.name === selectedModel);
  const guestActiveModelObj = guestModels.find(
    m => m.name === guestSelectedModel
  );
  const currentModelDisplay = isGuest
    ? guestActiveModelObj?.displayName ||
      (guestSelectedModel ? formatModelName(guestSelectedModel) : 'KING AGENT')
    : currentModelObj?.isPersona
      ? currentModelObj.personaName || currentModelObj.name
      : selectedModel
        ? formatModelName(selectedModel)
        : t('chat.model.select', 'Select model');

  const handleQuickModelSelect = (modelName: string) => {
    if (isGuest) {
      setGuestSelectedModel(modelName);
      setModelMenuOpen(false);
      return;
    }
    const picked = models.find(m => m.name === modelName);
    const selection = picked ? chatModelSelectionFromModel(picked) : null;
    setSelectedModel(modelName);
    if (currentSession) {
      void updateCurrentSessionModel(
        modelName,
        selection?.providerType ?? null,
        selection?.providerId ?? null
      );
    }
    setModelMenuOpen(false);
  };

  return (
    <div
      data-testid='app-tab-bar'
      data-app-tabbar=''
      className='relative z-20 flex h-11 flex-none items-center gap-2 border-b border-line bg-canvas px-2 sm:px-3'
    >
      <div
        ref={stripRef}
        role='tablist'
        aria-label={t('tabs.label', 'Open tabs')}
        className='tab-scroll-fade flex h-full min-w-0 items-center gap-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden'
      >
        {accessibleTabs.map(tab => {
          const Icon =
            tab.id === 'chat:new' && currentSession?.isPrivate
              ? Ghost
              : tabIcon(tab);
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              data-tab-item={tab.id}
              data-testid='app-tab-item'
              onContextMenu={event => handleTabContextMenu(event, tab)}
              onMouseDown={event => {
                // Firefox otherwise starts autoscroll inside the tab strip
                // and consumes the auxiliary click used to close the tab.
                if (event.button === 1) event.preventDefault();
              }}
              onAuxClick={event => {
                if (event.button === 1 && tab.id !== 'home') {
                  handleClose(event, tab);
                }
              }}
              className={cn(
                'group relative flex h-full min-w-0 flex-none items-center gap-1.5 px-1 text-[13px] transition-colors duration-150',
                isActive
                  ? 'bg-surface/90 text-ink font-medium'
                  : 'text-ink-muted hover:bg-surface/40 hover:text-ink'
              )}
            >
              {isActive && (
                <span
                  aria-hidden='true'
                  className='absolute inset-x-0 bottom-0 h-[2px] rounded-t-full bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#6E7BFF]'
                />
              )}
              <button
                ref={element => {
                  if (element) tabButtonsRef.current.set(tab.id, element);
                  else tabButtonsRef.current.delete(tab.id);
                }}
                type='button'
                role='tab'
                tabIndex={0}
                aria-selected={isActive}
                data-active={isActive || undefined}
                data-tab-id={tab.id}
                data-testid='app-tab'
                title={tabTitle(tab)}
                onClick={() => {
                  // Route rendering may suspend. A quick close must already
                  // treat this tab as active and navigate to its fallback.
                  syncWithPath(tab.path);
                  navigate(tab.path);
                }}
                onKeyDown={event => handleTabContextKeyDown(event, tab)}
                className={cn(
                  'flex h-full min-w-0 items-center gap-1.5 ps-2.5 outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500',
                  tab.id === 'home' && 'pe-2.5'
                )}
              >
                <Icon
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    isActive ? 'text-[#7C7BFF]' : 'text-ink-subtle'
                  )}
                />
                <span className='max-w-36 truncate'>{tabTitle(tab)}</span>
              </button>
              {tab.id !== 'home' && (
                <button
                  type='button'
                  tabIndex={0}
                  aria-label={t('tabs.close', 'Close tab')}
                  data-testid='app-tab-close'
                  onClick={event => handleClose(event, tab)}
                  onKeyDown={event => handleTabContextKeyDown(event, tab)}
                  className={cn(
                    'me-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-ink-subtle transition-opacity hover:bg-interactive-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-primary-500',
                    isActive
                      ? 'opacity-100'
                      : 'sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                  )}
                >
                  <X className='h-3 w-3' />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Both menus render through a portal: the tab bar's own stacking
          context (z-20) would otherwise trap them below page headers and
          banners (e.g. the Work header at z-50). */}
      {contextMenu &&
        contextTab &&
        createPortal(
          <div
            ref={contextMenuRef}
            role='menu'
            aria-label={t('tabs.actions', 'Tab actions')}
            data-testid='app-tab-context-menu'
            onContextMenu={event => event.preventDefault()}
            onKeyDown={handleContextMenuKeyDown}
            className='fixed z-100 w-56 rounded-xl border border-line bg-surface-overlay/95 p-1 shadow-overlay backdrop-blur-xl animate-fade-in motion-reduce:animate-none'
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button
              type='button'
              role='menuitem'
              data-testid='app-tab-context-close'
              disabled={contextTab.id === 'home'}
              onClick={() => {
                closeSingleTab(contextTab, true);
                setContextMenu(null);
              }}
              className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-muted transition-colors hover:bg-black/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/6'
            >
              <X className='h-4 w-4 shrink-0' />
              <span>{t('tabs.close', 'Close tab')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              data-testid='app-tab-context-close-others'
              disabled={otherTabIds.length === 0}
              onClick={() => closeTabSet(otherTabIds, contextTab.id)}
              className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-muted transition-colors hover:bg-black/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/6'
            >
              <SquareX className='h-4 w-4 shrink-0' />
              <span>{t('tabs.closeOthers', 'Close other tabs')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              data-testid='app-tab-context-close-right'
              disabled={rightTabIds.length === 0}
              onClick={() => closeTabSet(rightTabIds, contextTab.id)}
              className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-muted transition-colors hover:bg-black/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/6'
            >
              <PanelRightClose className='h-4 w-4 shrink-0' />
              <span>{t('tabs.closeRight', 'Close tabs to the right')}</span>
            </button>
            <div className='mx-2 my-1 h-px bg-line' role='separator' />
            <button
              type='button'
              role='menuitem'
              data-testid='app-tab-context-close-all'
              disabled={allClosableTabIds.length === 0}
              onClick={() => closeTabSet(allClosableTabIds, 'home')}
              className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-muted transition-colors hover:bg-black/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/6'
            >
              <ListX className='h-4 w-4 shrink-0' />
              <span>{t('tabs.closeAll', 'Close all tabs')}</span>
            </button>
          </div>,
          document.body
        )}

      <div className='relative flex-none' ref={menuRef}>
        <button
          ref={newTabButtonRef}
          type='button'
          aria-label={t('tabs.new', 'New tab')}
          aria-expanded={menuOpen}
          aria-haspopup='menu'
          data-testid='app-tab-new'
          onClick={() => setMenuOpen(open => !open)}
          className='flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-white/60 hover:text-gray-900 dark:text-dark-600 dark:hover:bg-dark-200/60 dark:hover:text-dark-900 outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500'
        >
          <Plus className='h-4 w-4' />
        </button>
        {menuOpen &&
          menuPosition &&
          createPortal(
            <div
              ref={newTabMenuRef}
              role='menu'
              aria-label={t('tabs.new', 'New tab')}
              data-testid='app-tab-new-menu'
              onKeyDown={event => {
                if (event.key === 'Tab') {
                  newTabButtonRef.current?.focus();
                  setMenuOpen(false);
                  return;
                }
                handleContextMenuKeyDown(event);
              }}
              className='fixed z-100 max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-xl border border-line bg-surface-overlay/95 p-1 shadow-overlay backdrop-blur-xl animate-fade-in motion-reduce:animate-none'
              style={menuPosition}
            >
              {menuItems.map(item => (
                <React.Fragment key={item.key}>
                  {item.separatorBefore && (
                    <div className='mx-2 my-1 h-px bg-line' role='separator' />
                  )}
                  <button
                    type='button'
                    role='menuitem'
                    onClick={() => {
                      setMenuOpen(false);
                      item.action();
                    }}
                    className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-muted transition-colors hover:bg-black/5 hover:text-ink dark:hover:bg-white/6'
                  >
                    <item.icon className='h-4 w-4 shrink-0' />
                    <span className='min-w-0 flex-1 truncate text-start'>
                      {item.label}
                    </span>
                    {item.shortcut && (
                      <span className='font-mono text-[10px] tracking-wide text-ink-subtle'>
                        {item.shortcut}
                      </span>
                    )}
                  </button>
                </React.Fragment>
              ))}
            </div>,
            document.body
          )}
      </div>
      <CelestialClock />

      <div className='ms-auto flex shrink-0 items-center gap-2'>
        <div className='relative hidden sm:block' ref={modelMenuRef}>
          <button
            type='button'
            aria-expanded={modelMenuOpen}
            aria-haspopup='listbox'
            data-testid='topbar-model-selector'
            onClick={() => setModelMenuOpen(open => !open)}
            className='flex h-8 max-w-48 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-raised outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500/40'
          >
            <Crown className='h-3.5 w-3.5 shrink-0 text-[#7C7BFF]' />
            <span className='truncate'>{currentModelDisplay}</span>
            <ChevronDown className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
          </button>

          {modelMenuOpen && (
            <div
              role='listbox'
              aria-label={t('chat.model.select', 'Select model')}
              className='fixed sm:absolute inset-e-0 top-full z-100 mt-1.5 max-h-72 w-64 overflow-y-auto rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3 scrollbar-thin animate-fade-in motion-reduce:animate-none'
            >
              {isGuest ? (
                guestModels.length === 0 ? (
                  <div className='px-3 py-3 text-center text-xs text-ink-muted'>
                    No guest models available right now.
                  </div>
                ) : (
                  guestModels.map(model => {
                    const active = model.name === guestSelectedModel;
                    return (
                      <button
                        key={`${model.provider}:${model.name}`}
                        type='button'
                        role='option'
                        aria-selected={active}
                        onClick={() => handleQuickModelSelect(model.name)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px] transition-colors',
                          active
                            ? 'bg-primary-500/15 font-medium text-ink'
                            : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                        )}
                      >
                        <Crown
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            active ? 'text-[#7C7BFF]' : 'text-ink-subtle'
                          )}
                        />
                        <span className='min-w-0 flex-1 truncate'>
                          {model.displayName}
                        </span>
                      </button>
                    );
                  })
                )
              ) : models.length === 0 ? (
                <div className='px-3 py-3 text-center text-xs text-ink-muted'>
                  {t('chat.model.noModels', 'No models connected yet.')}
                </div>
              ) : (
                models.slice(0, 40).map(model => {
                  const label = model.isPersona
                    ? model.personaName || model.name
                    : formatModelName(model.name);
                  const active = model.name === selectedModel;
                  return (
                    <button
                      key={`${model.pluginId ?? model.agentId ?? 'default'}:${model.name}`}
                      type='button'
                      role='option'
                      aria-selected={active}
                      onClick={() => handleQuickModelSelect(model.name)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px] transition-colors',
                        active
                          ? 'bg-primary-500/15 font-medium text-ink'
                          : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                      )}
                    >
                      <Crown
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          active ? 'text-[#7C7BFF]' : 'text-ink-subtle'
                        )}
                      />
                      <span className='min-w-0 flex-1 truncate'>{label}</span>
                    </button>
                  );
                })
              )}
              <div className='mx-2 my-1 h-px bg-line' role='separator' />
              <button
                type='button'
                onClick={() => {
                  setModelMenuOpen(false);
                  if (isGuest) {
                    navigate('/login');
                    return;
                  }
                  window.dispatchEvent(
                    new CustomEvent('libre:open-settings', {
                      detail: { tab: 'models' },
                    })
                  );
                }}
                className='flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[#7C7BFF] transition-colors hover:bg-interactive-hover'
              >
                <span>
                  {isGuest
                    ? 'Sign in for all models…'
                    : t('settings.tabs.model', 'Manage models…')}
                </span>
              </button>
            </div>
          )}
        </div>

        {isGuest ? (
          <button
            type='button'
            data-testid='topbar-signin-button'
            onClick={() => navigate('/login')}
            className='flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-3.5 text-[12.5px] font-semibold text-white shadow-[0_2px_12px_rgba(99,102,241,0.35)] transition-all hover:brightness-110 active:scale-[0.98] outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-400'
          >
            <LogIn className='h-3.5 w-3.5 shrink-0' />
            <span>{t('auth.signIn', 'Sign in')}</span>
          </button>
        ) : (
          <button
            type='button'
            data-testid='topbar-providers-button'
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('libre:open-settings', {
                  detail: { tab: 'plugins' },
                })
              )
            }
            className='flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-3.5 text-[12.5px] font-semibold text-white shadow-[0_2px_12px_rgba(99,102,241,0.35)] transition-all hover:brightness-110 active:scale-[0.98] outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-400'
          >
            <Rocket className='h-3.5 w-3.5 shrink-0' />
            <span>Providers</span>
          </button>
        )}
      </div>
    </div>
  );
};
