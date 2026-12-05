import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Brain,
  ChevronRight,
  ExternalLink,
  Globe,
  Lightbulb,
  Link2,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Badge, Button, Card, IconButton } from '../components/ui';
import {
  NoteEditorModal,
  type NoteSubmitPayload,
} from '../components/second-brain/NoteEditorModal';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import type {
  ApiMemory,
  ApiNote,
  MemoryKind,
  NoteSearchResponse,
} from '../types/api';

type FilterKind = 'all' | 'pinned' | 'links' | 'ideas';

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function highlightText(text: string, query: string): string {
  if (!query.trim()) return text;
  return text;
}

export function SecondBrainPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [filterKind, setFilterKind] = useState<FilterKind>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<ApiNote | null>(null);

  const [linkUrl, setLinkUrl] = useState('');
  const [memoriesOpen, setMemoriesOpen] = useState(true);
  const [memoryContent, setMemoryContent] = useState('');
  const [memoryKind, setMemoryKind] = useState<MemoryKind>('fact');

  // Keyboard shortcut "/" to focus search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['notes'],
    queryFn: async () => {
      const res = await apiFetch<{ notes: ApiNote[] }>('/api/notes');
      return res.notes;
    },
  });

  const { data: searchData, isFetching: searchLoading } = useQuery({
    queryKey: ['notes-search', activeSearch],
    queryFn: () =>
      apiFetch<NoteSearchResponse>(
        `/api/notes/search?q=${encodeURIComponent(activeSearch)}`
      ),
    enabled: Boolean(activeSearch.trim()),
  });

  const { data: memories = [] } = useQuery({
    queryKey: ['memories'],
    queryFn: async () => {
      const res = await apiFetch<{ memories: ApiMemory[] }>('/api/memories');
      return res.memories;
    },
  });

  const createNoteMutation = useMutation({
    mutationFn: (payload: NoteSubmitPayload) =>
      apiFetch<{ note: ApiNote }>('/api/notes', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setEditorOpen(false);
      showToast('Note saved', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to save note', 'error');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });

  const updateNoteMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<NoteSubmitPayload> }) =>
      apiFetch<{ note: ApiNote }>(`/api/notes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setEditorOpen(false);
      setEditingNote(null);
      showToast('Note updated', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to update note', 'error');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/notes/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setEditorOpen(false);
      setEditingNote(null);
      showToast('Note deleted', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to delete note', 'error');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });

  const saveLinkMutation = useMutation({
    mutationFn: (url: string) =>
      apiFetch<{ note: ApiNote }>('/api/notes/from-url', {
        method: 'POST',
        body: JSON.stringify({ url }),
      }),
    onSuccess: () => {
      setLinkUrl('');
      showToast('Link saved to Second Brain', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to save link', 'error');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });

  const createMemoryMutation = useMutation({
    mutationFn: (payload: { content: string; kind: MemoryKind }) =>
      apiFetch<{ memory: ApiMemory }>('/api/memories', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setMemoryContent('');
      showToast('Memory saved', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to save memory', 'error');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['memories'] }),
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/memories/${id}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['memories'] }),
  });

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  }

  function handleSaveLink(e: FormEvent) {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    saveLinkMutation.mutate(linkUrl.trim());
  }

  function handleAddMemory(e: FormEvent) {
    e.preventDefault();
    if (!memoryContent.trim()) return;
    createMemoryMutation.mutate({ content: memoryContent.trim(), kind: memoryKind });
  }

  // Compute tag counts
  const tagCounts = new Map<string, number>();
  for (const n of notes) {
    for (const t of n.tags) {
      tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }
  const sortedTags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]);

  const displayedNotes = activeSearch
    ? searchData?.results ?? []
    : notes.filter((n) => {
        if (filterKind === 'pinned' && !n.pinned) return false;
        if (filterKind === 'links' && !n.source_url) return false;
        if (filterKind === 'ideas' && n.source_url) return false;
        if (selectedTag && !n.tags.includes(selectedTag)) return false;
        return true;
      });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header + Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Second Brain
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Capture notes, links, and ideas — search them in natural language
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMemoriesOpen((o) => !o)}
            >
              <Brain className="h-4 w-4 text-accent-purple" />
              Memories ({memories.length})
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditingNote(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New note
            </Button>
          </div>
        </div>

        {/* Semantic Search + Save Link Row */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <form onSubmit={handleSearchSubmit} className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value.trim()) setActiveSearch('');
              }}
              placeholder='Ask your second brain... (press "/" to focus)'
              aria-label="Ask your second brain"
              className="h-12 w-full rounded-2xl border border-white/[0.1] bg-surface pl-11 pr-36 text-sm text-slate-100 placeholder:text-slate-500 focus:border-accent-blue/60 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-2">
              {activeSearch && searchData && (
                <Badge variant={searchData.mode === 'semantic' ? 'purple' : 'neutral'}>
                  {searchData.mode === 'semantic' ? 'Semantic' : 'Keyword'}
                </Badge>
              )}
              {activeSearch && (
                <IconButton
                  label="Clear search"
                  onClick={() => {
                    setSearchInput('');
                    setActiveSearch('');
                  }}
                  className="h-8 w-8 border-0 bg-transparent"
                >
                  <X className="h-4 w-4" />
                </IconButton>
              )}
              <Button type="submit" variant="primary" size="sm">
                Search
              </Button>
            </div>
          </form>

          {/* Save Link Quick Action */}
          <form onSubmit={handleSaveLink} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Paste URL to save link..."
                aria-label="Paste URL to save link"
                className="h-12 w-full rounded-2xl border border-white/[0.08] bg-surface pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-accent-teal/50 focus:outline-none"
              />
            </div>
            <Button
              type="submit"
              variant="ghost"
              size="md"
              className="h-12 rounded-2xl"
              disabled={saveLinkMutation.isPending}
            >
              {saveLinkMutation.isPending ? 'Saving...' : 'Save link'}
            </Button>
          </form>
        </div>
      </div>

      {/* Main Layout: Left Filters + Center Notes + Collapsible Right Memories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Filter Column */}
        <aside className="space-y-4 lg:col-span-3 xl:col-span-2">
          <Card padding="sm" className="space-y-1">
            {(
              [
                { key: 'all', label: 'All Notes', count: notes.length, icon: Sparkles },
                {
                  key: 'pinned',
                  label: 'Pinned',
                  count: notes.filter((n) => n.pinned).length,
                  icon: Pin,
                },
                {
                  key: 'links',
                  label: 'Links',
                  count: notes.filter((n) => Boolean(n.source_url)).length,
                  icon: Globe,
                },
                {
                  key: 'ideas',
                  label: 'Ideas',
                  count: notes.filter((n) => !n.source_url).length,
                  icon: Lightbulb,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = filterKind === item.key && !selectedTag && !activeSearch;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setFilterKind(item.key);
                    setSelectedTag(null);
                    setActiveSearch('');
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-accent-blue/15 text-white'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </span>
                  <span className="text-[11px] text-slate-500">{item.count}</span>
                </button>
              );
            })}
          </Card>

          {sortedTags.length > 0 && (
            <Card padding="sm">
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Tags
              </p>
              <div className="mt-1 space-y-1">
                {sortedTags.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSelectedTag((prev) => (prev === tag ? null : tag));
                      setActiveSearch('');
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      selectedTag === tag
                        ? 'bg-accent-purple/20 text-accent-purple'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">#{tag}</span>
                    <span className="text-[11px] text-slate-500">{count}</span>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </aside>

        {/* Main Notes Grid */}
        <section
          className={
            memoriesOpen
              ? 'lg:col-span-6 xl:col-span-7'
              : 'lg:col-span-9 xl:col-span-10'
          }
        >
          {notesLoading || searchLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
              <div className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
              <div className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
            </div>
          ) : displayedNotes.length === 0 ? (
            <Card padding="lg" className="flex flex-col items-center py-14 text-center">
              <Brain className="h-10 w-10 text-slate-500" />
              <h2 className="mt-3 font-display text-base font-semibold text-white">
                {activeSearch ? 'No matching notes found' : 'Your Second Brain is empty'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {activeSearch
                  ? 'Try rephrasing your query or clearing filters.'
                  : 'Create a note or paste a URL above to save your first knowledge card.'}
              </p>
            </Card>
          ) : (
            <div className="columns-1 gap-4 space-y-4 md:columns-2">
              {displayedNotes.map((note) => {
                const simPct =
                  typeof note.similarity === 'number'
                    ? Math.round(note.similarity * 100)
                    : null;

                return (
                  <Card
                    key={note.id}
                    padding="md"
                    interactive
                    className="break-inside-avoid"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNote(note);
                          setEditorOpen(true);
                        }}
                        className="text-left focus:outline-none"
                      >
                        <h3 className="font-display text-base font-semibold text-white hover:text-accent-blue">
                          {note.title}
                        </h3>
                      </button>

                      <button
                        type="button"
                        aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                        onClick={() =>
                          updateNoteMutation.mutate({
                            id: note.id,
                            payload: { pinned: !note.pinned },
                          })
                        }
                        className={`rounded-lg p-1 transition-colors ${
                          note.pinned
                            ? 'text-accent-coral'
                            : 'text-slate-500 hover:text-slate-200'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {simPct !== null && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-accent-blue to-accent-purple"
                            style={{ width: `${Math.max(8, simPct)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          {simPct}%
                        </span>
                      </div>
                    )}

                    <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-slate-300">
                      {highlightText(note.content, activeSearch)}
                    </p>

                    {note.source_url && (
                      <a
                        href={note.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-accent-teal hover:border-accent-teal/40"
                      >
                        <Globe className="h-3 w-3" />
                        <span>{getDomain(note.source_url)}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {note.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-400"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {new Date(note.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Collapsible Right Column: Memories */}
        {memoriesOpen && (
          <aside className="lg:col-span-3">
            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-accent-purple" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    Memories
                  </h2>
                </div>
                <IconButton
                  label="Collapse memories panel"
                  onClick={() => setMemoriesOpen(false)}
                  className="h-7 w-7 border-0 bg-transparent"
                >
                  <ChevronRight className="h-4 w-4" />
                </IconButton>
              </div>

              <form onSubmit={handleAddMemory} className="space-y-2">
                <textarea
                  rows={2}
                  value={memoryContent}
                  onChange={(e) => setMemoryContent(e.target.value)}
                  placeholder="e.g. I study best in the morning..."
                  aria-label="Add a memory"
                  className="w-full rounded-xl border border-white/[0.08] bg-canvas/75 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-accent-purple/50 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={memoryKind}
                    onChange={(e) => setMemoryKind(e.target.value as MemoryKind)}
                    aria-label="Memory kind"
                    className="h-8 rounded-lg border border-white/[0.08] bg-canvas/75 px-2 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="fact">Fact</option>
                    <option value="preference">Preference</option>
                    <option value="context">Context</option>
                  </select>
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    disabled={createMemoryMutation.isPending}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Remember
                  </Button>
                </div>
              </form>

              <ul className="space-y-2">
                {memories.length === 0 ? (
                  <li className="py-4 text-center text-xs text-slate-500">
                    No memories saved yet.
                  </li>
                ) : (
                  memories.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-accent-purple">
                          {m.kind}
                        </span>
                        <p className="mt-0.5 text-xs text-slate-200">{m.content}</p>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete memory"
                        onClick={() => deleteMemoryMutation.mutate(m.id)}
                        className="shrink-0 rounded p-1 text-slate-500 hover:text-accent-coral"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </Card>
          </aside>
        )}
      </div>

      {/* Note Editor Modal */}
      <NoteEditorModal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingNote(null);
        }}
        initialNote={editingNote}
        isSubmitting={createNoteMutation.isPending || updateNoteMutation.isPending}
        isDeleting={deleteNoteMutation.isPending}
        onSubmit={(payload) => {
          if (editingNote) {
            updateNoteMutation.mutate({ id: editingNote.id, payload });
          } else {
            createNoteMutation.mutate(payload);
          }
        }}
        onDelete={(id) => deleteNoteMutation.mutate(id)}
      />
    </div>
  );
}

