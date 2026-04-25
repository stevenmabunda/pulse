/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  TrendingUp, 
  MessageSquare, 
  Plus, 
  MapPin, 
  Users,
  Search, 
  ArrowRight,
  User as UserIcon,
  LogOut,
  ChevronRight,
  Globe,
  Vote as VoteIcon,
  Music,
  Zap,
  Briefcase,
  Settings,
  X,
  Trash2,
  CheckCircle2,
  Check,
  Upload,
  Image as ImageIcon,
  Send,
  Pencil,
  Heart,
  Share2,
  MessageCircle,
  Menu,
  ArrowLeft,
  AlertCircle,
  ThumbsUp,
  ThumbsDown,
  ArrowUpRight,
  Home as HomeIcon,
  Phone,
  Mail,
  Twitter,
  Facebook,
  Copy,
  ExternalLink,
  ShieldCheck,
  Terminal,
  BarChart3,
  Activity,
  Repeat2,
  MoreHorizontal,
  ChevronDown,
  Video,
  Smile,
  Share
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, loginWithGoogle, logout, storage, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from './lib/firebase';
import { MarketService } from './services/marketService';
import { SimulationService } from './services/simulationService';
import { SeedingJob, Market, UserProfile, Vote, MarketCategory, MarketType, Comment, Outcome, SentimentType } from './types';
import { cn } from './lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { VideoPlayer } from './components/VideoPlayer';
import { CommandCenter } from './components/CommandCenter';

const PROVINCES = [
  'Gauteng', 'Western Cape', 'KwaZulu-Natal', 'Eastern Cape', 
  'Free State', 'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape'
];

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];

const RACES = [
  'Black', 'White', 'Coloured', 'Indian/Asian', 'Other', 'Prefer not to say'
];

const SENTIMENT_OPTIONS: Record<Exclude<SentimentType, 'Custom'>, string[]> = {
  YesNo: ['Yes', 'No'],
  AgreeDisagree: ['Agree', 'Disagree'],
  SupportOppose: ['Support', 'Oppose'],
  RightWrong: ['Right', 'Wrong'],
  PositiveNegativeNeutral: ['Positive', 'Negative', 'Neutral'],
  BetterWorseNoChange: ['Better', 'Worse', 'No Change'],
  OverratedUnderratedFair: ['Overrated', 'Underrated', 'Fair'],
  WorthItNotWorthIt: ['Worth it', 'Not worth it'],
  ConcernedNotConcerned: ['Concerned', 'Not concerned'],
  TrustDontTrust: ['Trust', 'Don\'t trust']
};

const suggestSentimentType = (title: string): SentimentType => {
  const t = title.toLowerCase();
  if (t.startsWith('should') || t.startsWith('do you') || t.startsWith('will')) return 'YesNo';
  if (t.includes('agree') || t.includes('is it true')) return 'AgreeDisagree';
  if (t.includes('support') || t.includes('oppose')) return 'SupportOppose';
  if (t.includes('right') || t.includes('wrong') || t.includes('moral')) return 'RightWrong';
  if (t.includes('worth')) return 'WorthItNotWorthIt';
  if (t.includes('overrated') || t.includes('underrated')) return 'OverratedUnderratedFair';
  if (t.includes('trust')) return 'TrustDontTrust';
  if (t.includes('concerned')) return 'ConcernedNotConcerned';
  if (t.includes('better') || t.includes('worse')) return 'BetterWorseNoChange';
  return 'YesNo';
};

const ShareModal = ({ market, onClose }: { market: Market; onClose: () => void }) => {
  const shareUrl = `${window.location.origin}/topic/${market.id}`;
  const shareText = `Check out this pulse: "${market.title}" on Pulse! 🇿🇦`;

  const shares = [
    {
      name: 'WhatsApp',
      icon: <MessageCircle size={20} />,
      color: 'bg-[#25D366]',
      action: () => window.open(`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`, '_blank')
    },
    {
      name: 'X (Twitter)',
      icon: <Twitter size={20} />,
      color: 'bg-black',
      action: () => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`, '_blank')
    },
    {
      name: 'Facebook',
      icon: <Facebook size={20} />,
      color: 'bg-[#1877F2]',
      action: () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank')
    },
    {
      name: 'Copy Link',
      icon: <Copy size={20} />,
      color: 'bg-white/10',
      action: async () => {
        await navigator.clipboard.writeText(shareUrl);
        alert("Link copied to clipboard!");
        onClose();
      }
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="w-full max-w-md bg-[#161617] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold uppercase tracking-tighter">Share Sentiment</h3>
            <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/40 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="flex items-start gap-4 mb-8 p-4 bg-white/5 rounded-2xl border border-white/5">
            {market.imageUrl && (
              <img src={market.imageUrl} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" referrerPolicy="no-referrer" />
            )}
            <div className="flex-1 min-w-0">
               <div className="text-[10px] uppercase font-black text-mzansi-gold mb-1 tracking-widest">{market.category}</div>
               <h4 className="text-sm font-bold line-clamp-2 leading-snug">{market.title}</h4>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 mb-8">
            {shares.map((s) => (
              <button
                key={s.name}
                onClick={s.action}
                className="flex flex-col items-center gap-2 group"
              >
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center text-white transition-transform group-hover:scale-110 shadow-lg",
                  s.color
                )}>
                  {s.icon}
                </div>
                <span className="text-[10px] font-bold text-white/40 group-hover:text-white transition-colors">{s.name}</span>
              </button>
            ))}
          </div>

          <div className="space-y-4">
             <div className="flex items-center gap-3 p-4 bg-black/40 rounded-2xl border border-white/5 group">
                <div className="flex-1 text-[10px] font-mono text-white/40 truncate select-all">{shareUrl}</div>
                <button 
                   onClick={shares[3].action}
                   className="text-mzansi-gold hover:text-white transition-colors"
                >
                  <Copy size={16} />
                </button>
             </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

const FollowButton = ({ followingId, marketId, currentUserId, followingList, followedTopics, onFollow, onFollowTopic }: {
  followingId?: string;
  marketId?: string;
  currentUserId?: string;
  followingList: Set<string>;
  followedTopics?: Set<string>;
  onFollow: (id: string) => void;
  onFollowTopic?: (id: string) => void;
}) => {
  if (!followingId || followingId === currentUserId) return null;
  const isFollowingUser = followingList.has(followingId);
  const isFollowingTopic = marketId ? followedTopics?.has(marketId) : false;
  
  const isFollowingBoth = isFollowingUser && (marketId ? isFollowingTopic : true);
  
  return (
    <button 
      onClick={(e) => { 
        e.stopPropagation(); 
        onFollow(followingId);
        if (marketId && onFollowTopic) onFollowTopic(marketId);
      }}
      className={cn(
        "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest transition-all shadow-sm flex items-center gap-1.5",
        isFollowingUser
          ? "bg-white/10 text-white border border-white/10 hover:bg-white/20" 
          : "bg-mzansi-gold text-black hover:bg-white"
      )}
    >
      {isFollowingUser ? (
        <><CheckCircle2 size={10} /> Following</>
      ) : (
        <><TrendingUp size={10} /> Follow</>
      )}
    </button>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [activeCategory, setActiveCategory] = useState<MarketCategory | 'All'>('All');
  const [isLoading, setIsLoading] = useState(true);
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [selectedOutcomeId, setSelectedOutcomeId] = useState<string | null>(null);
  const [castingVotes, setCastingVotes] = useState<Set<string>>(new Set());
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [adminImagePreview, setAdminImagePreview] = useState<string | null>(null);
  const [adminImagePreviews, setAdminImagePreviews] = useState<string[]>([]);
  const [adminVideoPreview, setAdminVideoPreview] = useState<string | null>(null);
  const [adminImageFile, setAdminImageFile] = useState<File | null>(null);
  const [adminImageFiles, setAdminImageFiles] = useState<(File | null)[]>([]);
  const [adminVideoFile, setAdminVideoFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [editingMarket, setEditingMarket] = useState<Market | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [userVotes, setUserVotes] = useState<Record<string, string>>({});
  const [followingList, setFollowingList] = useState<Set<string>>(new Set());
  const [activeTypeTab, setActiveTypeTab] = useState<MarketType>('Street');
  const [viewMode, setViewMode] = useState<'Explore' | 'Portfolio'>('Explore');
  const [userMarkets, setUserMarkets] = useState<Market[]>([]);
  const [isRefreshingPortfolio, setIsRefreshingPortfolio] = useState(false);
  const [showTabs, setShowTabs] = useState(true);
  const [showBottomNav, setShowBottomNav] = useState(true);
  const [showTopNav, setShowTopNav] = useState(true);
  const [postSuccess, setPostSuccess] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [showProfileReminder, setShowProfileReminder] = useState(false);
  const [hasDismissedReminder, setHasDismissedReminder] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followedTopics, setFollowedTopics] = useState<Set<string>>(new Set());
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [trendingMarkets, setTrendingMarkets] = useState<Market[]>([]);
  const [pollOptions, setPollOptions] = useState<string[]>(['Option 1', 'Option 2']);
  const [sentimentType, setSentimentType] = useState<SentimentType>('YesNo');
  const [showAllSentimentTypes, setShowAllSentimentTypes] = useState(false);
  const [filterMode, setFilterMode] = useState<'Home' | 'Trending' | 'Agreed' | 'Pushback'>('Home');
  const [sharingMarket, setSharingMarket] = useState<Market | null>(null);
  const [showCommandCenter, setShowCommandCenter] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null);
  const [commentMedia, setCommentMedia] = useState<{ url: string; type: 'image' | 'video' | 'gif' } | null>(null);
  const [isLikingComment, setIsLikingComment] = useState<Set<string>>(new Set());
  const [commentMediaFile, setCommentMediaFile] = useState<File | null>(null);
  const [commentMediaPreview, setCommentMediaPreview] = useState<string | null>(null);
  const commentFileInputRef = useRef<HTMLInputElement>(null);

  // Email Auth State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAuthInput, setShowAuthInput] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  // 1. Auth & User Profile Management
  useEffect(() => {
    // Initial scroll setup
    setShowTopNav(true);
    setShowBottomNav(true);

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setIsAdmin(u?.email === "mabunda.stevenn@gmail.com");

      if (u) {
        try {
          const p = await MarketService.getUserProfile(u.uid);
          if (p) {
            setProfile(p);
            const isIncomplete = !p.fullName || !p.age || !p.province || !p.gender || !p.race;
            if (isIncomplete && !hasDismissedReminder) {
              setShowProfileReminder(true);
            }
          } else {
            const newP = await MarketService.createUserProfile(u.uid, u.displayName || 'Visitor');
            setProfile(newP);
          }

          // Fetch other data in parallel
          const [votes, following, markets] = await Promise.all([
            MarketService.getUserVotes(u.uid),
            MarketService.getFollowingList(u.uid),
            MarketService.getUserMarkets(u.uid)
          ]);

          setUserVotes(votes);
          setFollowingList(new Set(following));
          setUserMarkets(markets);
        } catch (err: any) {
          console.error("Auth Load Error:", err);
          if (err.message?.toLowerCase().includes('quota')) setQuotaExceeded(true);
        }
      } else {
        setProfile(null);
        setUserVotes({});
        setFollowingList(new Set());
        setIsAdmin(false);
      }
      
      setHasCheckedAuth(true);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []); // Only runs on mount

  // 2. Real-time Market Data Loading
  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = MarketService.subscribeToMarkets(
      (data) => {
        setMarkets(data.filter(m => m && m.id && m.outcomes));
        setIsLoading(false);
        // If we have a selected market, update it if it's in the new list
        if (selectedMarket) {
          const updated = data.find(m => m.id === selectedMarket.id);
          if (updated) setSelectedMarket(updated);
        }
      },
      activeCategory === 'All' ? undefined : activeCategory,
      activeTypeTab,
      (err: any) => {
        console.error("Error subscribing to markets:", err);
        if (err?.message?.toLowerCase().includes('quota') || err?.code === 'resource-exhausted') {
          setQuotaExceeded(true);
        }
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCategory, activeTypeTab]); // Resubscribe on tab/category change

  // 3. Trending Polling & Auto-Resolution
  useEffect(() => {
    const fetchTrending = async () => {
      try {
        const trending = await MarketService.getTrendingMarkets(5);
        setTrendingMarkets(trending);
        
        // Also trigger check for expired topics to auto-resolve
        await MarketService.autoResolveExpiredMarkets();
      } catch (err: any) {
        console.error("Error in background tasks:", err);
        if (err?.message?.toLowerCase().includes('quota') || err?.code === 'resource-exhausted') {
          setQuotaExceeded(true);
        }
      }
    };

    fetchTrending();
    const interval = setInterval(fetchTrending, 5 * 60 * 1000); // Every 5 mins
    return () => clearInterval(interval);
  }, []); // Static interval

  // Hero Rotation Timer
  useEffect(() => {
    if (markets.length === 0) return;
    
    // We only want to rotate if we are in "All" view and no search
    if (activeCategory !== 'All' || searchQuery !== '') return;

    const interval = setInterval(() => {
      setHeroIndex(prev => {
        // Find how many unique categories have topics
        const uniqueCats = Array.from(new Set(markets.map(m => m.category)));
        return (prev + 1) % uniqueCats.length;
      });
    }, 6000); // 6 seconds per highlight

    return () => clearInterval(interval);
  }, [markets.length, activeCategory, searchQuery]);

  // Scroll to top when selecting a market
  useEffect(() => {
    if (selectedMarket) {
      const mainElement = document.querySelector('main');
      if (mainElement) {
        mainElement.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [selectedMarket?.id]);

  const landingPreviewMarkets = useMemo(() => {
    const streetMarkets = markets.filter(m => m.marketType === 'Street');
    const nationalMarkets = markets.filter(m => (m.marketType === 'National' || !m.marketType));
    
    const selected: Market[] = [];
    // Lead with the "Chaos" (The Streets) - 2 posts
    selected.push(...streetMarkets.slice(0, 2));
    
    // Follow with National Interest - 1 post
    if (nationalMarkets.length > 0) {
      selected.push(nationalMarkets[0]);
    }
    
    // Fill up to 3 if we are missing any
    if (selected.length < 3) {
      const alreadySelectedIds = new Set(selected.map(m => m.id));
      const leftovers = markets.filter(m => !alreadySelectedIds.has(m.id));
      selected.push(...leftovers.slice(0, 3 - selected.length));
    }
    
    return selected.slice(0, 3);
  }, [markets]);

  const filteredMarkets = markets.filter(m => {
    const matchesCategory = activeCategory === 'All' || m.category === activeCategory;
    const matchesSearch = m.title.toLowerCase().includes(searchQuery.toLowerCase());
    
    // Strict filtering based on user request:
    // National Interest = Admin topics (marketType: National)
    // The Streets = User topics (marketType: Street)
    const matchesTab = m.marketType === activeTypeTab || (!m.marketType && activeTypeTab === 'National');
    
    return matchesCategory && matchesSearch && matchesTab;
  }).sort((a, b) => {
    if (filterMode === 'Home') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (filterMode === 'Trending') {
      const aE = (a.votesCount || 0) + (a.likesCount || 0);
      const bE = (b.votesCount || 0) + (b.likesCount || 0);
      return bE - aE;
    }
    if (filterMode === 'Agreed') {
      const aYes = a.outcomes.find(o => o.id === 'yes')?.sentimentPercentage || 0;
      const bYes = b.outcomes.find(o => o.id === 'yes')?.sentimentPercentage || 0;
      return bYes - aYes;
    }
    if (filterMode === 'Pushback') {
      const aNo = a.outcomes.find(o => o.id === 'no')?.sentimentPercentage || 0;
      const bNo = b.outcomes.find(o => o.id === 'no')?.sentimentPercentage || 0;
      return bNo - aNo;
    }
    return 0;
  });

  useEffect(() => {
    if (selectedMarket) {
      // 1. Subscribe to real-time sentiment updates for the specific topic
      const unsubMarket = MarketService.subscribeToMarket(
        selectedMarket.id,
        (updatedMarket) => {
          setSelectedMarket(updatedMarket);
          // Also update in the main list so UI stays consistent
          setMarkets(prev => prev.map(m => m.id === updatedMarket.id ? updatedMarket : m));
        },
        (err) => {
          console.error("Topic sentiment subscription error:", err);
          if (err.message.toLowerCase().includes('quota')) setQuotaExceeded(true);
        }
      );

      // 2. Subscribe to comments
      const unsubComments = MarketService.subscribeToComments(
        selectedMarket.id, 
        (newComments) => {
          setComments(newComments);
        },
        (err) => {
          console.error("Comment subscription error:", err);
          if (err.message.toLowerCase().includes('quota')) {
            setQuotaExceeded(true);
          }
        }
      );
      return () => {
        unsubMarket();
        unsubComments();
      };
    }
  }, [selectedMarket?.id]);

  const handleCastVote = async (marketId: string, outcomeId: string) => {
    if (!user) return loginWithGoogle();
    
    // Ensure profile exists, try to recover if not
    let currentProfile = profile;
    if (!currentProfile) {
      try {
        currentProfile = await MarketService.getUserProfile(user.uid);
        if (!currentProfile) {
          currentProfile = await MarketService.createUserProfile(user.uid, user.displayName || 'Visitor');
        }
        setProfile(currentProfile);
      } catch (e) {
        console.error("Could not verify profile:", e);
        alert("Please wait for your profile to load before voting.");
        return;
      }
    }

    // Double check vote state
    if (userVotes[marketId]) {
      console.log("Already voted for", marketId);
      return; 
    }

    if (castingVotes.has(marketId)) return;

    setCastingVotes(prev => new Set(prev).add(marketId));
    
    // OPTIMISTIC UPDATE: Move state changes BEFORE the await for instant feel
    setUserVotes(prev => ({ ...prev, [marketId]: outcomeId }));
    setSelectedOutcomeId(null);
    
    // Update local market objects immediately for visual feedback
    const updateMarketData = (market: Market) => {
      if (market.id !== marketId) return market;
      const updatedOutcomes = market.outcomes.map(o => {
        if (o.id === outcomeId) {
          return { ...o, voteCount: (o.voteCount || 0) + 1 };
        }
        return o;
      });
      
      // Calculate optimistic sentiment percentages
      const baselineWeight = 5; 
      const totalRealVotes = updatedOutcomes.reduce((acc, curr) => acc + (curr.voteCount || 0), 0);
      const totalEffectiveVotes = totalRealVotes + (updatedOutcomes.length * baselineWeight);
      
      const outcomesWithOptimisticSentiment = updatedOutcomes.map(o => ({
        ...o,
        sentimentPercentage: Math.round(((o.voteCount + baselineWeight) / totalEffectiveVotes) * 100)
      }));

      return { ...market, outcomes: outcomesWithOptimisticSentiment };
    };

    setMarkets(prev => prev.map(updateMarketData));
    if (selectedMarket?.id === marketId) {
      setSelectedMarket(prev => prev ? updateMarketData(prev) : null);
    }

    try {
      console.log(`Casting vote: marketplace=${marketId}, outcome=${outcomeId}`);
      await MarketService.castVote(user.uid, marketId, outcomeId);
    } catch (e) {
      console.error("Error in handleCastVote:", e);
      // Revert on failure (optional but good practice)
      // For now we just alert
      if (e instanceof Error) {
        if (!e.message.includes("already recorded")) {
          alert(`Voting failed: ${e.message}`);
        }
      }
    } finally {
      setCastingVotes(prev => {
        const next = new Set(prev);
        next.delete(marketId);
        return next;
      });
    }
  };

  const handleAddComment = async () => {
    if (!user || !profile || !selectedMarket || !newComment.trim()) return;

    const content = newComment.trim();
    setNewComment('');

    // Optimistic Update
    const tempComment: Comment = {
      id: 'temp-' + Date.now(),
      marketId: selectedMarket.id,
      userId: user.uid,
      username: profile.username,
      avatarUrl: profile.avatarUrl,
      content: content,
      timestamp: new Date().toISOString()
    };
    setComments(prev => [tempComment, ...prev]);

    try {
      await MarketService.addComment(
        selectedMarket.id, 
        user.uid, 
        profile.username, 
        content,
        profile.avatarUrl,
        replyingTo?.id,
        commentMedia?.url,
        commentMedia?.type
      );
      setReplyingTo(null);
      setCommentMedia(null);
      setCommentMediaPreview(null);
      setCommentMediaFile(null);
    } catch (e: any) {
      console.error("Error adding comment:", e);
      // Remove the optimistic comment if it failed
      setComments(prev => prev.filter(c => c.id !== tempComment.id));
      if (e.message?.toLowerCase().includes('quota')) {
        setQuotaExceeded(true);
      } else {
        alert("Failed to post comment. Please try again.");
      }
    }
  };

  const handleLikeMarket = async (marketId: string) => {
    if (!user) return loginWithGoogle();
    try {
      await MarketService.likeMarket(marketId, user.uid);
    } catch (e) {
      console.error(e);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (!user) return loginWithGoogle();
    if (isLikingComment.has(commentId)) return;
    
    setIsLikingComment(prev => new Set(prev).add(commentId));
    setComments(prev => prev.map(c => c.id === commentId ? { ...c, likesCount: (c.likesCount || 0) + 1 } : c));
    
    try {
      await MarketService.likeComment(commentId);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLikingComment(prev => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
    }
  };

  const handleCommentMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCommentMediaFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCommentMediaPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      
      // Auto upload to get public URL
      handleCommentMediaUpload(file);
    }
  };

  const handleCommentMediaUpload = async (file: File) => {
    if (!user || !selectedMarket) return;
    setIsUploading(true);
    try {
      const storagePath = `comment_media/${selectedMarket.id}/${Date.now()}_${file.name}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setCommentMedia({
        url,
        type: file.type.startsWith('video') ? 'video' : 'image'
      });
    } catch (err) {
      console.error(err);
      alert("Attachment failed to upload");
    } finally {
      setIsUploading(false);
    }
  };

  const handleShare = async (marketId: string) => {
    try {
      const market = markets.find(m => m.id === marketId);
      if (market) {
        setSharingMarket(market);
      }
      await MarketService.incrementShare(marketId);
    } catch (e) {
      console.error(e);
    }
  };

  const refreshPortfolio = async () => {
    if (!user) return;
    setIsRefreshingPortfolio(true);
    try {
      const data = await MarketService.getUserMarkets(user.uid);
      setUserMarkets(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsRefreshingPortfolio(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'Portfolio' && user) {
      refreshPortfolio();
    }
  }, [viewMode, user?.uid]);

  const handleEditMarket = (market: Market) => {
    const existingUrls = market.imageUrls || (market.imageUrl ? [market.imageUrl] : []);
    setEditingMarket(market);
    setSentimentType(market.sentimentType || 'YesNo');
    setAdminImagePreview(market.imageUrl || null);
    setAdminImagePreviews(existingUrls);
    setAdminVideoPreview(market.videoUrl || null);
    setAdminImageFile(null);
    setAdminImageFiles(new Array(existingUrls.length).fill(null));
    setAdminVideoFile(null);
    setShowAdminPanel(true);
  };

  const handleOpenCreateMarket = () => {
    setEditingMarket(null);
    setSentimentType('YesNo');
    setPollOptions(['Option 1', 'Option 2']);
    setAdminImagePreview(null);
    setAdminImagePreviews([]);
    setAdminVideoPreview(null);
    setAdminImageFile(null);
    setAdminImageFiles([]);
    setAdminVideoFile(null);
    // Reset form fields if they are in DOM
    if (document.getElementById('admin-title')) (document.getElementById('admin-title') as HTMLInputElement).value = '';
    if (document.getElementById('admin-desc')) (document.getElementById('admin-desc') as HTMLTextAreaElement).value = '';
    if (document.getElementById('admin-date')) (document.getElementById('admin-date') as HTMLInputElement).value = '';
    setShowAdminPanel(true);
  };

  const handleDeleteMarket = async (marketId: string) => {
    if (window.confirm("moderate: Are you sure you want to delete this topic permanently?")) {
      try {
        await MarketService.deleteMarket(marketId);
        if (selectedMarket?.id === marketId) setSelectedMarket(null);
      } catch (e) {
        console.error("Delete failed:", e);
      }
    }
  };

  const handleFollowUser = async (followingId: string) => {
    if (!user) return loginWithGoogle();
    if (user.uid === followingId) return;
    
    try {
      const isNowFollowing = await MarketService.toggleFollow(user.uid, followingId);
      setFollowingList(prev => {
        const next = new Set(prev);
        if (isNowFollowing) next.add(followingId);
        else next.delete(followingId);
        return next;
      });
    } catch (e) {
      console.error("Follow error:", e);
    }
  };

  const handleFollowTopic = async (marketId: string) => {
    setFollowedTopics(prev => {
      const next = new Set(prev);
      if (next.has(marketId)) next.delete(marketId);
      else next.add(marketId);
      return next;
    });
  };

  const handleFollow = (followingId: string) => handleFollowUser(followingId);

  useEffect(() => {
    if (showProfileEdit && user) {
      MarketService.getFollowersCount(user.uid).then(setFollowersCount);
    }
  }, [showProfileEdit, user]);

  const handleUpdateProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !profile) return;
    
    setIsSavingProfile(true);
    const formData = new FormData(e.currentTarget);
    
    let avatarUrl = profile.avatarUrl;

    if (profileImageFile) {
      try {
        const imageRef = ref(storage, `avatars/${user.uid}/${Date.now()}`);
        const uploadResult = await uploadBytes(imageRef, profileImageFile, { contentType: profileImageFile.type });
        avatarUrl = await getDownloadURL(uploadResult.ref);
      } catch (err) {
        console.error("Error uploading avatar:", err);
      }
    }
    
    const updates: Partial<UserProfile> = {
      fullName: (formData.get('fullName') as string) || profile.fullName || "",
      avatarUrl: avatarUrl || profile.avatarUrl || null as any, // Using null as a fallback for missing values
      age: parseInt(formData.get('age') as string) || profile.age || null as any,
      province: (formData.get('province') as string) || profile.province || null as any,
      gender: (formData.get('gender') as string) || profile.gender || null as any,
      race: (formData.get('race') as string) || profile.race || null as any,
    };
    
    try {
      await MarketService.updateUserProfile(user.uid, updates);
      setProfile({ ...profile, ...updates });
      setShowProfileEdit(false);
      setShowProfileReminder(false);
      setProfileImageFile(null);
      setProfileImagePreview(null);
      alert("✅ Profile updated successfully!");
    } catch (err) {
      console.error(err);
      alert("Error updating profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const categories = [
    { name: 'All', icon: <Globe size={18} />, emoji: "🇿🇦" },
    { name: 'Politics', icon: <VoteIcon size={18} />, emoji: "🗳️" },
    { name: 'News', icon: <Zap size={18} />, emoji: "🌍" },
    { name: 'Business', icon: <Briefcase size={18} />, emoji: "📈" },
    { name: 'Sports', icon: <TrendingUp size={18} />, emoji: "🏉" },
    { name: 'Entertainment', icon: <Music size={18} />, emoji: "🎤" },
    { name: 'Culture', icon: <Globe size={18} />, emoji: "🎭" },
    { name: 'Society', icon: <Users size={18} />, emoji: "🤝" },
    { name: 'Internet', icon: <ExternalLink size={18} />, emoji: "🌐" },
    { name: 'Opinion', icon: <MessageSquare size={18} />, emoji: "💭" },
    { name: 'Technology', icon: <Terminal size={18} />, emoji: "💻" },
    { name: 'Lifestyle', icon: <Heart size={18} />, emoji: "✨" },
    { name: 'Environment', icon: <ShieldCheck size={18} />, emoji: "🌱" },
  ];

  if (quotaExceeded) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bento-card border-mzansi-red/20 shadow-[0_0_50px_rgba(239,68,68,0.1)]">
          <div className="mb-6 inline-flex p-4 rounded-full bg-mzansi-red/10 text-mzansi-red">
            <AlertCircle size={48} />
          </div>
          <h1 className="text-3xl font-black italic tracking-tighter uppercase mb-4 text-white">Daily Quota Exceeded</h1>
          <p className="text-bento-muted text-sm leading-relaxed mb-8">
            The nation has been busy! We've hit our free daily pulse limit. 
            <br /><br />
            Our data stream will automatically reset <span className="text-white font-bold">tomorrow</span>. Detailed quota information can be found under the <span className="text-mzansi-gold font-bold">Spark</span> plan column in the <span className="text-white font-bold">Enterprise edition</span> section of the Firebase pricing page.
          </p>
          <a 
            href="https://firebase.google.com/pricing#cloud-firestore" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-block w-full py-4 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 transition-all"
          >
            Firebase Pricing Details
          </a>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-bento-bg">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-mzansi-green border-t-mzansi-gold"></div>
      </div>
    );
  }

  if (!hasCheckedAuth) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-mzansi-gold font-black uppercase tracking-[0.3em] text-sm"
        >
          Initializing Pulse...
        </motion.div>
      </div>
    );
  }

  const handleEmailAuth = async () => {
    if (!email || !password) {
      setAuthError("Please enter your email and password.");
      return;
    }

    setIsAuthLoading(true);
    setAuthError(null);
    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      setShowAuthInput(false);
      setEmail('');
      setPassword('');
    } catch (err: any) {
      console.error("Auth Error:", err);
      if (err.code === 'auth/user-not-found') {
        setAuthError("Account not found. Click 'Create Account' below.");
      } else if (err.code === 'auth/wrong-password') {
        setAuthError("Incorrect password.");
      } else if (err.code === 'auth/email-already-in-use') {
        setAuthError("Email already exists. Please Sign In instead.");
      } else if (err.code === 'auth/invalid-email') {
        setAuthError("Invalid email address.");
      } else if (err.code === 'auth/weak-password') {
        setAuthError("Password should be at least 6 characters.");
      } else {
        setAuthError(err.message || "Authentication failed. Please try again.");
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      setAuthError("Please enter your email to reset password.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      alert("Password reset link sent to your email.");
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  if (!user) {
    return (
      <div className="relative min-h-screen bg-[#020203] text-white selection:bg-mzansi-gold selection:text-black font-sans overflow-x-hidden">
          {/* Background Decorative Elements */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
             {/* Floating Social Cards - Simulated positions based on the image */}
             
             {/* Loadshedding Tweet (Top Left) */}
             <motion.div 
               initial={{ opacity: 0, x: -100, y: 50, rotate: -5 }}
               animate={{ opacity: 1, x: 0, y: 0 }}
               transition={{ duration: 1, delay: 0.2 }}
               className="absolute top-[10%] left-[5%] md:left-[10%] w-[280px] bento-card border-white/5 bg-black/60 backdrop-blur-md p-4 animate-float hidden md:block"
             >
               <div className="flex items-center gap-2 mb-3">
                 <div className="w-8 h-8 rounded-full bg-mzansi-gold/20 flex items-center justify-center text-xs">J</div>
                 <div>
                   <div className="text-[10px] font-bold">@JustSaying</div>
                   <div className="text-[8px] opacity-40">2h ago</div>
                 </div>
               </div>
               <p className="text-xs mb-3">Loadshedding again? 💡 How are we still here? #UnpopularOpinion</p>
               <div className="flex items-center gap-4 text-[10px] opacity-40">
                 <span>💬 32</span>
                 <span>🔄 128</span>
                 <span>❤️ 4.2k</span>
               </div>
             </motion.div>

             {/* Ramaphosa Tweet (Mid Left) */}
             <motion.div 
               initial={{ opacity: 0, x: -100, y: 200, rotate: 5 }}
               animate={{ opacity: 1, x: 0, y: 150 }}
               transition={{ duration: 1, delay: 0.4 }}
               className="absolute top-[25%] left-[2%] md:left-[5%] w-[260px] bento-card border-white/5 bg-black/60 backdrop-blur-md p-4 animate-float-delayed hidden md:block"
             >
               <div className="flex items-center gap-2 mb-3">
                 <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-xs text-blue-400">V</div>
                 <div>
                   <div className="text-[10px] font-bold text-blue-400">@MzansiVoice</div>
                   <div className="text-[8px] opacity-40">4h ago</div>
                 </div>
               </div>
               <p className="text-xs mb-3 italic">"Ramaphosa must go! We deserve better. #NotMyPresident"</p>
               <div className="flex items-center gap-4 text-[10px] opacity-40">
                 <span>💬 215</span>
                 <span>🔄 647</span>
                 <span>❤️ 2.8k</span>
               </div>
             </motion.div>

             {/* Amapiano Instagram (Top Right) */}
             <motion.div 
               initial={{ opacity: 0, x: 100, y: 50, rotate: 10 }}
               animate={{ opacity: 1, x: 0, y: 0 }}
               transition={{ duration: 1, delay: 0.3 }}
               className="absolute top-[10%] right-[10%] w-[220px] rounded-3xl overflow-hidden border border-white/10 bg-black/60 backdrop-blur-md animate-float-slow hidden lg:block"
             >
               <div className="h-60 bg-gradient-to-br from-pink-500/20 to-purple-600/20 relative flex items-end p-4">
                 <img src="https://picsum.photos/seed/dance/300/400" className="absolute inset-0 w-full h-full object-cover opacity-60 mix-blend-overlay" />
                 <div className="absolute top-3 right-3 text-white">❤️</div>
                 <div className="relative z-10">
                   <p className="text-sm font-black italic uppercase leading-tight">Amapiano forever! 🔥🔥</p>
                   <p className="text-[8px] font-bold opacity-60 uppercase tracking-widest mt-1">Send message...</p>
                 </div>
               </div>
             </motion.div>

             {/* Petrol Price Facebook (Mid Right) */}
             <motion.div 
               initial={{ opacity: 0, x: 100, y: 250, rotate: -5 }}
               animate={{ opacity: 1, x: 0, y: 200 }}
               transition={{ duration: 1, delay: 0.5 }}
               className="absolute top-[30%] right-[5%] w-[280px] bento-card border-white/5 bg-[#18191a] p-4 hidden lg:block animate-float"
             >
               <div className="flex items-center gap-2 mb-3">
                 <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-xs">M</div>
                 <div>
                   <div className="text-[10px] font-bold">Mzansi Talk</div>
                   <div className="text-[8px] opacity-40">2h • 🌐</div>
                 </div>
               </div>
               <p className="text-xs mb-3 leading-tight font-medium">Petrol price increase again! Where is it ending? 😡</p>
               <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[10px] font-bold opacity-60">
                 <div className="flex gap-4">
                   <span>👍 Like</span>
                   <span>💬 Comment</span>
                 </div>
                 <span>↗️ Share</span>
               </div>
             </motion.div>

             {/* TikTok Style (Bottom Left) */}
             <motion.div 
                initial={{ opacity: 0, y: 200 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: 0.6 }}
                className="absolute bottom-[-10%] left-[15%] w-[200px] h-80 rounded-[3rem] border-4 border-white/10 bg-black overflow-hidden hidden xl:block shadow-2xl"
             >
               <img src="https://picsum.photos/seed/mzansi/300/600" className="w-full h-full object-cover opacity-50" />
               <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black to-transparent">
                  <div className="text-[10px] font-bold mb-1">@Lebo_01</div>
                  <p className="text-[9px] opacity-80 leading-tight">Yoh this country neh 😂 #JustSaying #Mzansi</p>
               </div>
               <div className="absolute right-3 bottom-20 flex flex-col items-center gap-4">
                 <div className="w-8 h-8 rounded-full bg-mzansi-gold/20 flex items-center justify-center text-[8px]">10.2K</div>
                 <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[8px]">1.3K</div>
               </div>
             </motion.div>

             {/* YouTube Style (Bottom Right) */}
             <motion.div 
               initial={{ opacity: 0, y: 200 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ duration: 1, delay: 0.7 }}
               className="absolute bottom-[20%] right-[15%] w-[240px] bento-card border-white/5 bg-black/80 flex flex-col gap-2 p-0 overflow-hidden hidden xl:block"
             >
               <div className="relative aspect-video bg-mzansi-red/10">
                 <img src="https://picsum.photos/seed/politics/400/225" className="w-full h-full object-cover opacity-40" />
                 <div className="absolute bottom-2 right-2 bg-black/80 text-[8px] px-1 rounded font-bold">8:47</div>
               </div>
               <div className="p-3">
                 <h4 className="text-[10px] font-black uppercase mb-1">ANOTHER DAY SAME PROBLEMS #SOUTHAFRICA</h4>
                 <div className="text-[8px] opacity-40">3.2K views • 2 hours ago</div>
               </div>
             </motion.div>

             {/* Ambient Glows */}
             <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-mzansi-gold/10 rounded-full blur-[120px]" />
             <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-mzansi-red/10 rounded-full blur-[120px]" />

             {/* Discrete Chat Bubbles */}
             <motion.div 
               initial={{ opacity: 0, scale: 0.8 }}
               animate={{ opacity: 1, scale: 1 }}
               transition={{ delay: 1.2 }}
               className="absolute top-[60%] right-[25%] bg-[#1a1a1b] p-3 rounded-2xl rounded-tr-none border border-white/10 shadow-2xl hidden md:block"
             >
                <p className="text-[10px] font-bold">Bro this clip 😂😂😂 <span className="opacity-40 ml-2">12:45</span></p>
             </motion.div>

             <motion.div 
               initial={{ opacity: 0, scale: 0.8 }}
               animate={{ opacity: 1, scale: 1 }}
               transition={{ delay: 1.4 }}
               className="absolute top-[65%] right-[28%] bg-[#053e31] p-3 rounded-2xl rounded-tl-none border border-white/10 shadow-2xl hidden md:block"
             >
                <div className="flex items-center gap-2">
                  <p className="text-[10px] font-bold">Too real! <span className="opacity-40 ml-2">12:45</span></p>
                  <Check size={10} className="text-mzansi-gold" />
                </div>
             </motion.div>

             {/* Additional Dynamic Heading Tweets based on Actual Topics */}
             {markets.length >= 2 && (
               <>
                 <motion.div 
                   initial={{ opacity: 0, x: -50, rotate: -10 }}
                   animate={{ opacity: 1, x: 0 }}
                   transition={{ duration: 1.2, delay: 0.8 }}
                   className="absolute top-[45%] left-[8%] w-[240px] bento-card border-white/5 bg-black/40 backdrop-blur-sm p-4 animate-float hidden xl:block"
                 >
                   <div className="flex items-center gap-2 mb-2">
                     <div className="w-6 h-6 rounded-full bg-mzansi-gold/20 flex items-center justify-center text-[10px] text-mzansi-gold font-bold">P</div>
                     <div className="text-[10px] font-bold">@Pulse_Insider</div>
                   </div>
                   <p className="text-[10px] font-medium leading-tight mb-2 italic">"{markets[0].title}" — People are divided! 🇿🇦</p>
                   <div className="flex items-center gap-3 text-[8px] opacity-40">
                     <span>💬 {markets[0].votesCount || 0}</span>
                     <span>❤️ {markets[0].likesCount || 0}</span>
                   </div>
                 </motion.div>

                 <motion.div 
                   initial={{ opacity: 0, x: 50, rotate: 5 }}
                   animate={{ opacity: 1, x: 0 }}
                   transition={{ duration: 1.5, delay: 0.9 }}
                   className="absolute top-[55%] right-[10%] w-[200px] border border-white/5 bg-gradient-to-br from-mzansi-gold/5 to-transparent backdrop-blur-md p-4 rounded-3xl animate-float-delayed hidden xl:block"
                 >
                   <div className="flex items-center justify-between mb-2">
                     <div className="text-[8px] font-black uppercase tracking-widest text-mzansi-gold">Top Pulse</div>
                     <Zap size={12} className="text-mzansi-gold" />
                   </div>
                   <h4 className="text-xs font-black uppercase italic leading-none mb-2">{markets[1].title}</h4>
                   <p className="text-[9px] opacity-60">Trending topic of the day</p>
                 </motion.div>
               </>
             )}

             {markets.length < 2 && (
               <>
                 <motion.div 
                   initial={{ opacity: 0, x: -50, rotate: -10 }}
                   animate={{ opacity: 1, x: 0 }}
                   transition={{ duration: 1.2, delay: 0.8 }}
                   className="absolute top-[45%] left-[8%] w-[240px] bento-card border-white/5 bg-black/40 backdrop-blur-sm p-4 animate-float hidden xl:block"
                 >
                   <div className="flex items-center gap-2 mb-2">
                     <div className="w-6 h-6 rounded-full bg-mzansi-green/20 flex items-center justify-center text-[10px] text-mzansi-green font-bold">B</div>
                     <div className="text-[10px] font-bold">@Banyana_Fans</div>
                   </div>
                   <p className="text-[10px] font-medium leading-tight mb-2">Another historical win! The ladies are carrying the flag high 🇿🇦🇿🇦 #BanyanaBanyana</p>
                   <div className="flex items-center gap-3 text-[8px] opacity-40">
                     <span>🔄 412</span>
                     <span>❤️ 8.5k</span>
                   </div>
                 </motion.div>

                 <motion.div 
                   initial={{ opacity: 0, x: 50, rotate: 5 }}
                   animate={{ opacity: 1, x: 0 }}
                   transition={{ duration: 1.5, delay: 0.9 }}
                   className="absolute top-[55%] right-[10%] w-[200px] border border-white/5 bg-gradient-to-br from-mzansi-gold/5 to-transparent backdrop-blur-md p-4 rounded-3xl animate-float-delayed hidden xl:block"
                 >
                   <div className="flex items-center justify-between mb-2">
                     <div className="text-[8px] font-black uppercase tracking-widest text-mzansi-gold">Trending Hub</div>
                     <Zap size={12} className="text-mzansi-gold" />
                   </div>
                   <h4 className="text-xs font-black uppercase italic leading-none mb-2">Konka Sunday Vibe?</h4>
                   <p className="text-[9px] opacity-60">8.2k people weighing in right now</p>
                 </motion.div>
               </>
             )}

             <motion.div 
               initial={{ opacity: 0, scale: 0.5 }}
               animate={{ opacity: 1, scale: 1 }}
               transition={{ duration: 0.5, delay: 1.2 }}
               className="absolute top-[15%] left-[45%] bg-white/5 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 flex items-center gap-2 hidden lg:flex"
             >
               <div className="w-1.5 h-1.5 rounded-full bg-mzansi-red animate-pulse" />
               <span className="text-[8px] font-black uppercase tracking-[0.2em] opacity-60 italic">Live National Consensus</span>
             </motion.div>
          </div>

          {/* Top Navbar */}
          <header className="relative z-50 flex items-center justify-between px-6 py-6 md:px-12">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl pulse-gradient shadow-lg">
                <TrendingUp size={24} className="text-white" />
              </div>
              <span className="text-2xl font-black italic tracking-tighter uppercase">Pulse</span>
            </div>
            
            <div className="flex items-center gap-3">
               <button 
                onClick={loginWithGoogle}
                className="flex items-center gap-3 px-4 md:px-6 py-2.5 md:py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-mzansi-gold transition-all shadow-xl"
               >
                 <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4 md:w-5 md:h-5" alt="Google" />
                 <span className="hidden sm:inline">Sign in with Google</span>
                 <span className="sm:hidden">Sign In</span>
               </button>
            </div>
          </header>

          {/* Hero Section */}
          <main className="relative z-10 container mx-auto px-6 flex flex-col items-center justify-center min-h-[80vh] text-center pt-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="max-w-4xl"
            >
              <div className="text-xs md:text-sm font-black uppercase tracking-[0.3em] mb-4 opacity-100 text-mzansi-gold">The National Sentiment Monitor</div>
              <h1 className="text-5xl md:text-8xl lg:text-9xl font-black italic uppercase tracking-tighter leading-[0.85] mb-8 flex flex-col">
                <span>How does Mzansi</span>
                <span className="text-pulse-gradient">feel today?</span>
              </h1>
              
              <p className="max-w-2xl mx-auto text-white/70 text-sm md:text-base mb-12 font-medium leading-relaxed">
                Opinions are divided. Follow the country’s collective, real-time sentiment across politics, business, sport, culture, entertainment, and more - from the perspective of everyday South Africans.
              </p>

              {/* Topic Preview Section (Integrated into Hero) */}
              <div className="relative z-10 w-full max-w-6xl mx-auto mb-20">
                <div className="flex flex-col items-center mb-10">
                  <div className="h-px w-12 bg-white/10 mb-4" />
                  <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30">Active Pulse</h2>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {landingPreviewMarkets.map((m, i) => (
                    <motion.div 
                      key={m.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.8 + (i * 0.1) }}
                      className="bento-card border-white/5 bg-white/[0.03] backdrop-blur-md group cursor-default p-4 rounded-[2.5rem] overflow-hidden"
                    >
                      <div className="relative aspect-[16/9] bg-white/5 rounded-[1.8rem] mb-5 overflow-hidden">
                        {m.imageUrl || (m.imageUrls && m.imageUrls[0]) ? (
                          <img 
                            src={m.imageUrl || m.imageUrls![0]} 
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                            alt={m.title}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-white/5">
                            <TrendingUp size={24} className="text-white/10" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                        <div className="absolute bottom-3 left-4 flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase text-mzansi-gold tracking-widest px-2.5 py-1 bg-mzansi-gold/20 backdrop-blur-md rounded-full border border-mzansi-gold/20">
                            {m.category}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-base font-bold leading-snug group-hover:text-mzansi-gold transition-colors mb-6 px-1 line-clamp-2 text-left">{m.title}</h3>
                      <div className="space-y-4 px-1">
                        {m.outcomes.slice(0, 2).map(o => (
                          <div key={o.id} className="w-full">
                            <div className="flex justify-between text-[9px] uppercase font-black mb-1.5 px-0.5">
                              <span className="opacity-40">{o.label}</span>
                              <span className={cn(o.id === 'yes' ? 'text-mzansi-green' : 'text-mzansi-red')}>{o.sentimentPercentage}%</span>
                            </div>
                            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${o.sentimentPercentage}%` }}
                                transition={{ delay: 1.5 + (i * 0.2), duration: 1.5, ease: "easeOut" }}
                                className={cn(
                                  "h-full rounded-full",
                                  o.id === 'yes' ? 'bg-mzansi-green shadow-[0_0_10px_rgba(46,125,50,0.4)]' : 'bg-mzansi-red shadow-[0_0_10px_rgba(198,40,40,0.4)]'
                                )}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-6 flex justify-center">
                        <button 
                          onClick={() => loginWithGoogle()}
                          className="text-[9px] font-black uppercase tracking-widest text-white/20 hover:text-white transition-colors"
                        >
                          Sign in to weigh in
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center gap-6">
                {!showAuthInput ? (
                  <button 
                    onClick={() => setShowAuthInput(true)}
                    className="group relative px-10 py-5 rounded-2xl overflow-hidden shadow-2xl transition-all hover:scale-105 hover:shadow-mzansi-red/20"
                  >
                    <div className="absolute inset-0 pulse-gradient" />
                    <div className="relative z-10 flex items-center gap-3 text-white font-black uppercase tracking-[0.2em] text-xs md:text-sm">
                      <TrendingUp size={20} className="group-hover:rotate-12 transition-transform" />
                      CREATE ACCOUNT
                    </div>
                  </button>
                ) : (
                  <div className="w-full max-w-md bg-black/60 p-8 rounded-[2.5rem] border border-white/10 backdrop-blur-3xl shadow-2xl animate-in fade-in zoom-in duration-300">
                    <div className="flex items-center justify-between mb-8">
                      <h2 className="text-xl font-black uppercase italic tracking-tighter">
                        {isRegistering ? "Create Account" : "Secure Sign In"}
                      </h2>
                      <button 
                        onClick={() => {
                          setShowAuthInput(false);
                          setAuthError(null);
                        }}
                        className="p-2 hover:bg-white/5 rounded-full transition-colors"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <div className="space-y-6">
                      <button 
                        onClick={loginWithGoogle}
                        className="w-full py-4 bg-white text-black font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-mzansi-gold transition-all flex items-center justify-center gap-3"
                      >
                        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4" alt="Google" />
                        Continue with Google
                      </button>

                      <div className="relative">
                        <div className="absolute inset-0 flex items-center px-4"><div className="w-full border-t border-white/5" /></div>
                        <div className="relative flex justify-center text-xs uppercase font-black tracking-widest"><span className="bg-black/60 px-2 text-white/20">or</span></div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-mzansi-gold block text-left pl-1">Email Address</label>
                        <input 
                          type="email" 
                          placeholder="your@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 text-lg focus:outline-none focus:border-mzansi-gold transition-all"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-mzansi-gold block text-left pl-1">Password</label>
                        <input 
                          type="password" 
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 text-lg focus:outline-none focus:border-mzansi-gold transition-all"
                        />
                      </div>
                      
                      {authError && (
                        <div className="p-4 bg-mzansi-red/10 border border-mzansi-red/20 rounded-xl flex items-start gap-3 text-mzansi-red text-xs font-bold animate-pulse text-left">
                          <AlertCircle size={16} className="shrink-0" />
                          <span>{authError}</span>
                        </div>
                      )}

                      <button 
                        disabled={isAuthLoading}
                        onClick={handleEmailAuth}
                        className="w-full py-5 bg-mzansi-gold text-black font-black uppercase tracking-widest rounded-2xl hover:bg-white hover:scale-105 active:scale-95 transition-all shadow-xl shadow-mzansi-gold/20 flex items-center justify-center gap-2"
                      >
                        {isAuthLoading ? "Authenticating..." : (isRegistering ? "Register Now" : "Sign In to Pulse")}
                        {!isAuthLoading && (isRegistering ? <Plus size={16} /> : <CheckCircle2 size={16} />)}
                      </button>

                      <div className="flex flex-col gap-3">
                        <button 
                          onClick={() => setIsRegistering(!isRegistering)}
                          className="w-full text-[10px] uppercase font-black tracking-widest text-white/60 hover:text-white"
                        >
                          {isRegistering ? "Already have an account? Sign In" : "New to Pulse? Create Account"}
                        </button>
                        
                        {!isRegistering && (
                          <button 
                            onClick={handleResetPassword}
                            className="text-[9px] uppercase font-bold text-white/30 hover:text-white transition-colors"
                          >
                            Forgot Password?
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                
                <div className="mt-12 flex flex-col items-center gap-6">
                  {!showAuthInput && (
                    <button 
                      onClick={() => setShowAuthInput(true)}
                      className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 hover:text-white transition-all flex items-center gap-2 group"
                    >
                      <Mail size={12} className="group-hover:scale-110 transition-transform" />
                      Sign in with email
                    </button>
                  )}
                  
                  <div className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-white/40">
                    <span className="text-pink-500">follow.</span> <span className="text-purple-500">influence.</span> <span className="text-mzansi-gold">shape</span> the mood of the country in real-time.
                  </div>
                </div>
              </div>
            </motion.div>
          </main>

          {/* Landing Footer */}
          <footer className="relative z-10 py-12 px-6 border-t border-white/5 bg-black/20 backdrop-blur-xl mt-32">
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
              <div className="flex flex-col items-center md:items-start gap-1">
                <div className="text-xl font-black uppercase italic tracking-tighter text-white/40">PULSE</div>
                <p className="text-[9px] font-black uppercase tracking-widest text-white/10">The pulse of the nation, real-time sentiment.</p>
              </div>
              
              <div className="flex gap-10">
                <button 
                  onClick={() => window.open('/terms', '_blank')}
                  className="text-[10px] font-black uppercase tracking-widest text-white/20 hover:text-mzansi-gold transition-colors"
                >
                  Terms of Service
                </button>
                <button 
                  onClick={() => window.open('/privacy', '_blank')}
                  className="text-[10px] font-black uppercase tracking-widest text-white/20 hover:text-mzansi-gold transition-colors"
                >
                  Privacy Policy
                </button>
              </div>
            </div>
          </footer>
        </div>
      );
    }

  const getSentimentTierData = (percentage: number, isYes: boolean = true) => {
    if (percentage === 50) return { label: 'Split Decision', color: 'text-white/40', border: 'border-white/10', bg: 'bg-white/5' };
    if (isYes) {
      const base = { color: 'text-mzansi-green', border: 'border-mzansi-green/20', bg: 'bg-mzansi-green/5' };
      if (percentage >= 80) return { ...base, label: 'High Consensus' };
      if (percentage >= 70) return { ...base, label: 'Strong Agreement' };
      if (percentage >= 60) return { ...base, label: 'Building Agreement' };
      return { ...base, label: 'Early Agreement' };
    } else {
      const base = { color: 'text-mzansi-red', border: 'border-mzansi-red/20', bg: 'bg-mzansi-red/5' };
      if (percentage >= 80) return { ...base, label: 'Overwhelming Pushback' };
      if (percentage >= 70) return { ...base, label: 'Strong Pushback' };
      if (percentage >= 60) return { ...base, label: 'Growing Pushback' };
      return { ...base, label: 'Early Doubt' };
    }
  };

  const renderSentimentTier = (market: Market) => {
    if (!market || !market.outcomes) return null;
    if (market.status === 'Closed') {
      return (
        <div className="flex gap-2 mt-1">
          <div className="w-fit px-2 py-0.5 rounded border border-mzansi-gold bg-mzansi-gold text-black text-[8px] font-black uppercase tracking-widest">
            Resolved
          </div>
          <div className="w-fit px-2 py-0.5 rounded border border-white/20 bg-white/5 text-white/60 text-[8px] font-black uppercase tracking-widest">
            {market.winningOutcomeId === 'yes' ? 'Affirmative Won' : 'Negative Won'}
          </div>
        </div>
      );
    }
    if (market.outcomes.length !== 2) return null;
    const yesOutcome = market.outcomes.find(o => o.id === 'yes');
    const noOutcome = market.outcomes.find(o => o.id === 'no');
    
    if (yesOutcome && noOutcome) {
      const yesVal = yesOutcome.sentimentPercentage || 50;
      const noVal = noOutcome.sentimentPercentage || 50;
      const data = yesVal >= 50 ? getSentimentTierData(yesVal, true) : getSentimentTierData(noVal, false);

      return (
        <div className={cn(
          "w-fit px-2 py-0.5 rounded border text-[8px] font-black uppercase tracking-widest mt-1",
          data.color, data.border, data.bg
        )}>
          {data.label}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col h-screen bg-bento-bg text-white selection:bg-mzansi-gold selection:text-black font-sans">
      <nav className="h-20 flex items-center justify-between px-6 border-b border-bento-border transition-all duration-300 backdrop-blur-xl sticky top-0 z-[100] shrink-0">
        <div className="flex items-center gap-3">
          {user && (
            <div className="lg:hidden h-10 w-10 flex items-center justify-center bg-white/5 border border-white/10 rounded-xl" onClick={() => setShowMobileMenu(true)}>
              <Menu size={20} />
            </div>
          )}
          <span 
            className="text-2xl font-black tracking-tighter uppercase italic cursor-pointer group flex items-center gap-2"
            onClick={() => {
              setSelectedMarket(null);
              setActiveCategory('All');
              setActiveTypeTab('Street');
              setViewMode('Explore');
            }}
          >
            Pulse
            <div className="h-2 w-2 rounded-full bg-mzansi-gold animate-pulse" />
          </span>
        </div>

        {user && (
          <div className="relative hidden lg:block w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-bento-muted" size={16} />
            <input 
              type="text" 
              placeholder="Search markets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-bento-card border border-bento-border rounded-lg py-2 pl-9 pr-4 text-xs text-white focus:outline-none focus:border-white/20"
            />
          </div>
        )}

          <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-2 lg:gap-4">
              <button 
                onClick={() => setShowProfileEdit(true)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-all group"
                title="Edit Profile"
              >
                <div className="h-6 w-6 flex items-center justify-center rounded-full bg-mzansi-gold/20 text-mzansi-gold group-hover:bg-mzansi-gold group-hover:text-black transition-all overflow-hidden border border-white/10">
                  {profile?.avatarUrl || user.photoURL ? (
                    <img 
                      src={profile?.avatarUrl || user.photoURL || ''} 
                      alt={profile?.username || user.displayName || 'User'} 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon size={14} />
                  )}
                </div>
                <span className="hidden sm:inline text-[10px] font-black uppercase tracking-widest text-bento-muted group-hover:text-white transition-colors">
                  {profile?.username || user.displayName || 'Profile'}
                </span>
              </button>
              <button 
                onClick={() => logout()}
                className="h-9 w-9 flex items-center justify-center rounded-lg border border-bento-border hover:bg-white/5 transition-colors text-bento-muted hover:text-mzansi-red"
                title="Logout"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button 
              onClick={loginWithGoogle}
              className="bg-white text-black text-[10px] font-black uppercase px-4 py-2 rounded-lg hover:bg-mzansi-gold transition-colors"
            >
              Sign In
            </button>
          )}

          {isAdmin && (
            <button 
              onClick={() => setShowCommandCenter(true)}
              className="flex items-center gap-2 bg-white/5 text-white/60 border border-white/10 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all ml-2"
            >
              <Terminal size={14} />
              <span className="hidden lg:inline">Command</span>
            </button>
          )}
        </div>
      </nav>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile Menu & Sidebar always active for stability */}
        <AnimatePresence>
          {user && showMobileMenu && (
             <div className="fixed inset-0 z-[120] md:hidden">
               <motion.div 
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 onClick={() => setShowMobileMenu(false)}
                 className="absolute inset-0 bg-black/80 backdrop-blur-sm"
               />
               <motion.aside
                 initial={{ x: "-100%" }}
                 animate={{ x: 0 }}
                 exit={{ x: "-100%" }}
                 transition={{ type: "spring", damping: 25, stiffness: 200 }}
                 className="absolute left-0 top-0 bottom-0 w-72 bg-[#0a0a0b] border-r border-bento-border p-6 flex flex-col"
               >
                 <div className="flex items-center justify-between mb-8">
                   <span className="text-xl font-black uppercase italic tracking-tighter">Pulse Menu</span>
                   <button onClick={() => setShowMobileMenu(false)} className="text-bento-muted hover:text-white">
                     <X size={20} />
                   </button>
                 </div>

                 <div className="space-y-1">
                   <button
                     onClick={() => {
                       setViewMode('Explore');
                       setActiveCategory('All');
                       setShowMobileMenu(false);
                     }}
                     className={cn(
                       "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all",
                       viewMode === 'Explore'
                         ? "bg-mzansi-gold/10 text-mzansi-gold border border-mzansi-gold/20" 
                         : "text-white/40 hover:text-white hover:bg-white/5 border border-transparent"
                     )}
                   >
                     <HomeIcon size={18} />
                     <span>Explore</span>
                   </button>
                   <button
                     onClick={() => {
                       setViewMode('Portfolio');
                       setShowMobileMenu(false);
                       setSelectedMarket(null);
                     }}
                     className={cn(
                       "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all",
                       viewMode === 'Portfolio'
                         ? "bg-mzansi-gold/10 text-mzansi-gold border border-mzansi-gold/20" 
                         : "text-white/40 hover:text-white hover:bg-white/5 border border-transparent"
                     )}
                   >
                     <UserIcon size={18} />
                     <span>My Pulse</span>
                   </button>
                   <div className="h-px bg-white/5 my-4" />
                   {categories.map((cat) => (
                     <button
                       key={cat.name}
                       onClick={() => {
                         setActiveCategory(cat.name as MarketCategory | 'All');
                         setShowMobileMenu(false);
                       }}
                       className={cn(
                         "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all",
                         activeCategory === cat.name 
                           ? "bg-mzansi-gold/10 text-mzansi-gold border border-mzansi-gold/20" 
                           : "text-white/40 hover:text-white hover:bg-white/5 border border-transparent"
                       )}
                     >
                       <span className="text-lg">{cat.emoji}</span>
                       <span>{cat.name}</span>
                     </button>
                   ))}
                 </div>

                 {!user ? (
                   <button 
                     onClick={() => {
                       loginWithGoogle();
                       setShowMobileMenu(false);
                     }}
                     className="mt-auto mb-4 w-full py-4 bg-white text-black rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest shadow-xl"
                   >
                     Enter Pulse
                   </button>
                 ) : (
                   <div className="mt-auto flex flex-col gap-2 mb-4">
                     {isAdmin && (
                        <button 
                          onClick={() => {
                            setShowCommandCenter(true);
                            setShowMobileMenu(false);
                          }}
                          className="w-full py-4 bg-white/5 text-white/60 border border-white/10 rounded-xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all shadow-xl"
                        >
                          <Terminal size={14} /> Command Center
                        </button>
                      )}
                      <button 
                        onClick={() => {
                          handleOpenCreateMarket();
                          setShowMobileMenu(false);
                        }}
                        className="w-full py-4 bg-mzansi-gold/10 text-mzansi-gold border border-mzansi-gold/20 rounded-xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest"
                      >
                        <Plus size={14} /> Start Pulse
                      </button>
                   </div>
                 )}
               </motion.aside>
             </div>
          )}
        </AnimatePresence>

        {user && (
          <aside className="w-60 border-r border-bento-border hidden md:flex flex-col p-6 gap-6 overflow-y-auto shrink-0 bg-[#0a0a0b] z-20">
            <div>
              <div className="text-[10px] uppercase tracking-widest font-bold text-bento-muted mb-4">Pulse Feed</div>
              <div className="flex flex-col gap-1">
                <div 
                  onClick={() => {
                    setSelectedMarket(null);
                    setViewMode('Explore');
                    setActiveCategory('All');
                  }}
                  className={cn(
                    "sidebar-item",
                    viewMode === 'Explore' && activeCategory === 'All' ? "opacity-100 text-white font-bold" : "opacity-60"
                  )}
                >
                  <Globe size={18} />
                  <span>Global Feed</span>
                </div>
                <div 
                  onClick={() => {
                    if (!user) return loginWithGoogle();
                    setViewMode('Portfolio');
                  }}
                  className={cn(
                    "sidebar-item",
                    viewMode === 'Portfolio' ? "opacity-100 text-mzansi-gold font-bold" : "opacity-60"
                  )}
                >
                  <Briefcase size={18} />
                  <span>My Pulse</span>
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-widest font-bold text-bento-muted mb-4">Categories</div>
              <div className="flex flex-col gap-1">
                {categories.slice(1).map(cat => (
                  <div 
                    key={cat.name} 
                    onClick={() => {
                      setViewMode('Explore');
                      setActiveCategory(cat.name as any);
                    }}
                    className={cn(
                      "sidebar-item",
                      activeCategory === cat.name ? "opacity-100 text-white font-bold" : "opacity-60"
                    )}
                  >
                    <span className="text-base">{cat.emoji}</span>
                    <span>{cat.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}

        <main 
          onScroll={(e) => {
            const currentScrollY = (e.target as HTMLElement).scrollTop;
            
            // Scroll Logic: Non-intrusive menus
            if (currentScrollY > lastScrollY && currentScrollY > 60) {
              // Scrolling Down: Show Top Bar, Hide Bottom Menu
              setShowTopNav(true);
              setShowBottomNav(false);
            } else if (currentScrollY < lastScrollY) {
              // Scrolling Up: Hide Top Bar, Show Bottom Menu
              setShowTopNav(false);
              setShowBottomNav(true);
            }

            setLastScrollY(currentScrollY);
            if (currentScrollY > 100) setHasScrolled(true);
            else setHasScrolled(false);
          }}
          className="flex-1 overflow-y-auto relative bg-[#0a0a0b]"
        >
          <div className="flex flex-col flex-1 min-w-0">
            <div className="w-full">
              <div className="max-w-[1400px] mx-auto px-4 py-8 md:px-6">
            <AnimatePresence mode="wait">
              {viewMode === 'Portfolio' ? (
                <motion.div
                  key="portfolio-view"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-8 pb-20"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-3xl md:text-4xl font-black italic tracking-tighter uppercase leading-none">The Pulse Hub</h2>
                      <p className="text-[10px] text-bento-muted font-bold tracking-widest uppercase mt-2">Create & Manage Your National Topics</p>
                    </div>
                    <div className="flex gap-2">
                       <button 
                         onClick={() => handleOpenCreateMarket()}
                         className="flex items-center justify-center gap-2 px-6 py-3 bg-mzansi-gold text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white transition-all shadow-lg"
                       >
                         <Plus size={14} />
                         Start New Pulse
                       </button>
                       <button 
                         onClick={() => setViewMode('Explore')}
                         className="flex items-center justify-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all"
                       >
                         <ArrowLeft size={14} />
                         Back to Feed
                       </button>
                    </div>
                  </div>

                  {userMarkets.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 border border-white/5 rounded-[2.5rem] bg-white/[0.02]">
                      <div className="p-6 rounded-full bg-white/5 text-mzansi-gold mb-6">
                        <Plus size={48} />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tighter mb-2">You haven't sparked a pulse yet</h3>
                      <p className="text-sm text-bento-muted max-w-xs text-center mb-8">Ready to hear what the street thinks? Your voice matters.</p>
                      <button 
                        onClick={() => handleOpenCreateMarket()}
                        className="bg-mzansi-gold text-black px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-105 transition-transform shadow-2xl"
                      >
                        Post Your First Pulse
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-20">
                      {userMarkets.map((market) => (
                        <motion.div
                          layout
                          key={`portfolio-${market.id}`}
                          className="bento-card border border-white/10 group cursor-pointer hover:border-mzansi-gold/30"
                          onClick={() => {
                            setSelectedMarket(market);
                            setViewMode('Explore');
                          }}
                        >
                          <div className="flex items-start justify-between mb-6">
                            <div className="flex-1 pr-4">
                              <div className="flex items-center gap-2 mb-2">
                                <span className={cn(
                                  "text-[10px] font-black underline decoration-2 underline-offset-4 tracking-widest",
                                  market.category === 'Politics' ? 'decoration-mzansi-gold' : 
                                  market.category === 'Sports' ? 'decoration-mzansi-green' : 'decoration-white'
                                )}>
                                  {market.category}
                                </span>
                                <span className="text-[9px] text-bento-muted font-mono">{new Date(market.createdAt).toLocaleDateString()}</span>
                              </div>
                              <h3 className="text-xl font-bold leading-tight group-hover:text-mzansi-gold transition-colors">{market.title}</h3>
                            </div>
                            <div className={cn(
                              "shrink-0 px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest",
                              market.status === 'Open' ? "bg-mzansi-green/20 text-mzansi-green shadow-[0_0_10px_rgba(76,175,80,0.1)]" : "bg-white/10 text-white"
                            )}>
                              {market.status}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 mb-6">
                            {market.outcomes.slice(0, 2).map(o => (
                              <div key={o.id} className="p-4 bg-white/5 border border-white/5 rounded-2xl">
                                <div className="text-[8px] font-black uppercase text-white/30 mb-1">{o.label}</div>
                                <div className="text-2xl font-mono font-black">{o.sentimentPercentage}%</div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between pt-6 border-t border-white/5">
                            <div className="flex items-center gap-5">
                              <div className="flex items-center gap-2 text-[9px] text-bento-muted font-black uppercase tracking-widest bg-white/5 px-2.5 py-1.5 rounded-lg">
                                <VoteIcon size={12} className="text-mzansi-gold" />
                                {market.votesCount || 0} Responses
                              </div>
                              <div className="flex items-center gap-2 text-[9px] text-bento-muted font-black uppercase tracking-widest">
                                <MessageCircle size={12} />
                                {market.likesCount || 0}
                              </div>
                            </div>
                            <div className="text-mzansi-gold/50 group-hover:text-mzansi-gold group-hover:translate-x-1 transition-all">
                              <ArrowRight size={14} />
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 min-h-screen">
                  <motion.div 
                    layout
                    transition={{ 
                      layout: { duration: 0.4, ease: [0.23, 1, 0.32, 1] } 
                    }}
                    className={cn(
                      "space-y-0 lg:space-y-6 relative",
                      selectedMarket ? "lg:col-span-12" : "lg:col-span-8"
                    )}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      {selectedMarket ? (
                  <motion.div
                    key="detail-view"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex flex-col min-h-full bg-[#0a0a0b] lg:bg-transparent"
                  >
                    {/* Sticky Detail Header */}
                    <div className="sticky top-0 z-50 bg-[#0a0a0b]/80 backdrop-blur-md border-b border-white/5 flex items-center px-4 h-14">
                      <button 
                        onClick={() => setSelectedMarket(null)}
                        className="p-2 -ml-2 mr-6 text-white hover:bg-white/5 rounded-full transition-colors"
                      >
                        <ArrowLeft size={20} />
                      </button>
                      <h2 className="text-xl font-bold">Post</h2>
                    </div>

                    <div className="flex-1">
                      {/* Topic Content */}
                      <div className="p-4 lg:p-6 space-y-6 border-b border-white/5">
                        <div className="flex items-center gap-2">
                           <span className="bg-mzansi-gold text-black text-[10px] font-black px-2 py-0.5 rounded uppercase">{selectedMarket.category}</span>
                           <span className="text-bento-muted text-xs">•</span>
                           <span className="text-bento-muted text-xs font-mono">{formatDistanceToNow(new Date(selectedMarket.createdAt))} ago</span>
                        </div>
                        
                        <h2 className="text-2xl md:text-3xl font-bold leading-tight tracking-tight">{selectedMarket.title}</h2>
                        {renderSentimentTier(selectedMarket)}

                        {selectedMarket.videoUrl ? (
                          <div className="w-full rounded-2xl overflow-hidden border border-white/10 bg-black/40">
                             <VideoPlayer 
                               src={selectedMarket.videoUrl} 
                               poster={selectedMarket.imageUrl || undefined}
                               className="w-full h-auto max-h-[70vh] mx-auto" 
                             />
                           </div>
                        ) : (selectedMarket.imageUrls && selectedMarket.imageUrls.length > 0) ? (
                          <div className={cn(
                            "w-full rounded-2xl overflow-hidden border border-white/10 bg-black/40",
                            selectedMarket.imageUrls.length > 1 ? "grid grid-cols-2 gap-1" : "flex items-center justify-center"
                          )}>
                             {selectedMarket.imageUrls.slice(0, 4).map((url, i) => (
                               <div key={url + i} className="relative group cursor-zoom-in overflow-hidden" onClick={() => setEnlargedImage(url)}>
                                 <img 
                                   src={url} 
                                   alt={`${selectedMarket!.title} ${i + 1}`} 
                                   className="w-full h-full max-h-[70vh] object-cover mx-auto transition-transform duration-500 group-hover:scale-105" 
                                   referrerPolicy="no-referrer" 
                                 />
                                 <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                   <Search size={24} className="text-white drop-shadow-lg" />
                                 </div>
                               </div>
                             ))}
                          </div>
                        ) : selectedMarket.imageUrl ? (
                          <div className="w-full rounded-2xl overflow-hidden border border-white/10 bg-black/40 cursor-zoom-in group" onClick={() => setEnlargedImage(selectedMarket!.imageUrl!)}>
                             <div className="relative">
                               <img 
                                 src={selectedMarket.imageUrl} 
                                 alt={selectedMarket.title} 
                                 className="w-full h-auto max-h-[70vh] object-contain mx-auto transition-transform duration-500 group-hover:scale-[1.02]" 
                                 referrerPolicy="no-referrer" 
                               />
                               <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                 <Search size={32} className="text-white drop-shadow-lg" />
                               </div>
                             </div>
                          </div>
                        ) : null}

                        <p className="text-base text-white/70 leading-relaxed font-medium">
                          {selectedMarket.description}
                        </p>

                        <div className="space-y-4 pt-4 border-t border-white/5">
                          <h3 className="text-xs font-black uppercase tracking-widest text-white/40">Sentiment Meter</h3>
                          <div className="grid grid-cols-1 gap-3">
                            {selectedMarket.outcomes.map((outcome) => {
                              const hasVoted = userVotes[selectedMarket.id] === outcome.id;
                              const userHasVotedOnTopic = !!userVotes[selectedMarket.id];
                              const isSelectedLocal = selectedOutcomeId === outcome.id;

                              return (
                                <button
                                  key={outcome.id}
                                  disabled={castingVotes.has(selectedMarket.id) || userHasVotedOnTopic}
                                  className={cn(
                                    "p-5 rounded-2xl border text-left transition-all flex justify-between items-center outline-none relative overflow-hidden",
                                    hasVoted ? "bg-mzansi-gold/10 border-mzansi-gold" :
                                    isSelectedLocal ? "bg-mzansi-gold border-mzansi-gold text-black" :
                                    userHasVotedOnTopic ? "bg-white/2 border-white/5 cursor-default" :
                                    "bg-white/5 border-white/5 hover:border-white/20"
                                  )}
                                  onClick={() => setSelectedOutcomeId(outcome.id)}
                                >
                                  <div className="relative z-10 w-full flex justify-between items-center">
                                    <div className="flex flex-col">
                                      <span className={cn(
                                        "text-[10px] uppercase font-bold tracking-widest mb-1 opacity-60",
                                        isSelectedLocal && !hasVoted ? "text-black" : ""
                                      )}>{outcome.label}</span>
                                      <span className={cn(
                                        "text-2xl font-black font-mono tracking-tighter",
                                        hasVoted ? "text-mzansi-gold" : ""
                                      )}>{outcome.sentimentPercentage || 0}%</span>
                                    </div>
                                    <div className="text-right">
                                      <div className="text-[10px] opacity-40 font-mono italic mb-1">{outcome.voteCount || 0} Votes</div>
                                      {hasVoted && (
                                        <div className="text-[9px] font-black uppercase tracking-widest text-mzansi-gold flex items-center justify-end gap-1">
                                          <CheckCircle2 size={12} /> Your Sentiment
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {userHasVotedOnTopic && (
                                    <div 
                                      className={cn(
                                        "absolute inset-0 origin-left transition-all duration-1000",
                                        hasVoted ? "bg-mzansi-gold/5" : "bg-white/2"
                                      )}
                                      style={{ width: `${outcome.sentimentPercentage}%` }}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            disabled={castingVotes.has(selectedMarket.id) || userVotes[selectedMarket.id] || (user ? !selectedOutcomeId : false)}
                            onClick={() => {
                              if (!user) return loginWithGoogle();
                              handleCastVote(selectedMarket.id, selectedOutcomeId!);
                            }}
                            className={cn(
                              "w-full py-5 rounded-2xl font-black uppercase text-sm tracking-widest transition-all mt-2",
                              userVotes[selectedMarket.id] ? "bg-mzansi-gold/5 text-mzansi-gold/60 border border-mzansi-gold/10 pointer-events-none" : 
                              !user ? "bg-white text-black hover:bg-zinc-200" : 
                              (selectedOutcomeId ? "bg-mzansi-gold scale-x-105" : "bg-white/5 text-white/20 border border-white/5"),
                            )}
                          >
                            {userVotes[selectedMarket.id] ? "Sentiment Recorded" : 
                             castingVotes.has(selectedMarket.id) ? "Recording..." : 
                             !user ? "Sign In to Vote" :
                             "Lock in Sentiment"}
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-white/5">
                           <div className="flex items-center gap-8">
                             <button 
                               onClick={() => handleLikeMarket(selectedMarket.id)}
                               className="flex items-center gap-2 group"
                             >
                               <div className="p-2 rounded-full group-hover:bg-mzansi-red/10 transition-colors">
                                 <Heart 
                                   size={20} 
                                   className={cn("transition-colors", selectedMarket.likesCount ? "text-mzansi-red" : "text-bento-muted group-hover:text-mzansi-red")} 
                                   fill={selectedMarket.likesCount ? "currentColor" : "none"} 
                                 />
                               </div>
                               <span className="text-xs font-bold font-mono text-bento-muted">{selectedMarket.likesCount || 0}</span>
                             </button>
                             <button 
                               onClick={() => handleShare(selectedMarket.id)}
                               className="flex items-center gap-2 group"
                             >
                               <div className="p-2 rounded-full group-hover:bg-blue-400/10 transition-colors">
                                 <Share2 size={20} className="text-bento-muted group-hover:text-blue-400 transition-colors" />
                               </div>
                               <span className="text-xs font-bold font-mono text-bento-muted">{selectedMarket.sharesCount || 0}</span>
                             </button>

                             {/* FollowButton removed from topic header as per user request */}

                             {isAdmin && (
                               <div className="flex items-center gap-2 border-l border-white/10 pl-6 ml-2">
                                 <button 
                                   onClick={() => handleEditMarket(selectedMarket)}
                                   className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/60 hover:text-white transition-all"
                                   title="Edit Topic"
                                 >
                                   <Pencil size={18} />
                                 </button>
                                 <button 
                                   onClick={() => handleDeleteMarket(selectedMarket.id)}
                                   className="p-2 bg-mzansi-red/5 hover:bg-mzansi-red/10 rounded-full text-mzansi-red/60 hover:text-mzansi-red transition-all"
                                   title="Delete Topic"
                                 >
                                   <Trash2 size={18} />
                                 </button>
                               </div>
                             )}
                           </div>
                           <div className="text-[10px] text-bento-muted font-bold uppercase tracking-widest">
                             {selectedMarket.marketType === 'National' ? 'Official National Pulse' : 'Street Sentiment'}
                           </div>
                        </div>
                      </div>

                      {/* Comments Feed Area */}
                      <div className="pb-32">
                        <div className="p-4 border-b border-white/5 bg-black/10 flex items-center justify-between">
                           <h3 className="text-xs font-black uppercase tracking-widest text-bento-muted">Weigh In</h3>
                           <div className="flex items-center gap-4 text-[10px] text-white/40 font-bold uppercase tracking-widest">
                             <span>Most Relevant</span>
                             <ChevronDown size={14} />
                           </div>
                        </div>
                        
                        <div className="divide-y divide-white/5">
                          {comments.length === 0 ? (
                            <div className="py-20 flex flex-col items-center text-center px-4">
                              <MessageSquare size={40} className="text-white/5 mb-4" />
                              <p className="text-sm text-white/30 font-medium">No one has weighed in yet. Be the first to share your thoughts.</p>
                            </div>
                          ) : (
                            comments.filter(c => !c.parentId).map(c => (
                              <div key={c.id} className="group/comment border-b border-white/5 last:border-0">
                                <div className="p-4 flex gap-3 hover:bg-white/[0.02] transition-colors relative">
                                  {/* Connector Line for Replies if needed or just flat with margin */}
                                  <div className="absolute left-[33px] top-[54px] bottom-0 w-0.5 bg-white/5 group-last/comment:hidden" />
                                  
                                  <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-full bg-white/5 border border-white/5 text-[10px] font-black uppercase text-white/60 overflow-hidden z-10">
                                    {c.avatarUrl ? (
                                      <img src={c.avatarUrl} alt={c.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                    ) : (
                                      c.username.substring(0, 2)
                                    )}
                                  </div>
                                  <div className="flex-1 space-y-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2 truncate">
                                        <span className="text-[13px] font-black text-white">{c.username}</span>
                                        <span className="text-[11px] text-bento-muted truncate">@{c.username.toLowerCase().replace(/\s+/g, '')}</span>
                                        <span className="text-[10px] text-bento-muted shrink-0">· {formatDistanceToNow(new Date(c.timestamp))}</span>
                                      </div>
                                      <button className="text-white/20 hover:text-white transition-colors">
                                        <MoreHorizontal size={14} />
                                      </button>
                                    </div>

                                    <p className="text-[14px] text-white/90 leading-normal">
                                      {c.content}
                                    </p>

                                    {c.mediaUrl && (
                                      <div className="mt-3 rounded-2xl overflow-hidden border border-white/10 bg-black/40 w-fit max-w-full">
                                        {c.mediaType === 'video' ? (
                                          <video src={c.mediaUrl} controls className="max-h-80 w-auto" />
                                        ) : (
                                          <img src={c.mediaUrl} alt="" className="max-h-80 w-auto object-contain" referrerPolicy="no-referrer" />
                                        )}
                                      </div>
                                    )}

                                    <div className="flex items-center gap-8 pt-2">
                                      <button 
                                        onClick={() => setReplyingTo(c)}
                                        className="flex items-center gap-2 text-bento-muted hover:text-mzansi-gold transition-colors group/act"
                                      >
                                        <div className="p-2 rounded-full group-hover/act:bg-mzansi-gold/10">
                                          <MessageCircle size={16} />
                                        </div>
                                        <span className="text-[11px] font-bold font-mono">
                                          {comments.filter(reply => reply.parentId === c.id).length}
                                        </span>
                                      </button>
                                      <button className="flex items-center gap-2 text-bento-muted hover:text-mzansi-green transition-colors group/act">
                                        <div className="p-2 rounded-full group-hover/act:bg-mzansi-green/10">
                                          <Repeat2 size={16} />
                                        </div>
                                      </button>
                                      <button 
                                        onClick={() => handleLikeComment(c.id)}
                                        className={cn(
                                          "flex items-center gap-2 transition-colors group/act",
                                          c.likesCount ? "text-mzansi-red" : "text-bento-muted hover:text-mzansi-red"
                                        )}
                                      >
                                        <div className={cn(
                                          "p-2 rounded-full",
                                          c.likesCount ? "bg-mzansi-red/10" : "group-hover/act:bg-mzansi-red/10"
                                        )}>
                                          <Heart size={16} fill={c.likesCount ? "currentColor" : "none"} />
                                        </div>
                                        <span className="text-[11px] font-bold font-mono">{c.likesCount || 0}</span>
                                      </button>
                                      <button className="flex items-center gap-2 text-bento-muted hover:text-blue-400 transition-colors group/act">
                                        <div className="p-2 rounded-full group-hover/act:bg-blue-400/10">
                                          <Share size={16} />
                                        </div>
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* Threads/Replies */}
                                {comments.filter(reply => reply.parentId === c.id).map(reply => (
                                  <div key={reply.id} className="p-4 pl-16 flex gap-3 hover:bg-white/[0.01] transition-colors relative">
                                    <div className="h-8 w-8 shrink-0 flex items-center justify-center rounded-full bg-white/5 border border-white/5 text-[9px] font-black uppercase text-white/60 overflow-hidden">
                                      {reply.avatarUrl ? (
                                        <img src={reply.avatarUrl} alt={reply.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                      ) : (
                                        reply.username.substring(0, 2)
                                      )}
                                    </div>
                                    <div className="flex-1 space-y-1 min-w-0">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2 truncate">
                                          <span className="text-[12px] font-black text-white">{reply.username}</span>
                                          <span className="text-[10px] text-bento-muted truncate">· {formatDistanceToNow(new Date(reply.timestamp))}</span>
                                        </div>
                                      </div>
                                      <p className="text-[13px] text-white/80 leading-normal">
                                        {reply.content}
                                      </p>
                                      
                                      <div className="flex items-center gap-6 pt-1">
                                        <button 
                                          onClick={() => handleLikeComment(reply.id)}
                                          className="flex items-center gap-1.5 text-bento-muted hover:text-mzansi-red transition-colors"
                                        >
                                          <Heart size={12} fill={reply.likesCount ? "currentColor" : "none"} className={cn(reply.likesCount && "text-mzansi-red")} />
                                          <span className="text-[10px] font-bold">{reply.likesCount || 0}</span>
                                        </button>
                                        <button 
                                          onClick={() => setReplyingTo(c)}
                                          className="text-bento-muted hover:text-mzansi-gold transition-colors text-[10px] font-bold"
                                        >
                                          Reply
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Sticky Comment Input (X-Style Expanded) */}
                    <div className="sticky bottom-0 bg-[#0a0a0b] border-t border-white/5 p-4 py-2">
                      {user ? (
                        <div className="space-y-3">
                          {replyingTo && (
                            <div className="flex items-center justify-between bg-mzansi-gold/5 px-3 py-1.5 rounded-lg border border-mzansi-gold/10">
                              <span className="text-[10px] font-bold text-mzansi-gold">
                                Replying to <span className="underline">@{replyingTo.username}</span>
                              </span>
                              <button onClick={() => setReplyingTo(null)} className="text-mzansi-gold">
                                <X size={12} />
                              </button>
                            </div>
                          )}

                          {commentMediaPreview && (
                            <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-white/20">
                               <img src={commentMediaPreview} alt="Preview" className="w-full h-full object-cover" />
                               <button 
                                 onClick={() => { setCommentMediaPreview(null); setCommentMedia(null); setCommentMediaFile(null); }}
                                 className="absolute top-1 right-1 p-1 bg-black/60 rounded-full text-white"
                               >
                                 <X size={12} />
                               </button>
                               {isUploading && (
                                 <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                   <Activity size={16} className="animate-spin text-mzansi-gold" />
                                 </div>
                               )}
                            </div>
                          )}

                          <div className="flex items-start gap-3 pt-2">
                             <div className="h-9 w-9 shrink-0 flex items-center justify-center rounded-full bg-white/5 border border-white/5 text-[10px] font-black uppercase text-white/60 overflow-hidden">
                              {profile?.avatarUrl ? (
                                <img src={profile.avatarUrl} alt="Me" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                (profile?.username || 'V').substring(0, 2)
                              )}
                            </div>
                            <div className="flex-1 flex flex-col gap-3">
                              <textarea 
                                placeholder={replyingTo ? "Weigh in with a reply..." : "Weigh in..."}
                                value={newComment}
                                onChange={(e) => {
                                  setNewComment(e.target.value);
                                  e.target.style.height = 'auto';
                                  e.target.style.height = e.target.scrollHeight + 'px';
                                }}
                                rows={1}
                                className="w-full bg-transparent border-none p-0 py-1.5 text-lg text-white placeholder-white/30 focus:ring-0 outline-none resize-none overflow-hidden"
                              />
                              
                              <div className="flex items-center justify-between pt-2 border-t border-white/5">
                                <div className="flex items-center gap-1">
                                  <button 
                                    onClick={() => commentFileInputRef.current?.click()}
                                    className="p-2 hover:bg-mzansi-gold/10 rounded-full text-mzansi-gold transition-colors"
                                  >
                                    <ImageIcon size={18} />
                                  </button>
                                  <button className="p-2 hover:bg-mzansi-gold/10 rounded-full text-mzansi-gold transition-colors">
                                    <Video size={18} />
                                  </button>
                                  <button className="p-2 hover:bg-mzansi-gold/10 rounded-full text-mzansi-gold transition-colors">
                                    <Smile size={18} />
                                  </button>
                                  <button className="p-2 hover:bg-mzansi-gold/10 rounded-full text-mzansi-gold transition-colors">
                                    <MapPin size={18} />
                                  </button>
                                </div>

                                <button 
                                  onClick={handleAddComment}
                                  disabled={(!newComment.trim() && !commentMedia) || isUploading}
                                  className="w-10 h-10 flex items-center justify-center bg-mzansi-gold text-black rounded-full hover:bg-white transition-all disabled:opacity-50 shadow-lg shadow-mzansi-gold/20"
                                  title={replyingTo ? 'Reply' : 'Post'}
                                >
                                  <Send size={18} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button 
                          onClick={loginWithGoogle}
                          className="w-full py-4 bg-white text-black font-black uppercase text-sm rounded-full hover:bg-mzansi-gold transition-all"
                        >
                          Sign In to weigh in
                        </button>
                      )}
                      <input 
                        type="file" 
                        ref={commentFileInputRef} 
                        onChange={handleCommentMediaSelect} 
                        className="hidden" 
                        accept="image/*,video/*" 
                      />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="feed-view"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-6"
                  >
                    {/* Pulse Type Selection Tabs (X-Style) - Fixed Sticky */}
                    <div 
                      className="sticky top-0 z-40 bg-[#0a0a0b]/80 backdrop-blur-md border-b border-white/5 mb-4"
                    >
                      <div className="flex items-center w-full px-1">
                        <div className="flex-1 flex">
                          <button 
                            onClick={() => setActiveTypeTab('National')}
                            className="flex-1 relative py-4 flex flex-col items-center justify-center transition-colors group"
                          >
                            <span className={cn(
                              "text-[10px] font-bold uppercase tracking-widest transition-colors",
                              activeTypeTab === 'National' ? "text-white" : "text-bento-muted group-hover:text-white"
                            )}>
                              National Interest
                            </span>
                            {activeTypeTab === 'National' && (
                              <motion.div 
                                layoutId="activeTab"
                                className="absolute bottom-0 h-1 w-16 bg-white rounded-full"
                              />
                            )}
                          </button>
                          <button 
                            onClick={() => setActiveTypeTab('Street')}
                            className="flex-1 relative py-4 flex flex-col items-center justify-center transition-colors group"
                          >
                            <span className={cn(
                              "text-[10px] font-bold uppercase tracking-widest transition-colors",
                              activeTypeTab === 'Street' ? "text-white" : "text-bento-muted group-hover:text-white"
                            )}>
                              The Streets
                            </span>
                            {activeTypeTab === 'Street' && (
                              <motion.div 
                                layoutId="activeTab"
                                className="absolute bottom-0 h-1 w-16 bg-mzansi-gold rounded-full"
                              />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {filteredMarkets.length === 0 ? (
                      <motion.div 
                        key="empty"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col items-center justify-center p-12 text-center bento-card border-dashed border-2"
                      >
                        <div className="w-16 h-16 rounded-full bg-white/5 border border-bento-border flex items-center justify-center mb-4">
                          <Globe size={32} className="text-bento-muted" />
                        </div>
                        <h3 className="text-lg font-bold mb-2">Clean Slate</h3>
                        <p className="text-sm text-bento-muted max-w-md mx-auto mb-6">
                          There are no active topics in the Pulse database yet. 
                          {isAdmin ? " As an admin, you can start by creating the first topic." : " Be the first to start the national conversation."}
                        </p>
                        <button 
                          onClick={() => {
                            if (!user) return loginWithGoogle();
                            setShowAdminPanel(true);
                          }}
                          className="bg-mzansi-gold text-black px-6 py-2 rounded-lg font-bold text-xs uppercase tracking-widest hover:scale-105 transition-transform"
                        >
                          {isAdmin ? "Create First Topic" : "Start a Street Pulse"}
                        </button>
                      </motion.div>
                    ) : (
                      <>
                        {(() => {
                          const validMarkets = markets.filter(m => m && m.category);
                          const categoriesWithTopics = Array.from(new Set(validMarkets.map(m => m.category)));
                          const highlightMarkets = categoriesWithTopics.map(cat => 
                            validMarkets.find(m => m.category === cat && (m.marketType === 'National' || !m.marketType))
                          ).filter(Boolean) as Market[];

                          const isNormalSearch = activeCategory !== 'All' || searchQuery !== '';
                          const market = isNormalSearch ? filteredMarkets[0] : (highlightMarkets[heroIndex] || filteredMarkets[0]);
                          const isFeatured = activeCategory === 'All' && searchQuery === '' && activeTypeTab === 'National';
                          
                          if (!isFeatured || !market) return null;

                          return (
                            <motion.div
                              layout
                              key={`hero-${market.id}`}
                              initial={{ opacity: 0, scale: 0.98 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ duration: 0.5 }}
                              className="hidden lg:flex bento-card flex-col group overflow-hidden p-0 mb-6 border-mzansi-gold/20 cursor-pointer"
                              onClick={() => setSelectedMarket(market)}
                            >
                              {market.videoUrl ? (
                                <div className="w-full h-[400px] md:h-[500px] overflow-hidden relative bg-black">
                                  <VideoPlayer 
                                    src={market.videoUrl} 
                                    poster={market.imageUrl || undefined}
                                    className="w-full h-full" 
                                  />
                                </div>
                              ) : market.imageUrls && market.imageUrls.length > 0 ? (
                                <div className={cn(
                                  "w-full overflow-hidden relative",
                                  market.imageUrls.length > 1 ? "grid grid-cols-2 h-[400px] md:h-[500px] gap-1" : "h-[400px] md:h-[500px]"
                                )}>
                                  {market.imageUrls.slice(0, 4).map((url, i) => (
                                    <img 
                                      key={i}
                                      src={url} 
                                      alt={`${market.title} ${i + 1}`} 
                                      className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                                      referrerPolicy="no-referrer"
                                    />
                                  ))}
                                  {!isNormalSearch && highlightMarkets.length > 1 && (
                                    <div className="absolute bottom-4 right-6 flex gap-1.5 z-20">
                                      {highlightMarkets.map((_, idx) => (
                                        <div 
                                          key={idx}
                                          className={cn(
                                            "h-1 rounded-full transition-all duration-500",
                                            idx === heroIndex ? "w-6 bg-mzansi-gold" : "w-1.5 bg-white/20"
                                          )}
                                        />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ) : market.imageUrl ? (
                                <div className="w-full h-[400px] md:h-[500px] overflow-hidden relative">
                                  <img 
                                    src={market.imageUrl} 
                                    alt={market.title} 
                                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                                    referrerPolicy="no-referrer"
                                  />
                                  {!isNormalSearch && highlightMarkets.length > 1 && (
                                    <div className="absolute bottom-4 right-6 flex gap-1.5 z-20">
                                      {highlightMarkets.map((_, idx) => (
                                        <div 
                                          key={idx}
                                          className={cn(
                                            "h-1 rounded-full transition-all duration-500",
                                            idx === heroIndex ? "w-6 bg-mzansi-gold" : "w-1.5 bg-white/20"
                                          )}
                                        />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ) : null}
                              <div className="p-6 md:p-8">
                                <div className="flex items-center gap-3 mb-4">
                                  <span className={cn(
                                    "text-[10px] font-extrabold px-2 py-1 rounded text-black uppercase",
                                    market.category === 'Politics' ? 'bg-mzansi-gold' : 
                                    market.category === 'Sports' ? 'bg-mzansi-green text-white' : 'bg-white'
                                  )}>
                                    {market.category}
                                  </span>
                                  <span className={cn(
                                    "text-[10px] font-mono uppercase tracking-wider",
                                    market.status === 'Closed' ? "text-mzansi-red font-black" : "text-bento-muted"
                                  )}>
                                    {market.status === 'Closed' ? 'Pulse Closed' : 'Highlight Pulse'} • {market.status === 'Closed' ? 'Ended' : 'Ends'} {new Date(market.endTime).toLocaleDateString('en-ZA', { month: 'short', day: 'numeric', year: 'numeric' })}
                                  </span>
                                </div>
                                
                                <h2 className={cn(
                                  "text-3xl md:text-5xl font-black leading-tight mb-6 group-hover:text-mzansi-gold transition-colors",
                                  market.status === 'Closed' && "opacity-80"
                                )}>
                                  {market.title} {market.status === 'Closed' && '🔒'}
                                </h2>
                                
                                <p className="text-sm text-bento-muted mb-8 line-clamp-2 max-w-2xl leading-relaxed italic border-l-2 border-mzansi-gold pl-4 py-1">
                                  {market.description}
                                </p>

                                <div className="mb-8 grid grid-cols-2 gap-4">
                                  {market.outcomes.map(o => (
                                    <button
                                      key={o.id}
                                      disabled={castingVotes.has(market.id) || market.status === 'Closed'}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (!user) return loginWithGoogle();
                                        handleCastVote(market.id, o.id);
                                      }}
                                      className={cn(
                                        "group/vote relative p-4 rounded-2xl border transition-all overflow-hidden z-20",
                                        market.status === 'Closed' 
                                          ? (o.id === market.winningOutcomeId ? "bg-mzansi-gold/20 border-mzansi-gold shadow-[0_0_20px_rgba(255,184,0,0.2)] font-black" : "bg-white/2 border-white/5 opacity-50 grayscale cursor-not-allowed")
                                          : "bg-white/5 border-white/10 hover:border-mzansi-gold/50 hover:bg-mzansi-gold/5 transition-all"
                                      )}
                                    >
                                      <div className="relative z-10 flex flex-col items-start transition-transform group-hover/vote:-translate-y-0.5">
                                        <div className="flex items-center gap-2 mb-1">
                                          <span className="text-[10px] font-black uppercase text-mzansi-gold tracking-widest">{o.label}</span>
                                          {market.status === 'Closed' && o.id === market.winningOutcomeId && (
                                            <span className="bg-black text-mzansi-gold text-[8px] px-1.5 py-0.5 rounded-full font-black border border-mzansi-gold animate-pulse">WINNER</span>
                                          )}
                                        </div>
                                        <span className="text-3xl font-mono font-black">{o.sentimentPercentage}%</span>
                                        <span className="text-[9px] text-bento-muted font-bold mt-2 uppercase tracking-tighter opacity-0 group-hover/vote:opacity-100 transition-opacity">
                                          {market.status === 'Closed' ? 'Result Frozen' : 'Cast Sentiment'} • {o.voteCount || 0} Votes
                                        </span>
                                      </div>
                                      {market.status !== 'Closed' && (
                                        <div className="absolute top-0 right-0 p-3 opacity-20 group-hover/vote:opacity-100 transition-opacity">
                                          <ArrowRight size={16} className="-rotate-45" />
                                        </div>
                                      )}
                                      {market.status === 'Closed' && o.id === market.winningOutcomeId && (
                                        <div className="absolute -bottom-2 -right-2 opacity-10">
                                           <Zap size={60} className="text-mzansi-gold fill-mzansi-gold" />
                                        </div>
                                      )}
                                    </button>
                                  ))}
                                </div>
                                
                                <div className="flex items-center justify-between pt-6 border-t border-bento-border">
                                  <div className="flex items-center gap-6">
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); handleLikeMarket(market.id); }}
                                      className="flex items-center gap-2 group/action"
                                    >
                                      <div className="p-2 rounded-full bg-white/5 group-hover/action:bg-mzansi-red/10 group-hover/action:text-mzansi-red transition-all">
                                        <Heart size={16} fill={market.likesCount ? "currentColor" : "none"} />
                                      </div>
                                      <span className="text-[10px] font-black font-mono text-bento-muted group-hover/action:text-mzansi-red">{market.likesCount || 0}</span>
                                    </button>

                                    <button 
                                      onClick={(e) => { e.stopPropagation(); setSelectedMarket(market); }}
                                      className="flex items-center gap-2 group/action"
                                    >
                                      <div className="p-2 rounded-full bg-white/5 group-hover/action:bg-mzansi-gold/10 group-hover/action:text-mzansi-gold transition-all">
                                        <MessageCircle size={16} />
                                      </div>
                                      <span className="text-[10px] font-black font-mono text-bento-muted group-hover/action:text-mzansi-gold">Comment</span>
                                    </button>

                                    <button 
                                      onClick={(e) => { e.stopPropagation(); handleShare(market.id); }}
                                      className="flex items-center gap-2 group/action"
                                    >
                                      <div className="p-2 rounded-full bg-white/5 group-hover/action:bg-blue-500/10 group-hover/action:text-blue-500 transition-all">
                                        <Share2 size={16} />
                                      </div>
                                      <span className="text-[10px] font-black font-mono text-bento-muted group-hover/action:text-blue-500">{market.sharesCount || 0}</span>
                                    </button>
                                    
                                    {isAdmin && (
                                      <div className="flex items-center gap-3 border-l border-white/5 pl-6 ml-2">
                                        <button 
                                          onClick={(e) => { e.stopPropagation(); handleEditMarket(market); }}
                                          className="p-2 bg-white/5 hover:bg-white/10 rounded text-white/40 hover:text-white transition-all"
                                          title="Edit Topic"
                                        >
                                          <Pencil size={15} />
                                        </button>
                                        <button 
                                          onClick={(e) => { e.stopPropagation(); handleDeleteMarket(market.id); }}
                                          className="p-2 bg-mzansi-red/5 hover:bg-mzansi-red/10 rounded text-mzansi-red/40 hover:text-mzansi-red transition-all"
                                          title="Delete Topic"
                                        >
                                          <Trash2 size={15} />
                                        </button>
                                      </div>
                                    )}

                                    <FollowButton 
                                      followingId={market.creatorId}
                                      marketId={market.id}
                                      currentUserId={user?.uid}
                                      followingList={followingList}
                                      followedTopics={followedTopics}
                                      onFollow={handleFollowUser}
                                      onFollowTopic={handleFollowTopic}
                                    />
                                  </div>
                                  
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); setSelectedMarket(market); }}
                                    className="text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                                  >
                                    Join Conversation <ArrowRight size={12} className="inline ml-1" />
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })()}

                        {/* Topic Grid */}
                        <div className={cn(
                          "flex flex-col gap-4 lg:gap-6",
                          filterMode !== 'Home' ? "lg:grid lg:grid-cols-3" : "lg:grid lg:grid-cols-2"
                        )}>
                {filterMode !== 'Home' ? (
                  <div className="lg:col-span-3 space-y-3">
                    {filteredMarkets.map(m => (
                      <motion.div 
                        key={m.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => setSelectedMarket(m)}
                        className="p-5 bg-white/5 border border-white/5 hover:border-mzansi-gold/30 hover:bg-white/[0.07] transition-all rounded-2xl cursor-pointer flex items-center justify-between group gap-4"
                      >
                        <div className="flex items-center gap-5 flex-1 min-w-0">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 border border-white/5",
                            m.creatorAvatarUrl ? "bg-white/5" : "bg-mzansi-gold/10 text-mzansi-gold"
                          )}>
                             {m.creatorAvatarUrl ? (
                               <img src={m.creatorAvatarUrl} alt="" className="w-full h-full object-cover rounded-lg" referrerPolicy="no-referrer" />
                             ) : (
                               "🇿🇦"
                             )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                               <span className="text-[9px] uppercase font-black text-mzansi-gold tracking-widest">{m.category} Pulse</span>
                               <span className="text-white/10">•</span>
                               <span className="text-[9px] font-mono text-white/30 uppercase tracking-tighter">{m.votesCount || 0} Responses</span>
                            </div>
                            <h4 className="text-sm font-bold text-white/90 group-hover:text-mzansi-gold transition-colors tracking-tight break-words">{m.title}</h4>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="hidden sm:block text-right pr-2">
                            <FollowButton 
                              followingId={m.creatorId}
                              marketId={m.id}
                              currentUserId={user?.uid}
                              followingList={followingList}
                              followedTopics={followedTopics}
                              onFollow={handleFollowUser}
                              onFollowTopic={handleFollowTopic}
                            />
                          </div>
                          <ArrowRight size={16} className="text-white/10 group-hover:text-mzansi-gold transform group-hover:translate-x-1 transition-all shrink-0" />
                        </div>
                      </motion.div>
                    ))}
                    {filteredMarkets.length === 0 && (
                      <div className="py-20 text-center">
                        <div className="text-white/10 font-black uppercase tracking-[0.2em] text-sm italic">Pulse Database Offline</div>
                        <p className="text-white/5 text-[10px] mt-2 font-bold uppercase">No matching headlines discovered</p>
                      </div>
                    )}
                  </div>
                ) : filteredMarkets.map((market, index) => {
                  const isFirst = index === 0 && activeCategory === 'All' && searchQuery === '' && filterMode === 'Home';
                  return (
                    <motion.div
                      layout
                      key={market.id}
                      className={cn(
                        "flex flex-col group cursor-pointer transition-all",
                        // Social Feed Style (Mobile)
                        "border-b border-white/5 pb-6 mb-4 pl-0 pr-4 lg:px-6 lg:pb-6 lg:mb-0",
                        // Bento Card Style (Desktop)
                        "lg:bento-card lg:border lg:bg-bento-card lg:rounded-2xl lg:shadow-xl",
                        isFirst ? "lg:hidden" : ""
                      )}
                      onClick={() => setSelectedMarket(market)}
                    >
                      <div className="flex items-start gap-4 h-full">
                        {/* Category Icon / Avatar Sidebar (Mobile only mostly) */}
                        <div className="flex flex-col items-center gap-2 relative shrink-0">
                          <div className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-inner overflow-hidden border border-white/5",
                            market.creatorAvatarUrl ? "bg-white/5" : (
                              market.category === 'Politics' ? 'bg-mzansi-gold/20 text-mzansi-gold' :
                              market.category === 'Sports' ? 'bg-mzansi-green/20 text-mzansi-green' :
                              market.category === 'Entertainment' ? 'bg-mzansi-red/20 text-mzansi-red' :
                              'bg-blue-500/20 text-blue-400'
                            )
                          )}>
                             {market.creatorAvatarUrl ? (
                               <img src={market.creatorAvatarUrl} alt="Creator" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                             ) : (
                               categories.find(c => c.name === market.category)?.emoji || "🇿🇦"
                             )}
                          </div>
                          {market.creatorAvatarUrl && (
                             <div className="absolute top-8 right-0 w-4 h-4 bg-mzansi-gold rounded-full flex items-center justify-center border-2 border-[#0a0a0b] z-10">
                               <span className="text-[7px]">{categories.find(c => c.name === market.category)?.emoji || "🇿🇦"}</span>
                             </div>
                          )}
                          <div className="w-[1px] flex-1 bg-white/5 lg:hidden"></div>
                        </div>

                        <div className="flex-1 flex flex-col">
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                "text-[11px] font-black hover:underline uppercase tracking-tight",
                                market.category === 'Politics' ? 'text-mzansi-gold' :
                                market.category === 'Sports' ? 'text-mzansi-green' :
                                market.category === 'Entertainment' ? 'text-mzansi-red' :
                                'text-white'
                              )}>{market.category} Pulse</span>
                              <span className="text-[10px] text-bento-muted">•</span>
                              <span className="text-[10px] text-bento-muted font-mono uppercase tracking-tighter">
                                {new Date(market.createdAt).toLocaleDateString('en-ZA', { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                            <FollowButton 
                              followingId={market.creatorId}
                              marketId={market.id}
                              currentUserId={user?.uid}
                              followingList={followingList}
                              followedTopics={followedTopics}
                              onFollow={handleFollowUser}
                              onFollowTopic={handleFollowTopic}
                            />
                          </div>
               
                          <h3 className={cn(
                            "font-black leading-tight tracking-tight text-white group-hover:text-mzansi-gold transition-colors mb-3",
                            filterMode !== 'Home' 
                              ? "text-xl md:text-2xl md:mb-4" 
                              : (isFirst ? "text-xl md:text-3xl" : "text-base md:text-lg")
                          )}>
                            {market.title}
                          </h3>
                          
                          {filterMode === 'Home' && renderSentimentTier(market)}

                          {/* Media Attachment style */}
                          {market.videoUrl ? (
                            <div className={cn(
                              "w-full rounded-xl overflow-hidden border border-white/10 mb-4 bg-black/20 flex items-center justify-center",
                              filterMode !== 'Home' ? "aspect-video" : ""
                            )}>
                               <VideoPlayer 
                                 src={market.videoUrl} 
                                 poster={market.imageUrl || undefined}
                                 className="w-full h-auto max-h-[500px]" 
                               />
                            </div>
                          ) : market.imageUrls && market.imageUrls.length > 0 ? (
                            <div className={cn(
                              "w-full rounded-xl overflow-hidden border border-white/10 mb-4 bg-black/20",
                              market.imageUrls.length > 1 ? "grid grid-cols-2 gap-1" : "flex items-center justify-center",
                              filterMode !== 'Home' ? "aspect-video" : ""
                            )}>
                               {market.imageUrls.slice(0, 4).map((url, i) => (
                                 <img 
                                   key={url + i}
                                   src={url} 
                                   className="w-full h-full object-cover" 
                                   referrerPolicy="no-referrer" 
                                 />
                               ))}
                            </div>
                          ) : market.imageUrl ? (
                            <div className={cn(
                              "w-full rounded-xl overflow-hidden border border-white/10 mb-4 bg-black/20 flex items-center justify-center",
                              filterMode !== 'Home' ? "aspect-video" : ""
                            )}>
                               <img 
                                 src={market.imageUrl} 
                                 className="w-full h-full object-cover" 
                                 referrerPolicy="no-referrer" 
                               />
                            </div>
                          ) : filterMode !== 'Home' ? (
                            <div className="w-full aspect-video rounded-xl overflow-hidden border border-white/5 mb-4 bg-gradient-to-br from-white/5 to-white/[0.02] flex items-center justify-center text-white/5 italic font-black uppercase tracking-widest text-[8px]">
                              {market.category}
                            </div>
                          ) : null}

                          <div className="mt-auto">
                            {/* Live Poll / Sentiment in Feed */}
                            <div className={cn(
                              "mt-2 mb-4",
                              (market.outcomes || []).length <= 2 ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"
                            )}>
                              {(market.outcomes || []).map((o) => {
                                const hasVoted = userVotes[market.id] === o.id;
                                const userVotedOnOther = userVotes[market.id] && userVotes[market.id] !== o.id;
                                const userHasVotedOnTopic = !!userVotes[market.id];

                                return (
                                  <button 
                                    key={o.id} 
                                    disabled={castingVotes.has(market.id) || userHasVotedOnTopic}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (!user) return loginWithGoogle();
                                      handleCastVote(market.id, o.id);
                                    }}
                                    className={cn(
                                      "border rounded-xl p-2.5 text-left transition-all group/v relative overflow-hidden z-20",
                                      market.outcomes.length <= 2 ? "flex-1" : "w-full",
                                      hasVoted ? "bg-mzansi-gold/20 border-mzansi-gold shadow-[0_0_15px_rgba(255,193,7,0.1)]" : 
                                      userVotedOnOther ? "bg-white/5 border-white/5 opacity-50" :
                                      "bg-white/5 border-white/5 hover:border-mzansi-gold/30 hover:bg-mzansi-gold/5"
                                    )}
                                  >
                                    <div className="relative z-10 flex justify-between items-center">
                                      <div className="flex items-center gap-2">
                                        <span className={cn(
                                          "text-[8px] lg:text-[7px] uppercase font-black tracking-widest",
                                          hasVoted ? "text-mzansi-gold" : "text-bento-muted group-hover/v:text-mzansi-gold"
                                        )}>
                                          {o.label}
                                        </span>
                                        {hasVoted && <div className="w-1 h-1 rounded-full bg-mzansi-gold" />}
                                      </div>
                                      <span className={cn(
                                        "text-xs font-mono font-black",
                                        hasVoted ? "text-mzansi-gold" : ""
                                      )}>
                                        {o.sentimentPercentage}%
                                      </span>
                                    </div>
                                    {/* Subtle progress bar background */}
                                    <div 
                                      className={cn(
                                        "absolute inset-0 origin-left transition-all duration-1000",
                                        hasVoted ? "bg-mzansi-gold/10" : "bg-white/5"
                                      )}
                                      style={{ width: `${o.sentimentPercentage}%` }}
                                    />
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex items-center justify-between mt-4">
                              <div className="flex items-center gap-6 lg:gap-4">
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleLikeMarket(market.id); }}
                                  className="flex items-center gap-2 group/act text-bento-muted hover:text-mzansi-red transition-colors"
                                >
                                  <Heart size={16} className={cn("transition-all", market.likesCount ? "scale-110" : "")} fill={market.likesCount ? "currentColor" : "none"} />
                                  <span className="text-[10px] font-mono font-bold">{market.likesCount || 0}</span>
                                </button>
                                
                                <button 
                                  onClick={(e) => { e.stopPropagation(); setSelectedMarket(market); }}
                                  className="flex items-center gap-2 group/act text-bento-muted hover:text-mzansi-gold transition-colors"
                                >
                                  <MessageCircle size={16} />
                                  <span className="text-[10px] font-mono font-bold">Engage</span>
                                </button>

                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleShare(market.id); }}
                                  className="flex items-center gap-2 group/act text-bento-muted hover:text-blue-400 transition-colors"
                                >
                                  <Share2 size={16} />
                                  <span className="text-[10px] font-mono font-bold">{market.sharesCount || 0}</span>
                                </button>

                                {isAdmin && (
                                  <div className="flex items-center gap-3 border-l border-white/5 pl-4 ml-1">
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); handleEditMarket(market); }}
                                      className="p-1.5 bg-white/5 hover:bg-white/10 rounded text-white/40 hover:text-white transition-all"
                                      title="Edit Topic"
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); handleDeleteMarket(market.id); }}
                                      className="p-1.5 bg-mzansi-red/5 hover:bg-mzansi-red/10 rounded text-mzansi-red/40 hover:text-mzansi-red transition-all"
                                      title="Delete Topic"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                )}
                              </div>
                              <ArrowRight size={14} className="text-white/10 group-hover:text-mzansi-gold transform transition-all group-hover:translate-x-1" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <AnimatePresence>
              {/* Right Side Articles and Trending - Animated Sidebar */}
              {filterMode === 'Home' && !selectedMarket && (
                <motion.div 
                  key="sidebar"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.3 }}
                  className="lg:col-span-4 space-y-6"
                >
                <div className="bento-card">
                  <h3 className="text-xs font-black uppercase tracking-widest text-mzansi-gold mb-6 pb-2 border-b border-bento-border/50">Latest Topics</h3>
                  <div className="space-y-4">
                    {markets.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 4).map((m, i) => (
                      <div 
                        key={m.id} 
                        onClick={() => setSelectedMarket(m)}
                        className="group cursor-pointer flex gap-3 items-start border-b border-bento-border/30 pb-4 last:border-0"
                      >
                        <div className="text-mzansi-gold font-mono font-bold text-lg mt-1">0{i+1}</div>
                        <div>
                          <h4 className="text-sm font-bold leading-tight group-hover:text-mzansi-gold transition-colors">{m.title}</h4>
                          <div className="mt-2 flex items-center gap-2 text-[9px] text-bento-muted uppercase tracking-tighter">
                            <span>{m.category}</span>
                            <span className="opacity-20">•</span>
                            <span className="text-mzansi-gold font-bold">
                              {(m.outcomes.find(o => o.id === 'yes')?.sentimentPercentage || m.outcomes[0]?.sentimentPercentage || 50)}% Pulse
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Trending & Sentiment Stats */}
                <div className="space-y-6">
                  {/* Trending - Most Votes */}
                  <div className="bento-card">
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-mzansi-gold mb-5 flex items-center gap-2">
                      <Zap size={14} className="fill-mzansi-gold" />
                      Trending Now
                    </h3>
                    <div className="space-y-4">
                      {markets.slice().sort((a, b) => (b.votesCount || 0) - (a.votesCount || 0)).slice(0, 3).map((m, i) => (
                        <div 
                          key={m.id} 
                          onClick={() => setSelectedMarket(m)}
                          className="group cursor-pointer flex justify-between items-center bg-white/5 hover:bg-white/10 p-3 rounded-xl transition-all border border-transparent hover:border-mzansi-gold/30"
                        >
                          <div className="flex-1 mr-3">
                            <h4 className="text-[11px] font-bold leading-tight line-clamp-1 group-hover:text-mzansi-gold transition-colors">{m.title}</h4>
                            <span className="text-[9px] text-bento-muted font-mono">{m.votesCount || 0} Responses</span>
                          </div>
                          <div className="shrink-0 text-[10px] font-black font-mono text-mzansi-gold bg-mzansi-gold/10 px-2 py-1 rounded">
                            TOP {i + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Most Agreed With - Highest Yes */}
                  <div className="bento-card">
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-mzansi-green mb-5 flex items-center gap-2">
                      <span className="text-sm">👍</span>
                      Most Agreed With
                    </h3>
                    <div className="space-y-4">
                      {markets.filter(m => m.outcomes.length === 2 && m.outcomes.some(o => o.id === 'yes')).sort((a, b) => {
                        const aYes = a.outcomes.find(o => o.id === 'yes')?.sentimentPercentage || 0;
                        const bYes = b.outcomes.find(o => o.id === 'yes')?.sentimentPercentage || 0;
                        return bYes - aYes;
                      }).slice(0, 3).map((m) => {
                        const yesVal = m.outcomes.find(o => o.id === 'yes')?.sentimentPercentage || 0;
                        const tier = getSentimentTierData(yesVal, true);
                        
                        return (
                          <div 
                            key={m.id} 
                            onClick={() => setSelectedMarket(m)}
                            className="group cursor-pointer flex justify-between items-center bg-white/5 hover:bg-white/10 p-3 rounded-xl transition-all border border-transparent hover:border-mzansi-green/30"
                          >
                            <div className="flex-1 mr-3">
                              <h4 className="text-[11px] font-bold leading-tight line-clamp-1 group-hover:text-mzansi-green transition-colors">{m.title}</h4>
                              <span className={cn("text-[9px] font-mono", tier.color)}>{tier.label}</span>
                            </div>
                            <div className="shrink-0 flex flex-col items-end">
                              <span className="text-[14px] font-black font-mono text-mzansi-green leading-none">
                                {yesVal}%
                              </span>
                              <span className="text-[8px] font-bold uppercase text-mzansi-green/50">Yes</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Facing Pushback - Highest No */}
                  <div className="bento-card border-mzansi-red/10">
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-mzansi-red mb-5 flex items-center gap-2">
                      <span className="text-sm">👎</span>
                      Facing Pushback
                    </h3>
                    <div className="space-y-4">
                      {markets.filter(m => m.outcomes.length === 2 && m.outcomes.some(o => o.id === 'no')).sort((a, b) => {
                        const aNo = a.outcomes.find(o => o.id === 'no')?.sentimentPercentage || 0;
                        const bNo = b.outcomes.find(o => o.id === 'no')?.sentimentPercentage || 0;
                        return bNo - aNo;
                      }).slice(0, 3).map((m) => {
                        const noVal = m.outcomes.find(o => o.id === 'no')?.sentimentPercentage || 0;
                        const tier = getSentimentTierData(noVal, false);

                        return (
                          <div 
                            key={m.id} 
                            onClick={() => setSelectedMarket(m)}
                            className="group cursor-pointer flex justify-between items-center bg-white/5 hover:bg-white/10 p-3 rounded-xl transition-all border border-transparent hover:border-mzansi-red/30"
                          >
                            <div className="flex-1 mr-3">
                              <h4 className="text-[11px] font-bold leading-tight line-clamp-1 group-hover:text-mzansi-red transition-colors">{m.title}</h4>
                              <span className={cn("text-[9px] font-mono", tier.color)}>{tier.label}</span>
                            </div>
                            <div className="shrink-0 flex flex-col items-end">
                              <span className="text-[14px] font-black font-mono text-mzansi-red leading-none">
                                {noVal}%
                              </span>
                              <span className="text-[8px] font-bold uppercase text-mzansi-red/50">No</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
        </div>
      </div>
    </div>
  </main>
</div>

      {/* Market Detail Modal REMOVED - NOW IN MAIN FEED AREA */}

      {/* Admin Panel Overlay */}
      <AnimatePresence>
        {showAdminPanel && (
          <div className="fixed inset-0 z-[110] flex items-center justify-end">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAdminPanel(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            ></motion.div>
            
            <motion.div 
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative h-full w-full max-w-2xl bg-bento-card border-l border-bento-border shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-bento-border flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">
                    {editingMarket ? 'Edit Topic' : isAdmin ? 'Admin Panel' : 'Start a Pulse'}
                  </h2>
                  <p className="text-xs text-bento-muted">
                    {editingMarket 
                      ? `Editing: ${editingMarket.title}` 
                      : isAdmin 
                        ? 'Manage Pulse topics and resolutions' 
                        : 'Share a community topic for the street to weigh in on.'}
                  </p>
                </div>
                <div className="flex gap-2">
                  {editingMarket && (
                    <button 
                      onClick={() => {
                        setEditingMarket(null);
                        setAdminImagePreview(null);
                        setAdminImagePreviews([]);
                        setAdminVideoPreview(null);
                        setAdminImageFile(null);
                        setAdminImageFiles([]);
                        setAdminVideoFile(null);
                        // Reset form
                        if (document.getElementById('admin-title')) (document.getElementById('admin-title') as HTMLInputElement).value = '';
                        if (document.getElementById('admin-desc')) (document.getElementById('admin-desc') as HTMLTextAreaElement).value = '';
                        if (document.getElementById('admin-date')) (document.getElementById('admin-date') as HTMLInputElement).value = '';
                      }}
                      className="px-3 py-1 bg-white/5 border border-bento-border rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-white/10"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button onClick={() => {
                    setShowAdminPanel(false);
                    setEditingMarket(null);
                    setAdminImagePreview(null);
                    setAdminImagePreviews([]);
                    setAdminVideoPreview(null);
                    setAdminImageFile(null);
                    setAdminImageFiles([]);
                    setAdminVideoFile(null);
                  }} className="h-10 w-10 flex items-center justify-center rounded-lg hover:bg-white/5">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* Create/Edit Market Form */}
                <section className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-mzansi-gold">
                    {editingMarket ? 'Update Topic Details' : isAdmin ? 'Create New Topic' : 'Pulse Details'}
                  </h3>
                  <div className="grid gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-bento-muted">Title</label>
                      <input 
                        id="admin-title" 
                        type="text" 
                        placeholder="Will the Rand drop..." 
                        defaultValue={editingMarket?.title || ''}
                        key={editingMarket?.id || 'new'}
                        onChange={(e) => {
                          const suggestion = suggestSentimentType(e.target.value);
                          if (suggestion !== sentimentType) {
                            setSentimentType(suggestion);
                          }
                        }}
                        className="w-full bg-white/5 border border-bento-border rounded-lg p-3 text-sm focus:outline-none focus:border-mzansi-gold" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-bento-muted">Description</label>
                      <textarea 
                        id="admin-desc" 
                        rows={3} 
                        placeholder="Provide context..." 
                        defaultValue={editingMarket?.description || ''}
                        key={editingMarket?.id ? `desc-${editingMarket.id}` : 'new-desc'}
                        className="w-full bg-white/5 border border-bento-border rounded-lg p-3 text-sm focus:outline-none focus:border-mzansi-gold" 
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-6">
                      <div className="space-y-3">
                        <label className="text-[10px] font-bold uppercase text-mzansi-gold">Sentiment Type</label>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { id: 'YesNo', label: 'Yes / No' },
                            { id: 'AgreeDisagree', label: 'Agree / Disagree' },
                            { id: 'SupportOppose', label: 'Support / Oppose' },
                            { id: 'Custom', label: 'Custom Poll' }
                          ].map(type => (
                            <button
                              key={type.id}
                              onClick={() => {
                                setSentimentType(type.id as SentimentType);
                                if (type.id !== 'Custom') setShowAllSentimentTypes(false);
                              }}
                              className={cn(
                                "px-4 py-2 rounded-xl text-[11px] font-bold transition-all border",
                                sentimentType === type.id 
                                  ? "bg-mzansi-gold text-black border-mzansi-gold" 
                                  : "bg-white/5 text-white/60 border-white/5 hover:border-white/20"
                              )}
                            >
                              {type.label}
                            </button>
                          ))}
                          <button
                            onClick={() => setShowAllSentimentTypes(!showAllSentimentTypes)}
                            className={cn(
                              "px-4 py-2 rounded-xl text-[11px] font-bold transition-all border",
                              showAllSentimentTypes ? "bg-white/10 border-white/20" : "bg-white/5 border-white/5"
                            )}
                          >
                            More Options {showAllSentimentTypes ? '↑' : '↓'}
                          </button>
                        </div>

                        <AnimatePresence>
                          {showAllSentimentTypes && (
                            <motion.div 
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden bg-white/5 border border-white/5 rounded-2xl p-4 grid grid-cols-2 gap-2"
                            >
                              {[
                                { id: 'RightWrong', label: 'Right / Wrong' },
                                { id: 'PositiveNegativeNeutral', label: 'Pos / Neg / Neu' },
                                { id: 'BetterWorseNoChange', label: 'Better / Worse / NC' },
                                { id: 'OverratedUnderratedFair', label: 'Overrated / Under / Fair' },
                                { id: 'WorthItNotWorthIt', label: 'Worth / Not Worth' },
                                { id: 'ConcernedNotConcerned', label: 'Concerned / Not' },
                                { id: 'TrustDontTrust', label: 'Trust / Don\'t trust' }
                              ].map(type => (
                                <button
                                  key={type.id}
                                  onClick={() => {
                                    setSentimentType(type.id as SentimentType);
                                    setShowAllSentimentTypes(false);
                                  }}
                                  className={cn(
                                    "px-3 py-2 rounded-lg text-[10px] font-bold text-left transition-all border",
                                    sentimentType === type.id 
                                      ? "bg-mzansi-gold/20 text-mzansi-gold border-mzansi-gold/50" 
                                      : "bg-black/20 text-white/40 border-transparent hover:border-white/10"
                                  )}
                                >
                                  {type.label}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-bento-muted">Category</label>
                        <select 
                          id="admin-cat" 
                          defaultValue={editingMarket?.category || 'Politics'}
                          key={editingMarket?.id ? `cat-${editingMarket.id}` : 'new-cat'}
                          className="w-full bg-[#1c1c1e] border border-bento-border rounded-lg p-3 text-sm focus:outline-none focus:border-mzansi-gold text-white cursor-pointer"
                          style={{ colorScheme: 'dark' }}
                        >
                          {categories.filter(c => c.name !== 'All').map(c => (
                            <option key={c.name} value={c.name} className="bg-[#0c0c0e]">{c.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {sentimentType === 'Custom' && (
                      <div className="space-y-3 p-4 bg-white/5 rounded-xl border border-white/5">
                        <label className="text-[10px] font-bold uppercase text-mzansi-gold">Poll Options</label>
                        <div className="space-y-2">
                          {pollOptions.map((opt, idx) => (
                            <div key={idx} className="flex gap-2">
                              <input 
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const newOpts = [...pollOptions];
                                  newOpts[idx] = e.target.value;
                                  setPollOptions(newOpts);
                                }}
                                placeholder={`Option ${idx + 1}`}
                                className="flex-1 bg-white/5 border border-white/10 rounded-lg p-2 text-xs focus:outline-none focus:border-mzansi-gold"
                              />
                              {pollOptions.length > 2 && (
                                <button 
                                  onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                                  className="p-2 hover:text-mzansi-red"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          ))}
                          {pollOptions.length < 5 && (
                            <button 
                              onClick={() => setPollOptions([...pollOptions, ''])}
                              className="w-full py-2 border border-dashed border-white/20 rounded-lg text-[10px] uppercase font-bold text-white/40 hover:text-white hover:border-white transition-all"
                            >
                              + Add Option
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                         <label className="text-[10px] font-bold uppercase text-bento-muted">Pulse Type</label>
                         <select 
                           id="admin-type" 
                           defaultValue={editingMarket?.marketType || (isAdmin ? (activeTypeTab === 'National' ? 'National' : 'Street') : 'Street')}
                           key={editingMarket?.id ? `type-${editingMarket.id}` : 'new-type'}
                           disabled={!isAdmin && !editingMarket}
                           className="w-full bg-[#1c1c1e] border border-bento-border rounded-lg p-3 text-sm focus:outline-none focus:border-mzansi-gold text-white disabled:opacity-50 cursor-pointer"
                           style={{ colorScheme: 'dark' }}
                         >
                           {isAdmin && <option value="National" className="bg-[#0c0c0e]">National Interest (Official)</option>}
                           <option value="Street" className="bg-[#0c0c0e]">The Streets (Community)</option>
                         </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-bento-muted font-black text-mzansi-gold">Expiry Date (Required)</label>
                        <input 
                          id="admin-date" 
                          type="datetime-local" 
                          required
                          defaultValue={editingMarket?.endTime ? new Date(editingMarket.endTime).toISOString().slice(0, 16) : ''}
                          key={editingMarket?.id ? `date-${editingMarket.id}` : 'new-date'}
                          className="w-full bg-white/5 border border-mzansi-gold/50 rounded-lg p-3 text-sm focus:outline-none focus:border-mzansi-gold text-white" 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <div className="space-y-2">
                         <label className="text-[10px] font-bold uppercase text-bento-muted">Topic Images (Up to 4)</label>
                         <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                           {/* Existing/Selected Image Previews */}
                           {[...adminImagePreviews].map((url, idx) => (
                             <div key={idx} className="relative group aspect-square rounded-xl border border-white/10 bg-white/5 overflow-hidden">
                               <img src={url} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                               <button 
                                 onClick={() => {
                                   const newPreviews = [...adminImagePreviews];
                                   const newFiles = [...adminImageFiles];
                                   newPreviews.splice(idx, 1);
                                   newFiles.splice(idx, 1);
                                   setAdminImagePreviews(newPreviews);
                                   setAdminImageFiles(newFiles);
                                   
                                   // If we removed the primary one, update it
                                   if (idx === 0) {
                                     setAdminImagePreview(newPreviews[0] || null);
                                     setAdminImageFile(newFiles[0] || null);
                                   }
                                 }}
                                 className="absolute top-1 right-1 p-1 bg-black/60 rounded-lg text-white opacity-0 group-hover:opacity-100 transition-opacity"
                               >
                                 <X size={12} />
                               </button>
                             </div>
                           ))}
                           
                           {/* Upload Button */}
                           {adminImagePreviews.length < 4 && (
                             <div className="relative aspect-square rounded-xl border-2 border-dashed border-bento-border flex flex-col items-center justify-center hover:border-white/20 transition-all cursor-pointer">
                               <Upload size={20} className="text-bento-muted mb-1" />
                               <span className="text-[8px] uppercase font-black text-bento-muted">Add Image</span>
                               <input 
                                 type="file" 
                                 accept="image/*"
                                 multiple
                                 onChange={(e) => {
                                   const files = Array.from(e.target.files || []) as File[];
                                   if (files.length > 0) {
                                     // Clear video if images are added
                                     setAdminVideoPreview(null);
                                     setAdminVideoFile(null);
                                   }
                                   const remaining = 4 - adminImagePreviews.length;
                                   const toAdd = files.slice(0, remaining);
                                   
                                   const newFiles = [...adminImageFiles, ...toAdd];
                                   const newPreviews = [...adminImagePreviews, ...toAdd.map(f => URL.createObjectURL(f as File))];
                                   
                                   setAdminImageFiles(newFiles);
                                   setAdminImagePreviews(newPreviews);
                                   
                                   // Keep compatibility for first image
                                   if (newPreviews.length > 0) {
                                     setAdminImagePreview(newPreviews[0]);
                                     setAdminImageFile(newFiles[0]);
                                   }
                                   
                                   e.target.value = ''; // Reset
                                 }}
                                 className="absolute inset-0 opacity-0 cursor-pointer" 
                               />
                             </div>
                           )}
                         </div>
                      </div>

                      <div className="space-y-2">
                         <label className="text-[10px] font-bold uppercase text-bento-muted">OR Topic Video (Standard)</label>
                         <div className="relative group">
                           <div className={cn(
                             "w-full h-32 rounded-xl border-2 border-dashed border-bento-border flex flex-col items-center justify-center transition-all overflow-hidden",
                             adminVideoPreview ? "border-mzansi-gold" : "hover:border-white/20"
                           )}>
                             {adminVideoPreview ? (
                               <>
                                 <video src={adminVideoPreview} className="w-full h-full object-cover" />
                                 <button 
                                   onClick={() => {
                                     setAdminVideoPreview(null);
                                     setAdminVideoFile(null);
                                     const input = document.getElementById('admin-video-input') as HTMLInputElement;
                                     if (input) input.value = '';
                                   }}
                                   className="absolute top-2 right-2 p-1 bg-black/60 rounded-lg text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                 >
                                   <X size={14} />
                                 </button>
                               </>
                             ) : (
                               <>
                                 <Upload size={24} className="text-bento-muted mb-2" />
                                 <span className="text-[9px] uppercase font-black text-bento-muted text-center px-2">Upload Video</span>
                               </>
                             )}
                             <input 
                               id="admin-video-input"
                               type="file" 
                               accept="video/*"
                               onChange={(e) => {
                                 const file = e.target.files?.[0];
                                 if (file) {
                                   if (file.size > 20 * 1024 * 1024) { 
                                     alert("Video file is too large. Max 20MB allowed for community pulses.");
                                     return;
                                   }
                                   // Clear images if video is added
                                   setAdminImagePreviews([]);
                                   setAdminImageFiles([]);
                                   setAdminImagePreview(null);
                                   setAdminImageFile(null);
                                   
                                   setAdminVideoFile(file);
                                   setAdminVideoPreview(URL.createObjectURL(file));
                                 }
                               }}
                               className="absolute inset-0 opacity-0 cursor-pointer" 
                             />
                           </div>
                         </div>
                      </div>
                    </div>

                    <button 
                      onClick={async () => {
                        const title = (document.getElementById('admin-title') as HTMLInputElement)?.value || '';
                        const desc = (document.getElementById('admin-desc') as HTMLTextAreaElement)?.value || '';
                        const cat = (document.getElementById('admin-cat') as HTMLSelectElement)?.value || 'Politics';
                        const date = (document.getElementById('admin-date') as HTMLInputElement)?.value || '';
                        const type = (document.getElementById('admin-type') as HTMLSelectElement)?.value || 'Street';
                        
                        if (!title) return alert("Please provide a title");
                        if (!date) return alert("Please provide an expiry date");
                        
                        setIsUploading(true);
                        try {
                          let finalImageUrls: string[] = [];
                          let finalVideoUrl: string | null = adminVideoPreview || editingMarket?.videoUrl || null;

                          // Handle multiple images
                          if (adminImagePreviews.length > 0 && user) {
                            const uploadPromises = adminImagePreviews.map(async (preview, i) => {
                              if (preview.startsWith('http')) return preview;
                              const file = adminImageFiles[i];
                              if (file) {
                                const storageRef = ref(storage, `users/${user.uid}/images/${Date.now()}_${file.name}`);
                                const snap = await uploadBytes(storageRef, file, { contentType: file.type });
                                return await getDownloadURL(snap.ref);
                              }
                              return null;
                            });
                            finalImageUrls = (await Promise.all(uploadPromises)).filter(Boolean) as string[];
                          }

                          if (adminVideoFile && user) {
                            const storageRef = ref(storage, `users/${user.uid}/videos/${Date.now()}_${adminVideoFile.name}`);
                            const snap = await uploadBytes(storageRef, adminVideoFile, { contentType: adminVideoFile.type });
                            finalVideoUrl = await getDownloadURL(snap.ref);
                          }

                          const finalImageUrl = finalImageUrls[0] || null;

                          if (editingMarket) {
                            await MarketService.updateMarket(editingMarket.id, {
                              title,
                              description: desc,
                              category: cat as MarketCategory,
                              endTime: new Date(date).toISOString(),
                              imageUrl: finalImageUrl,
                              imageUrls: finalImageUrls,
                              videoUrl: finalVideoUrl,
                              marketType: type as MarketType,
                              sentimentType: sentimentType
                            });
                            setPostSuccess(true);
                            setTimeout(() => setPostSuccess(false), 3000);
                            setEditingMarket(null);
                          } else {
                            // ... creation logic continues ...
                            // Verify creation permissions locally as well
                            if (!isAdmin && type !== 'Street') {
                              alert("Regular users can only create topics for 'The Streets'");
                              setIsUploading(false);
                              return;
                            }

                             const outcomes: Outcome[] = sentimentType === 'Custom' 
                               ? pollOptions.filter(o => o.trim()).map((label, idx) => ({
                                   id: `opt-${idx}`,
                                   label,
                                   sentimentPercentage: Math.round(100 / pollOptions.filter(o => o.trim()).length),
                                   voteCount: 0
                                 }))
                               : SENTIMENT_OPTIONS[sentimentType].map((label, idx) => ({
                                   id: label.toLowerCase().replace(/\s+/g, '_'),
                                   label,
                                   sentimentPercentage: Math.round(100 / SENTIMENT_OPTIONS[sentimentType as Exclude<SentimentType, 'Custom'>].length),
                                   voteCount: 0
                                 }));

                             if (outcomes.length < 2) {
                               alert("Please provide at least 2 valid options for a poll.");
                               setIsUploading(false);
                               return;
                             }

                             await MarketService.createMarket({
                              title,
                              description: desc,
                              category: cat as MarketCategory,
                              endTime: new Date(date).toISOString(),
                              status: 'Open',
                              outcomes,
                              createdAt: new Date().toISOString(),
                              imageUrl: finalImageUrl || (finalVideoUrl ? null : `https://picsum.photos/seed/${title}/800/400`),
                              imageUrls: finalImageUrls,
                              videoUrl: finalVideoUrl || null,
                              marketType: type as MarketType,
                              sentimentType: sentimentType,
                              creatorId: user?.uid,
                              creatorAvatarUrl: profile?.avatarUrl,
                              likesCount: 0,
                              sharesCount: 0
                            });
                            // Refresh user markets to show the new post in portfolio
                            if (user) {
                              const updatedUserMarkets = await MarketService.getUserMarkets(user.uid);
                              setUserMarkets(updatedUserMarkets);
                            }
                            setPostSuccess(true);
                            setTimeout(() => setPostSuccess(false), 3000);
                          }
                          setShowAdminPanel(false);
                          setAdminImagePreview(null);
                          setAdminVideoPreview(null);
                          setAdminImageFile(null);
                          setAdminVideoFile(null);
                        } catch (e) {
                          console.error("Creation Error:", e);
                          alert(editingMarket ? "Error updating topic" : "Error creating market. Check your permissions.");
                        } finally {
                          setIsUploading(false);
                        }
                      }}
                      disabled={isUploading}
                      className={cn(
                        "bg-white text-black font-bold py-3 rounded-xl transition-all uppercase tracking-widest text-xs",
                        isUploading ? "opacity-50 cursor-not-allowed" : "hover:bg-mzansi-gold"
                      )}
                    >
                      {isUploading ? 'Uploading Media...' : editingMarket ? 'Save Changes' : isAdmin ? 'Publish Market' : 'Post Pulse'}
                    </button>
                  </div>
                </section>

                {/* Manage Active Topics */}
                <section className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-mzansi-gold">My Active Topics</h3>
                  <div className="space-y-2">
                    {markets.filter(m => m.status === 'Open' && (isAdmin || m.creatorId === user?.uid)).map(m => (
                      <div key={m.id} className="flex items-center justify-between p-4 bg-white/5 border border-bento-border rounded-xl">
                        <div>
                          <div className="text-xs font-bold">{m.title}</div>
                          <div className="text-[10px] text-bento-muted">{m.category} • {new Date(m.endTime).toLocaleDateString()}</div>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            title="Edit Topic"
                            onClick={() => {
                              setEditingMarket(m);
                              setAdminImagePreview(m.imageUrl || null);
                              setAdminImagePreviews(m.imageUrls || (m.imageUrl ? [m.imageUrl] : []));
                              setAdminImageFiles(new Array((m.imageUrls?.length || (m.imageUrl ? 1 : 0))).fill(null));
                              setAdminVideoPreview(m.videoUrl || null);
                              setAdminVideoFile(null);
                              // Scroll to top of panel
                              const panel = document.querySelector('.overflow-y-auto');
                              if (panel) panel.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="p-2 bg-white/10 text-white rounded-lg hover:bg-white/20"
                          >
                            <Pencil size={16} />
                          </button>
                          <button 
                            title="Reset Votes"
                            onClick={() => {
                              if (window.confirm("Purge stale mock data and reset this topic's sentiment to 50/50?")) {
                                MarketService.resetVotes(m.id);
                              }
                            }}
                            className="p-2 bg-mzansi-gold/10 text-mzansi-gold rounded-lg hover:bg-mzansi-gold/20"
                          >
                            <Zap size={16} />
                          </button>
                          <button 
                            onClick={() => {
                              const outcomeId = prompt("Enter winning outcome ID (yes/no):");
                              if (outcomeId) MarketService.resolveMarket(m.id, outcomeId);
                            }}
                            className="p-2 bg-mzansi-green/10 text-mzansi-green rounded-lg hover:bg-mzansi-green/20"
                          >
                            <CheckCircle2 size={16} />
                          </button>
                          <button 
                            onClick={() => MarketService.deleteMarket(m.id)}
                            className="p-2 bg-mzansi-red/10 text-mzansi-red rounded-lg hover:bg-mzansi-red/20"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Profile Edit Overlay */}
      <AnimatePresence>
        {showProfileEdit && profile && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProfileEdit(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            
            <motion.div 
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full max-w-lg bg-[#0a0a0b] border-t md:border border-white/10 rounded-t-[2.5rem] md:rounded-[2.5rem] overflow-hidden shadow-2xl relative z-10 max-h-[95vh] flex flex-col md:max-h-none"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between sticky top-0 bg-[#0a0a0b]/80 backdrop-blur-xl z-20">
                <div>
                  <h2 className="text-xl font-black italic tracking-tighter uppercase">Contributor Profile</h2>
                  <p className="text-[10px] text-bento-muted font-bold tracking-widest uppercase">Your demographics power national clarity</p>
                </div>
                <button 
                  onClick={() => setShowProfileEdit(false)}
                  className="h-10 w-10 flex items-center justify-center rounded-full bg-white/5 hover:bg-mzansi-gold hover:text-black transition-all border border-white/5 group"
                >
                  <X size={20} className="group-hover:rotate-90 transition-transform" />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 h-full">
                <div className="px-6 py-6 bg-white/2 border-b border-white/5 flex items-center justify-around">
                  <div className="text-center group">
                    <div className="text-2xl font-black text-white group-hover:text-mzansi-gold transition-colors">{Object.keys(userVotes).length}</div>
                    <div className="text-[9px] uppercase tracking-widest text-bento-muted font-bold">Sentiment Cast</div>
                  </div>
                  <div className="w-[1px] h-8 bg-white/10" />
                  <div className="text-center group">
                    <div className="text-2xl font-black text-white group-hover:text-mzansi-gold transition-colors">{followersCount}</div>
                    <div className="text-[9px] uppercase tracking-widest text-bento-muted font-bold">Followers</div>
                  </div>
                  <div className="w-[1px] h-8 bg-white/10" />
                  <div className="text-center group">
                    <div className="text-2xl font-black text-white group-hover:text-mzansi-gold transition-colors">{followingList.size}</div>
                    <div className="text-[9px] uppercase tracking-widest text-bento-muted font-bold">Following</div>
                  </div>
                </div>

                <form onSubmit={handleUpdateProfile} className="p-6 space-y-6">
                {/* Profile Image Upload */}
                <div className="flex flex-col items-center gap-4 py-2">
                  <div className="relative group">
                    <div className="h-24 w-24 rounded-full border-2 border-dashed border-white/10 flex items-center justify-center overflow-hidden transition-all group-hover:border-mzansi-gold/50">
                      {profileImagePreview || profile.avatarUrl ? (
                         <img 
                          src={profileImagePreview || profile.avatarUrl} 
                          alt="Avatar" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-bento-muted group-hover:text-mzansi-gold transition-colors">
                          <Upload size={24} />
                          <span className="text-[8px] font-black uppercase mt-1">Upload</span>
                        </div>
                      )}
                      
                      <label className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                        <Pencil size={18} className="text-white" />
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setProfileImageFile(file);
                              setProfileImagePreview(URL.createObjectURL(file));
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="text-center">
                    <h4 className="text-sm font-bold">{profile.fullName || profile.username}</h4>
                    <p className="text-[9px] text-bento-muted font-bold uppercase tracking-widest">Digital Contributor ID: {profile.userId.substring(0, 8)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-bento-muted">Full Name / Alias</label>
                    <input 
                      name="fullName"
                      defaultValue={profile.fullName}
                      placeholder="e.g. John Doe"
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:border-mzansi-gold outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-bento-muted">Age</label>
                    <input 
                      name="age"
                      type="number"
                      defaultValue={profile.age}
                      placeholder="e.g. 25"
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:border-mzansi-gold outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-bento-muted">Province</label>
                    <select 
                      name="province"
                      defaultValue={profile.province}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:border-mzansi-gold outline-none transition-all appearance-none cursor-pointer"
                      style={{ colorScheme: 'dark' }}
                    >
                      <option value="" disabled className="bg-[#0c0c0e]">Select Province</option>
                      {PROVINCES.map(p => <option key={p} value={p} className="bg-[#0c0c0e]">{p}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-bento-muted">Gender</label>
                    <select 
                      name="gender"
                      defaultValue={profile.gender}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:border-mzansi-gold outline-none transition-all appearance-none cursor-pointer"
                      style={{ colorScheme: 'dark' }}
                    >
                      <option value="" disabled className="bg-[#0c0c0e]">Select Gender</option>
                      {GENDERS.map(g => <option key={g} value={g} className="bg-[#0c0c0e]">{g}</option>)}
                    </select>
                  </div>
                  <div className="col-span-full space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-bento-muted">Race (Optional)</label>
                    <select 
                      name="race"
                      defaultValue={profile.race}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:border-mzansi-gold outline-none transition-all appearance-none cursor-pointer"
                      style={{ colorScheme: 'dark' }}
                    >
                      <option value="" disabled className="bg-[#0c0c0e]">Select Race</option>
                      {RACES.map(r => <option key={r} value={r} className="bg-[#0c0c0e]">{r}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex gap-4 pt-4 border-t border-white/5">
                  <button 
                    type="submit"
                    disabled={isSavingProfile}
                    className={cn(
                      "flex-1 py-4 bg-mzansi-gold text-black font-black uppercase text-xs tracking-widest rounded-2xl transition-all shadow-xl",
                      isSavingProfile ? "opacity-50 cursor-not-allowed" : "hover:bg-white hover:scale-[1.02]"
                    )}
                  >
                    {isSavingProfile ? 'Saving...' : 'Save & Close'}
                  </button>
                  <button 
                    type="button"
                    onClick={() => setShowProfileEdit(false)}
                    className="flex-1 py-4 bg-white/5 text-white font-black uppercase text-xs tracking-widest rounded-2xl hover:bg-white/10 transition-all sm:hidden"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Profile Completion Reminder */}
      <AnimatePresence>
        {showProfileReminder && profile && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#0a0a0b]/90 backdrop-blur-xl"
            />
            
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="w-full max-w-md bg-bento-card border border-mzansi-gold/20 rounded-[2.5rem] p-8 shadow-[0_0_50px_rgba(255,193,7,0.1)] relative z-10 text-center"
            >
              <div className="mb-6 inline-flex p-4 rounded-full bg-mzansi-gold/10 text-mzansi-gold">
                <TrendingUp size={32} />
              </div>
              
              <h2 className="text-2xl font-black italic tracking-tighter uppercase mb-4">Accurate Sentiment Matters</h2>
              
              <p className="text-sm text-bento-muted leading-relaxed mb-8">
                Your contributor profile is incomplete. To accurately capture the <span className="text-white font-bold">Pulse of the Nation</span>, we need demographic context (Province, Age, Gender).
                <br /><br />
                Help us map the national pulse with precision.
              </p>

              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => {
                    setShowProfileReminder(false);
                    setShowProfileEdit(true);
                  }}
                  className="w-full py-4 bg-mzansi-gold text-black rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-white transition-all shadow-lg"
                >
                  Complete Profile Now
                </button>
                <button 
                  onClick={() => {
                    setShowProfileReminder(false);
                    setHasDismissedReminder(true);
                  }}
                  className="w-full py-4 text-bento-muted hover:text-white transition-colors font-black uppercase tracking-widest text-[10px]"
                >
                  I'll do it later
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {postSuccess && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[300] pointer-events-none"
          >
            <div className="bg-mzansi-green text-black px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 shadow-[0_10px_40px_rgba(76,175,80,0.4)]">
               <Check size={16} strokeWidth={3} />
               Topic Published Successfully
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation for Mobile */}
      <AnimatePresence>
        {showBottomNav && !selectedMarket && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-sm z-[100]"
          >
            <div className="bg-black/80 backdrop-blur-3xl border border-white/10 rounded-3xl p-2 flex items-center justify-between shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
              <button 
                onClick={() => { setFilterMode('Home'); setViewMode('Explore'); document.querySelector('main')?.scrollTo({ top: 0 }); }}
                className={cn(
                  "flex flex-col items-center gap-1 flex-1 py-2 rounded-2xl transition-all",
                  filterMode === 'Home' ? "bg-mzansi-gold text-black" : "text-white/40 hover:text-white"
                )}
              >
                <HomeIcon size={18} />
                <span className="text-[8px] font-black uppercase tracking-widest">Home</span>
              </button>
              <button 
                onClick={() => { setFilterMode('Trending'); setViewMode('Explore'); document.querySelector('main')?.scrollTo({ top: 0 }); }}
                className={cn(
                  "flex flex-col items-center gap-1 flex-1 py-2 rounded-2xl transition-all",
                  filterMode === 'Trending' ? "bg-mzansi-gold text-black" : "text-white/40 hover:text-white"
                )}
              >
                <TrendingUp size={18} />
                <span className="text-[8px] font-black uppercase tracking-widest">Trending</span>
              </button>
              <button 
                onClick={() => { setFilterMode('Agreed'); setViewMode('Explore'); document.querySelector('main')?.scrollTo({ top: 0 }); }}
                className={cn(
                  "flex flex-col items-center gap-1 flex-1 py-2 rounded-2xl transition-all",
                  filterMode === 'Agreed' ? "bg-mzansi-gold text-black" : "text-white/40 hover:text-white"
                )}
              >
                <ThumbsUp size={18} />
                <span className="text-[8px] font-black uppercase tracking-widest">Agreed</span>
              </button>
              <button 
                onClick={() => { setFilterMode('Pushback'); setViewMode('Explore'); document.querySelector('main')?.scrollTo({ top: 0 }); }}
                className={cn(
                  "flex flex-col items-center gap-1 flex-1 py-2 rounded-2xl transition-all",
                  filterMode === 'Pushback' ? "bg-mzansi-gold text-black" : "text-white/40 hover:text-white"
                )}
              >
                <ThumbsDown size={18} />
                <span className="text-[8px] font-black uppercase tracking-widest">Pushback</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {enlargedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 md:p-10"
            onClick={() => setEnlargedImage(null)}
          >
            <motion.button
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute top-6 right-6 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all z-10"
              onClick={(e) => { e.stopPropagation(); setEnlargedImage(null); }}
            >
              <X size={24} />
            </motion.button>
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative max-w-7xl w-full max-h-full flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={enlargedImage}
                alt="Enlarged view"
                className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
                referrerPolicy="no-referrer"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {sharingMarket && (
          <ShareModal 
            market={sharingMarket} 
            onClose={() => setSharingMarket(null)} 
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCommandCenter && (
          <CommandCenter 
            markets={markets}
            onClose={() => setShowCommandCenter(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
