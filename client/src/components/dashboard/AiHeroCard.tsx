import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Image, Mic, MoreHorizontal, Search, Send, Sparkles } from 'lucide-react';
import { Card, IconButton } from '../ui';
import { useAuth } from '../../context/AuthContext';

const HERO_SUGGESTIONS: {
  id: string;
  text: string;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}[] = [
  { id: 'hs1', text: 'Create a content plan for this month', position: 'top-left' },
  { id: 'hs2', text: "What's the weather like tomorrow?", position: 'top-right' },
  { id: 'hs3', text: 'Summarize this PDF document', position: 'bottom-left' },
  { id: 'hs4', text: 'Help me write an email to my team', position: 'bottom-right' },
];

const HERO_ACTION_CHIPS: {
  id: string;
  label: string;
  icon: 'search' | 'image' | 'sparkles' | 'more';
  disabled?: boolean;
  prompt?: string;
}[] = [
  { id: 'c1', label: 'Smart Search', icon: 'search', prompt: 'Search my Second Brain for recent notes' },
  { id: 'c2', label: 'Generate Image', icon: 'image', disabled: true },
  { id: 'c3', label: 'Brainstorm', icon: 'sparkles', prompt: 'Help me brainstorm ideas for my active goals' },
  { id: 'c4', label: 'More', icon: 'more', prompt: 'Give me my weekly review' },
];

const chipIconMap = {
  search: Search,
  image: Image,
  sparkles: Sparkles,
  more: MoreHorizontal,
};

function RobotMascotSvg() {
  return (
    <svg
      viewBox="0 0 180 180"
      className="h-36 w-36 drop-shadow-[0_12px_28px_rgba(59,130,246,0.38)] sm:h-44 sm:w-44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="helmetGrad" x1="40" y1="20" x2="140" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id="visorGrad" x1="55" y1="45" x2="125" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id="bodyGrad" x1="55" y1="115" x2="125" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="60%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <radialGradient id="eyeGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="26" y="58" width="14" height="32" rx="7" fill="#64748B" />
      <rect x="29" y="64" width="6" height="20" rx="3" fill="#3B82F6" />
      <rect x="140" y="58" width="14" height="32" rx="7" fill="#64748B" />
      <rect x="145" y="64" width="6" height="20" rx="3" fill="#3B82F6" />

      <rect x="36" y="24" width="108" height="86" rx="40" fill="url(#helmetGrad)" />
      <rect
        x="48"
        y="40"
        width="84"
        height="56"
        rx="24"
        fill="url(#visorGrad)"
        stroke="#334155"
        strokeWidth="2"
      />

      <circle cx="72" cy="65" r="13" fill="url(#eyeGlow)" opacity="0.7" />
      <circle cx="72" cy="65" r="7.5" fill="#60A5FA" />
      <circle cx="70" cy="63" r="2.5" fill="#E0F2FE" />

      <circle cx="108" cy="65" r="13" fill="url(#eyeGlow)" opacity="0.7" />
      <circle cx="108" cy="65" r="7.5" fill="#60A5FA" />
      <circle cx="106" cy="63" r="2.5" fill="#E0F2FE" />

      <path
        d="M82 79C85.5 83.5 94.5 83.5 98 79"
        stroke="#60A5FA"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <rect x="78" y="108" width="24" height="10" rx="4" fill="#334155" />
      <path
        d="M48 145C48 126 64 116 90 116C116 116 132 126 132 145V166C132 170 128 174 124 174H56C52 174 48 170 48 166V145Z"
        fill="url(#bodyGrad)"
      />
      <circle cx="90" cy="145" r="14" fill="#0F172A" stroke="#3B82F6" strokeWidth="2.5" />
      <circle cx="90" cy="145" r="9" fill="#1D4ED8" opacity="0.55" />
      <path
        d="M90 137L93 143L99 145L93 147L90 153L87 147L81 145L87 143L90 137Z"
        fill="#7DD3FC"
      />
    </svg>
  );
}

const bubblePositionClasses: Record<
  (typeof HERO_SUGGESTIONS)[number]['position'],
  string
> = {
  'top-left': 'sm:left-2 sm:top-6',
  'top-right': 'sm:right-2 sm:top-4',
  'bottom-left': 'sm:left-4 sm:bottom-6',
  'bottom-right': 'sm:right-2 sm:bottom-6',
};

export function AiHeroCard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const firstName = user?.name?.split(' ')[0] ?? 'Jessica';

  function sendToAssistant(text: string) {
    const clean = text.trim();
    if (!clean) return;
    navigate(`/ai-assistant?prompt=${encodeURIComponent(clean)}`);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendToAssistant(prompt);
  }

  return (
    <Card
      padding="lg"
      className="relative overflow-hidden border-border-subtle bg-gradient-to-b from-surface via-surface to-surface-elevated"
    >
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-blue/15 blur-3xl motion-reduce:transition-none"
        aria-hidden="true"
      />

      <div className="relative z-10">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Hello, <span className="text-accent-blue">{firstName}!</span> 👋
        </h1>
        <p className="mt-1 font-display text-lg font-medium text-ink-muted sm:text-xl">
          How can I help you today?
        </p>
      </div>

      <div className="relative z-10 my-6 flex min-h-[250px] flex-col items-center justify-center gap-4 sm:my-4 sm:min-h-[270px]">
        <div className="relative flex h-52 w-52 items-center justify-center rounded-full border border-accent-blue/35 bg-gradient-to-b from-accent-blue/[0.12] to-transparent shadow-glow sm:h-56 sm:w-56">
          <RobotMascotSvg />
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:pointer-events-none sm:absolute sm:inset-0 sm:block">
          {HERO_SUGGESTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => sendToAssistant(item.text)}
              className={`pointer-events-auto rounded-2xl border border-border-subtle bg-surface/95 px-3.5 py-2.5 text-left text-xs leading-snug text-ink shadow-card backdrop-blur-md transition-all hover:border-accent-blue/45 hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-accent-blue/50 sm:absolute sm:max-w-[185px] ${
                bubblePositionClasses[item.position]
              }`}
            >
              {item.text}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="relative z-10 flex items-center gap-2.5">
        <IconButton
          label="Voice input (visual only)"
          className="h-11 w-11 shrink-0 rounded-full"
        >
          <Mic className="h-4 w-4 text-ink-muted" />
        </IconButton>

        <div className="flex flex-1 items-center gap-2 rounded-full border border-border-subtle bg-surface-elevated px-4 py-1.5 focus-within:border-accent-blue/50 focus-within:ring-2 focus-within:ring-accent-blue/20">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Type your message here..."
            aria-label="Ask LifeOS anything"
            className="h-8 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
        </div>

        <button
          type="submit"
          aria-label="Send message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-blue text-white shadow-glow transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-accent-blue/50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2">
        {HERO_ACTION_CHIPS.map((chip) => {
          const Icon = chipIconMap[chip.icon];
          if (chip.disabled) {
            return (
              <div key={chip.id} className="group relative inline-block">
                <button
                  type="button"
                  disabled
                  title="Coming soon"
                  aria-label={`${chip.label} (Coming soon)`}
                  className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated/60 px-3 py-1.5 text-xs font-medium text-ink-muted"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {chip.label}
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-[10px] text-ink shadow-card group-hover:block"
                >
                  Coming soon
                </span>
              </div>
            );
          }

          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => chip.prompt && sendToAssistant(chip.prompt)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-accent-blue/40 hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent-blue/40"
            >
              <Icon className="h-3.5 w-3.5" />
              {chip.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
