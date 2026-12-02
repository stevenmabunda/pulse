import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Bookmark,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock3,
  Cpu,
  Flame,
  Globe2,
  Landmark,
  Leaf,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Newspaper,
  Plus,
  Search,
  Settings,
  Sparkles,
  Terminal,
  TrendingUp,
  Trophy,
  User as UserIcon,
  Users,
  Vote as VoteIcon,
  X,
  Zap,
} from 'lucide-react';
import { Market, MarketCategory, UserProfile } from '../../types';
import { cn } from '../../lib/utils';

type CategoryFilter = MarketCategory | 'All';

const CATEGORY_ICON: Record<string, React.ReactNode> = {
  All: <Globe2 size={14} />,
  Politics: <Landmark size={14} />,
  News: <Newspaper size={14} />,
  Business: <Briefcase size={14} />,
  Sports: <Trophy size={14} />,
  Entertainment: <Clapperboard size={14} />,
  Culture: <Sparkles size={14} />,
  Society: <Users size={14} />,
  Internet: <Globe2 size={14} />,
  Opinion: <MessageSquare size={14} />,
  Technology: <Cpu size={14} />,
  Lifestyle: <Leaf size={14} />,
  Environment: <Leaf size={14} />,
  Trending: <Flame size={14} />,
};

const CATEGORY_TONE: Record<string, string> = {
  Politics: 'text-indigo-300 bg-indigo-400/10 border-indigo-400/20',
  News: 'text-sky-300 bg-sky-400/10 border-sky-400/20',
  Business: 'text-amber-300 bg-amber-400/10 border-amber-400/20',
  Sports: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20',
  Entertainment: 'text-pink-300 bg-pink-400/10 border-pink-400/20',
  Culture: 'text-fuchsia-300 bg-fuchsia-400/10 border-fuchsia-400/20',
  Society: 'text-orange-300 bg-orange-400/10 border-orange-400/20',
  Internet: 'text-cyan-300 bg-cyan-400/10 border-cyan-400/20',
  Opinion: 'text-violet-300 bg-violet-400/10 border-violet-400/20',
  Technology: 'text-blue-300 bg-blue-400/10 border-blue-400/20',
  Lifestyle: 'text-lime-300 bg-lime-400/10 border-lime-400/20',
  Environment: 'text-green-300 bg-green-400/10 border-green-400/20',
  Trending: 'text-orange-300 bg-orange-400/10 border-orange-400/20',
};

const CATEGORIES: CategoryFilter[] = [
  'All',
  'Politics',
  'Sports',
  'Business',
  'Technology',
  'Entertainment',
  'Culture',
  'Society',
  'Environment',
  'Lifestyle',
  'Internet',
  'News',
  'Opinion',
];

export interface PulseHomeProps {
  markets: Market[];
  user: User | null;
  profile: UserProfile | null;
  activeCategory: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenTopic: (market: Market) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onOpenCreate: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onOpenPortfolio: () => void;
  isAdmin: boolean;
  authEmail: string;
  authPassword: string;
  authError: string | null;
  authLoading: boolean;
  isRegistering: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onAuthSubmit: () => void;
  onToggleRegister: () => void;
  onResetPassword: () => void;
}

function voteTotal(market: Market): number {
  if (typeof market.votesCount === 'number' && market.votesCount > 0) return market.votesCount;
  return (market.outcomes || []).reduce((sum, outcome) => sum + (outcome.voteCount || 0), 0);
}

function outcomePercent(market: Market, index: number): number {
  const outcome = market.outcomes?.[index];
  if (!outcome) return 0;
  if (typeof outcome.sentimentPercentage === 'number') return Math.round(outcome.sentimentPercentage);
  const total = voteTotal(market);
  if (!total) return 0;
  return Math.round(((outcome.voteCount || 0) / total) * 100);
}

function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${value}`;
}

function timeLeft(endTime?: string) {
  if (!endTime) return null;
  const diff = new Date(endTime).getTime() - Date.now();
  if (Number.isNaN(diff)) return null;
  if (diff <= 0) return { ended: true, label: 'Ended', short: '0d 0h' };
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return {
    ended: false,
    label: days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes}m`,
    short:
      days > 0
        ? `${String(days).padStart(2, '0')}d ${String(hours).padStart(2, '0')}h`
        : `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
  };
}

function topicImage(market: Market): string | undefined {
  return market.imageUrl || market.imageUrls?.[0];
}

function initials(name?: string | null): string {
  if (!name) return 'P';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */

const CategoryBadge = ({ category }: { category: string }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-semibold tracking-wide',
      CATEGORY_TONE[category] || 'text-white/60 bg-white/5 border-white/10'
    )}
  >
    {CATEGORY_ICON[category] || <Globe2 size={12} />}
    {category}
  </span>
);

const TimeChip = ({ endTime, subtle = false }: { endTime?: string; subtle?: boolean }) => {
  const time = timeLeft(endTime);
  if (!time) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold',
        subtle
          ? 'border-white/10 bg-black/45 text-white/70 backdrop-blur'
          : time.ended
            ? 'border-white/10 text-white/40'
            : 'border-amber/20 bg-amber/5 text-amber'
      )}
    >
      <Clock3 size={11} />
      {time.label}
    </span>
  );
};

const OutcomeSplit = ({ market, compact = false }: { market: Market; compact?: boolean }) => {
  const yes = market.outcomes?.[0];
  const no = market.outcomes?.[1];
  if (!yes || !no) return null;
  const yesPercent = outcomePercent(market, 0);
  const noPercent = outcomePercent(market, 1);

  return (
    <div className={cn('grid grid-cols-2 gap-2', compact && 'gap-1.5')}>
      <div className="rounded-lg border border-mint/20 bg-mint/[0.07] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-mint/80">
            {yes.label}
          </span>
          <span className="font-mono text-xs font-bold text-mint">{yesPercent}%</span>
        </div>
        {!compact && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-mint/15">
            <div className="h-full rounded-full bg-mint" style={{ width: `${yesPercent}%` }} />
          </div>
        )}
      </div>
      <div className="rounded-lg border border-blush/20 bg-blush/[0.07] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-blush/80">
            {no.label}
          </span>
          <span className="font-mono text-xs font-bold text-blush">{noPercent}%</span>
        </div>
        {!compact && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-blush/15">
            <div className="h-full rounded-full bg-blush" style={{ width: `${noPercent}%` }} />
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Sign-in modal                                                      */
/* ------------------------------------------------------------------ */

const SignInModal = ({
  onClose,
  props,
}: {
  onClose: () => void;
  props: PulseHomeProps;
}) => (
  <div
    className="fixed inset-0 z-[200] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-6"
    onClick={onClose}
  >
    <div
      className="w-full max-w-md rounded-t-3xl border border-white/10 bg-ink-850 p-6 shadow-2xl sm:rounded-3xl sm:p-7"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="mb-6 flex items-start justify-between">
        <div>
          <div className="font-display text-xl font-bold tracking-tight">Join the conversation</div>
          <p className="mt-1 text-xs text-white/45">Vote on live pulses and see how Mzansi really feels.</p>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-2 text-white/40 transition hover:bg-white/5 hover:text-white"
          aria-label="Close sign in"
        >
          <X size={18} />
        </button>
      </div>

      <button
        onClick={props.onSignInGoogle}
        className="flex w-full items-center justify-center gap-3 rounded-xl bg-white py-3.5 text-sm font-semibold text-black transition hover:bg-white/90"
      >
        <img
          src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
          className="h-4 w-4"
          alt=""
        />
        Continue with Google
      </button>

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-white/10" />
        </div>
        <div className="relative flex justify-center text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30">
          <span className="bg-ink-850 px-3">or use email</span>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" size={15} />
          <input
            type="email"
            value={props.authEmail}
            onChange={(event) => props.onEmailChange(event.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-white/10 bg-black/30 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-accent-soft/60"
          />
        </div>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" size={15} />
          <input
            type="password"
            value={props.authPassword}
            onChange={(event) => props.onPasswordChange(event.target.value)}
            placeholder="Password"
            className="w-full rounded-xl border border-white/10 bg-black/30 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-accent-soft/60"
          />
        </div>

        {props.authError && (
          <div className="rounded-lg border border-blush/20 bg-blush/10 px-3 py-2 text-xs text-blush">
            {props.authError}
          </div>
        )}

        <button
          onClick={props.onAuthSubmit}
          disabled={props.authLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-semibold text-white transition hover:bg-accent-soft disabled:opacity-60"
        >
          {props.authLoading ? 'Signing in…' : props.isRegistering ? 'Create account' : 'Sign in'}
          {!props.authLoading && <ArrowRight size={15} />}
        </button>

        <div className="flex items-center justify-between pt-1 text-[11px] text-white/40">
          <button onClick={props.onToggleRegister} className="transition hover:text-white">
            {props.isRegistering ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
          {!props.isRegistering && (
            <button onClick={props.onResetPassword} className="transition hover:text-white">
              Forgot password?
            </button>
          )}
        </div>
      </div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Topic preview for signed-out readers                               */
/* ------------------------------------------------------------------ */

const TopicPreview = ({
  market,
  onClose,
  onSignIn,
}: {
  market: Market;
  onClose: () => void;
  onSignIn: () => void;
}) => (
  <div
    className="fixed inset-0 z-[190] flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-6"
    onClick={onClose}
  >
    <div
      className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-ink-900 sm:rounded-3xl"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="relative h-48 w-full overflow-hidden sm:h-60">
        {topicImage(market) ? (
          <img src={topicImage(market)} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-accent/40 via-ink-750 to-ink-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/40 to-transparent" />
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-black/50 p-2 text-white/70 backdrop-blur transition hover:text-white"
          aria-label="Close preview"
        >
          <X size={18} />
        </button>
        <div className="absolute bottom-4 left-5">
          <CategoryBadge category={market.category} />
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold leading-tight tracking-tight sm:text-2xl">{market.title}</h2>
        {market.description && (
          <p className="text-sm leading-relaxed text-white/55">{market.description}</p>
        )}
        <OutcomeSplit market={market} />
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/40">
          <span className="inline-flex items-center gap-1.5">
            <VoteIcon size={12} /> {formatCompact(voteTotal(market))} votes
          </span>
          <TimeChip endTime={market.endTime} subtle />
        </div>
        <button
          onClick={onSignIn}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-semibold text-white transition hover:bg-accent-soft"
        >
          Sign in to vote <ArrowRight size={15} />
        </button>
        <p className="text-center text-[11px] text-white/30">
          Reading is free. Voting, commenting and following need an account.
        </p>
      </div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Main homepage                                                      */
/* ------------------------------------------------------------------ */

export function PulseHome(props: PulseHomeProps) {
  const {
    markets,
    user,
    profile,
    activeCategory,
    onCategoryChange,
    searchQuery,
    onSearchChange,
    onOpenTopic,
    onSignInGoogle,
    onSignOut,
    onOpenCreate,
    onOpenProfile,
    onOpenAdmin,
    onOpenPortfolio,
    isAdmin,
  } = props;

  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [filter, setFilter] = useState<'Quick' | 'Trending'>('Quick');
  const [showAuth, setShowAuth] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [previewMarket, setPreviewMarket] = useState<Market | null>(null);
  const [now, setNow] = useState(Date.now());
  const feedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (user) {
      setShowAuth(false);
      setPreviewMarket(null);
    } else {
      setShowAccount(false);
      setShowNotifications(false);
    }
  }, [user]);

  const search = searchQuery.trim().toLowerCase();

  const visible = useMemo(() => {
    let list = markets.filter((market) => market && market.outcomes?.length);
    if (search) {
      list = list.filter(
        (market) =>
          market.title.toLowerCase().includes(search) ||
          market.category.toLowerCase().includes(search)
      );
    }
    return list;
  }, [markets, search]);

  const spotlight = useMemo(() => {
    const ranked = [...visible]
      .filter((market) => market.status === 'Open')
      .sort((a, b) => voteTotal(b) - voteTotal(a));
    const withArt = ranked.filter((market) => topicImage(market));
    return (withArt.length >= 3 ? withArt : ranked).slice(0, 6);
  }, [visible]);

  const closingSoon = useMemo(() => {
    const timed = visible
      .filter((market) => market.status === 'Open' && market.endTime)
      .map((market) => ({ market, time: new Date(market.endTime).getTime() }))
      .filter((entry) => !Number.isNaN(entry.time) && entry.time > now)
      .sort((a, b) => a.time - b.time)
      .map((entry) => entry.market);
    if (timed.length) return timed.slice(0, 5);
    return [...visible].sort((a, b) => voteTotal(b) - voteTotal(a)).slice(0, 5);
  }, [visible, now]);

  const feed = useMemo(() => {
    return [...visible]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 9);
  }, [visible]);

  const activeSpotlight = spotlight[spotlightIndex % Math.max(spotlight.length, 1)];

  useEffect(() => {
    if (spotlight.length <= 1) return;
    const timer = setInterval(() => {
      setSpotlightIndex((index) => (index + 1) % spotlight.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [spotlight.length]);

  useEffect(() => {
    if (spotlightIndex >= spotlight.length) setSpotlightIndex(0);
  }, [spotlight.length, spotlightIndex]);

  const totals = useMemo(() => {
    const votes = markets.reduce((sum, market) => sum + voteTotal(market), 0);
    const open = markets.filter((market) => market.status === 'Open').length;
    const nextDay = Date.now() + 86_400_000;
    const resolving = markets.filter((market) => {
      const end = new Date(market.endTime).getTime();
      return market.status === 'Open' && end > Date.now() && end <= nextDay;
    }).length;
    return { votes, open, resolving };
  }, [markets]);

  const openTopic = (market: Market) => {
    if (user) {
      onOpenTopic(market);
      return;
    }
    setPreviewMarket(market);
  };

  const goSignIn = () => {
    setShowAuth(true);
    setShowAccount(false);
    setShowMore(false);
  };

  const navPills = [
    { id: 'markets', label: 'Markets', icon: <BarChart3 size={15} />, active: filter === 'Quick', onClick: () => onCategoryChange('All') },
    { id: 'trending', label: 'Trending', icon: <Flame size={15} />, active: filter === 'Trending', onClick: () => setFilter('Trending') },
    { id: 'mypulse', label: 'My Pulse', icon: <Briefcase size={15} />, active: false, onClick: () => (user ? onOpenPortfolio() : goSignIn()) },
  ];

  return (
    <div className="min-h-full bg-ink-950 pb-10 text-white">
      <h1 className="sr-only">Pulse — live sentiment markets and public opinion from South Africa</h1>
      {/* ------------------------------------------------------------ */}
      {/* Top bar                                                       */}
      {/* ------------------------------------------------------------ */}
      <header className="sticky top-0 z-40 border-b border-line/80 bg-ink-950/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
          <button
            onClick={() => {
              onCategoryChange('All');
              setFilter('Quick');
              onSearchChange('');
            }}
            className="flex shrink-0 items-center gap-1.5"
            aria-label="Pulse home"
          >
            <span className="font-display text-[23px] font-bold tracking-tight text-white">
              Pulse
              <span className="ml-0.5 inline-block h-1.5 w-1.5 translate-y-[-6px] rounded-full bg-gradient-to-r from-accent to-accent-soft" />
            </span>
          </button>

          <div className="relative hidden min-w-0 flex-1 md:block md:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" size={16} />
            <input
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search markets & users"
              className="h-10 w-full rounded-xl border border-white/5 bg-ink-800/80 pl-10 pr-4 text-sm text-white/85 outline-none transition placeholder:text-white/30 focus:border-accent-soft/40"
            />
          </div>

          <nav className="ml-auto hidden items-center gap-1 lg:flex">
            {navPills.map((pill) => (
              <button
                key={pill.id}
                onClick={pill.onClick}
                className={cn(
                  'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
                  pill.active
                    ? 'bg-accent text-white shadow-[0_8px_24px_-12px_rgba(108,92,231,0.9)]'
                    : 'text-white/50 hover:bg-white/5 hover:text-white'
                )}
              >
                {pill.icon}
                {pill.label}
              </button>
            ))}
            <div className="relative">
              <button
                onClick={() => setShowMore((open) => !open)}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white/50 transition hover:bg-white/5 hover:text-white"
              >
                More
                <ChevronDown size={14} className={cn('transition', showMore && 'rotate-180')} />
              </button>
              {showMore && (
                <>
                  <button className="fixed inset-0 z-10 cursor-default" onClick={() => setShowMore(false)} aria-label="Close menu" />
                  <div className="absolute right-0 top-full z-20 mt-2 w-52 overflow-hidden rounded-xl border border-white/10 bg-ink-800 p-1.5 shadow-2xl">
                    <button
                      onClick={() => {
                        setShowMore(false);
                        user ? onOpenCreate() : goSignIn();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
                    >
                      <Plus size={15} /> Start a pulse
                    </button>
                    {user && (
                      <button
                        onClick={() => {
                          setShowMore(false);
                          onOpenProfile();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
                      >
                        <UserIcon size={15} /> Edit profile
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setShowMore(false);
                          onOpenAdmin();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
                      >
                        <Terminal size={15} /> Command Center
                      </button>
                    )}
                    {user && (
                      <button
                        onClick={() => {
                          setShowMore(false);
                          onSignOut();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
                      >
                        <LogOut size={15} /> Sign out
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:ml-2">
            <div className="hidden items-center gap-2 rounded-xl border border-accent/25 bg-accent/10 px-3 py-2 sm:flex">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                P
              </span>
              <span className="font-mono text-xs font-semibold text-white/90">{formatCompact(totals.votes)}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/35">votes</span>
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications((open) => !open);
                  setShowAccount(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/5 hover:text-white"
                aria-label="Ending soon"
              >
                <Bell size={17} />
                {closingSoon.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-blush ring-2 ring-ink-950" />
                )}
              </button>
              {showNotifications && (
                <>
                  <button className="fixed inset-0 z-10 cursor-default" onClick={() => setShowNotifications(false)} aria-label="Close notifications" />
                  <div className="absolute right-0 top-full z-20 mt-2 w-72 overflow-hidden rounded-xl border border-white/10 bg-ink-800 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
                      <span className="text-xs font-semibold uppercase tracking-wider text-white/50">Ending soon</span>
                      <span className="rounded-md bg-blush/15 px-1.5 py-0.5 font-mono text-[10px] text-blush">{closingSoon.length}</span>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {closingSoon.length === 0 && (
                        <p className="px-4 py-6 text-center text-xs text-white/35">Nothing closing right now.</p>
                      )}
                      {closingSoon.map((market) => (
                        <button
                          key={market.id}
                          onClick={() => {
                            setShowNotifications(false);
                            openTopic(market);
                          }}
                          className="block w-full border-b border-white/5 px-4 py-3 text-left transition last:border-0 hover:bg-white/5"
                        >
                          <p className="line-clamp-2 text-xs font-medium text-white/80">{market.title}</p>
                          <div className="mt-1.5">
                            <TimeChip endTime={market.endTime} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {user ? (
              <div className="relative">
                <button
                  onClick={() => {
                    setShowAccount((open) => !open);
                    setShowNotifications(false);
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 p-1 pr-1.5 transition hover:bg-white/10"
                >
                  <span className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-accent text-[10px] font-bold">
                    {profile?.avatarUrl || user.photoURL ? (
                      <img
                        src={profile?.avatarUrl || user.photoURL || ''}
                        alt=""
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      initials(profile?.username || user.displayName)
                    )}
                  </span>
                  <ChevronDown size={13} className="text-white/40" />
                </button>
                {showAccount && (
                  <>
                    <button className="fixed inset-0 z-10 cursor-default" onClick={() => setShowAccount(false)} aria-label="Close account menu" />
                    <div className="absolute right-0 top-full z-20 mt-2 w-56 overflow-hidden rounded-xl border border-white/10 bg-ink-800 shadow-2xl">
                      <div className="border-b border-white/5 px-4 py-3">
                        <p className="truncate text-sm font-semibold">{profile?.username || user.displayName || 'Pulse member'}</p>
                        <p className="truncate text-[11px] text-white/35">{user.email}</p>
                      </div>
                      <div className="p-1.5">
                        <button onClick={() => { setShowAccount(false); onOpenPortfolio(); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white">
                          <Briefcase size={15} /> My Pulse
                        </button>
                        <button onClick={() => { setShowAccount(false); onOpenProfile(); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white">
                          <Settings size={15} /> Edit profile
                        </button>
                        {isAdmin && (
                          <button onClick={() => { setShowAccount(false); onOpenAdmin(); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white">
                            <Terminal size={15} /> Command Center
                          </button>
                        )}
                        <button onClick={() => { setShowAccount(false); onSignOut(); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-white">
                          <LogOut size={15} /> Sign out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                onClick={goSignIn}
                className="rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-white/90 sm:px-4"
              >
                Sign in
              </button>
            )}
          </div>
        </div>

        {/* Mobile search */}
        <div className="px-4 pb-3 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={15} />
            <input
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search markets"
              className="h-9 w-full rounded-lg border border-white/5 bg-ink-800 pl-9 pr-3 text-sm outline-none placeholder:text-white/30 focus:border-accent-soft/40"
            />
          </div>
        </div>
      </header>

      {/* ------------------------------------------------------------ */}
      {/* Category rail                                                 */}
      {/* ------------------------------------------------------------ */}
      <div className="border-b border-line/70 bg-ink-900/60">
        <div className="mx-auto max-w-[1500px]">
          <div className="scrollbar-none flex items-center gap-2 overflow-x-auto px-4 py-3 sm:px-6">
            <button
              onClick={() => {
                setFilter('Quick');
                onCategoryChange('All');
              }}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition',
                filter === 'Quick' && activeCategory === 'All'
                  ? 'bg-gradient-to-r from-accent to-accent-soft text-white shadow-[0_10px_30px_-12px_rgba(108,92,231,0.9)]'
                  : 'border border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:text-white'
              )}
            >
              <Zap size={14} />
              Quick mode
            </button>
            <button
              onClick={() => setFilter('Trending')}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition',
                filter === 'Trending'
                  ? 'border-accent/40 bg-accent/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:text-white'
              )}
            >
              <Flame size={14} />
              Trending
            </button>

            {CATEGORIES.filter((category) => category !== 'All').map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  onClick={() => {
                    setFilter('Quick');
                    onCategoryChange(category);
                  }}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition',
                    active
                      ? 'border-accent/40 bg-accent/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:text-white'
                  )}
                >
                  {CATEGORY_ICON[category]}
                  {category}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1500px] px-4 pt-5 sm:px-6">
        {/* ---------------------------------------------------------- */}
        {/* Spotlight + closing soon                                   */}
        {/* ---------------------------------------------------------- */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
          <section className="relative">
            {activeSpotlight ? (
              <article className="group relative flex h-[560px] flex-col justify-end overflow-hidden rounded-3xl border border-white/10 bg-ink-800 sm:h-[600px]">
                {topicImage(activeSpotlight) ? (
                  <img
                    src={topicImage(activeSpotlight)}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.02]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_20%_0%,rgba(108,92,231,0.55),transparent_60%),radial-gradient(90%_80%_at_90%_20%,rgba(251,92,116,0.28),transparent_55%)] bg-ink-800" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/10" />

                <div className="absolute left-5 top-5 flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/85 backdrop-blur">
                    <Flame size={12} className="text-blush" />
                    Spotlight
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11px] font-medium text-white/60 backdrop-blur">
                    {activeCategory === 'All' ? 'Live now' : activeCategory}
                  </span>
                </div>

                <button
                  className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white/60 backdrop-blur transition hover:text-white"
                  aria-label="Bookmark"
                >
                  <Bookmark size={15} />
                </button>

                <button
                  onClick={() =>
                    setSpotlightIndex((index) => (index - 1 + spotlight.length) % spotlight.length)
                  }
                  className="absolute left-4 top-[42%] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white/60 backdrop-blur transition hover:text-white sm:flex"
                  aria-label="Previous spotlight"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  onClick={() => setSpotlightIndex((index) => (index + 1) % spotlight.length)}
                  className="absolute right-4 top-[42%] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white/60 backdrop-blur transition hover:text-white sm:flex"
                  aria-label="Next spotlight"
                >
                  <ChevronRight size={18} />
                </button>

                <div className="relative z-10 p-5 sm:p-7">
                  <button onClick={() => openTopic(activeSpotlight)} className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/80 backdrop-blur">
                    {activeSpotlight.outcomes.length} outcomes
                  </button>

                  <h2 className="mb-5 max-w-3xl font-display text-[28px] font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                    {activeSpotlight.title}
                  </h2>

                  <div className="mb-5 flex flex-wrap items-center gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-mint" />
                      <span className="min-w-0 max-w-[240px] truncate text-sm font-medium text-white/85">
                        {activeSpotlight.outcomes[0]?.label}
                      </span>
                      <div className="h-1.5 min-w-[90px] flex-1 overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-accent to-accent-soft"
                          style={{ width: `${outcomePercent(activeSpotlight, 0)}%` }}
                        />
                      </div>
                      <span className="font-mono text-sm font-bold text-white">
                        {outcomePercent(activeSpotlight, 0)}%
                      </span>
                      <button
                        onClick={() => openTopic(activeSpotlight)}
                        className="shrink-0 rounded-lg border border-accent-soft/40 bg-accent/25 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-accent sm:px-3 sm:text-xs"
                      >
                        Vote<span className="hidden sm:inline"> {activeSpotlight.outcomes[0]?.label}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-white/45">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-blush" />
                        {activeSpotlight.category}
                      </span>
                      <span className="text-white/20">·</span>
                      <span>{formatCompact(voteTotal(activeSpotlight))} votes</span>
                      <span className="text-white/20">·</span>
                      <span>{formatCompact(voteTotal(activeSpotlight))} respondents</span>
                    </div>
                    <TimeChip endTime={activeSpotlight.endTime} subtle />
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="rounded-md border border-white/10 bg-black/35 px-2 py-1 font-mono text-[10px] text-white/55">
                      {spotlightIndex + 1} / {Math.max(spotlight.length, 1)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {spotlight.map((market, index) => (
                        <button
                          key={market.id}
                          onClick={() => setSpotlightIndex(index)}
                          aria-label={`Spotlight ${index + 1}`}
                          className={cn(
                            'h-1.5 rounded-full transition-all',
                            index === spotlightIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/25 hover:bg-white/40'
                          )}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            ) : (
              <div className="flex h-[420px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-ink-850 px-6 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent-soft">
                  <TrendingUp size={22} />
                </div>
                <h2 className="font-display text-xl font-semibold">No live pulses yet</h2>
                <p className="mt-1.5 max-w-sm text-sm text-white/40">
                  Be the first to start a national conversation.
                </p>
                <button
                  onClick={() => (user ? onOpenCreate() : goSignIn())}
                  className="mt-5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:bg-accent-soft"
                >
                  Start a pulse
                </button>
              </div>
            )}
          </section>

          <aside className="flex flex-col rounded-3xl border border-white/10 bg-ink-900">
            <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blush" />
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white/85">Closing soon</h2>
                <span className="rounded-md bg-blush/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blush">
                  {closingSoon.length}
                </span>
              </div>
              <button
                onClick={() => feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/35 transition hover:text-white"
              >
                View all <ArrowRight size={12} />
              </button>
            </div>

            <div className="flex-1">
              {closingSoon.length === 0 && (
                <p className="px-5 py-10 text-center text-sm text-white/35">Nothing closing soon.</p>
              )}
              {closingSoon.map((market) => (
                <button
                  key={market.id}
                  onClick={() => openTopic(market)}
                  className="block w-full border-b border-white/5 px-4 py-4 text-left transition last:border-0 hover:bg-white/[0.03]"
                >
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/5 text-[10px] font-bold text-white/60">
                      {topicImage(market) ? (
                        <img src={topicImage(market)} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        CATEGORY_ICON[market.category] || <Globe2 size={14} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 flex-1 pr-2 text-[13px] font-medium leading-snug text-white/85">
                          {market.title}
                        </p>
                        <div className="shrink-0 text-right">
                          <div className="text-[8px] font-semibold uppercase tracking-wider text-white/30">Ends in</div>
                          <div className="font-mono text-xs font-bold text-amber">
                            {timeLeft(market.endTime)?.short || '—'}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2.5">
                        <OutcomeSplit market={market} compact />
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </aside>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* Stats strip                                                */}
        {/* ---------------------------------------------------------- */}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-white/10 bg-ink-900 px-5 py-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
            <span className="h-2 w-2 rounded-full bg-mint shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
            Today on Pulse
          </div>
          <div className="hidden h-3 w-px bg-white/10 sm:block" />
          <div className="flex items-center gap-2">
            <Clock3 size={13} className="text-white/30" />
            <span className="font-mono text-sm font-semibold text-white/85">{totals.resolving}</span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-white/35">Resolving 24h</span>
          </div>
          <div className="hidden h-3 w-px bg-white/10 sm:block" />
          <div className="flex items-center gap-2">
            <BarChart3 size={13} className="text-white/30" />
            <span className="font-mono text-sm font-semibold text-white/85">{formatCompact(totals.open)}</span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-white/35">Active markets</span>
          </div>
          <div className="hidden h-3 w-px bg-white/10 sm:block" />
          <div className="flex items-center gap-2">
            <TrendingUp size={13} className="text-white/30" />
            <span className="font-mono text-sm font-semibold text-white/85">{formatCompact(totals.votes)}</span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-white/35">Votes all time</span>
          </div>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* Feed                                                       */}
        {/* ---------------------------------------------------------- */}
        <section ref={feedRef} className="mt-8 scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold tracking-tight">Recent Mzansi Pulse</h2>
              <span className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/40">
                {feed.length}
              </span>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/25">
              Newest first
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {feed.map((market) => (
              <article
                key={market.id}
                onClick={() => openTopic(market)}
                className="group flex cursor-pointer gap-3 rounded-2xl border border-white/10 bg-ink-900 p-3 transition hover:border-accent/40 hover:bg-ink-850"
              >
                <div className="relative w-[112px] shrink-0 self-stretch overflow-hidden rounded-xl border border-white/5 bg-ink-800 sm:w-[150px] lg:w-[168px]">
                  {topicImage(market) ? (
                    <img
                      src={topicImage(market)}
                      alt={market.title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-full min-h-[96px] w-full items-center justify-center bg-[radial-gradient(90%_90%_at_50%_0%,rgba(108,92,231,0.3),transparent_70%)]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/50">
                        {CATEGORY_ICON[market.category] || <Globe2 size={18} />}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-950/60 via-transparent to-transparent" />
                </div>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <CategoryBadge category={market.category} />
                    <TimeChip endTime={market.endTime} subtle />
                  </div>

                  <h3 className="mt-2 line-clamp-2 text-[14px] font-semibold leading-snug tracking-tight text-white/90 transition group-hover:text-white sm:text-[15px]">
                    {market.title}
                  </h3>

                  <div className="mt-auto pt-2.5">
                    <OutcomeSplit market={market} compact />
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-white/35">
                      <span className="flex items-center gap-1.5">
                        <VoteIcon size={12} />
                        {formatCompact(voteTotal(market))} votes
                      </span>
                      <span className="flex items-center gap-1 font-medium text-white/45 transition group-hover:text-accent-soft">
                        Open <ArrowUpRight size={12} />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {feed.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 bg-ink-900 px-6 py-14 text-center">
              <p className="text-sm font-medium text-white/60">No markets match that search.</p>
              <button
                onClick={() => {
                  onSearchChange('');
                  onCategoryChange('All');
                  setFilter('Quick');
                }}
                className="mt-3 text-xs font-semibold text-accent-soft transition hover:text-white"
              >
                Clear filters
              </button>
            </div>
          )}
        </section>

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/5 pt-6 text-[11px] text-white/30 sm:flex-row">
          <span>Pulse — live sentiment from across Mzansi.</span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" /> All systems operational
          </span>
        </footer>
      </main>

      {showAuth && <SignInModal onClose={() => setShowAuth(false)} props={props} />}
      {previewMarket && (
        <TopicPreview
          market={previewMarket}
          onClose={() => setPreviewMarket(null)}
          onSignIn={() => {
            setPreviewMarket(null);
            setShowAuth(true);
          }}
        />
      )}
    </div>
  );
}
