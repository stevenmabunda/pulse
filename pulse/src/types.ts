export type MarketStatus = 'Open' | 'Closed' | 'Resolved';
export type MarketCategory = 
  | 'Politics' 
  | 'News' 
  | 'Business' 
  | 'Sports' 
  | 'Entertainment' 
  | 'Culture' 
  | 'Society' 
  | 'Internet' 
  | 'Opinion'
  | 'Technology'
  | 'Lifestyle'
  | 'Environment';

export type SentimentType = 
  | 'YesNo'
  | 'AgreeDisagree'
  | 'SupportOppose'
  | 'RightWrong'
  | 'PositiveNegativeNeutral'
  | 'BetterWorseNoChange'
  | 'OverratedUnderratedFair'
  | 'WorthItNotWorthIt'
  | 'ConcernedNotConcerned'
  | 'TrustDontTrust'
  | 'Custom';
export type MarketType = 'National' | 'Street';

export interface Outcome {
  id: string;
  label: string;
  sentimentPercentage: number;
  voteCount: number;
}

export interface Market {
  id: string;
  title: string;
  description: string;
  category: MarketCategory;
  endTime: string;
  status: MarketStatus;
  outcomes: Outcome[];
  createdAt: string;
  imageUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
  winningOutcomeId?: string;
  likesCount?: number;
  sharesCount?: number;
  votesCount?: number;
  commentsCount?: number;
  marketType: MarketType;
  sentimentType?: SentimentType;
  creatorId?: string;
  creatorAvatarUrl?: string;
}

export interface UserProfile {
  userId: string;
  username: string;
  fullName?: string;
  avatarUrl?: string;
  age?: number;
  province?: string;
  gender?: string;
  race?: string;
  createdAt: string;
}

export interface Vote {
  voteId: string;
  marketId: string;
  userId: string;
  outcomeId: string;
  timestamp: string;
}

export interface Comment {
  id: string;
  marketId: string;
  userId: string;
  username: string;
  avatarUrl?: string;
  content: string;
  timestamp: string;
  likesCount?: number;
  parentId?: string; // For replies
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'gif';
}

export interface Follow {
  followerId: string;
  followingId: string;
  timestamp: string;
}

export type NotificationType = 'ending_soon' | 'sentiment_shift' | 'resolved';

export interface Notification {
  id: string;
  userId: string;
  marketId: string;
  marketTitle: string;
  type: NotificationType;
  message: string;
  timestamp: string;
  read: boolean;
}

export type SentimentBias = 'Positive' | 'Negative' | 'Neutral' | 'Split';
export type ActivityDuration = '1h' | '3h' | '6h' | '9h' | '12h';
export type EngagementLevel = 'Low' | 'Medium' | 'High';

export interface SeedingJob {
  id: string;
  pulseId: string;
  pulseTitle: string;
  targetVoteRange: { min: number; max: number };
  sentimentBias: SentimentBias;
  duration: ActivityDuration;
  engagementLevel: EngagementLevel;
  status: 'Pending' | 'Active' | 'Completed' | 'Stopped';
  currentVotes: number;
  targetVotes: number;
  startTime: string;
  endTime: string;
  createdAt: string;
  stopReason?: 'threshold_exceeded' | 'organic_activity' | 'time_ended' | 'manual';
  suggestedComments?: SuggestedComment[];
}

export interface SuggestedComment {
  id: string;
  content: string;
  status: 'pending' | 'approved' | 'rejected' | 'posted';
  createdAt: string;
}
