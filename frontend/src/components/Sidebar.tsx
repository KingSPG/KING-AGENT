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

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Clock,
  Code2,
  Folder,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { useChatStore } from '@/store/chatStore';
import { useWorkStore } from '@/store/workStore';
import { useTabStore } from '@/store/tabStore';
import { useAuthStore } from '@/store/authStore';
import { useAppStore } from '@/store/appStore';
import { useGuestChatStore } from '@/store/guestChatStore';
import type { ChatSession } from '@/types';
import type { WorkTaskSummary } from '@/types/work';
import { cn, formatTimestamp } from '@/utils';
import { authApi, usersApi } from '@/utils/api';
import { clearWorkTaskDrafts } from '@/utils/workDrafts';
import { toast } from 'react-hot-toast';
import { createLogger } from '@/utils/logger';
import { advanceWelcomePrompt } from '@/utils/welcomePrompts';
import { triggerHapticFeedback } from '@/utils/haptics';
import { AvatarModal } from '@/components/sidebar/AvatarModal';
import {
  CompactSidebarSearch,
  SidebarHeader,
} from '@/components/sidebar/SidebarHeader';
import { SidebarNavigation } from '@/components/sidebar/SidebarNavigation';
import { SidebarSessions } from '@/components/sidebar/SidebarSessions';
import { SidebarUserSection } from '@/components/sidebar/SidebarUserSection';
import { NotificationBell } from '@/components/NotificationBell';
import { SidebarWorkTasks } from '@/components/sidebar/SidebarWorkTasks';
import { isDefaultSessionTitle } from '@/hooks/useChat';
import { usePendingUserApprovals } from '@/hooks/usePendingUserApprovals';
import { useAutomationRunNotifications } from '@/hooks/useAutomationRunNotifications';
import { noteExplicitLogout } from '@/utils/postLoginPath';

const logger = createLogger('components:sidebar');
const SettingsModal = React.lazy(() =>
  import('@/components/SettingsModal').then(module => ({
    default: module.SettingsModal,
  }))
);

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose: _onClose,
  className,
}) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    sessions,
    deleteSession,
    updateSessionTitle,
    setSessionArchived,
    setSessionPinned,
    folders,
    loadFolders,
    createFolder,
    renameFolder,
    deleteFolder,
    moveSessionToFolder,
    selectedModel,
    models,
    currentSession,
    generatingTitleForSession,
    personas,
  } = useChatStore();
  const workTasks = useWorkStore(state => state.tasks);
  const loadingWorkTasks = useWorkStore(state => state.loadingTasks);
  const workActionLoading = useWorkStore(state => state.actionLoading);
  const deleteWorkTask = useWorkStore(state => state.deleteTask);
  const {
    user,
    isAdmin,
    isAuthenticated,
    systemInfo,
    setUser,
    canUseWork,
    canUseStrands,
  } = useAuthStore();
  const isGuest = systemInfo?.requiresAuth === true && !isAuthenticated;
  const guestConversations = useGuestChatStore(state => state.conversations);
  const guestActiveConversationId = useGuestChatStore(
    state => state.activeConversationId
  );
  const guestModels = useGuestChatStore(state => state.models);
  const guestSelectedModel = useGuestChatStore(state => state.selectedModel);
  const guestStartNewConversation = useGuestChatStore(
    state => state.startNewConversation
  );
  const guestSelectConversation = useGuestChatStore(
    state => state.selectConversation
  );
  const guestDeleteConversation = useGuestChatStore(
    state => state.deleteConversation
  );
  const {
    theme,
    sidebarCompact,
    toggleSidebarCompact,
    isGenerating,
    pinnedAdminShortcuts,
    toggleAdminShortcut,
  } = useAppStore();

  // A brand-new chat is "awaiting its title" from the moment its first
  // generation starts, not just while the title API call is in flight.
  const awaitingTitleSessionId =
    generatingTitleForSession ??
    (isGenerating &&
    currentSession &&
    isDefaultSessionTitle(currentSession.title)
      ? currentSession.id
      : null);
  const admin = isAdmin();
  const { pendingApprovalCount } = usePendingUserApprovals(
    Boolean(user && admin && systemInfo?.requiresAuth)
  );
  const { unseenRunCount } = useAutomationRunNotifications(
    Boolean(user || systemInfo?.requiresAuth === false)
  );

  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarValue, setAvatarValue] = useState('');
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [showAllRecents, setShowAllRecents] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const currentSessionIdFromUrl =
    location.pathname.match(/^\/c\/([^/]+)$/)?.[1] || null;
  // The URL changes before the newly selected session finishes loading into
  // the store, so it must be the source of truth for the active rail item.
  const currentSessionId = currentSessionIdFromUrl || currentSession?.id;

  const compactOnMobile = () => {
    if (window.innerWidth < 768 && !sidebarCompact) {
      toggleSidebarCompact();
    }
  };

  const handleToggleSidebarCompact = () => {
    triggerHapticFeedback('selection');
    toggleSidebarCompact();
  };

  const forceWelcomeScreen = () => {
    const { setCurrentSession } = useChatStore.getState();
    advanceWelcomePrompt();
    setCurrentSession(null);
    sessionStorage.setItem('forceWelcomeScreen', 'true');
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };

    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () =>
        document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [userMenuOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target as Node) &&
        window.innerWidth < 768 &&
        isOpen &&
        !sidebarCompact
      ) {
        toggleSidebarCompact();
      }
    };

    // The expanded sidebar is a modal-style overlay below 768px, so Escape
    // collapses it back to the rail.
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // Dialogs opened from the sidebar register their Escape later; let
      // them close first instead of collapsing the list behind them.
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      toggleSidebarCompact();
    };

    if (isOpen && !sidebarCompact && window.innerWidth < 768) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleEscape);
      };
    }
  }, [isOpen, sidebarCompact, toggleSidebarCompact]);

  const handleSaveAvatar = async () => {
    setIsSavingAvatar(true);
    try {
      const response = await usersApi.updateMyAvatar(avatarValue || null);
      if (response.success && response.data) {
        setUser(response.data);
        toast.success(t('user.avatar.updated'));
        setShowAvatarModal(false);
      } else {
        toast.error(response.message || t('user.avatar.updateFailed'));
      }
    } catch (error) {
      logger.error('Failed to update avatar:', error);
      toast.error(t('user.avatar.updateFailed'));
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleCreateSession = () => {
    triggerHapticFeedback('impact');
    if (isGuest) {
      guestStartNewConversation();
      navigate('/', { replace: true });
      compactOnMobile();
      return;
    }
    forceWelcomeScreen();
    navigate('/chat', { replace: true });
    compactOnMobile();
  };

  const handleStartWork = () => {
    triggerHapticFeedback('impact');
    useWorkStore.getState().clearError();
    navigate('/work');
    compactOnMobile();
  };

  const handleSelectSession = (session: ChatSession) => {
    triggerHapticFeedback('selection');
    navigate(`/c/${session.id}`, { replace: true });
    compactOnMobile();
  };

  const handleSelectWorkTask = (workTaskId: string) => {
    triggerHapticFeedback('selection');
    navigate(`/work/${workTaskId}`, { replace: true });
    compactOnMobile();
  };

  const handleDeleteWorkTask = async (task: WorkTaskSummary) => {
    if (
      !window.confirm(
        t('work.tasks.deleteConfirm', {
          defaultValue: 'Delete “{{title}}” and its workspace permanently?',
          title:
            task.title ||
            t('work.tasks.untitled', {
              defaultValue: 'Untitled task',
            }),
        })
      )
    ) {
      return;
    }

    triggerHapticFeedback('warning');

    try {
      await deleteWorkTask(task.id);
      clearWorkTaskDrafts(task.id);
      useTabStore.getState().closeTab(`work:${task.id}`);
      if (currentWorkTaskId === task.id) {
        navigate('/work', {
          replace: true,
          state: { deletedWorkTaskId: task.id },
        });
      }
    } catch (error) {
      logger.error('Failed to delete Work task:', error);
      toast.error(
        t('work.toasts.deleteFailed', {
          defaultValue: 'Could not delete this Work task.',
        })
      );
    }
  };

  const handleDeleteSession = async (
    sessionId: string,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    logger.debug('Delete session clicked:', sessionId);

    if (window.confirm(t('chat.session.deleteConfirm'))) {
      triggerHapticFeedback('warning');
      try {
        logger.debug('Attempting to delete session:', sessionId);
        const isCurrentSession = currentSessionId === sessionId;

        await deleteSession(sessionId);
        // The store reports its own failure and resolves, so a surviving
        // session means nothing was deleted: stay put.
        if (useChatStore.getState().sessions.some(s => s.id === sessionId)) {
          return;
        }
        logger.debug('Session deleted successfully');
        useTabStore.getState().closeTab(`chat:${sessionId}`);

        if (isCurrentSession) {
          const remainingSessions = sessions.filter(s => s.id !== sessionId);
          if (remainingSessions.length > 0) {
            navigate(`/c/${remainingSessions[0].id}`, { replace: true });
          } else {
            navigate('/', { replace: true });
          }
        }
      } catch (_error) {
        logger.error('Error deleting session:', _error);
        toast.error(t('chat.toasts.deleteFailed'));
      }
    }
  };

  useEffect(() => {
    if (!systemInfo || (systemInfo.requiresAuth && !isAuthenticated)) {
      return;
    }
    void loadFolders();
  }, [loadFolders, systemInfo, isAuthenticated]);

  const handleArchiveSession = async (
    sessionId: string,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    try {
      await setSessionArchived(sessionId, true);
      // The store rolls back and resolves on failure instead of throwing.
      const archived = useChatStore
        .getState()
        .sessions.find(s => s.id === sessionId)?.archived;
      if (!archived) {
        toast.error(t('chat.toasts.archiveFailed'));
        return;
      }
      useTabStore.getState().closeTab(`chat:${sessionId}`);
      if (currentSessionId === sessionId) {
        const remainingSessions = sessions.filter(
          s => s.id !== sessionId && !s.archived
        );
        if (remainingSessions.length > 0) {
          navigate(`/c/${remainingSessions[0].id}`, { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      }
    } catch (error) {
      logger.error('Error archiving session:', error);
      toast.error(t('chat.toasts.archiveFailed'));
    }
  };

  const handleTogglePinSession = (sessionId: string, pinned: boolean) => {
    void setSessionPinned(sessionId, pinned);
  };

  const handleStartEditing = (session: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
  };

  const handleSaveEdit = async (sessionId: string) => {
    if (editingTitle.trim()) {
      await updateSessionTitle(sessionId, editingTitle.trim());
    }
    setEditingSessionId(null);
    setEditingTitle('');
  };

  const handleCancelEdit = () => {
    setEditingSessionId(null);
    setEditingTitle('');
  };

  const handleLogout = async () => {
    noteExplicitLogout();
    try {
      await authApi.logout();
      const { logout } = useAuthStore.getState();
      logout();
      navigate('/login');
      toast.success(t('auth.logout.success'));
    } catch (error) {
      logger.error('Logout error:', error);
      const { logout } = useAuthStore.getState();
      logout();
      navigate('/login');
    }
  };

  const handleOpenSettings = () => {
    setSettingsOpen(true);
    compactOnMobile();
  };

  const handleOpenAvatar = (avatar: string) => {
    setAvatarValue(avatar);
    setShowAvatarModal(true);
  };

  const isElectron = window.location.protocol === 'file:';
  const isWorkRoute =
    location.pathname === '/work' || location.pathname.startsWith('/work/');
  const currentWorkTaskId =
    location.pathname.match(/^\/work\/([^/]+)$/)?.[1] || null;
  const isChatRoute =
    location.pathname === '/' ||
    location.pathname === '/chat' ||
    location.pathname.startsWith('/c/');
  const showWork = canUseWork();

  const recentItems = useMemo(() => {
    if (isGuest) {
      return guestConversations.slice(0, showAllRecents ? 20 : 6).map(conv => ({
        id: conv.id,
        kind: 'chat' as const,
        title: conv.title || 'New guest chat',
        updatedAt: conv.updatedAt,
        active:
          guestActiveConversationId === conv.id &&
          (location.pathname === '/' || location.pathname === '/chat'),
      }));
    }
    const items: Array<{
      id: string;
      kind: 'chat' | 'work';
      title: string;
      updatedAt: number;
      active: boolean;
    }> = [
      ...sessions
        .filter(session => !session.archived)
        .map(session => ({
          id: session.id,
          kind: 'chat' as const,
          title: session.title || t('tabs.chat', 'Untitled chat'),
          updatedAt: session.updatedAt,
          active: currentSessionId === session.id,
        })),
      ...(showWork
        ? workTasks.map(task => ({
            id: task.id,
            kind: 'work' as const,
            title: task.title || t('work.tasks.untitled', 'Untitled task'),
            updatedAt: new Date(task.updatedAt).getTime(),
            active: currentWorkTaskId === task.id,
          }))
        : []),
    ];
    return items.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  }, [
    currentSessionId,
    currentWorkTaskId,
    guestActiveConversationId,
    guestConversations,
    isGuest,
    location.pathname,
    sessions,
    showAllRecents,
    showWork,
    t,
    workTasks,
  ]);

  return (
    <>
      <aside
        ref={sidebarRef}
        aria-label={t('sidebar.ariaLabel')}
        // Off-screen is not hidden: keep the collapsed sidebar out of the
        // tab order and accessibility tree.
        inert={!isOpen}
        data-testid='sidebar'
        data-app-sidebar=''
        className={cn(
          'fixed inset-y-0 inset-s-0 z-50 border-e border-line [box-shadow:none] transform transition-[width,transform,background-color] duration-200 ease-out motion-reduce:transition-none',
          sidebarCompact
            ? 'w-16'
            : 'w-[260px] max-sm:w-[calc(100vw-4.5rem)] max-sm:max-w-80',
          isOpen
            ? 'translate-x-0'
            : 'ltr:-translate-x-full rtl:translate-x-full',
          theme.mode === 'celestial'
            ? 'bg-sidebar/30 backdrop-blur-xl md:bg-transparent md:backdrop-filter-none'
            : 'bg-sidebar',
          'overscroll-behavior-contain',
          className
        )}
        style={{
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {isElectron && (
          <div
            className='absolute top-0 inset-s-16 inset-e-0 h-8 z-60'
            style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
          />
        )}

        <div className='flex flex-col h-full'>
          <div
            data-testid='sidebar-browse-scroll-region'
            className={cn(
              'min-h-0 flex-1 *:transition-none',
              sidebarCompact
                ? 'scroll-region flex flex-col gap-[4px] pb-[8px] scrollbar-none [&::-webkit-scrollbar]:hidden *:w-16'
                : 'flex flex-col overflow-hidden *:w-[260px] max-sm:*:w-[calc(100vw-4.5rem)] max-sm:*:max-w-80'
            )}
          >
            <SidebarHeader
              sidebarCompact={sidebarCompact}
              isElectron={isElectron}
              showWork={showWork}
              activeMode={isWorkRoute ? 'work' : isChatRoute ? 'chat' : null}
              selectedModel={isGuest ? guestSelectedModel : selectedModel}
              modelCount={
                isGuest ? Math.max(1, guestModels.length) : models.length
              }
              onToggleCompact={handleToggleSidebarCompact}
              onStartWork={handleStartWork}
              onCreateSession={handleCreateSession}
            />

            <SidebarNavigation
              sidebarCompact={sidebarCompact}
              activePath={location.pathname}
              showStrands={canUseStrands()}
              unseenRunCount={unseenRunCount}
              onMobileNavigate={compactOnMobile}
            />

            {!sidebarCompact && (
              <div className='mx-3 border-t border-line/80' role='separator' />
            )}

            {!sidebarCompact && (isGuest || !showAllRecents) ? (
              <div className='flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 py-2.5 scrollbar-thin'>
                <div className='mb-1.5 flex items-center justify-between px-1.5'>
                  <div className='flex items-center gap-1.5 text-[12px] font-medium text-ink-muted'>
                    <Clock className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
                    <span>Recents</span>
                  </div>
                  {!isGuest ? (
                    <button
                      type='button'
                      data-testid='sidebar-recents-see-all'
                      onClick={() => setShowAllRecents(true)}
                      className='flex items-center gap-1 text-[11.5px] font-medium text-ink-subtle transition-colors hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 rounded px-1 py-0.5'
                    >
                      <span>See all</span>
                      <ArrowRight className='h-3 w-3 rtl:rotate-180' />
                    </button>
                  ) : guestConversations.length > 6 ? (
                    <button
                      type='button'
                      onClick={() => setShowAllRecents(v => !v)}
                      className='text-[11.5px] font-medium text-ink-subtle transition-colors hover:text-ink rounded px-1 py-0.5'
                    >
                      {showAllRecents ? 'Show less' : 'See all'}
                    </button>
                  ) : null}
                </div>

                {recentItems.length === 0 ? (
                  <p className='px-2 py-4 text-xs text-ink-subtle'>
                    {isGuest
                      ? 'Start chatting on the homepage. Your recent guest chats are saved in this browser.'
                      : t(
                          'chat.session.noChats',
                          'No recent chats or tasks yet.'
                        )}
                  </p>
                ) : (
                  <div className='flex flex-col gap-0.5'>
                    {recentItems.map(item => (
                      <div
                        key={`${item.kind}:${item.id}`}
                        className={cn(
                          'group flex h-8 w-full items-center gap-1 rounded-lg px-2 text-start text-[12.5px] transition-colors',
                          item.active
                            ? 'bg-nav-active font-medium text-ink'
                            : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                        )}
                      >
                        <button
                          type='button'
                          onClick={() => {
                            if (isGuest) {
                              guestSelectConversation(item.id);
                              navigate('/', { replace: true });
                              compactOnMobile();
                            } else if (item.kind === 'work') {
                              handleSelectWorkTask(item.id);
                            } else {
                              navigate(`/c/${item.id}`, { replace: true });
                            }
                          }}
                          className='flex min-w-0 flex-1 items-center gap-2 text-start outline-hidden'
                        >
                          {item.kind === 'work' ? (
                            <Code2 className='h-3.5 w-3.5 shrink-0 text-[#8B5CF6]' />
                          ) : item.title.toLowerCase().includes('research') ? (
                            <Folder className='h-3.5 w-3.5 shrink-0 text-[#6366F1]' />
                          ) : (
                            <MessageSquare className='h-3.5 w-3.5 shrink-0 text-[#4C9AFF]' />
                          )}
                          <span className='min-w-0 flex-1 truncate'>
                            {item.title}
                          </span>
                          <span className='shrink-0 text-[10.5px] text-ink-subtle tabular-nums group-hover:hidden'>
                            {formatTimestamp(item.updatedAt, i18n.language)}
                          </span>
                        </button>
                        {isGuest && (
                          <button
                            type='button'
                            aria-label='Delete guest chat'
                            onClick={() => guestDeleteConversation(item.id)}
                            className='hidden shrink-0 rounded p-1 text-ink-subtle hover:text-error-400 group-hover:flex'
                          >
                            <Trash2 className='h-3 w-3' />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {!sidebarCompact && showAllRecents && (
                  <div className='flex items-center justify-between px-4 pt-2 pb-0.5'>
                    <span className='text-[11.5px] font-medium text-ink-muted'>
                      {isWorkRoute && showWork
                        ? 'All Projects'
                        : 'All Conversations'}
                    </span>
                    <button
                      type='button'
                      onClick={() => setShowAllRecents(false)}
                      className='text-[11.5px] font-medium text-[#7C7BFF] hover:underline outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 rounded px-1'
                    >
                      Show less
                    </button>
                  </div>
                )}
                {isWorkRoute && showWork ? (
                  <SidebarWorkTasks
                    tasks={workTasks}
                    personas={personas}
                    currentTaskId={currentWorkTaskId}
                    loading={loadingWorkTasks}
                    actionLoading={workActionLoading}
                    sidebarCompact={sidebarCompact}
                    onSelectTask={handleSelectWorkTask}
                    onDeleteTask={task => void handleDeleteWorkTask(task)}
                    onExpandSidebar={handleToggleSidebarCompact}
                  />
                ) : (
                  <SidebarSessions
                    sessions={sessions.filter(session => !session.archived)}
                    personas={personas}
                    currentSessionId={currentSessionId}
                    generatingTitleForSession={awaitingTitleSessionId}
                    sidebarCompact={sidebarCompact}
                    editingSessionId={editingSessionId}
                    editingTitle={editingTitle}
                    onEditingTitleChange={setEditingTitle}
                    onSelectSession={handleSelectSession}
                    onStartEditing={handleStartEditing}
                    onSaveEdit={handleSaveEdit}
                    onCancelEdit={handleCancelEdit}
                    onDeleteSession={handleDeleteSession}
                    onArchiveSession={handleArchiveSession}
                    onTogglePinSession={handleTogglePinSession}
                    folders={folders}
                    onCreateFolder={name => void createFolder(name)}
                    onRenameFolder={(folderId, name) =>
                      void renameFolder(folderId, name)
                    }
                    onDeleteFolder={folderId => void deleteFolder(folderId)}
                    onMoveSession={(sessionId, folderId) =>
                      void moveSessionToFolder(sessionId, folderId)
                    }
                    onExpandSidebar={handleToggleSidebarCompact}
                  />
                )}
              </>
            )}
            {sidebarCompact && <CompactSidebarSearch />}
          </div>

          <div
            className={cn(
              'shrink-0 border-t border-line/80 pt-1.5 transition-none',
              sidebarCompact && 'w-16'
            )}
          >
            {!isGuest && <NotificationBell sidebarCompact={sidebarCompact} />}

            <SidebarUserSection
              requiresAuth={systemInfo?.requiresAuth}
              user={user}
              isAdmin={admin}
              pendingApprovalCount={pendingApprovalCount}
              sidebarCompact={sidebarCompact}
              userMenuOpen={userMenuOpen}
              userMenuRef={userMenuRef}
              pinnedShortcuts={pinnedAdminShortcuts}
              onToggleShortcutPin={toggleAdminShortcut}
              onToggleUserMenu={() => setUserMenuOpen(open => !open)}
              onOpenSettings={handleOpenSettings}
              onOpenAvatar={handleOpenAvatar}
              onLogout={handleLogout}
              onMobileNavigate={compactOnMobile}
              onCloseUserMenu={() => setUserMenuOpen(false)}
            />
          </div>
        </div>
      </aside>

      {settingsOpen && (
        <React.Suspense fallback={null}>
          <SettingsModal
            isOpen={settingsOpen}
            onClose={() => setSettingsOpen(false)}
          />
        </React.Suspense>
      )}

      <AvatarModal
        open={showAvatarModal}
        value={avatarValue}
        saving={isSavingAvatar}
        onChange={setAvatarValue}
        onClose={() => setShowAvatarModal(false)}
        onSave={handleSaveAvatar}
      />
    </>
  );
};
