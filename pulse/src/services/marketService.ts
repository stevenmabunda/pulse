import { 
  collection, 
  doc, 
  getDoc,
  getDocs, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  increment,
  limit,
  addDoc,
  runTransaction
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Market, Vote, UserProfile, Comment, Follow, MarketType } from '../types';

import { cleanObject } from '../lib/utils';

export const MarketService = {
  // Topics (Markets)
  async getMarkets(category?: string, limitCount: number = 24): Promise<Market[]> {
    // 1. Try cache first
    const dbId = (db as any)._databaseId?.database || 'default';
    const cacheKey = `markets_${category || 'All'}_${dbId}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        const age = Date.now() - (parsed._cachedAt || 0);
        if (age < 5 * 60 * 1000) { // 5 minute session cache
          return parsed.data;
        }
      } catch (e) {
        sessionStorage.removeItem(cacheKey);
      }
    }

    let q;
    if (category && category !== 'All') {
      // Avoid composite index requirement by sorting client-side
      q = query(
        collection(db, 'markets'), 
        where('category', '==', category),
        limit(limitCount * 2) // Fetch a bit more to ensure we have enough after sorting
      );
    } else {
      q = query(
        collection(db, 'markets'), 
        limit(limitCount)
      );
    }
    const snapshot = await getDocs(q);
    const markets = snapshot.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Market));
    
    // Memory sort to handle topics with missing createdAt
    markets.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
    
    // Cache the result
    sessionStorage.setItem(cacheKey, JSON.stringify({ data: markets.slice(0, limitCount), _cachedAt: Date.now() }));
    
    return markets.slice(0, limitCount);
  },

  subscribeToMarkets(callback: (markets: Market[]) => void, category?: string, type?: MarketType, onError?: (error: Error) => void) {
    let q;
    if (category && category !== 'All') {
      // Use simple query to avoid composite index requirement
      q = query(
        collection(db, 'markets'), 
        where('category', '==', category),
        limit(100)
      );
    } else {
      // Fetch without orderBy to ensure all docs are returned even if createdAt is missing
      q = query(
        collection(db, 'markets'), 
        limit(100)
      );
    }

    return onSnapshot(q, 
      (snapshot) => {
        let markets = snapshot.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Market));
        
        // Sort in memory by createdAt (newest first)
        markets.sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA;
        });

        // Client side filter for type to avoid complex indexes unless strictly needed
        const filtered = type ? markets.filter(m => m.marketType === type || (!m.marketType && type === 'National')) : markets;
        callback(filtered);
      },
      (error) => {
        console.error("subscribeToMarkets error:", error);
        if (onError) onError(error);
      }
    );
  },

  subscribeToMarket(marketId: string, callback: (market: Market) => void, onError?: (error: Error) => void) {
    return onSnapshot(doc(db, 'markets', marketId), 
      (snap) => {
        if (snap.exists()) {
          callback({ id: snap.id, ...(snap.data() as any) } as Market);
        }
      },
      (error) => {
        console.error("subscribeToMarket error:", error);
        if (onError) onError(error);
      }
    );
  },


  async getTrendingMarkets(limitCount: number = 5): Promise<Market[]> {
    const dbId = (db as any)._databaseId?.database || 'default';
    const cacheKey = `trending_${dbId}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        const age = Date.now() - (parsed._cachedAt || 0);
        if (age < 15 * 60 * 1000) { // 15 minute cache for trending
          return parsed.data;
        }
      } catch (e) {
        sessionStorage.removeItem(cacheKey);
      }
    }

    const yesterday = new Date();
    yesterday.setHours(yesterday.getHours() - 24);
    const yesterdayIso = yesterday.toISOString();

    const q = query(
      collection(db, 'markets'),
      where('updatedAt', '>=', yesterdayIso),
      limit(20)
    );
    
    const snapshot = await getDocs(q);
    const m = snapshot.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Market));
    
    // Sort by engagement client-side to avoid complex indexes
    const results = m.sort((a, b) => {
      const aEngagement = (a.votesCount || 0) + (a.likesCount || 0) + (a.sharesCount || 0);
      const bEngagement = (b.votesCount || 0) + (b.likesCount || 0) + (b.sharesCount || 0);
      return bEngagement - aEngagement;
    }).slice(0, limitCount);

    sessionStorage.setItem(cacheKey, JSON.stringify({ data: results, _cachedAt: Date.now() }));
    return results;
  },

  async getUserMarkets(userId: string): Promise<Market[]> {
    const q = query(
      collection(db, 'markets'),
      where('creatorId', '==', userId)
    );
    const snapshot = await getDocs(q);
    const markets = snapshot.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Market));
    // Sort in memory
    return markets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // User Profile
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    // 1. Try cache first to save reads
    const dbId = (db as any)._databaseId?.database || 'default';
    const cacheKey = `profile_${userId}_${dbId}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        const age = Date.now() - (parsed._cachedAt || 0);
        if (age < 1 * 60 * 60 * 1000) { // 1 hour cache
          return parsed;
        }
      } catch (e) {
        localStorage.removeItem(cacheKey);
      }
    }

    try {
      const snap = await getDoc(doc(db, 'users', userId));
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        localStorage.setItem(cacheKey, JSON.stringify({ ...data, _cachedAt: Date.now() }));
        return data;
      }
      return null;
    } catch (err: any) {
      console.error("Error in getUserProfile:", err);
      throw err; // Propagate for quota handling
    }
  },

  async createUserProfile(userId: string, username: string): Promise<UserProfile> {
    const profile: UserProfile = {
      userId,
      username,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'users', userId), profile);
    const dbId = (db as any)._databaseId?.database || 'default';
    localStorage.setItem(`profile_${userId}_${dbId}`, JSON.stringify({ ...profile, _cachedAt: Date.now() }));
    return profile;
  },

  async updateUserProfile(userId: string, profile: Partial<UserProfile>): Promise<void> {
    await setDoc(doc(db, 'users', userId), cleanObject(profile), { merge: true });
    // Update cache
    const existing = await this.getUserProfile(userId);
    if (existing) {
      const dbId = (db as any)._databaseId?.database || 'default';
      localStorage.setItem(`profile_${userId}_${dbId}`, JSON.stringify({ ...existing, ...profile, _cachedAt: Date.now() }));
    }
  },

  // Sentiment Voting - Using Transactions for Real Accounting
  async castVote(userId: string, marketId: string, outcomeId: string) {
    const marketRef = doc(db, 'markets', marketId);
    const voteId = `${userId}_${marketId}`;
    const voteRef = doc(db, 'votes', voteId);
    
    console.log(`Casting vote for topic ${marketId}, outcome ${outcomeId} by user ${userId}`);

    return runTransaction(db, async (transaction) => {
      // 1. Check if vote already exists
      const voteSnap = await transaction.get(voteRef);
      if (voteSnap.exists()) {
        console.warn("User already voted for this topic");
        throw new Error("You have already recorded your sentiment for this topic.");
      }

      // 2. Get the market data
      const marketSnap = await transaction.get(marketRef);
      if (!marketSnap.exists()) {
        throw new Error("Topic not found");
      }
      const marketData = marketSnap.data() as Market;

      // 3. Prepare the vote
      const vote: Vote = {
        voteId,
        marketId,
        userId,
        outcomeId,
        timestamp: new Date().toISOString()
      };

      // 4. Update outcomes and percentages
      // Baseline weighting ensures 50/50 start and visible tipping
      // We use a small weight (5) so that the first few votes are visually impactful
      const baselineWeight = 5; 
      
      const updatedOutcomes = marketData.outcomes.map(o => {
        let newCount = o.voteCount || 0;
        if (o.id === outcomeId) {
          newCount += 1;
        }
        return { ...o, voteCount: newCount };
      });

      const totalRealVotes = updatedOutcomes.reduce((acc, curr) => acc + curr.voteCount, 0);
      const totalEffectiveVotes = totalRealVotes + (updatedOutcomes.length * baselineWeight);
      
      const finalOutcomes = updatedOutcomes.map(o => ({
        ...o,
        sentimentPercentage: Math.round(((o.voteCount + baselineWeight) / totalEffectiveVotes) * 100)
      }));

      console.log("Calculated new sentiment distribution:", finalOutcomes);

      // 5. Commit all changes atomicly
      transaction.set(voteRef, vote);
      transaction.update(marketRef, { 
        outcomes: finalOutcomes,
        updatedAt: new Date().toISOString()
      });
      
      return voteId;
    });
  },

  // Comments
  async addComment(marketId: string, userId: string, username: string, content: string, avatarUrl?: string, parentId?: string, mediaUrl?: string, mediaType?: 'image' | 'video' | 'gif') {
    try {
      const comment: Omit<Comment, 'id'> = {
        marketId,
        userId,
        username,
        avatarUrl,
        content,
        timestamp: new Date().toISOString(),
        likesCount: 0,
        parentId,
        mediaUrl,
        mediaType
      };
      const docRef = await addDoc(collection(db, 'comments'), cleanObject(comment));
      
      // Also touch the market to signal activity for trending
      const marketRef = doc(db, 'markets', marketId);
      await updateDoc(marketRef, { 
        updatedAt: new Date().toISOString(),
        commentsCount: increment(1)
      });
      
      return docRef.id;
    } catch (err: any) {
      console.error("Error in addComment service:", err);
      throw err;
    }
  },

  async likeComment(commentId: string) {
    const commentRef = doc(db, 'comments', commentId);
    await updateDoc(commentRef, { likesCount: increment(1) });
  },

  async likeMarket(marketId: string, userId: string) {
    const likeId = `${userId}_${marketId}`;
    const likeRef = doc(db, 'market_likes', likeId);
    const marketRef = doc(db, 'markets', marketId);
    const now = new Date().toISOString();

    // Check if already liked
    const likeSnap = await getDoc(likeRef);
    if (likeSnap.exists()) {
      // Unlike
      await deleteDoc(likeRef);
      await updateDoc(marketRef, {
        likesCount: increment(-1),
        updatedAt: now
      });
      return false;
    } else {
      // Like
      await setDoc(likeRef, {
        marketId,
        userId,
        timestamp: now
      });
      await updateDoc(marketRef, {
        likesCount: increment(1),
        updatedAt: now
      });
      return true;
    }
  },

  async incrementShare(marketId: string) {
    const marketRef = doc(db, 'markets', marketId);
    await updateDoc(marketRef, {
      sharesCount: increment(1),
      updatedAt: new Date().toISOString()
    });
  },

  async getUserVotes(userId: string): Promise<Record<string, string>> {
     // Limit to prevent massive reads
     const q = query(collection(db, 'votes'), where('userId', '==', userId), limit(100));
     const snap = await getDocs(q);
     const votes: Record<string, string> = {};
     snap.docs.forEach(d => {
       const data = d.data() as Vote;
       votes[data.marketId] = data.outcomeId;
     });
     return votes;
  },

  async getMarket(marketId: string): Promise<Market | null> {
    const snap = await getDoc(doc(db, 'markets', marketId));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Market) : null;
  },

  subscribeToComments(marketId: string, callback: (comments: Comment[]) => void, onError?: (error: Error) => void) {
    const q = query(
      collection(db, 'comments'), 
      where('marketId', '==', marketId), 
      limit(100)
    );
    return onSnapshot(q, 
      (snapshot) => {
        const comments = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Comment));
        // Sort in memory to avoid needing a composite index in Firestore
        comments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        callback(comments);
      },
      (error) => {
        console.error("subscribeToComments error:", error);
        if (onError) onError(error);
      }
    );
  },

  // Admin Methods
  async createMarket(market: Omit<Market, 'id'>) {
    const marketRef = doc(collection(db, 'markets'));
    const now = new Date().toISOString();
    await setDoc(marketRef, {
      ...cleanObject(market),
      createdAt: now,
      updatedAt: now,
      status: 'Open'
    });
    return marketRef.id;
  },

  async deleteMarket(marketId: string) {
    const marketRef = doc(db, 'markets', marketId);
    await deleteDoc(marketRef);
  },

  async resolveMarket(marketId: string, winningOutcomeId: string) {
    const marketRef = doc(db, 'markets', marketId);
    await setDoc(marketRef, {
      status: 'Closed',
      winningOutcomeId,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  },

  async autoResolveExpiredMarkets() {
    try {
      const now = new Date().toISOString();
      const q = query(
        collection(db, 'markets'),
        where('status', '==', 'Open'),
        where('endTime', '<=', now),
        limit(10)
      );
      
      const snapshot = await getDocs(q);
      if (snapshot.empty) return;

      console.log(`Checking ${snapshot.size} expired topics for auto-resolution...`);
      
      const updates = snapshot.docs.map(async (d) => {
        const data = d.data() as Market;
        if (!data.outcomes || data.outcomes.length === 0) return;
        
        // Find winner based on highest sentiment percentage
        const winner = data.outcomes.reduce((prev, curr) => 
          (curr.sentimentPercentage > prev.sentimentPercentage) ? curr : prev
        );
        
        await this.resolveMarket(d.id, winner.id);
        console.log(`Auto-resolved topic "${data.title}" (${d.id}): "${winner.label}" marked as winner.`);
      });
      
      await Promise.all(updates);
    } catch (error) {
      console.error("Auto-resolution Error:", error);
    }
  },

  async updateMarket(marketId: string, updates: Partial<Market>) {
    const marketRef = doc(db, 'markets', marketId);
    await updateDoc(marketRef, {
      ...cleanObject(updates),
      updatedAt: new Date().toISOString()
    });
  },

  async resetVotes(marketId: string) {
    const marketRef = doc(db, 'markets', marketId);
    const outcomes = [
      { id: 'yes', label: 'Yes', sentimentPercentage: 50, voteCount: 0 },
      { id: 'no', label: 'No', sentimentPercentage: 50, voteCount: 0 }
    ];
    await setDoc(marketRef, { outcomes }, { merge: true });
    console.log(`Topic ${marketId} reset to 50/50 baseline.`);
  },

  // Following
  async toggleFollow(followerId: string, followingId: string) {
    if (followerId === followingId) return;
    const followId = `${followerId}_${followingId}`;
    const followRef = doc(db, 'follows', followId);
    
    const snap = await getDoc(followRef);
    if (snap.exists()) {
      await deleteDoc(followRef);
      return false;
    } else {
      await setDoc(followRef, {
        followerId,
        followingId,
        timestamp: new Date().toISOString()
      });
      return true;
    }
  },

  async isFollowing(followerId: string, followingId: string) {
    if (!followerId || !followingId) return false;
    const followId = `${followerId}_${followingId}`;
    const snap = await getDoc(doc(db, 'follows', followId));
    return snap.exists();
  },

  async getFollowingList(followerId: string): Promise<string[]> {
    const q = query(collection(db, 'follows'), where('followerId', '==', followerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map(d => (d.data() as Follow).followingId);
  },

  async getFollowersCount(userId: string): Promise<number> {
    const q = query(collection(db, 'follows'), where('followingId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.length;
  }
};
