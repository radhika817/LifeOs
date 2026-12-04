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
}[] = [
  { id: 'c1', label: 'Smart Search', icon: 'search' },
  { id: 'c2', label: 'Generate Image', icon: 'image' },
  { id: 'c3', label: 'Brainstorm', icon: 'sparkles' },
  { id: 'c4', label: 'More', icon: 'more' },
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

      {/* Ear Pods */}
      <rect x="26" y="58" width="14" height="32" rx="7" fill="#64748B" />
      <rect x="29" y="64" width="6" height="20" rx="3" fill="#3B82F6" />
      <rect x="140" y="58" width="14" height="32" rx="7" fill="#64748B" />
      <rect x="145" y="64" width="6" height="20" rx="3" fill="#3B82F6" />

      {/* Head / Helmet */}
      <rect x="36" y="24" width="108" height="86" rx="40" fill="url(#helmetGrad)" />

      {/* Dark Visor */}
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

      {/* Glowing Blue Eyes */}
      <circle cx="72" cy="65" r="13" fill="url(#eyeGlow)" opacity="0.7" />
      <circle cx="72" cy="65" r="7.5" fill="#60A5FA" />
      <circle cx="70" cy="63" r="2.5" fill="#E0F2FE" />

      <circle cx="108" cy="65" r="13" fill="url(#eyeGlow)" opacity="0.7" />
      <circle cx="108" cy="65" r="7.5" fill="#60A5FA" />
      <circle cx="106" cy="63" r="2.5" fill="#E0F2FE" />

      {/* Small Smile */}
      <path
        d="M82 79C85.5 83.5 94.5 83.5 98 79"
        stroke="#60A5FA"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Neck */}
      <rect x="78" y="108" width="24" height="10" rx="4" fill="#334155" />

      {/* Torso / Shoulders */}
      <path
        d="M48 145C48 126 64 116 90 116C116 116 132 126 132 145V166C132 170 128 174 124 174H56C52 174 48 170 48 166V145Z"
        fill="url(#bodyGrad)"
      />

      {/* Blue Chest Emblem */}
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
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <Card
      padding="lg"
      className="relative overflow-hidden border-white/[0.08] bg-gradient-to-b from-surface via-surface to-[#081022]"
    >
      {/* Ambient background glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-blue/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Greeting */}
      <div className="relative z-10">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Hello, <span className="text-accent-blue">{firstName}!</span> 👋
        </h1>
        <p className="mt-1 font-display text-lg font-medium text-slate-200 sm:text-xl">
          How can I help you today?
        </p>
      </div>

      {/* Mascot + Floating Suggestion Bubbles */}
      <div className="relative z-10 my-6 flex min-h-[250px] flex-col items-center justify-center gap-4 sm:my-4 sm:min-h-[270px]">
        {/* Soft glowing blue ring */}
        <div className="relative flex h-52 w-52 items-center justify-center rounded-full border border-accent-blue/35 bg-gradient-to-b from-accent-blue/[0.12] to-transparent shadow-[0_0_50px_-6px_rgba(59,130,246,0.45)] sm:h-56 sm:w-56">
          <RobotMascotSvg />
        </div>

        {/* Floating bubbles on sm+, 2x2 grid on mobile */}
        <div className="grid w-full grid-cols-1 gap-2 sm:pointer-events-none sm:absolute sm:inset-0 sm:block">
          {HERO_SUGGESTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`pointer-events-auto rounded-2xl border border-white/[0.09] bg-[#101B33]/90 px-3.5 py-2.5 text-left text-xs leading-snug text-slate-200 shadow-card backdrop-blur-md transition-all hover:border-accent-blue/45 hover:bg-[#152342] hover:text-white sm:absolute sm:max-w-[185px] ${
                bubblePositionClasses[item.position]
              }`}
            >
              {item.text}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Input */}
      <div className="relative z-10 flex items-center gap-2.5">
        <IconButton
          label="Voice input"
          className="h-11 w-11 shrink-0 rounded-full border-white/[0.08] bg-white/[0.04]"
        >
          <Mic className="h-4 w-4 text-slate-300" />
        </IconButton>

        <div className="flex flex-1 items-center gap-2 rounded-full border border-white/[0.1] bg-canvas/75 px-4 py-1.5 focus-within:border-accent-blue/50 focus-within:ring-2 focus-within:ring-accent-blue/20">
          <input
            type="text"
            placeholder="Type your message here..."
            aria-label="Ask LifeOS anything"
            className="h-8 w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
        </div>

        <button
          type="button"
          aria-label="Send message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-blue text-white shadow-[0_0_20px_rgba(59,130,246,0.55)] transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-accent-blue/50"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>

      {/* Action Chips */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2">
        {HERO_ACTION_CHIPS.map((chip) => {
          const Icon = chipIconMap[chip.icon];
          return (
            <button
              key={chip.id}
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-accent-blue/40 hover:bg-accent-blue/10 hover:text-white"
            >
              <Icon className="h-3.5 w-3.5 text-slate-400" />
              {chip.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

