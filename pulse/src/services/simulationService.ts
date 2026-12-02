import { collection, addDoc, updateDoc, doc, getDocs, getDoc, query, where, orderBy, limit, serverTimestamp, runTransaction, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { SeedingJob, SuggestedComment, SentimentBias, ActivityDuration, EngagementLevel, Market } from '../types';
import { GoogleGenAI } from "@google/genai";
import { MarketService } from './marketService';

let aiClient: GoogleGenAI | null = null;
const getAI = () => {
  if (!aiClient) {
    const apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || (process.env as any)?.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
};

// Random South African usernames for bot interaction
const MZANSI_BOTS = [
  { username: 'Lindiwe_D', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Lindiwe' },
  { username: 'Kgosi_The_Great', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kgosi' },
  { username: 'Sipho.M', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sipho' },
  { username: 'Thandiwe_Z', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Thandi' },
  { username: 'Bongani_Vibes', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bongani' },
  { username: 'Zanele_G', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Zanele' },
  { username: 'Mbali_Moon', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Mbali' },
  { username: 'Junior_ZA', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Junior' }
];

export const SimulationService = {
  async createSeedingJob(jobData: Omit<SeedingJob, 'id' | 'createdAt' | 'currentVotes' | 'status'>): Promise<string> {
    const docRef = await addDoc(collection(db, 'seeding_jobs'), {
      ...jobData,
      status: 'Active', // Start Active by default
      currentVotes: 0,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async getSeedingJobs(): Promise<SeedingJob[]> {
    const q = query(collection(db, 'seeding_jobs'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => {
      const data = doc.data();
      // Handle serverTimestamp which might be a Firestore Timestamp object
      const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt;
      return { id: doc.id, ...data, createdAt } as SeedingJob;
    });
  },

  async updateJobStatus(jobId: string, status: SeedingJob['status'], stopReason?: SeedingJob['stopReason']) {
    const jobRef = doc(db, 'seeding_jobs', jobId);
    await updateDoc(jobRef, { status, stopReason });
  },

  async generateSuggestedComments(pulseTitle: string): Promise<string[]> {
    const response = await getAI().models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate 5 short, direct comments for a social media topic about: "${pulseTitle}".
      
      TONE RULES:
      - Sound like a regular person responding directly to the facts.
      - AVOID stereotypical slang prefixes like "Haibo", "Andizi", "Yoh", or "Eish".
      - Focus on the actual issue or question being asked.
      - Use natural, modern conversational English/SA English (e.g., "tbh", "for real", "this is true", "makes sense").
      - DON'T be an academic or "AI thinker". Be a real citizen with a sharp opinion.
      - Keep them under 15 words.
      - DON'T use bullet points or numbering. Just separate with newlines.
      
      EXAMPLES:
      "This is actually becoming a major problem now."
      "People are missing the main point of this discussion."
      "I've seen this happening in my neighborhood too."
      "It depends on who is enforcing the rules tbh."
      "This doesn't seem right if you look at the stats."`,
      config: {
        systemInstruction: "You are a direct, street-smart South African citizen providing honest feedback on social issues.",
        temperature: 0.7,
      }
    });

    return response.text.split('\n').filter(line => line.trim().length > 0).slice(0, 5);
  },

  async addSuggestedComments(jobId: string, comments: string[]) {
    const jobRef = doc(db, 'seeding_jobs', jobId);
    const suggested: SuggestedComment[] = comments.map((c, i) => ({
      id: `${jobId}-c-${i}-${Date.now()}`,
      content: c,
      status: 'pending',
      createdAt: new Date().toISOString()
    }));
    await updateDoc(jobRef, { suggestedComments: suggested });
  },

  async approveComment(jobId: string, commentId: string, suggestedComments: SuggestedComment[]) {
    const jobRef = doc(db, 'seeding_jobs', jobId);
    const comment = suggestedComments.find(c => c.id === commentId);
    if (!comment) return;

    // 1. Mark as posted in the job queue
    const updated = suggestedComments.map(c => 
      c.id === commentId ? { ...c, status: 'posted' } : c
    );
    await updateDoc(jobRef, { suggestedComments: updated });

    // 2. Actually create the comment document on the market
    const bot = MZANSI_BOTS[Math.floor(Math.random() * MZANSI_BOTS.length)];
    const pulseId = (await getDoc(jobRef)).data()?.pulseId;
    
    if (pulseId) {
      await MarketService.addComment(
        pulseId,
        `bot_${comment.id}`,
        bot.username,
        comment.content,
        bot.avatar
      );
    }
  },

  async simulateInteraction(job: SeedingJob, batchSize: number) {
    const jobRef = doc(db, 'seeding_jobs', job.id);
    const pulseRef = doc(db, 'markets', job.pulseId);
    
    return runTransaction(db, async (transaction) => {
      const jobSnap = await transaction.get(jobRef);
      const pulseSnap = await transaction.get(pulseRef);
      
      if (!jobSnap.exists() || !pulseSnap.exists()) return;
      
      const jobData = jobSnap.data() as SeedingJob;
      const pulseData = pulseSnap.data() as Market;

      if (!pulseData.outcomes || pulseData.outcomes.length === 0) {
        console.error("Target Pulse has no outcomes to simulate on.");
        return;
      }
      
      const currentInjected = jobData.currentVotes || 0;
      const newInjected = Math.min(jobData.targetVotes, currentInjected + batchSize);
      const addedThisBatch = newInjected - currentInjected;
      
      if (addedThisBatch <= 0) return;

      // Calculate Likes based on engagement level
      let likeChance = 0.1; // Low
      if (jobData.engagementLevel === 'Medium') likeChance = 0.3;
      if (jobData.engagementLevel === 'High') likeChance = 0.6;

      let likesToAdd = 0;
      for (let i = 0; i < addedThisBatch; i++) {
        if (Math.random() < likeChance) likesToAdd++;
      }

      // Prepare outcome distribution
      // Default to picking first two options if we don't recognize standard types
      const outcomeIds = pulseData.outcomes.map(o => o.id);
      const positiveId = outcomeIds.find(id => ['yes', 'agree', 'support', 'right', 'positive', 'better', 'worth_it', 'trust'].includes(id.toLowerCase())) || outcomeIds[0];
      const negativeId = outcomeIds.find(id => ['no', 'disagree', 'oppose', 'wrong', 'negative', 'worse', 'not_worth_it', 'dont_trust'].includes(id.toLowerCase())) || outcomeIds[1] || outcomeIds[0];
      
      const distribution: Record<string, number> = {};
      outcomeIds.forEach(id => distribution[id] = 0);

      // Apply sentiment bias distribution for this batch
      for (let i = 0; i < addedThisBatch; i++) {
        const rand = Math.random();
        let targetId = positiveId;

        if (jobData.sentimentBias === 'Positive') {
          targetId = rand < 0.8 ? positiveId : negativeId;
        } else if (jobData.sentimentBias === 'Negative') {
          targetId = rand < 0.8 ? negativeId : positiveId;
        } else if (jobData.sentimentBias === 'Split') {
          targetId = rand < 0.5 ? positiveId : negativeId;
        } else { // Neutral
          // Pick randomly among all outcomes for Neutral
          targetId = outcomeIds[Math.floor(Math.random() * outcomeIds.length)];
        }
        
        distribution[targetId]++;
      }

      // Update outcomes
      const baselineWeight = 5;
      const updatedOutcomes = pulseData.outcomes.map(o => {
        const count = (o.voteCount || 0) + (distribution[o.id] || 0);
        return { ...o, voteCount: count };
      });

      const totalRealVotes = updatedOutcomes.reduce((acc, curr) => acc + (curr.voteCount || 0), 0);
      const totalEffectiveVotes = totalRealVotes + (updatedOutcomes.length * baselineWeight);
      
      const finalOutcomes = updatedOutcomes.map(o => ({
        ...o,
        sentimentPercentage: Math.round(((o.voteCount + baselineWeight) / totalEffectiveVotes) * 100)
      }));

      transaction.update(jobRef, { 
        currentVotes: newInjected,
        status: newInjected >= jobData.targetVotes ? 'Completed' : 'Active'
      });
      
      transaction.update(pulseRef, {
        outcomes: finalOutcomes,
        votesCount: totalRealVotes,
        likesCount: increment(likesToAdd),
        updatedAt: new Date().toISOString()
      });
    });
  }
};
