/*
 * KING AGENT
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

import { create } from 'zustand';
import { API_BASE_URL } from '@/utils/config';

export interface GuestModel {
  id: string;
  name: string;
  displayName: string;
  provider: 'gemini' | 'ollama';
}

export interface GuestMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  model?: string;
}

export interface GuestConversation {
  id: string;
  title: string;
  model: string;
  messages: GuestMessage[];
  updatedAt: number;
}

export interface GuestNote {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

const CHATS_KEY = 'king-agent-guest-chats-v1';
const NOTES_KEY = 'king-agent-guest-notes-v1';
const MAX_STORED_CHATS = 20;

const safeId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const loadChats = (): GuestConversation[] => {
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as GuestConversation[]) : [];
  } catch {
    return [];
  }
};

const saveChats = (chats: GuestConversation[]) => {
  try {
    localStorage.setItem(
      CHATS_KEY,
      JSON.stringify(chats.slice(0, MAX_STORED_CHATS))
    );
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
};

const loadNotes = (): GuestNote[] => {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as GuestNote[]) : [];
  } catch {
    return [];
  }
};

const saveNotes = (notes: GuestNote[]) => {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
  }
};

interface GuestChatState {
  models: GuestModel[];
  selectedModel: string;
  modelsLoaded: boolean;
  conversations: GuestConversation[];
  activeConversationId: string | null;
  sending: boolean;
  error: string | null;
  notes: GuestNote[];

  loadModels: () => Promise<void>;
  setSelectedModel: (model: string) => void;
  startNewConversation: () => void;
  selectConversation: (id: string | null) => void;
  deleteConversation: (id: string) => void;
  sendMessage: (
    content: string,
    mode?: 'chat' | 'code-review'
  ) => Promise<boolean>;
  clearError: () => void;

  createNote: () => GuestNote;
  updateNote: (id: string, patch: { title?: string; content?: string }) => void;
  deleteNote: (id: string) => void;
}

export const useGuestChatStore = create<GuestChatState>((set, get) => ({
  models: [],
  selectedModel: '',
  modelsLoaded: false,
  conversations: loadChats(),
  activeConversationId: null,
  sending: false,
  error: null,
  notes: loadNotes(),

  loadModels: async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/guest/models`);
      if (!response.ok) {
        set({ modelsLoaded: true });
        return;
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: { models?: GuestModel[]; defaultModel?: string | null };
      };
      const models = Array.isArray(json.data?.models) ? json.data.models : [];
      const current = get().selectedModel;
      const valid = models.some(m => m.name === current);
      set({
        models,
        selectedModel: valid
          ? current
          : json.data?.defaultModel || models[0]?.name || '',
        modelsLoaded: true,
      });
    } catch {
      set({ modelsLoaded: true });
    }
  },

  setSelectedModel: model => set({ selectedModel: model }),

  startNewConversation: () =>
    set({ activeConversationId: null, error: null }),

  selectConversation: id => set({ activeConversationId: id, error: null }),

  deleteConversation: id => {
    const next = get().conversations.filter(c => c.id !== id);
    saveChats(next);
    set(state => ({
      conversations: next,
      activeConversationId:
        state.activeConversationId === id ? null : state.activeConversationId,
    }));
  },

  clearError: () => set({ error: null }),

  sendMessage: async (content, mode = 'chat') => {
    const trimmed = content.trim();
    if (!trimmed || get().sending) return false;

    const now = Date.now();
    const state = get();
    const model = state.selectedModel || state.models[0]?.name || '';
    const existing = state.activeConversationId
      ? state.conversations.find(c => c.id === state.activeConversationId)
      : undefined;

    const userMessage: GuestMessage = {
      id: safeId(),
      role: 'user',
      content: trimmed,
      timestamp: now,
    };

    const conversationId = existing?.id ?? safeId();
    const title =
      existing?.title ||
      (trimmed.length > 48 ? `${trimmed.slice(0, 48).trim()}…` : trimmed);
    const updatedMessages = [...(existing?.messages ?? []), userMessage];
    const updatedConv: GuestConversation = {
      id: conversationId,
      title,
      model,
      messages: updatedMessages,
      updatedAt: now,
    };

    const nextConversations = [
      updatedConv,
      ...state.conversations.filter(c => c.id !== conversationId),
    ];
    saveChats(nextConversations);

    set({
      conversations: nextConversations,
      activeConversationId: conversationId,
      sending: true,
      error: null,
    });

    try {
      const response = await fetch(`${API_BASE_URL}/guest/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          mode,
          messages: updatedMessages.map(m => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const json = (await response.json()) as {
        success?: boolean;
        message?: string;
        data?: { model?: string; content?: string };
      };

      if (!response.ok || !json.success || !json.data?.content) {
        const errorMsg =
          json.message || 'Could not generate a response right now.';
        set({ sending: false, error: errorMsg });
        return false;
      }

      const assistantMessage: GuestMessage = {
        id: safeId(),
        role: 'assistant',
        content: json.data.content,
        timestamp: Date.now(),
        model: json.data.model || model,
      };

      const latest = get().conversations.find(c => c.id === conversationId);
      const completedConv: GuestConversation = {
        ...(latest ?? updatedConv),
        messages: [...(latest?.messages ?? updatedMessages), assistantMessage],
        updatedAt: Date.now(),
      };
      const finalConversations = [
        completedConv,
        ...get().conversations.filter(c => c.id !== conversationId),
      ];
      saveChats(finalConversations);

      set({
        conversations: finalConversations,
        sending: false,
        error: null,
      });
      return true;
    } catch {
      set({
        sending: false,
        error: 'Network error while sending message. Please try again.',
      });
      return false;
    }
  },

  createNote: () => {
    const note: GuestNote = {
      id: safeId(),
      title: 'Untitled note',
      content: '',
      updatedAt: Date.now(),
    };
    const next = [note, ...get().notes];
    saveNotes(next);
    set({ notes: next });
    return note;
  },

  updateNote: (id, patch) => {
    const next = get().notes.map(n =>
      n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n
    );
    saveNotes(next);
    set({ notes: next });
  },

  deleteNote: id => {
    const next = get().notes.filter(n => n.id !== id);
    saveNotes(next);
    set({ notes: next });
  },
}));
