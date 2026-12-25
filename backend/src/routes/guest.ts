/*
 * KING AGENT
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

import express, { Request, Response } from 'express';
import rateLimit from '../middleware/sharedRateLimit.js';
import ollamaService from '../services/ollamaService.js';
import { createLogger } from '../utils/logger.js';

const router = express.Router();
const logger = createLogger('guest-routes');

interface GuestModel {
  id: string;
  name: string;
  displayName: string;
  provider: 'gemini' | 'ollama';
}

interface GuestChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const MAX_MESSAGES = 30;
const MAX_MESSAGE_LENGTH = 8_000;
const MAX_TOTAL_CHARS = 32_000;

const SYSTEM_PROMPTS: Record<'chat' | 'code-review', string> = {
  chat: 'You are KING AGENT, a helpful, clear, and concise AI assistant. Respond in the same language the user writes in (e.g., Bengali or English). Format code blocks cleanly using Markdown.',
  'code-review':
    'You are KING AGENT performing a focused code review. Identify bugs, security risks, edge cases, and maintainability improvements with concrete, actionable fixes. Respond in the same language the user writes in.',
};

const GUEST_GEMINI_MODELS: GuestModel[] = [
  {
    id: 'gemini-3.5-flash-lite',
    name: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash Lite',
    provider: 'gemini',
  },
  {
    id: 'gemini-helium',
    name: 'gemini-helium',
    displayName: 'Gemini Helium',
    provider: 'gemini',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen',
    provider: 'gemini',
  },
];

const getGeminiGuestModels = (): GuestModel[] => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return [];
  }
  return GUEST_GEMINI_MODELS;
};

const getOllamaGuestModels = async (): Promise<GuestModel[]> => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    try {
      const models = await ollamaService.getModels();
      return models
        .filter(m => typeof m.name === 'string' && !m.name.includes('embed'))
        .slice(0, 8)
        .map(m => ({
          id: m.name,
          name: m.name,
          displayName: m.name,
          provider: 'ollama' as const,
        }));
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return [];
  }
};

const getAvailableGuestModels = async (): Promise<GuestModel[]> => {
  const geminiModels = getGeminiGuestModels();
  if (geminiModels.length > 0) {
    return geminiModels;
  }
  return getOllamaGuestModels();
};

const guestModelsRateLimiter = rateLimit({
  keyPrefix: 'api-guest-models',
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: {
    success: false,
    message: 'Too many requests. Please try again shortly.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const guestChatRateLimiter = rateLimit({
  keyPrefix: 'api-guest-chat',
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: {
    success: false,
    message: 'Guest chat rate limit reached. Please sign in or try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.get('/models', guestModelsRateLimiter, async (_req: Request, res: Response) => {
  try {
    const models = await getAvailableGuestModels();
    res.set('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        available: models.length > 0,
        models,
        defaultModel: models[0]?.name ?? null,
      },
    });
  } catch (error) {
    logger.error('Guest model listing failed:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to load available models.',
    });
  }
});

router.post('/chat', guestChatRateLimiter, async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      model?: unknown;
      messages?: unknown;
      mode?: unknown;
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({
        success: false,
        message: 'A non-empty messages array is required.',
      });
      return;
    }

    if (body.messages.length > MAX_MESSAGES) {
      res.status(400).json({
        success: false,
        message: `Guest chats support up to ${MAX_MESSAGES} messages per turn. Please start a new chat or sign in.`,
      });
      return;
    }

    const sanitizedMessages: GuestChatMessage[] = [];
    let totalChars = 0;

    for (const raw of body.messages) {
      if (!raw || typeof raw !== 'object') {
        res.status(400).json({
          success: false,
          message: 'Invalid message format.',
        });
        return;
      }
      const role = (raw as { role?: unknown }).role;
      const content = (raw as { content?: unknown }).content;
      if (role !== 'user' && role !== 'assistant') {
        res.status(400).json({
          success: false,
          message: 'Only user and assistant messages are allowed.',
        });
        return;
      }
      if (typeof content !== 'string' || !content.trim()) {
        res.status(400).json({
          success: false,
          message: 'Message content must be a non-empty string.',
        });
        return;
      }
      const trimmed = content.trim();
      if (trimmed.length > MAX_MESSAGE_LENGTH) {
        res.status(400).json({
          success: false,
          message: `Messages must be ${MAX_MESSAGE_LENGTH} characters or shorter.`,
        });
        return;
      }
      totalChars += trimmed.length;
      if (totalChars > MAX_TOTAL_CHARS) {
        res.status(400).json({
          success: false,
          message: 'Conversation is too long for guest mode. Start a new chat or sign in.',
        });
        return;
      }
      sanitizedMessages.push({ role, content: trimmed });
    }

    const lastMessage = sanitizedMessages[sanitizedMessages.length - 1];
    if (lastMessage.role !== 'user') {
      res.status(400).json({
        success: false,
        message: 'The last message must be from the user.',
      });
      return;
    }

    const mode: 'chat' | 'code-review' =
      body.mode === 'code-review' ? 'code-review' : 'chat';
    const availableModels = await getAvailableGuestModels();
    if (availableModels.length === 0) {
      res.status(503).json({
        success: false,
        message:
          'No AI model is currently configured for guest chat. Please sign in to connect a provider.',
      });
      return;
    }

    const requestedModel =
      typeof body.model === 'string' ? body.model.trim() : '';
    const picked =
      availableModels.find(m => m.name === requestedModel) ??
      availableModels[0];

    if (picked.provider === 'gemini') {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          success: false,
          message: 'Guest chat provider is not available right now.',
        });
        return;
      }

      const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/interactions';
      const input = sanitizedMessages.map(msg => ({
        type: msg.role === 'assistant' ? 'model_output' : 'user_input',
        content: [{ type: 'text', text: msg.content }],
      }));

      const requestBody: Record<string, unknown> = {
        model: picked.name,
        system_instruction: SYSTEM_PROMPTS[mode],
        input,
        store: false,
      };
      if (picked.name === 'gemini-helium') {
        requestBody.generation_config = { thinking_level: 'minimal' };
      }

      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'User-Agent': 'aistudio-build',
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(45_000),
      });

      if (!upstream.ok) {
        logger.warn(`Guest Gemini upstream returned HTTP ${upstream.status}`);
        const status =
          upstream.status === 429
            ? 429
            : upstream.status === 503
              ? 503
              : 502;
        res.status(status).json({
          success: false,
          message:
            upstream.status === 429 || upstream.status === 503
              ? 'The AI model is temporarily busy. Please try again in a moment or switch models.'
              : 'Could not generate a response right now. Please try another model or try again.',
        });
        return;
      }

      const payload = (await upstream.json()) as {
        output_text?: string;
        steps?: Array<{
          type?: string;
          content?: Array<{ type?: string; text?: string }>;
        }>;
      };

      const stepTexts = (payload.steps ?? [])
        .filter(step => step.type === 'model_output')
        .flatMap(step => step.content ?? [])
        .filter(part => part.type === 'text' && typeof part.text === 'string')
        .map(part => part.text ?? '');

      const text = (
        typeof payload.output_text === 'string' && payload.output_text.trim()
          ? payload.output_text
          : stepTexts.join('')
      ).trim();

      if (!text) {
        res.status(502).json({
          success: false,
          message: 'The model returned an empty response. Please try again.',
        });
        return;
      }

      res.set('Cache-Control', 'no-store');
      res.json({
        success: true,
        data: {
          model: picked.name,
          displayName: picked.displayName,
          content: text,
        },
      });
      return;
    }

    // Ollama local fallback
    const ollamaResult = await ollamaService.generateChatResponse({
      model: picked.name,
      messages: [
        { role: 'system', content: SYSTEM_PROMPTS[mode] },
        ...sanitizedMessages,
      ],
      stream: false,
    });
    const text = ollamaResult?.message?.content?.trim() ?? '';
    if (!text) {
      res.status(502).json({
        success: false,
        message: 'The model returned an empty response. Please try again.',
      });
      return;
    }

    res.set('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        model: picked.name,
        displayName: picked.displayName,
        content: text,
      },
    });
  } catch (error) {
    logger.error('Guest chat failed:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate a response. Please try again.',
    });
  }
});

export default router;
