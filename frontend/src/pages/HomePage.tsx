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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import toast from 'react-hot-toast';
import {
  ArrowUp,
  BookOpen,
  Briefcase,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  Folder,
  Ghost,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogIn,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  NotebookPen,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  User as UserIcon,
  X,
  Zap,
  Bot,
  MessagesSquare,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import { useWorkStore } from '@/store/workStore';
import { useGuestChatStore } from '@/store/guestChatStore';
import {
  startIncognitoChat,
  startNewChat,
  startNewWork,
} from '@/utils/appNavigation';
import { LogoMark } from '@/components/LogoMark';
import { formatModelName } from '@/utils/modelNames';
import { chatModelSelectionFromModel } from '@/utils/chatModelSelection';
import { cn, formatTimestamp } from '@/utils';

type ComposerMode = 'work' | 'chat' | 'incognito';
type ApprovalMode = 'auto' | 'ask';

const CODE_REVIEW_PROMPT =
  'Review the code in this workspace for bugs, security risks, edge cases, and maintainability improvements. Summarize actionable findings.';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultItem>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export const HomePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { canUseWork, canUseStrands, isAuthenticated, systemInfo } =
    useAuthStore();
  const isGuest = systemInfo?.requiresAuth === true && !isAuthenticated;
  const sessions = useChatStore(state => state.sessions);
  const folders = useChatStore(state => state.folders);
  const models = useChatStore(state => state.models);
  const selectedModel = useChatStore(state => state.selectedModel);
  const setSelectedModel = useChatStore(state => state.setSelectedModel);
  const createSession = useChatStore(state => state.createSession);
  const workTasks = useWorkStore(state => state.tasks);
  const loadWorkTasks = useWorkStore(state => state.loadTasks);
  const loadCapabilities = useWorkStore(state => state.loadCapabilities);
  const createTask = useWorkStore(state => state.createTask);
  const startRun = useWorkStore(state => state.startRun);

  const guestModels = useGuestChatStore(state => state.models);
  const guestSelectedModel = useGuestChatStore(state => state.selectedModel);
  const guestModelsLoaded = useGuestChatStore(state => state.modelsLoaded);
  const loadGuestModels = useGuestChatStore(state => state.loadModels);
  const setGuestSelectedModel = useGuestChatStore(
    state => state.setSelectedModel
  );
  const guestConversations = useGuestChatStore(state => state.conversations);
  const guestActiveId = useGuestChatStore(state => state.activeConversationId);
  const guestSending = useGuestChatStore(state => state.sending);
  const guestError = useGuestChatStore(state => state.error);
  const guestSendMessage = useGuestChatStore(state => state.sendMessage);
  const guestStartNew = useGuestChatStore(state => state.startNewConversation);
  const guestSelectConversation = useGuestChatStore(
    state => state.selectConversation
  );

  const showWork = canUseWork();
  const showStrands = canUseStrands();

  const hasCodeReviewIntent =
    new URLSearchParams(location.search).get('intent') === 'code-review';

  const [prompt, setPrompt] = useState(() =>
    hasCodeReviewIntent ? CODE_REVIEW_PROMPT : ''
  );
  const [composerMode, setComposerMode] = useState<ComposerMode>(
    showWork ? 'work' : 'chat'
  );
  const effectiveMode: ComposerMode =
    !showWork && composerMode === 'work' ? 'chat' : composerMode;
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>('auto');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [listening, setListening] = useState(false);
  const [guestReviewMode, setGuestReviewMode] = useState(hasCodeReviewIntent);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [openMenu, setOpenMenu] = useState<
    'attach' | 'mode' | 'project' | 'approval' | 'model' | null
  >(null);

  const composerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeGuestConversation = useMemo(
    () =>
      isGuest && guestActiveId
        ? guestConversations.find(c => c.id === guestActiveId) ?? null
        : null,
    [guestActiveId, guestConversations, isGuest]
  );

  useEffect(() => {
    if (isGuest && !guestModelsLoaded) {
      void loadGuestModels();
    }
  }, [guestModelsLoaded, isGuest, loadGuestModels]);

  useEffect(() => {
    if (isGuest && activeGuestConversation) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeGuestConversation, guestSending, isGuest]);

  useEffect(() => {
    if (!showWork) return;
    loadWorkTasks(true).catch(() => {});
    loadCapabilities().catch(() => {});
  }, [showWork, loadWorkTasks, loadCapabilities]);

  // Clear query param & focus composer when arriving from sidebar Code Review
  useEffect(() => {
    if (!hasCodeReviewIntent) return;
    const frame = requestAnimationFrame(() => {
      setPrompt(CODE_REVIEW_PROMPT);
      if (showWork) setComposerMode('work');
      textareaRef.current?.focus();
    });
    navigate('/', { replace: true });
    return () => cancelAnimationFrame(frame);
  }, [hasCodeReviewIntent, navigate, showWork]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!composerRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  // Auto-size textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [prompt]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Latest item across Work tasks and Chat sessions for "Continue where you left off"
  const latestItem = useMemo(() => {
    const candidates: Array<{
      id: string;
      kind: 'work' | 'chat';
      title: string;
      subtitle: string;
      updatedAt: number;
      path: string;
    }> = [
      ...(showWork
        ? workTasks.map(task => {
            const ts = new Date(task.updatedAt).getTime();
            return {
              id: task.id,
              kind: 'work' as const,
              title: task.title || t('work.tasks.untitled', 'Untitled task'),
              subtitle: `Project · ${formatTimestamp(ts, i18n.language)}`,
              updatedAt: ts,
              path: `/work/${task.id}`,
            };
          })
        : []),
      ...sessions
        .filter(s => !s.archived)
        .map(session => ({
          id: session.id,
          kind: 'chat' as const,
          title: session.title || t('tabs.chat', 'Untitled chat'),
          subtitle: `Chat · ${formatTimestamp(session.updatedAt, i18n.language)}`,
          updatedAt: session.updatedAt,
          path: `/c/${session.id}`,
        })),
    ];
    candidates.sort((a, b) => b.updatedAt - a.updatedAt);
    return candidates[0] ?? null;
  }, [i18n.language, sessions, showWork, t, workTasks]);

  const activeGuestModelObj = guestModels.find(
    m => m.name === guestSelectedModel
  );
  const activeModelObj = models.find(m => m.name === selectedModel) ?? models[0];
  const activeModelName = isGuest
    ? activeGuestModelObj?.name || guestSelectedModel || ''
    : activeModelObj?.name || selectedModel || '';
  const activeModelDisplay = isGuest
    ? activeGuestModelObj?.displayName ||
      (activeModelName ? formatModelName(activeModelName) : 'KING AGENT')
    : activeModelObj?.isPersona
      ? activeModelObj.personaName || activeModelObj.name
      : activeModelName
        ? formatModelName(activeModelName)
        : 'Select model';

  const selectedProjectLabel = useMemo(() => {
    if (!selectedProjectId) return 'Choose project';
    if (effectiveMode === 'work') {
      return (
        workTasks.find(task => task.id === selectedProjectId)?.title ||
        'Untitled project'
      );
    }
    return (
      folders.find(folder => folder.id === selectedProjectId)?.name ||
      'Choose project'
    );
  }, [effectiveMode, folders, selectedProjectId, workTasks]);

  const handleAttachImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    files.slice(0, 4).forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments(prev => [...prev.slice(-3), reader.result as string]);
          if (composerMode === 'work') setComposerMode('chat');
        }
      };
      reader.readAsDataURL(file);
    });
    event.target.value = '';
    setOpenMenu(null);
  };

  const handleToggleMic = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      toast.error('Voice dictation is not supported in this browser.');
      return;
    }
    try {
      const recognition = new SpeechCtor();
      recognition.lang = i18n.language || 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = event => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setPrompt(prev => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      toast.error('Could not start voice dictation.');
    }
  };

  const handleSubmitPrompt = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || submitting || guestSending) return;

    if (isGuest) {
      setPrompt('');
      const ok = await guestSendMessage(
        trimmed,
        guestReviewMode ? 'code-review' : 'chat'
      );
      if (!ok) {
        toast.error(
          useGuestChatStore.getState().error ||
            'Could not send message right now.'
        );
      }
      return;
    }

    if (!activeModelName) {
      toast.error('Connect or select a model first.');
      window.dispatchEvent(
        new CustomEvent('libre:open-settings', { detail: { tab: 'plugins' } })
      );
      return;
    }

    setSubmitting(true);
    try {
      const modelSelection = activeModelObj
        ? chatModelSelectionFromModel(activeModelObj)
        : null;

      if (effectiveMode === 'work' && showWork) {
        const providerType =
          modelSelection?.providerType === 'plugin' ||
          modelSelection?.providerType === 'agent'
            ? modelSelection.providerType
            : 'ollama';
        const providerId = modelSelection?.providerId ?? undefined;

        if (selectedProjectId) {
          const existingTask = workTasks.find(t => t.id === selectedProjectId);
          if (existingTask) {
            await startRun(existingTask.id, {
              message: trimmed,
              model: existingTask.model || activeModelName,
              providerType: existingTask.providerType || providerType,
              providerId: existingTask.providerId || providerId,
            });
            setPrompt('');
            navigate(`/work/${existingTask.id}`);
            return;
          }
        }

        const task = await createTask({
          message: trimmed,
          model: activeModelName,
          providerType,
          providerId,
          networkEnabled: true,
        });
        setPrompt('');
        navigate(`/work/${task.id}`);
        return;
      }

      // Chat or Incognito Chat
      sessionStorage.setItem(
        'pendingMessage',
        JSON.stringify({
          content: trimmed,
          ...(attachments.length > 0 ? { images: attachments } : {}),
        })
      );
      if (effectiveMode === 'incognito') {
        startIncognitoChat(navigate);
      } else {
        const created = await createSession(
          activeModelName,
          undefined,
          undefined,
          modelSelection?.providerType ?? null,
          modelSelection?.providerId ?? null
        );
        if (created) {
          setPrompt('');
          setAttachments([]);
          navigate(`/c/${created.id}`);
        } else {
          sessionStorage.removeItem('pendingMessage');
        }
      }
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Could not start your task.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTextareaKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSubmitPrompt();
    }
  };

  const handleCodeReviewAction = () => {
    setPrompt(CODE_REVIEW_PROMPT);
    if (isGuest) {
      setGuestReviewMode(true);
    } else if (showWork) {
      setComposerMode('work');
    }
    textareaRef.current?.focus();
  };

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error('Could not copy message.');
    }
  };

  const exploreTools: Array<{
    path: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      path: '/notes',
      label: t('sidebar.navigation.notes', 'Notes'),
      icon: NotebookPen,
    },
    {
      path: '/calendar',
      label: t('sidebar.navigation.calendar', 'Calendar'),
      icon: CalendarDays,
    },
    {
      path: '/automations',
      label: t('sidebar.navigation.automations', 'Automations'),
      icon: Zap,
    },
    {
      path: '/personas',
      label: t('sidebar.navigation.personas', 'Personas'),
      icon: UserIcon,
    },
    {
      path: '/gallery',
      label: t('sidebar.navigation.imagine', 'Imagine'),
      icon: ImageIcon,
    },
    ...(showStrands
      ? [
          {
            path: '/strands',
            label: t('sidebar.navigation.strands', 'Strands'),
            icon: Bot,
          },
        ]
      : []),
  ];

  const modeLabel = isGuest
    ? guestReviewMode
      ? 'Code Review'
      : 'Guest Chat'
    : effectiveMode === 'work'
      ? 'This computer'
      : effectiveMode === 'incognito'
        ? 'Incognito'
        : 'Chat';

  return (
    <div
      data-testid='home-page'
      className='flex h-full min-h-0 flex-col bg-canvas'
    >
      {/* Inline guest conversation view OR centered hero */}
      {isGuest && activeGuestConversation ? (
        <div className='flex min-h-0 flex-1 flex-col overflow-hidden'>
          <div className='flex shrink-0 items-center justify-between border-b border-line/70 bg-surface/40 px-4 py-2.5 sm:px-8'>
            <div className='flex min-w-0 items-center gap-2.5'>
              <LogoMark size='sm' label={null} className='h-6 w-6' />
              <span className='truncate text-sm font-medium text-ink'>
                {activeGuestConversation.title}
              </span>
              <span className='hidden rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] font-medium text-ink-muted sm:inline-block'>
                Guest Chat
              </span>
            </div>
            <div className='flex shrink-0 items-center gap-2'>
              <button
                type='button'
                onClick={() => guestStartNew()}
                className='flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink'
              >
                <Plus className='h-3.5 w-3.5' />
                <span>New Chat</span>
              </button>
              <Link
                to='/login'
                className='flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-3 text-xs font-semibold text-white transition-all hover:brightness-110'
              >
                <LogIn className='h-3.5 w-3.5' />
                <span>Sign in</span>
              </Link>
            </div>
          </div>

          <div className='min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 scrollbar-thin'>
            <div className='mx-auto flex w-full max-w-[820px] flex-col gap-5'>
              {activeGuestConversation.messages.map(msg => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      'flex w-full gap-3',
                      isUser ? 'justify-end' : 'justify-start'
                    )}
                  >
                    {!isUser && (
                      <div className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-surface'>
                        <LogoMark size='sm' label={null} className='h-5 w-5' />
                      </div>
                    )}
                    <div
                      className={cn(
                        'group relative max-w-[85%] rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed',
                        isUser
                          ? 'bg-gradient-to-br from-[#5B6CF9] to-[#7C3AED] text-white shadow-[0_4px_18px_rgba(99,102,241,0.28)]'
                          : 'border border-line bg-surface text-ink'
                      )}
                    >
                      {isUser ? (
                        <p className='whitespace-pre-wrap break-words'>
                          {msg.content}
                        </p>
                      ) : (
                        <div className='prose prose-sm max-w-none prose-invert prose-p:my-2 prose-pre:rounded-xl prose-pre:border prose-pre:border-line prose-pre:bg-canvas prose-code:text-[#A5B4FC]'>
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                      )}
                      {!isUser && (
                        <div className='mt-2 flex items-center justify-between gap-3 border-t border-line/60 pt-2 text-[11px] text-ink-subtle'>
                          <span>
                            {msg.model ? formatModelName(msg.model) : 'KING AGENT'}
                          </span>
                          <button
                            type='button'
                            onClick={() =>
                              void handleCopyMessage(msg.id, msg.content)
                            }
                            className='inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-interactive-hover hover:text-ink'
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className='h-3 w-3 text-[#34D399]' />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className='h-3 w-3' />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {guestSending && (
                <div className='flex items-start gap-3'>
                  <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-surface'>
                    <LogoMark size='sm' label={null} className='h-5 w-5' />
                  </div>
                  <div className='flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted'>
                    <Loader2 className='h-4 w-4 animate-spin text-[#7C7BFF]' />
                    <span>Thinking…</span>
                  </div>
                </div>
              )}

              {guestError && (
                <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error-500/30 bg-error-500/10 px-4 py-3 text-sm text-error-300'>
                  <span>{guestError}</span>
                  <button
                    type='button'
                    onClick={() => {
                      const lastUser = [...activeGuestConversation.messages]
                        .reverse()
                        .find(m => m.role === 'user');
                      if (lastUser) {
                        void guestSendMessage(
                          lastUser.content,
                          guestReviewMode ? 'code-review' : 'chat'
                        );
                      }
                    }}
                    className='inline-flex items-center gap-1.5 rounded-lg border border-error-500/40 bg-error-500/15 px-3 py-1 text-xs font-medium text-white hover:bg-error-500/25'
                  >
                    <RotateCcw className='h-3 w-3' />
                    <span>Retry</span>
                  </button>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
      ) : (
        <div className='flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pt-6 pb-4 sm:px-8 scrollbar-thin'>
          <div className='my-auto flex w-full max-w-[600px] flex-col items-center'>
            {/* Luminous crown mark */}
            <div className='mb-3 flex justify-center'>
              <LogoMark size='xl' showGlowArc label={null} />
            </div>

            <h1 className='text-balance text-center text-[clamp(2rem,3.4vw,2.75rem)] font-bold leading-tight tracking-tight text-ink'>
              What should we{' '}
              <span className='bg-gradient-to-r from-[#5E72FF] via-[#7A7BFF] to-[#8B5CF6] bg-clip-text text-transparent'>
                build?
              </span>
            </h1>
            <p className='mt-2 text-center text-[15px] text-ink-muted'>
              Your AI workspace for building, researching, and automating.
            </p>

            {/* 3 Primary stacked action rows */}
            <div className='mt-7 flex w-full flex-col gap-2.5'>
              <button
                type='button'
                data-testid='home-new-chat'
                onClick={() => {
                  if (isGuest) {
                    guestStartNew();
                    textareaRef.current?.focus();
                  } else {
                    startNewChat(navigate);
                  }
                }}
                className='group flex h-[54px] w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
              >
                <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#4C9AFF]'>
                  <MessageSquare className='h-4 w-4' />
                </span>
                <span className='min-w-0 flex-1 text-[14px] font-medium text-ink'>
                  {isGuest ? 'Start chatting now (no login needed)' : 'Start a new chat'}
                </span>
                <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
              </button>

              {isGuest ? (
                <button
                  type='button'
                  data-testid='home-guest-notes'
                  onClick={() => navigate('/notes')}
                  className='group flex h-[54px] w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED]/18 text-[#9F7AEA]'>
                    <NotebookPen className='h-4 w-4' />
                  </span>
                  <span className='min-w-0 flex-1 text-[14px] font-medium text-ink'>
                    Open Quick Notes
                  </span>
                  <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
                </button>
              ) : showWork ? (
                <button
                  type='button'
                  data-testid='home-new-work'
                  onClick={() => startNewWork(navigate)}
                  className='group flex h-[54px] w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED]/18 text-[#9F7AEA]'>
                    <Briefcase className='h-4 w-4' />
                  </span>
                  <span className='min-w-0 flex-1 text-[14px] font-medium text-ink'>
                    Start a new work
                  </span>
                  <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
                </button>
              ) : (
                <button
                  type='button'
                  data-testid='home-incognito-chat'
                  onClick={() => startIncognitoChat(navigate)}
                  className='group flex h-[54px] w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED]/18 text-[#9F7AEA]'>
                    <Ghost className='h-4 w-4' />
                  </span>
                  <span className='min-w-0 flex-1 text-[14px] font-medium text-ink'>
                    Start an incognito chat
                  </span>
                  <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
                </button>
              )}

              <button
                type='button'
                data-testid='home-review-code'
                onClick={handleCodeReviewAction}
                className='group flex h-[54px] w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
              >
                <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/15 text-[#34D399]'>
                  <Code2 className='h-4 w-4' />
                </span>
                <span className='min-w-0 flex-1 text-[14px] font-medium text-ink'>
                  Review code
                </span>
                <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
              </button>
            </div>

            {/* Continue where you left off */}
            {isGuest && guestConversations[0] ? (
              <div className='mt-7 w-full'>
                <div className='mb-2 flex items-center gap-2 text-[13px] font-medium text-ink-muted'>
                  <Clock className='h-4 w-4 shrink-0 text-ink-subtle' />
                  <span>Continue where you left off</span>
                </div>
                <button
                  type='button'
                  onClick={() => guestSelectConversation(guestConversations[0].id)}
                  className='group flex w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/18 text-[#7C82FF]'>
                    <MessageSquare className='h-4 w-4' />
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate text-[14px] font-medium text-ink'>
                      {guestConversations[0].title}
                    </span>
                    <span className='mt-0.5 block truncate text-[12px] text-ink-subtle'>
                      Guest chat · {formatTimestamp(guestConversations[0].updatedAt, i18n.language)}
                    </span>
                  </span>
                  <span className='shrink-0 rounded-lg border border-line bg-surface-raised px-3 py-1 text-[12px] font-medium text-ink transition-colors group-hover:border-line-strong'>
                    Open
                  </span>
                  <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
                </button>
              </div>
            ) : !isGuest && latestItem ? (
              <div className='mt-7 w-full'>
                <div className='mb-2 flex items-center gap-2 text-[13px] font-medium text-ink-muted'>
                  <Clock className='h-4 w-4 shrink-0 text-ink-subtle' />
                  <span>Continue where you left off</span>
                </div>
                <button
                  type='button'
                  data-testid={
                    latestItem.kind === 'work'
                      ? 'home-continue-work'
                      : 'home-continue-chat'
                  }
                  onClick={() => navigate(latestItem.path)}
                  className='group flex w-full items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 text-start transition-all duration-150 hover:border-line-strong hover:bg-surface-raised outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/18 text-[#7C82FF]'>
                    {latestItem.kind === 'work' ? (
                      <Folder className='h-4 w-4' />
                    ) : (
                      <MessageSquare className='h-4 w-4' />
                    )}
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate text-[14px] font-medium text-ink'>
                      {latestItem.title}
                    </span>
                    <span className='mt-0.5 block truncate text-[12px] text-ink-subtle'>
                      {latestItem.subtitle}
                    </span>
                  </span>
                  <span className='shrink-0 rounded-lg border border-line bg-surface-raised px-3 py-1 text-[12px] font-medium text-ink transition-colors group-hover:border-line-strong'>
                    Open
                  </span>
                  <ChevronRight className='h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180' />
                </button>
              </div>
            ) : null}

            {/* Explore tools */}
            <div className='mt-6 w-full'>
              <div className='mb-2.5 flex items-center gap-2 text-[13px] font-medium text-ink-muted'>
                <Star className='h-4 w-4 shrink-0 text-ink-subtle' />
                <span>Explore tools</span>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                {isGuest ? (
                  <>
                    <button
                      type='button'
                      onClick={() => navigate('/notes')}
                      className='inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-raised outline-hidden whitespace-nowrap'
                    >
                      <NotebookPen className='h-3.5 w-3.5 shrink-0 text-[#7C7BFF]' />
                      <span>Notes</span>
                    </button>
                    <button
                      type='button'
                      onClick={() => navigate('/artifacts')}
                      className='inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-raised outline-hidden whitespace-nowrap'
                    >
                      <BookOpen className='h-3.5 w-3.5 shrink-0 text-[#7C7BFF]' />
                      <span>Library</span>
                    </button>
                    <button
                      type='button'
                      onClick={() => navigate('/login')}
                      className='inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface/60 px-3.5 text-[12.5px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:bg-surface-raised hover:text-ink outline-hidden whitespace-nowrap'
                    >
                      <Lock className='h-3 w-3 shrink-0 text-ink-subtle' />
                      <span>Sign in for full workspace</span>
                    </button>
                  </>
                ) : (
                  <>
                    {exploreTools.map(({ path, label, icon: Icon }) => (
                      <button
                        key={path}
                        type='button'
                        onClick={() => navigate(path)}
                        className='inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:bg-surface-raised hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 whitespace-nowrap'
                      >
                        <Icon className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
                        <span>{label}</span>
                      </button>
                    ))}
                    <button
                      type='button'
                      onClick={() => navigate('/channels')}
                      className='inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:bg-surface-raised hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 whitespace-nowrap'
                    >
                      <MessagesSquare className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
                      <span>{t('sidebar.navigation.channels', 'Channels')}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Anchored bottom prompt composer */}
      <div className='shrink-0 px-4 pb-5 pt-2 sm:px-8'>
        <div
          ref={composerRef}
          data-composer-box=''
          className='relative mx-auto w-full max-w-[960px] rounded-2xl border border-line bg-surface shadow-[0_6px_30px_rgba(0,0,0,0.28)] transition-colors focus-within:border-[#6366F1]/60'
        >
          {attachments.length > 0 && (
            <div className='flex flex-wrap gap-2 px-4 pt-3'>
              {attachments.map((src, index) => (
                <div
                  key={index}
                  className='relative h-14 w-14 overflow-hidden rounded-lg border border-line'
                >
                  <img
                    src={src}
                    alt={`Attachment ${index + 1}`}
                    className='h-full w-full object-cover'
                  />
                  <button
                    type='button'
                    aria-label='Remove attachment'
                    onClick={() =>
                      setAttachments(prev => prev.filter((_, i) => i !== index))
                    }
                    className='absolute end-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black'
                  >
                    <X className='h-3 w-3' />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder='Describe what you want to build...'
            aria-label='Describe what you want to build'
            className='w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14.5px] text-ink placeholder:text-ink-subtle outline-hidden'
          />

          <input
            ref={fileInputRef}
            type='file'
            accept='image/*'
            multiple
            className='hidden'
            onChange={handleAttachImage}
          />

          <div className='flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1'>
            {/* Left composer toolbar */}
            <div className='flex flex-wrap items-center gap-1'>
              {/* + Attach menu */}
              <div className='relative'>
                <button
                  type='button'
                  aria-label='Attach or options'
                  onClick={() =>
                    setOpenMenu(m => (m === 'attach' ? null : 'attach'))
                  }
                  className='flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <Plus className='h-4 w-4' />
                </button>
                {openMenu === 'attach' && (
                  <div className='absolute bottom-full inset-s-0 z-50 mb-2 w-52 rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3'>
                    <button
                      type='button'
                      onClick={() => fileInputRef.current?.click()}
                      className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-ink-muted hover:bg-interactive-hover hover:text-ink'
                    >
                      <ImageIcon className='h-4 w-4 shrink-0' />
                      <span>Attach image (Chat)</span>
                    </button>
                    <button
                      type='button'
                      onClick={() => {
                        setOpenMenu(null);
                        startIncognitoChat(navigate);
                      }}
                      className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-ink-muted hover:bg-interactive-hover hover:text-ink'
                    >
                      <Ghost className='h-4 w-4 shrink-0' />
                      <span>Start incognito chat</span>
                    </button>
                  </div>
                )}
              </div>

              <span
                aria-hidden='true'
                className='mx-1 h-4 w-px bg-line hidden sm:inline-block'
              />

              {/* Execution mode selector */}
              <div className='relative'>
                <button
                  type='button'
                  onClick={() =>
                    setOpenMenu(m => (m === 'mode' ? null : 'mode'))
                  }
                  className='flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  {composerMode === 'work' ? (
                    <Monitor className='h-3.5 w-3.5 shrink-0' />
                  ) : composerMode === 'incognito' ? (
                    <Ghost className='h-3.5 w-3.5 shrink-0' />
                  ) : (
                    <MessageSquare className='h-3.5 w-3.5 shrink-0' />
                  )}
                  <span>{modeLabel}</span>
                  <ChevronDown className='h-3 w-3 shrink-0 text-ink-subtle' />
                </button>
                {openMenu === 'mode' && (
                  <div className='absolute bottom-full inset-s-0 z-50 mb-2 w-52 rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3'>
                    {isGuest ? (
                      <>
                        <button
                          type='button'
                          onClick={() => {
                            setGuestReviewMode(false);
                            setOpenMenu(null);
                          }}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
                            !guestReviewMode
                              ? 'bg-primary-500/15 font-medium text-ink'
                              : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                          )}
                        >
                          <MessageSquare className='h-4 w-4 shrink-0' />
                          <span className='flex-1 text-start'>Guest Chat</span>
                        </button>
                        <button
                          type='button'
                          onClick={() => {
                            setGuestReviewMode(true);
                            setOpenMenu(null);
                          }}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
                            guestReviewMode
                              ? 'bg-primary-500/15 font-medium text-ink'
                              : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                          )}
                        >
                          <Code2 className='h-4 w-4 shrink-0' />
                          <span className='flex-1 text-start'>Code Review</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {showWork && (
                          <button
                            type='button'
                            onClick={() => {
                              setComposerMode('work');
                              setSelectedProjectId('');
                              setOpenMenu(null);
                            }}
                            className={cn(
                              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
                              composerMode === 'work'
                                ? 'bg-primary-500/15 font-medium text-ink'
                                : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                            )}
                          >
                            <Monitor className='h-4 w-4 shrink-0' />
                            <span className='flex-1 text-start'>
                              This computer
                            </span>
                          </button>
                        )}
                        <button
                          type='button'
                          onClick={() => {
                            setComposerMode('chat');
                            setSelectedProjectId('');
                            setOpenMenu(null);
                          }}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
                            composerMode === 'chat'
                              ? 'bg-primary-500/15 font-medium text-ink'
                              : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                          )}
                        >
                          <MessageSquare className='h-4 w-4 shrink-0' />
                          <span className='flex-1 text-start'>Chat</span>
                        </button>
                        <button
                          type='button'
                          onClick={() => {
                            setComposerMode('incognito');
                            setSelectedProjectId('');
                            setOpenMenu(null);
                          }}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
                            composerMode === 'incognito'
                              ? 'bg-primary-500/15 font-medium text-ink'
                              : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                          )}
                        >
                          <Ghost className='h-4 w-4 shrink-0' />
                          <span className='flex-1 text-start'>
                            Incognito chat
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Project selector (logged-in only) */}
              {!isGuest && (
                <div className='relative'>
                  <button
                    type='button'
                    onClick={() =>
                      setOpenMenu(m => (m === 'project' ? null : 'project'))
                    }
                    className='flex h-8 max-w-44 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500/40'
                  >
                    <Folder className='h-3.5 w-3.5 shrink-0' />
                    <span className='truncate'>{selectedProjectLabel}</span>
                    <ChevronDown className='h-3 w-3 shrink-0 text-ink-subtle' />
                  </button>
                  {openMenu === 'project' && (
                    <div className='absolute bottom-full inset-s-0 z-50 mb-2 max-h-60 w-60 overflow-y-auto rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3 scrollbar-thin'>
                      <button
                        type='button'
                        onClick={() => {
                          setSelectedProjectId('');
                          setOpenMenu(null);
                        }}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px]',
                          !selectedProjectId
                            ? 'bg-primary-500/15 font-medium text-ink'
                            : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                        )}
                      >
                        <Plus className='h-3.5 w-3.5 shrink-0' />
                        <span>
                          {composerMode === 'work'
                            ? 'New workspace'
                            : 'New conversation'}
                        </span>
                      </button>
                      {composerMode === 'work' &&
                        workTasks.slice(0, 12).map(task => (
                          <button
                            key={task.id}
                            type='button'
                            onClick={() => {
                              setSelectedProjectId(task.id);
                              setOpenMenu(null);
                            }}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px]',
                              selectedProjectId === task.id
                                ? 'bg-primary-500/15 font-medium text-ink'
                                : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                            )}
                          >
                            <Folder className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
                            <span className='truncate'>
                              {task.title || 'Untitled task'}
                            </span>
                          </button>
                        ))}
                      {composerMode !== 'work' &&
                        folders.slice(0, 12).map(folder => (
                          <button
                            key={folder.id}
                            type='button'
                            onClick={() => {
                              setSelectedProjectId(folder.id);
                              setOpenMenu(null);
                            }}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px]',
                              selectedProjectId === folder.id
                                ? 'bg-primary-500/15 font-medium text-ink'
                                : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                            )}
                          >
                            <Folder className='h-3.5 w-3.5 shrink-0 text-ink-subtle' />
                            <span className='truncate'>{folder.name}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right composer toolbar */}
            <div className='flex flex-wrap items-center gap-1'>
              {/* Approval preference */}
              <div className='relative hidden md:block'>
                <button
                  type='button'
                  onClick={() =>
                    setOpenMenu(m => (m === 'approval' ? null : 'approval'))
                  }
                  className='flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <ShieldCheck className='h-3.5 w-3.5 shrink-0' />
                  <span>
                    {approvalMode === 'auto'
                      ? 'Approve for me'
                      : 'Ask before running'}
                  </span>
                  <ChevronDown className='h-3 w-3 shrink-0 text-ink-subtle' />
                </button>
                {openMenu === 'approval' && (
                  <div className='absolute bottom-full inset-e-0 z-50 mb-2 w-52 rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3'>
                    <button
                      type='button'
                      onClick={() => {
                        setApprovalMode('auto');
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px]',
                        approvalMode === 'auto'
                          ? 'bg-primary-500/15 font-medium text-ink'
                          : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                      )}
                    >
                      <span>Approve for me</span>
                    </button>
                    <button
                      type='button'
                      onClick={() => {
                        setApprovalMode('ask');
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px]',
                        approvalMode === 'ask'
                          ? 'bg-primary-500/15 font-medium text-ink'
                          : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                      )}
                    >
                      <span>Ask before running</span>
                    </button>
                  </div>
                )}
              </div>

              <span
                aria-hidden='true'
                className='mx-1 h-4 w-px bg-line hidden md:inline-block'
              />

              {/* Compact Model Selector */}
              <div className='relative'>
                <button
                  type='button'
                  onClick={() =>
                    setOpenMenu(m => (m === 'model' ? null : 'model'))
                  }
                  className='flex h-8 max-w-44 items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-ink-muted transition-colors hover:bg-interactive-hover hover:text-ink outline-hidden whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary-500/40'
                >
                  <span className='truncate'>{activeModelDisplay}</span>
                  <ChevronDown className='h-3 w-3 shrink-0 text-ink-subtle' />
                </button>
                {openMenu === 'model' && (
                  <div className='absolute bottom-full inset-e-0 z-50 mb-2 max-h-64 w-60 overflow-y-auto rounded-xl border border-line bg-surface-overlay p-1 shadow-lv3 scrollbar-thin'>
                    {isGuest ? (
                      guestModels.length === 0 ? (
                        <div className='px-3 py-3 text-center text-xs text-ink-muted'>
                          No guest models available right now.
                        </div>
                      ) : (
                        guestModels.map(model => {
                          const active = model.name === activeModelName;
                          return (
                            <button
                              key={`${model.provider}:${model.name}`}
                              type='button'
                              onClick={() => {
                                setGuestSelectedModel(model.name);
                                setOpenMenu(null);
                              }}
                              className={cn(
                                'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px]',
                                active
                                  ? 'bg-primary-500/15 font-medium text-ink'
                                  : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                              )}
                            >
                              <span className='truncate'>
                                {model.displayName}
                              </span>
                            </button>
                          );
                        })
                      )
                    ) : models.length === 0 ? (
                      <div className='px-3 py-3 text-center text-xs text-ink-muted'>
                        No models connected yet.
                      </div>
                    ) : (
                      models.slice(0, 40).map(model => {
                        const label = model.isPersona
                          ? model.personaName || model.name
                          : formatModelName(model.name);
                        const active = model.name === activeModelName;
                        return (
                          <button
                            key={`${model.pluginId ?? model.agentId ?? 'default'}:${model.name}`}
                            type='button'
                            onClick={() => {
                              setSelectedModel(model.name);
                              setOpenMenu(null);
                            }}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px]',
                              active
                                ? 'bg-primary-500/15 font-medium text-ink'
                                : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                            )}
                          >
                            <span className='truncate'>{label}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Voice dictation */}
              <button
                type='button'
                onClick={handleToggleMic}
                aria-label={listening ? 'Stop dictation' : 'Voice input'}
                title={listening ? 'Stop dictation' : 'Voice input'}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40',
                  listening
                    ? 'bg-error-500/20 text-error-400'
                    : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                )}
              >
                {listening ? (
                  <MicOff className='h-4 w-4' />
                ) : (
                  <Mic className='h-4 w-4' />
                )}
              </button>

              {/* Circular gradient send button */}
              <button
                type='button'
                data-testid='home-composer-send'
                disabled={!prompt.trim() || submitting || guestSending}
                onClick={() => void handleSubmitPrompt()}
                aria-label='Send prompt'
                title='Send'
                className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#5B6CF9] to-[#7C3AED] text-white shadow-[0_2px_12px_rgba(99,102,241,0.4)] transition-all hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed outline-hidden focus-visible:ring-2 focus-visible:ring-primary-400'
              >
                {submitting || guestSending ? (
                  <Loader2 className='h-4 w-4 animate-spin' />
                ) : (
                  <ArrowUp className='h-4 w-4' strokeWidth={2.5} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
