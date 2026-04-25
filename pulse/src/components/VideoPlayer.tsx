import React, { useState, useRef, useEffect } from 'react';
import { Volume2, VolumeX, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface VideoPlayerProps {
  src: string;
  poster?: string;
  className?: string;
}

export function VideoPlayer({ src, poster, className }: VideoPlayerProps) {
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      const newMuted = !videoRef.current.muted;
      videoRef.current.muted = newMuted;
      setIsMuted(newMuted);
    }
  };

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
  };

  useEffect(() => {
    // Ensure video starts muted to allow autoplay
    if (videoRef.current) {
      videoRef.current.muted = true;
    }

    const videoElement = videoRef.current;
    if (!videoElement) return;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    videoElement.addEventListener('play', handlePlay);
    videoElement.addEventListener('pause', handlePause);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            videoElement.pause();
          } else {
            if (videoElement.paused) {
              videoElement.play().catch(() => {});
            }
          }
        });
      },
      { threshold: 0.25 }
    );

    observer.observe(videoElement);

    return () => {
      observer.unobserve(videoElement);
      videoElement.removeEventListener('play', handlePlay);
      videoElement.removeEventListener('pause', handlePause);
    };
  }, [src]);

  return (
    <div 
      className={cn("relative group/video bg-black/40 overflow-hidden cursor-pointer", className)}
      onClick={togglePlay}
    >
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-10 text-white/40 text-xs uppercase font-black">
          Video Unavailable
        </div>
      )}

      <video
        ref={videoRef}
        src={src}
        poster={poster}
        className="w-full h-full object-contain"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        onError={() => {
          setError(true);
        }}
      />
      
      {!isPlaying && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 z-20">
          <div className="w-16 h-16 flex items-center justify-center bg-mzansi-gold rounded-full text-black shadow-2xl scale-90 md:scale-100">
            <div className="ml-1 border-y-[10px] border-y-transparent border-l-[16px] border-l-current" />
          </div>
        </div>
      )}
      
      {!error && (
        <button
          onClick={toggleMute}
          className="absolute bottom-4 right-4 p-2 bg-black/60 backdrop-blur-md rounded-full text-white/80 hover:text-white hover:bg-black/80 transition-all z-30"
        >
          {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      )}
    </div>
  );
}
