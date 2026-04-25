import React, { useState, useEffect } from 'react';
import { 
  X, Activity, ShieldCheck, BarChart3, Terminal, Users2, 
  Zap, Play, Power, MessageSquare, TrendingUp, Filter,
  CheckCircle2, AlertCircle, Edit3, Trash2, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { SeedingJob, Market, SentimentBias, ActivityDuration, EngagementLevel, SuggestedComment } from '../types';
import { SimulationService } from '../services/simulationService';
import { MarketService } from '../services/marketService';
import { cn } from '../lib/utils';

interface CommandCenterProps {
  onClose: () => void;
  markets: Market[];
}

export const CommandCenter = ({ onClose, markets: initialMarkets }: CommandCenterProps) => {
  const [activeTab, setActiveTab] = useState<'trends' | 'launcher' | 'queue'>('trends');
  const [jobs, setJobs] = useState<SeedingJob[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [allMarkets, setAllMarkets] = useState<Market[]>(initialMarkets);
  
  // Launcher State
  const [selectedPulseId, setSelectedPulseId] = useState('');
  const [voteRange, setVoteRange] = useState({ min: 50, max: 200 });
  const [sentimentBias, setSentimentBias] = useState<SentimentBias>('Neutral');
  const [duration, setDuration] = useState<ActivityDuration>('3h');
  const [engagement, setEngagement] = useState<EngagementLevel>('Medium');
  const [isLaunching, setIsLaunching] = useState(false);

  useEffect(() => {
    fetchJobs();
    fetchAllMarkets();

    const interval = setInterval(() => {
      fetchJobs();
    }, 30000); // UI Refresh every 30 seconds

    return () => clearInterval(interval);
  }, []);

  const getTimeLeft = (endTime: string) => {
    const end = new Date(endTime).getTime();
    const now = Date.now();
    const diff = end - now;
    if (diff <= 0) return 'Ending...';
    
    const hours = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    return `${hours}h ${mins}m`;
  };

  const fetchAllMarkets = async () => {
    try {
      const data = await MarketService.getMarkets('All', 100);
      setAllMarkets(data);
    } catch (e) {
      console.error("Failed to fetch all markets for command center:", e);
    }
  };

  const fetchJobs = async () => {
    setIsLoading(true);
    try {
      const data = await SimulationService.getSeedingJobs();
      setJobs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLaunch = async () => {
    if (!selectedPulseId) return;
    setIsLaunching(true);
    try {
      const pulse = allMarkets.find(m => m.id === selectedPulseId);
      const targetVotes = Math.floor(Math.random() * (voteRange.max - voteRange.min + 1)) + voteRange.min;
      
      const jobId = await SimulationService.createSeedingJob({
        pulseId: selectedPulseId,
        pulseTitle: pulse?.title || 'Unknown Pulse',
        targetVoteRange: voteRange,
        sentimentBias,
        duration,
        engagementLevel: engagement,
        targetVotes,
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + parseInt(duration) * 3600000).toISOString()
      });

      // Generate initial AI comments
      const aiComments = await SimulationService.generateSuggestedComments(pulse?.title || '');
      await SimulationService.addSuggestedComments(jobId, aiComments);

      await fetchJobs();
      setActiveTab('queue');
    } catch (e) {
      console.error(e);
    } finally {
      setIsLaunching(false);
    }
  };

  const handleApproveComment = async (job: SeedingJob, commentId: string) => {
    try {
      await SimulationService.approveComment(job.id, commentId, job.suggestedComments || []);
      // Local update for UX
      setJobs(prev => prev.map(j => {
        if (j.id === job.id && j.suggestedComments) {
          return {
            ...j,
            suggestedComments: j.suggestedComments.map(c => 
              c.id === commentId ? { ...c, status: 'approved' } : c
            )
          };
        }
        return j;
      }));
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1000] bg-[#020203] text-white flex flex-col font-mono"
    >
      {/* HUD Header */}
      <header className="h-20 border-b border-mzansi-gold/20 bg-black/40 backdrop-blur-xl flex items-center justify-between px-8 shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-mzansi-gold/10 border border-mzansi-gold/30 flex items-center justify-center shadow-[0_0_20px_rgba(255,193,7,0.1)]">
            <ShieldCheck size={24} className="text-mzansi-gold" />
          </div>
          <div>
            <h1 className="text-xl font-black uppercase tracking-tighter italic leading-none">Command Center</h1>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-2 h-2 rounded-full bg-mzansi-green animate-pulse" />
              <span className="text-[10px] text-mzansi-green font-bold tracking-widest uppercase">System Online // v1.0.4</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-8">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-[9px] text-white/40 uppercase font-black tracking-widest">Active Pulse Monitor</span>
            <span className="text-xs font-bold text-mzansi-gold">{allMarkets.length} Topics Detected</span>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white/5 rounded-xl transition-all border border-transparent hover:border-white/10 group">
            <X size={24} className="text-white/40 group-hover:text-white transition-colors" />
          </button>
        </div>
      </header>

      {/* Main Interface Grid */}
      <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
        {/* Navigation Sidebar */}
        <nav className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/5 p-4 flex flex-row md:flex-col gap-2 shrink-0">
          <button 
            onClick={() => setActiveTab('trends')}
            className={cn(
              "flex-1 md:flex-none flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all border",
              activeTab === 'trends' ? "bg-mzansi-gold text-black border-mzansi-gold shadow-lg" : "bg-white/5 text-white/40 border-transparent hover:bg-white/10 hover:text-white"
            )}
          >
            <BarChart3 size={16} />
            <span className="hidden md:inline">Insights</span>
          </button>
          <button 
            onClick={() => setActiveTab('launcher')}
            className={cn(
              "flex-1 md:flex-none flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all border",
              activeTab === 'launcher' ? "bg-mzansi-gold text-black border-mzansi-gold shadow-lg" : "bg-white/5 text-white/40 border-transparent hover:bg-white/10 hover:text-white"
            )}
          >
            <Zap size={16} />
            <span className="hidden md:inline">Launcher</span>
          </button>
          <button 
            onClick={() => setActiveTab('queue')}
            className={cn(
              "flex-1 md:flex-none flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all border",
              activeTab === 'queue' ? "bg-mzansi-gold text-black border-mzansi-gold shadow-lg" : "bg-white/5 text-white/40 border-transparent hover:bg-white/10 hover:text-white"
            )}
          >
            <Terminal size={18} />
            <span className="hidden md:inline">Active Jobs</span>
          </button>
        </nav>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-6 md:p-10 custom-scrollbar">
          {activeTab === 'trends' && (
            <div className="space-y-8 animate-in fade-in duration-500">
               <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                 {[
                   { label: 'Total Consensus', value: allMarkets.reduce((acc, m) => acc + (m.votesCount || 0), 0), icon: <Activity className="text-mzansi-green" />, trend: '+12%' },
                   { label: 'Active Simulations', value: jobs.filter(j => j.status === 'Active').length, icon: <Zap className="text-mzansi-gold" />, trend: 'Stable' },
                   { label: 'Growth Velocity', value: 'High', icon: <TrendingUp className="text-mzansi-red" />, trend: '+45%' },
                   { label: 'Citizen Base', value: '1.2k', icon: <Users2 className="text-blue-500" />, trend: '+8%' },
                 ].map((stat, i) => (
                   <div key={i} className="p-6 rounded-2xl bg-white/5 border border-white/5 flex flex-col gap-4">
                     <div className="flex items-center justify-between">
                       <div className="p-2 rounded-lg bg-white/5">{stat.icon}</div>
                       <span className="text-[10px] font-black text-mzansi-green">{stat.trend}</span>
                     </div>
                     <div>
                       <div className="text-[10px] uppercase text-white/40 font-black tracking-widest">{stat.label}</div>
                       <div className="text-3xl font-black mt-1 tracking-tighter italic">{stat.value}</div>
                     </div>
                   </div>
                 ))}
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                 <div className="p-8 rounded-3xl bg-black border border-white/5 space-y-6">
                   <h2 className="text-sm font-black uppercase tracking-[0.2em] border-b border-white/10 pb-4">Real-time Activity Stream</h2>
                   <div className="space-y-4">
                     {jobs.slice(0, 5).map((job, i) => (
                       <div key={job.id} className="flex items-start gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                         <div className={cn(
                           "w-1.5 h-1.5 rounded-full mt-1.5 shrink-0",
                           job.status === 'Active' ? 'bg-mzansi-green animate-pulse' : 'bg-white/10'
                         )} />
                         <div className="flex-1 min-w-0">
                           <div className="text-[10px] font-bold text-white/40 uppercase truncate">{job.pulseTitle}</div>
                           <p className="text-xs font-bold text-white/90 mt-1">
                             Job {job.status} — {job.currentVotes}/{job.targetVotes} votes injected
                           </p>
                         </div>
                         <div className="text-[9px] font-mono text-white/20 whitespace-nowrap">
                           {job.createdAt ? new Date(job.createdAt).toLocaleTimeString() : '--:--'}
                         </div>
                       </div>
                     ))}
                   </div>
                 </div>

                 <div className="p-8 rounded-3xl bg-[#09090b] border border-mzansi-gold/5 space-y-6">
                    <h2 className="text-sm font-black uppercase tracking-[0.2em] text-mzansi-gold border-b border-mzansi-gold/10 pb-4">System Alerts</h2>
                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-mzansi-red/5 border border-mzansi-red/20 text-mzansi-red">
                      <AlertCircle size={20} className="shrink-0" />
                      <div>
                        <div className="text-xs font-black uppercase tracking-widest">Organic Spike Detected</div>
                        <p className="text-[10px] font-bold mt-1 opacity-80">"Ramaphosa" Pulse has reached 100+ real votes. Simulation halted.</p>
                      </div>
                    </div>
                 </div>
               </div>
            </div>
          )}

          {activeTab === 'launcher' && (
            <div className="max-w-4xl mx-auto space-y-10 animate-in slide-in-from-bottom-5 duration-500">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 {/* Input Panel */}
                 <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Select Target Pulse</label>
                      <select 
                        value={selectedPulseId}
                        onChange={(e) => setSelectedPulseId(e.target.value)}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl p-4 text-sm font-bold text-white focus:border-mzansi-gold outline-none transition-all appearance-none cursor-pointer"
                        style={{ colorScheme: 'dark' }}
                      >
                        <option value="" className="bg-[#0c0c0e]">-- Detection Active --</option>
                        {allMarkets.filter(m => m.status === 'Open').map(m => (
                          <option key={m.id} value={m.id} className="bg-[#0c0c0e]">{m.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Min Votes</label>
                        <input 
                          type="number" 
                          value={voteRange.min}
                          onChange={(e) => setVoteRange(prev => ({ ...prev, min: parseInt(e.target.value) }))}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-sm font-bold text-white focus:border-mzansi-gold outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Max Votes</label>
                        <input 
                          type="number" 
                          value={voteRange.max}
                          onChange={(e) => setVoteRange(prev => ({ ...prev, max: parseInt(e.target.value) }))}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-sm font-bold text-white focus:border-mzansi-gold outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Sentiment Bias</label>
                      <div className="grid grid-cols-2 gap-2">
                        {['Positive', 'Negative', 'Neutral', 'Split'].map(bias => (
                          <button 
                            key={bias}
                            onClick={() => setSentimentBias(bias as SentimentBias)}
                            className={cn(
                              "px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all",
                              sentimentBias === bias ? "bg-white text-black border-white" : "bg-white/5 text-white/40 border-white/5 hover:bg-white/10"
                            )}
                          >
                            {bias}
                          </button>
                        ))}
                      </div>
                    </div>
                 </div>

                 {/* Advanced Config Panel */}
                 <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Duration Window</label>
                      <div className="flex gap-2">
                        {['3h', '6h', '9h', '12h'].map(d => (
                                        <button 
                                          key={d}
                                          onClick={() => setDuration(d as ActivityDuration)}
                                          className={cn(
                                            "flex-1 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all",
                                            duration === d ? "bg-mzansi-gold text-black border-mzansi-gold" : "bg-white/5 text-white/40 border-white/5 hover:bg-white/10"
                                          )}
                                        >
                                          {d}
                                        </button>
                                      ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Engagement Level</label>
                      <div className="flex flex-wrap gap-2">
                        {['Low', 'Medium', 'High'].map(l => (
                          <button 
                            key={l}
                            onClick={() => setEngagement(l as EngagementLevel)}
                            className={cn(
                              "flex-1 min-w-[70px] px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all",
                              engagement === l ? "bg-mzansi-red text-white border-mzansi-red" : "bg-white/5 text-white/40 border-white/5 hover:bg-white/10"
                            )}
                          >
                            {l}
                          </button>
                        ))}
                        <button 
                           onClick={() => {
                             const levels: EngagementLevel[] = ['Low', 'Medium', 'High'];
                             setEngagement(levels[Math.floor(Math.random() * levels.length)]);
                           }}
                           className="px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border bg-white/5 text-white/40 border-dashed border-white/20 hover:bg-white/10"
                        >
                          Random
                        </button>
                      </div>
                    </div>

                    <div className="p-6 rounded-2xl bg-mzansi-gold/5 border border-mzansi-gold/10 space-y-4 mt-4">
                       <h4 className="text-[10px] font-black uppercase tracking-widest text-mzansi-gold underline underline-offset-4">Simulation Preview</h4>
                       <div className="space-y-2 text-xs font-bold leading-relaxed opacity-80">
                         <p>- Randomizing ~{Math.floor((voteRange.min + voteRange.max)/2)} interactions</p>
                         <p>- Applying {sentimentBias} bias filter</p>
                         <p>- Distributing across non-linear {duration} timeline</p>
                         <p>- Engagement Level ({engagement}): Simulating ~{engagement === 'Low' ? '10%' : engagement === 'Medium' ? '30%' : '60%'} more likes</p>
                         <p>- AI Comment Generation: Active (Direct Citizen Tone)</p>
                       </div>
                    </div>
                 </div>
               </div>

               <div className="flex justify-center pt-10">
                 <button 
                    disabled={!selectedPulseId || isLaunching}
                    onClick={handleLaunch}
                    className={cn(
                      "group relative px-12 py-6 rounded-2xl overflow-hidden transition-all active:scale-95 shadow-2xl",
                      !selectedPulseId || isLaunching ? "opacity-50 grayscale cursor-not-allowed" : "hover:scale-105"
                    )}
                 >
                   <div className="absolute inset-0 bg-gradient-to-r from-mzansi-gold via-mzansi-red to-mzansi-gold bg-[length:200%_100%] animate-gradient" />
                   <div className="relative z-10 flex items-center gap-3 text-black font-black uppercase tracking-[0.3em] text-sm">
                     <Power size={20} />
                     {isLaunching ? 'Initializing System...' : 'Launch Simulation'}
                   </div>
                 </button>
               </div>
            </div>
          )}

          {activeTab === 'queue' && (
            <div className="space-y-8 animate-in zoom-in-95 duration-500">
               <div className="flex items-center justify-between border-b border-white/10 pb-6">
                 <h2 className="text-xl font-black uppercase italic tracking-tighter">Growth Pipeline</h2>
                 <button onClick={fetchJobs} className="p-2 hover:bg-white/5 rounded-lg text-white/40 hover:text-white transition-all">
                   <Activity size={18} />
                 </button>
               </div>

               <div className="space-y-6">
                 {jobs.length === 0 ? (
                   <div className="py-20 text-center space-y-4">
                     <div className="inline-flex p-6 rounded-full bg-white/5 text-white/20">
                       <ShieldCheck size={40} />
                     </div>
                     <p className="text-sm font-bold text-white/40 tracking-widest uppercase">No active operations detected.</p>
                   </div>
                 ) : (
                   jobs.map((job) => (
                     <div key={job.id} className="group p-8 rounded-[2.5rem] bg-[#09090b] border border-white/5 hover:border-mzansi-gold/20 transition-all space-y-8">
                       <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                         <div className="space-y-2 flex-1">
                           <div className="flex items-center gap-3">
                              <span className={cn(
                                "px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest",
                                job.status === 'Active' ? 'bg-mzansi-green/10 text-mzansi-green' : 'bg-white/10 text-white/40'
                              )}>
                                {job.status}
                              </span>
                              <span className="text-[10px] font-mono text-white/20">ID: {job.id.substring(job.id.length-8)}</span>
                           </div>
                           <h3 className="text-lg font-black uppercase italic tracking-tight">{job.pulseTitle}</h3>
                         </div>

                         <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 md:gap-8">
                            <div className="text-center md:text-right">
                               <div className="text-[9px] font-black uppercase text-white/20 tracking-tighter">Injected</div>
                               <div className="text-base font-black text-mzansi-gold">{job.currentVotes}</div>
                            </div>
                            <div className="text-center md:text-right">
                               <div className="text-[9px] font-black uppercase text-white/20 tracking-tighter">Bias</div>
                               <div className="text-base font-black">{job.sentimentBias}</div>
                            </div>
                            <div className="text-center md:text-right">
                               <div className="text-[9px] font-black uppercase text-white/20 tracking-tighter">Time Left</div>
                               <div className="text-base font-black">{job.status === 'Active' ? getTimeLeft(job.endTime) : 'Finalized'}</div>
                            </div>
                            <div className="flex items-center gap-2">
                                {job.status === 'Active' ? (
                                  <>
                                   <button 
                                    onClick={async () => {
                                      const batch = Math.floor(Math.random() * 15) + 5;
                                      await SimulationService.simulateInteraction(job, batch);
                                      fetchJobs();
                                    }}
                                    className="p-3 rounded-xl bg-mzansi-gold/10 text-mzansi-gold border border-mzansi-gold/20 hover:bg-mzansi-gold hover:text-black transition-all flex items-center gap-2 px-4 shadow-[0_0_15px_rgba(255,193,7,0.1)]"
                                    title="Push Activity Wave"
                                   >
                                     <Zap size={18} fill="currentColor" />
                                     <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Push Wave</span>
                                   </button>
                                   <button 
                                    onClick={async () => {
                                      await SimulationService.updateJobStatus(job.id, 'Stopped', 'manual');
                                      fetchJobs();
                                    }}
                                    className="p-3 rounded-xl bg-mzansi-red/10 text-mzansi-red border border-mzansi-red/20 hover:bg-mzansi-red hover:text-white transition-all shadow-[0_0_15px_rgba(239,68,68,0.1)]"
                                    title="Halt Simulation"
                                   >
                                     <Power size={18} />
                                   </button>
                                  </>
                                ) : (
                                  <button 
                                    onClick={async () => {
                                      await SimulationService.updateJobStatus(job.id, 'Active');
                                      fetchJobs();
                                    }}
                                    className="p-3 rounded-xl bg-mzansi-green/10 text-mzansi-green border border-mzansi-green/20 hover:bg-mzansi-green hover:text-black transition-all flex items-center gap-2 px-4 shadow-[0_0_15px_rgba(46,125,50,0.1)]"
                                    title="Start/Resume Simulation"
                                  >
                                    <Play size={18} fill="currentColor" />
                                    <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Start</span>
                                  </button>
                                )}
                             </div>
                         </div>
                       </div>

                       {/* Progress HUD */}
                       <div className="space-y-3">
                          <div className="flex justify-between items-end">
                            <div className="text-[10px] font-black uppercase text-white/20">Consensus Saturation</div>
                            <div className="text-xs font-mono font-bold">{Math.round((job.currentVotes / job.targetVotes) * 100)}%</div>
                          </div>
                          <div className="h-4 bg-white/5 rounded-full overflow-hidden border border-white/10 p-[2px]">
                             <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${(job.currentVotes / job.targetVotes) * 100}%` }}
                              className="h-full bg-gradient-to-r from-mzansi-green/40 to-mzansi-green rounded-full shadow-[0_0_15px_rgba(46,125,50,0.3)]"
                             />
                          </div>
                       </div>

                       {/* AI Comment Queue */}
                       <div className="space-y-4 pt-4 border-t border-white/5">
                          <div className="flex items-center gap-2 mb-2">
                             <MessageSquare size={14} className="text-mzansi-gold" />
                             <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">AI Street Strategy Queue</h4>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {job.suggestedComments?.map((comment) => (
                              <div key={comment.id} className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-3 flex flex-col justify-between">
                                <p className="text-xs font-bold leading-relaxed text-white/90 italic">"{comment.content}"</p>
                                <div className="flex items-center justify-between pt-2">
                                    <span className={cn(
                                      "text-[8px] font-black uppercase tracking-widest",
                                      comment.status === 'posted' ? 'text-mzansi-green' : 
                                      comment.status === 'rejected' ? 'text-mzansi-red' : 'text-white/20'
                                    )}>{comment.status}</span>
                                    <div className="flex gap-2">
                                      {comment.status === 'pending' && (
                                        <>
                                         <button 
                                           onClick={() => handleApproveComment(job, comment.id)}
                                           className="p-1.5 rounded-lg bg-mzansi-green/10 text-mzansi-green border border-mzansi-green/20 hover:bg-mzansi-green hover:text-black transition-all"
                                           title="Approve & Post"
                                         >
                                           <CheckCircle2 size={12} />
                                         </button>
                                         <button 
                                           onClick={async () => {
                                             try {
                                               const jobRef = doc(db, 'seeding_jobs', job.id);
                                               const updated = job.suggestedComments?.map(c => 
                                                 c.id === comment.id ? { ...c, status: 'rejected' } : c
                                               );
                                               await updateDoc(jobRef, { suggestedComments: updated });
                                               fetchJobs();
                                             } catch (e) {
                                               console.error(e);
                                             }
                                           }}
                                           className="p-1.5 rounded-lg bg-mzansi-red/10 text-mzansi-red border border-mzansi-red/20 hover:bg-mzansi-red hover:text-white transition-all"
                                           title="Reject"
                                         >
                                           <X size={12} />
                                         </button>
                                        </>
                                      )}
                                    </div>
                                </div>
                              </div>
                            ))}
                          </div>
                       </div>
                     </div>
                   ))
                 )}
               </div>
            </div>
          )}
        </main>
      </div>
    </motion.div>
  );
};
