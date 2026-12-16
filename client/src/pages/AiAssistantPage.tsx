import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Brain,
  Calendar,
  ChevronDown,
  ChevronRight,
  Cpu,
  Mic,
  RefreshCw,
  Send,
  Sparkles,
  Target,
} from 'lucide-react';
import { ActionProposalCard } from '../components/assistant/ActionProposalCard';
import { Button, Card, IconButton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import type {
  AgentChatResponse,
  ApiAgentAction,
  ApiChatMessage,
  TraceStep,
} from '../types/api';

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: ApiAgentAction[];
  trace?: TraceStep[];
  structured_review?: { summary: string } | null;
}

const SUGGESTIONS = [
  'I have an assignment due tomorrow, need to study CN for two hours and want to complete one coding problem.',
  "Break my 'Learn Computer Networks' goal into milestones",
  'What did I save about TCP?',
  'Give me my weekly review',
];

function getTraceIcon(node: string) {
  if (node.includes('Goal')) return Target;
  if (node.includes('Memory')) return Brain;
  if (node.includes('Analysis')) return BarChart3;
  if (node.includes('Planner')) return Calendar;
  return Cpu;
}

export function AiAssistantPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const firstName = user?.name?.split(' ')[0] ?? 'Jessica';
  const [searchParams, setSearchParams] = useSearchParams();
  const initialPromptHandled = useRef(false);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const { data: historyData } = useQuery({
    queryKey: ['agent-history'],
    queryFn: () => apiFetch<{ messages: ApiChatMessage[] }>('/api/agent/chat/history'),
  });

  useEffect(() => {
    if (historyData?.messages && messages.length === 0) {
      setMessages(
        historyData.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
        }))
      );
    }
  }, [historyData, messages.length]);

  const chatMutation = useMutation({
    mutationFn: (message: string) =>
      apiFetch<AgentChatResponse>('/api/agent/chat', {
        method: 'POST',
        body: JSON.stringify({ message }),
      }),
    onSuccess: (res) => {
      setLastFailedPrompt(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          actions: res.actions,
          trace: res.trace,
          structured_review: res.structured_review,
        },
      ]);
    },
    onError: (err, variables) => {
      setLastFailedPrompt(variables);
      showToast(
        err instanceof Error ? err.message : 'AI assistant request failed',
        'error'
      );
    },
  });

  function updateActionStatusInMessages(actionId: string, status: 'applied' | 'rejected') {
    setMessages((prev) =>
      prev.map((m) =>
        m.actions
          ? {
              ...m,
              actions: m.actions.map((a) =>
                a.id === actionId ? { ...a, status } : a
              ),
            }
          : m
      )
    );
  }

  const confirmMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/agent/actions/${id}/confirm`, { method: 'POST' }),
    onSuccess: (_res, id) => {
      updateActionStatusInMessages(id, 'applied');
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['memories'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Action applied', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to confirm action', 'error');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/agent/actions/${id}/reject`, { method: 'POST' }),
    onSuccess: (_res, id) => {
      updateActionStatusInMessages(id, 'rejected');
      showToast('Action rejected', 'info');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to reject action', 'error');
    },
  });

  const confirmAllMutation = useMutation({
    mutationFn: (actionIds: string[]) =>
      apiFetch('/api/agent/actions/confirm-all', {
        method: 'POST',
        body: JSON.stringify({ action_ids: actionIds }),
      }),
    onSuccess: (_res, actionIds) => {
      for (const id of actionIds) {
        updateActionStatusInMessages(id, 'applied');
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['memories'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast(`Applied ${actionIds.length} actions`, 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to confirm actions', 'error');
    },
  });

  function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chatMutation.isPending) return;

    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', content: trimmed },
    ]);
    setInput('');
    chatMutation.mutate(trimmed);
  }

  useEffect(() => {
    const qPrompt = searchParams.get('prompt');
    if (qPrompt && !initialPromptHandled.current) {
      initialPromptHandled.current = true;
      setSearchParams({}, { replace: true });
      sendMessage(qPrompt);
    }
  }, [searchParams, setSearchParams]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  const actionBusy =
    confirmMutation.isPending ||
    rejectMutation.isPending ||
    confirmAllMutation.isPending;

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-4xl flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-blue to-accent-purple shadow-glow">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-ink sm:text-2xl">
              AI Assistant
            </h1>
            <p className="text-xs text-ink-muted">
              Orchestrator + Planner, Goal, Memory & Analysis agents
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          disabled={chatMutation.isPending}
          onClick={() => sendMessage('Give me my weekly review')}
        >
          <BarChart3 className="h-3.5 w-3.5 text-accent-teal" />
          Weekly review
        </Button>
      </div>

      {/* Chat Messages Area */}
      <Card
        padding="lg"
        className="flex flex-1 flex-col overflow-y-auto border-border-subtle"
      >
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-accent-blue/40 bg-accent-blue/15 text-accent-blue shadow-glow">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-ink">
              Hello, <span className="text-accent-blue">{firstName}!</span> How can I help you today?
            </h2>
            <p className="mt-1 max-w-md text-xs text-ink-muted">
              Ask me to plan your day, break down goals, search your Second Brain, or review your week.
            </p>

            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendMessage(s)}
                  className="rounded-2xl border border-border-subtle bg-surface-elevated px-4 py-3 text-left text-xs leading-relaxed text-ink transition-colors hover:border-accent-blue/45 hover:bg-accent-blue/10 hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const traceOpen = expandedTraces[msg.id] ?? true;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
                      isUser
                        ? 'bg-gradient-to-r from-accent-blue to-accent-purple text-white'
                        : msg.structured_review
                        ? 'border border-accent-teal/30 bg-accent-teal/[0.06] text-ink'
                        : 'border border-border-subtle bg-surface-elevated text-ink'
                    }`}
                  >
                    {msg.structured_review && (
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-teal">
                        <BarChart3 className="h-3.5 w-3.5" />
                        Weekly Review
                      </div>
                    )}

                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {!isUser && msg.trace && msg.trace.length > 0 && (
                      <div className="mt-2.5 border-t border-border-subtle pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTraces((prev) => ({
                              ...prev,
                              [msg.id]: !traceOpen,
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink"
                        >
                          {traceOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                          How I did this
                        </button>
                        {traceOpen && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {msg.trace.map((step, idx) => {
                              const Icon = getTraceIcon(step.node);
                              return (
                                <span
                                  key={`${step.node}-${idx}`}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                    step.status === 'error'
                                      ? 'border-accent-coral/35 bg-accent-coral/15 text-accent-coral'
                                      : 'border-border-subtle bg-surface-elevated text-ink-muted'
                                  }`}
                                >
                                  <Icon className="h-3 w-3 text-accent-teal" />
                                  {step.node}
                                  <span className="font-mono text-ink-muted">
                                    {step.duration_ms}ms
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {!isUser && msg.actions && msg.actions.length > 0 && (
                    <div className="w-full max-w-[92%] sm:max-w-[85%]">
                      <ActionProposalCard
                        actions={msg.actions}
                        isBusy={actionBusy}
                        onConfirm={(id) => confirmMutation.mutate(id)}
                        onReject={(id) => rejectMutation.mutate(id)}
                        onConfirmAll={(ids) => confirmAllMutation.mutate(ids)}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {chatMutation.isPending && (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <span className="h-2 w-2 animate-bounce rounded-full bg-accent-blue" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-accent-purple [animation-delay:0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-accent-teal [animation-delay:0.3s]" />
                <span className="ml-1">Agents collaborating...</span>
              </div>
            )}

            {lastFailedPrompt && !chatMutation.isPending && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-accent-coral/35 bg-accent-coral/10 px-4 py-3 text-xs text-accent-coral">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Could not get a response from the AI service (check if it is running and GEMINI_API_KEY is set).
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => chatMutation.mutate(lastFailedPrompt)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2.5 rounded-2xl border border-border-subtle bg-surface p-2"
      >
        <IconButton
          label="Voice input (visual only)"
          className="h-10 w-10 shrink-0 rounded-xl border-0 bg-transparent text-ink-muted"
        >
          <Mic className="h-4 w-4" />
        </IconButton>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask LifeOS to plan, break down goals, search notes, or review your week..."
          aria-label="Message AI Assistant"
          className="h-10 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
        />

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!input.trim() || chatMutation.isPending}
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
