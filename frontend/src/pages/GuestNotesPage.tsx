/*
 * KING AGENT
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { LogIn, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { useGuestChatStore } from '@/store/guestChatStore';
import { cn, formatTimestamp } from '@/utils';

/**
 * Local browser-stored Notes scratchpad available to guests without signing in.
 * Authenticated users continue using the full server-synced NotesPage.
 */
export const GuestNotesPage: React.FC = () => {
  const { notes, createNote, updateNote, deleteNote } = useGuestChatStore();
  const [selectedId, setSelectedId] = useState<string | null>(
    notes[0]?.id ?? null
  );

  const activeNote = useMemo(
    () => notes.find(n => n.id === selectedId) ?? notes[0] ?? null,
    [notes, selectedId]
  );

  const handleCreate = () => {
    const created = createNote();
    setSelectedId(created.id);
  };

  return (
    <div className='flex h-full min-h-0 flex-col bg-canvas text-ink sm:flex-row'>
      <aside className='flex w-full shrink-0 flex-col border-b border-line bg-sidebar/60 sm:w-64 sm:border-b-0 sm:border-e'>
        <div className='flex items-center justify-between border-b border-line px-4 py-3'>
          <div className='flex items-center gap-2'>
            <NotebookPen className='h-4 w-4 text-[#7C7BFF]' />
            <span className='text-sm font-semibold text-ink'>Notes</span>
          </div>
          <button
            type='button'
            onClick={handleCreate}
            className='flex h-7 items-center gap-1 rounded-lg bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-2.5 text-xs font-semibold text-white transition-all hover:brightness-110'
          >
            <Plus className='h-3.5 w-3.5' />
            <span>New</span>
          </button>
        </div>

        <div className='flex-1 overflow-y-auto p-2 scrollbar-thin max-h-48 sm:max-h-none'>
          {notes.length === 0 ? (
            <div className='px-3 py-6 text-center text-xs text-ink-subtle'>
              No local notes yet. Create one to jot down ideas.
            </div>
          ) : (
            <div className='flex flex-col gap-1'>
              {notes.map(note => {
                const active = activeNote?.id === note.id;
                return (
                  <div
                    key={note.id}
                    className={cn(
                      'group flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors',
                      active
                        ? 'bg-nav-active text-ink'
                        : 'text-ink-muted hover:bg-interactive-hover hover:text-ink'
                    )}
                  >
                    <button
                      type='button'
                      onClick={() => setSelectedId(note.id)}
                      className='min-w-0 flex-1 text-start'
                    >
                      <p className='truncate text-[13px] font-medium'>
                        {note.title || 'Untitled note'}
                      </p>
                      <p className='text-[11px] text-ink-subtle'>
                        {formatTimestamp(note.updatedAt)}
                      </p>
                    </button>
                    <button
                      type='button'
                      aria-label='Delete note'
                      onClick={() => {
                        deleteNote(note.id);
                        if (selectedId === note.id) setSelectedId(null);
                      }}
                      className='rounded p-1 text-ink-subtle opacity-0 transition-opacity hover:text-error-400 group-hover:opacity-100 focus:opacity-100'
                    >
                      <Trash2 className='h-3.5 w-3.5' />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className='border-t border-line p-3 text-[11.5px] text-ink-subtle'>
          <p className='mb-2'>Saved locally in this browser.</p>
          <Link
            to='/login'
            className='inline-flex items-center gap-1.5 font-medium text-[#7C7BFF] hover:underline'
          >
            <LogIn className='h-3.5 w-3.5' />
            <span>Sign in to sync across devices</span>
          </Link>
        </div>
      </aside>

      <div className='flex min-h-0 flex-1 flex-col p-4 sm:p-6'>
        {activeNote ? (
          <div className='mx-auto flex h-full w-full max-w-3xl flex-col gap-3'>
            <input
              type='text'
              value={activeNote.title}
              onChange={e =>
                updateNote(activeNote.id, { title: e.target.value })
              }
              placeholder='Note title'
              className='w-full bg-transparent text-2xl font-semibold text-ink placeholder:text-ink-subtle outline-hidden'
            />
            <textarea
              value={activeNote.content}
              onChange={e =>
                updateNote(activeNote.id, { content: e.target.value })
              }
              placeholder='Start writing your note...'
              className='min-h-0 flex-1 resize-none rounded-xl border border-line bg-surface/60 p-4 text-[14px] leading-relaxed text-ink placeholder:text-ink-subtle outline-hidden focus:border-[#6366F1]/50'
            />
          </div>
        ) : (
          <div className='flex h-full flex-col items-center justify-center text-center'>
            <NotebookPen className='mb-3 h-10 w-10 text-ink-subtle' />
            <h2 className='text-lg font-semibold text-ink'>Quick Notes</h2>
            <p className='mt-1 max-w-sm text-sm text-ink-muted'>
              Take quick notes directly in your browser without logging in, or
              sign in for full AI-assisted notes and cloud sync.
            </p>
            <button
              type='button'
              onClick={handleCreate}
              className='mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-r from-[#5B6CF9] to-[#7C3AED] px-4 text-sm font-semibold text-white hover:brightness-110'
            >
              <Plus className='h-4 w-4' />
              <span>Create note</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default GuestNotesPage;
