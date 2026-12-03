import { ArrowUp, Mic, Sparkles } from 'lucide-react';
import { Card, IconButton } from '../ui';

interface ChatPromptCardProps {
  suggestions: string[];
}

export function ChatPromptCard({ suggestions }: ChatPromptCardProps) {
  return (
    <Card padding="md" className="border-white/[0.08]">
      <div className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-canvas/70 px-3.5 py-2 focus-within:border-accent-blue/50 focus-within:ring-2 focus-within:ring-accent-blue/20">
        <Sparkles className="h-4 w-4 shrink-0 text-accent-purple" />
        <input
          type="text"
          placeholder="Ask LifeOS anything..."
          aria-label="Ask LifeOS anything"
          className="h-8 w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        <div className="flex items-center gap-1.5">
          <IconButton label="Voice input" className="h-8 w-8 rounded-lg border-0 bg-transparent">
            <Mic className="h-4 w-4" />
          </IconButton>
          <button
            type="button"
            aria-label="Send prompt"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-accent-blue to-accent-purple text-white shadow-glow transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-accent-blue/50"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {suggestions.map((chip) => (
          <button
            key={chip}
            type="button"
            className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-accent-blue/40 hover:bg-accent-blue/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-accent-blue/40"
          >
            {chip}
          </button>
        ))}
      </div>
    </Card>
  );
}

