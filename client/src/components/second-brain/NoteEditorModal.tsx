import { useEffect, useState, type KeyboardEvent } from 'react';
import { Check, Eye, FileEdit, Pin, Plus, Trash2, X } from 'lucide-react';
import { Button, Modal } from '../ui';
import type { ApiNote } from '../../types/api';

export interface NoteSubmitPayload {
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  source_url?: string | null;
}

interface NoteEditorModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: NoteSubmitPayload) => void;
  onDelete?: (id: string) => void;
  isSubmitting?: boolean;
  isDeleting?: boolean;
  initialNote?: ApiNote | null;
}

function renderSimpleMarkdown(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      if (line.startsWith('### ')) return `<h3 class="text-sm font-bold text-white mt-2">${escapeHtml(line.slice(4))}</h3>`;
      if (line.startsWith('## ')) return `<h2 class="text-base font-bold text-white mt-2">${escapeHtml(line.slice(3))}</h2>`;
      if (line.startsWith('# ')) return `<h1 class="text-lg font-bold text-white mt-2">${escapeHtml(line.slice(2))}</h1>`;
      if (line.startsWith('- ')) return `<li class="ml-4 list-disc text-ink-muted">${escapeHtml(line.slice(2))}</li>`;
      return `<p class="text-ink-muted leading-relaxed">${escapeHtml(line) || '&nbsp;'}</p>`;
    })
    .join('');
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function NoteEditorModal({
  open,
  onClose,
  onSubmit,
  onDelete,
  isSubmitting = false,
  isDeleting = false,
  initialNote,
}: NoteEditorModalProps) {
  const isEditing = Boolean(initialNote);
  const draftKey = `lifeos_note_draft_${initialNote?.id ?? 'new'}`;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [pinned, setPinned] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPreview(false);
    setConfirmDelete(false);
    setError(null);
    setTagInput('');

    const savedDraft = localStorage.getItem(draftKey);
    if (savedDraft && !initialNote) {
      try {
        const parsed = JSON.parse(savedDraft);
        setTitle(parsed.title ?? '');
        setContent(parsed.content ?? '');
        setTags(Array.isArray(parsed.tags) ? parsed.tags : []);
        setPinned(Boolean(parsed.pinned));
        setDraftStatus('saved');
        return;
      } catch {
        // ignore bad draft
      }
    }

    setTitle(initialNote?.title ?? '');
    setContent(initialNote?.content ?? '');
    setTags(initialNote?.tags ?? []);
    setPinned(initialNote?.pinned ?? false);
    setDraftStatus('idle');
  }, [open, initialNote, draftKey]);

  // Autosave draft state locally
  useEffect(() => {
    if (!open) return;
    if (!title && !content && tags.length === 0) return;

    setDraftStatus('saving');
    const timer = setTimeout(() => {
      localStorage.setItem(draftKey, JSON.stringify({ title, content, tags, pinned }));
      setDraftStatus('saved');
    }, 400);

    return () => clearTimeout(timer);
  }, [open, title, content, tags, pinned, draftKey]);

  function addTag() {
    const clean = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!clean || tags.includes(clean)) {
      setTagInput('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  }

  function handleTagKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    }
  }

  function handleSave() {
    if (!title.trim()) {
      setError('Note title is required.');
      return;
    }
    localStorage.removeItem(draftKey);
    onSubmit({
      title: title.trim(),
      content,
      tags,
      pinned,
      source_url: initialNote?.source_url ?? null,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Note' : 'New Note'}
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreview((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-hovertint"
            >
              {preview ? <FileEdit className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {preview ? 'Edit' : 'Preview'}
            </button>

            <button
              type="button"
              onClick={() => setPinned((p) => !p)}
              aria-pressed={pinned}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                pinned
                  ? 'border-accent-coral/40 bg-accent-coral/15 text-accent-coral'
                  : 'border-border-subtle bg-surface-elevated text-ink-muted hover:text-ink'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              {pinned ? 'Pinned' : 'Pin'}
            </button>
          </div>

          {draftStatus !== 'idle' && (
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
              {draftStatus === 'saved' && <Check className="h-3 w-3 text-accent-mint" />}
              {draftStatus === 'saving' ? 'Saving draft...' : 'Saved'}
            </span>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-accent-coral/35 bg-accent-coral/10 px-3 py-2 text-xs text-accent-coral">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="note-title" className="block text-xs font-medium text-ink-muted">
            Title
          </label>
          <input
            id="note-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            placeholder="Note title..."
            className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
        </div>

        <div>
          <label htmlFor="note-content" className="block text-xs font-medium text-ink-muted">
            Content
          </label>
          {preview ? (
            <div
              className="mt-1.5 min-h-[180px] rounded-xl border border-border-subtle bg-surface-elevated p-3.5 text-sm"
              dangerouslySetInnerHTML={{ __html: renderSimpleMarkdown(content) }}
            />
          ) : (
            <textarea
              id="note-content"
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your thoughts, summaries, or markdown notes..."
              className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
            />
          )}
        </div>

        {/* Tags */}
        <div>
          <label htmlFor="note-tag-input" className="block text-xs font-medium text-ink-muted">
            Tags
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="note-tag-input"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              placeholder="Add tag and press Enter..."
              className="h-9 flex-1 rounded-xl border border-border-subtle bg-surface-elevated px-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none"
            />
            <Button variant="ghost" size="sm" onClick={addTag}>
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-accent-purple/30 bg-accent-purple/15 px-2.5 py-0.5 text-xs text-accent-purple"
                >
                  #{tag}
                  <button
                    type="button"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    className="hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {confirmDelete && initialNote && onDelete ? (
          <div className="rounded-xl border border-accent-coral/35 bg-accent-coral/10 p-3.5">
            <p className="text-xs text-ink">
              Delete &ldquo;{initialNote.title}&rdquo;? This cannot be undone.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-none bg-red-600 hover:bg-red-500"
                disabled={isDeleting}
                onClick={() => {
                  localStorage.removeItem(draftKey);
                  onDelete(initialNote.id);
                }}
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between pt-2">
            <div>
              {isEditing && onDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-accent-coral hover:bg-accent-coral/15 hover:text-accent-coral"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleSave} disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : isEditing ? 'Save changes' : 'Save note'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

