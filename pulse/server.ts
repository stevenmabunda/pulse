import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { GoogleGenAI } from "@google/genai";

// 1. Initialize Firebase Admin
// Load config from firebase-applet-config.json
const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// Use default initialization which picks up credentials from the environment
const app = initializeApp();
const currentProjectId = process.env.GOOGLE_CLOUD_PROJECT || app.options.projectId;
console.log(`[FirebaseAdmin] Initialized with Project ID: ${currentProjectId}`);

// Access the specific database ID if we are in the matching project, otherwise fallback to default
let db: any;
if (currentProjectId === firebaseConfig.projectId && firebaseConfig.firestoreDatabaseId) {
  console.log(`[FirebaseAdmin] Project matched. Targeting Database ID: ${firebaseConfig.firestoreDatabaseId}`);
  db = getFirestore(firebaseConfig.firestoreDatabaseId);
} else {
  console.log(`[FirebaseAdmin] Project mismatch or no database ID. Targeting default database.`);
  db = getFirestore();
}

// 2. Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // --- Boosted Content Engine (PERSISTENT BACKGROUND WORKER) ---
  const processBoostedContent = async () => {
    try {
      const seedingJobsRef = db.collection('seeding_jobs');
      const activeJobsQuery = seedingJobsRef.where('status', '==', 'Active');
      const snapshot = await activeJobsQuery.get();
      
      if (snapshot.empty) return;

      console.log(`[BoostEngine] Processing ${snapshot.size} active jobs...`);

      for (const jobDoc of snapshot.docs) {
        const job = jobDoc.data();
        const jobId = jobDoc.id;

        // Since we check every 10 mins, we increase probability to 0.9 to ensure progress
        if (Math.random() < 0.9) {
          // Slightly larger batches (5-20) since we run less frequently
          const batchBatch = Math.floor(Math.random() * 15) + 5; 
          
          await db.runTransaction(async (transaction) => {
            const jobRef = seedingJobsRef.doc(jobId);
            const pulseRef = db.collection('markets').doc(job.pulseId);
            
            const jobSnap = await transaction.get(jobRef);
            const pulseSnap = await transaction.get(pulseRef);
            
            if (!jobSnap.exists || !pulseSnap.exists) return;
            
            const jobData = jobSnap.data();
            const pulseData = pulseSnap.data();

            if (!pulseData.outcomes || pulseData.outcomes.length === 0) return;

            const currentInjected = jobData.currentVotes || 0;
            const targetVotes = jobData.targetVotes;
            const addedThisBatch = Math.min(batchBatch, targetVotes - currentInjected);
            
            if (addedThisBatch <= 0) {
              transaction.update(jobRef, { status: 'Completed' });
              return;
            }

            // Engagement logic
            let likeChance = 0.15;
            if (jobData.engagementLevel === 'Medium') likeChance = 0.4;
            if (jobData.engagementLevel === 'High') likeChance = 0.7;

            let likesToAdd = 0;
            for (let i = 0; i < addedThisBatch; i++) {
              if (Math.random() < likeChance) likesToAdd++;
            }

            const outcomeIds = pulseData.outcomes.map((o: any) => o.id);
            const positiveId = outcomeIds.find((id: string) => ['yes', 'agree', 'support', 'right', 'positive', 'better', 'worth_it', 'trust'].includes(id.toLowerCase())) || outcomeIds[0];
            const negativeId = outcomeIds.find((id: string) => ['no', 'disagree', 'oppose', 'wrong', 'negative', 'worse', 'not_worth_it', 'dont_trust'].includes(id.toLowerCase())) || outcomeIds[1] || outcomeIds[0];

            const distribution: Record<string, number> = {};
            outcomeIds.forEach((id: string) => distribution[id] = 0);

            for (let i = 0; i < addedThisBatch; i++) {
              const rand = Math.random();
              let targetId = positiveId;

              if (jobData.sentimentBias === 'Positive') {
                targetId = rand < 0.8 ? positiveId : negativeId;
              } else if (jobData.sentimentBias === 'Negative') {
                targetId = rand < 0.8 ? negativeId : positiveId;
              } else if (jobData.sentimentBias === 'Split') {
                targetId = rand < 0.5 ? positiveId : negativeId;
              } else {
                targetId = outcomeIds[Math.floor(Math.random() * outcomeIds.length)];
              }
              distribution[targetId]++;
            }

            const baselineWeight = 5;
            const updatedOutcomes = pulseData.outcomes.map((o: any) => {
              const count = (o.voteCount || 0) + (distribution[o.id] || 0);
              return { ...o, voteCount: count };
            });

            const totalRealVotes = updatedOutcomes.reduce((acc: number, curr: any) => acc + (curr.voteCount || 0), 0);
            const totalEffectiveVotes = totalRealVotes + (updatedOutcomes.length * baselineWeight);
            
            const finalOutcomes = updatedOutcomes.map((o: any) => ({
              ...o,
              sentimentPercentage: Math.round(((o.voteCount + baselineWeight) / totalEffectiveVotes) * 100)
            }));

            const finalInjected = currentInjected + addedThisBatch;
            transaction.update(jobRef, { 
              currentVotes: finalInjected,
              status: finalInjected >= targetVotes ? 'Completed' : 'Active'
            });
            
            transaction.update(pulseRef, {
              outcomes: finalOutcomes,
              votesCount: totalRealVotes,
              likesCount: FieldValue.increment(likesToAdd),
              updatedAt: new Date().toISOString()
            });
            console.log(`[BoostEngine] Injected ${addedThisBatch} votes into pulse ${job.pulseId}`);
          });
        }
      }
    } catch (error) {
      console.error("[BoostEngine] Simulation error:", error);
    }
  };

  // Run the background worker every 10 minutes (600,000ms)
  // This manages read costs by batching more work into less frequent cycles.
  setInterval(processBoostedContent, 600000);

  // --- Vite / Frontend Setup ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`[BoostEngine] Background worker initialized.`);
  });
}

startServer();
