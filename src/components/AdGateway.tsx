// AdGateway — A compulsory full-screen Unity ad gateway for free users.
// Shows up on app launch if session has expired. Can be bypassed after countdown or game play.
import { useState, useEffect, useRef, useMemo } from "react";
import { usePrefs } from "../lib/store";
import { FALLBACK_CAMPAIGNS, triggerNativeMonetagAd, MONETAG_CONFIG, MONETAG_SMART_LINK } from "../lib/ads";
import { Volume2, VolumeX, Sparkles, Gamepad2, Award, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

export function AdGateway({ onComplete }: { onComplete: () => void }) {
  const [timeLeft, setTimeLeft] = useState(30);
  const [muted, setMuted] = useState(true);
  const [score, setScore] = useState(0);
  const [targetPos, setTargetPos] = useState({ x: 50, y: 50 });
  const [nativeActive, setNativeActive] = useState(false);
  const { setSessionExpiry } = usePrefs();

  const handleAdClick = () => {
    try {
      window.open(MONETAG_SMART_LINK, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.warn("Failed to open ad window:", e);
    }
  };

  // Select a random campaign for this interstitial session
  const campaign = useMemo(() => {
    const idx = Math.floor(Math.random() * FALLBACK_CAMPAIGNS.length);
    return FALLBACK_CAMPAIGNS[idx];
  }, []);

  // Web Audio synth for playable ad interactions
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playSound = (freq: number, type: OscillatorType = "sine", duration = 0.1) => {
    if (muted) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn("Web Audio API not allowed or failed", e);
    }
  };

  // Move the interactive target periodically
  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTargetPos({
        x: 10 + Math.random() * 80,
        y: 10 + Math.random() * 80,
      });
    }, 1600);
    return () => clearInterval(interval);
  }, [timeLeft]);

  // Native WebView Interstitial Handling
  useEffect(() => {
    const handled = triggerNativeMonetagAd("interstitial");
    if (handled) {
      setNativeActive(true);

      const handleNativeAdClosed = () => {
        setSessionExpiry();
        onComplete();
      };

      // Listen for window event dispatches from the mobile wrap wrapper
      window.addEventListener("unity-ad-completed", handleNativeAdClosed);
      window.addEventListener("unity-interstitial-completed", handleNativeAdClosed);
      window.addEventListener("monetag-ad-completed", handleNativeAdClosed);
      (window as any).onUnityAdCompleted = handleNativeAdClosed;
      (window as any).onUnityInterstitialCompleted = handleNativeAdClosed;
      (window as any).onMonetagAdCompleted = handleNativeAdClosed;

      // Auto bypass safety trigger: 35 seconds
      const safetyTimer = setTimeout(() => {
        console.log("[Monetag Bridge] Safety timeout fired, bypassing ad.");
        handleNativeAdClosed();
      }, 35000);

      return () => {
        window.removeEventListener("unity-ad-completed", handleNativeAdClosed);
        window.removeEventListener("unity-interstitial-completed", handleNativeAdClosed);
        window.removeEventListener("monetag-ad-completed", handleNativeAdClosed);
        delete (window as any).onUnityAdCompleted;
        delete (window as any).onUnityInterstitialCompleted;
        delete (window as any).onMonetagAdCompleted;
        clearTimeout(safetyTimer);
      };
    }
  }, []);

  // Standard countdown timer for visual ad
  useEffect(() => {
    if (nativeActive) return;
    if (timeLeft <= 0) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          playSound(523.25, "sine", 0.3); // High C sound on complete
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timeLeft, nativeActive, muted]);

  const handleTargetClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (timeLeft <= 0) return;
    
    const newScore = score + 1;
    setScore(newScore);
    
    // Play laser / collect chime
    playSound(440 + newScore * 100, "square", 0.15);

    // Apply 5-second skip speedup on hit!
    setTimeLeft((prev) => Math.max(0, prev - 5));
    toast.success("Speedup! -5 Seconds", {
      description: `Hit target! Score: ${newScore}/3`,
      duration: 1200,
    });

    // Reposition target immediately
    setTargetPos({
      x: 10 + Math.random() * 80,
      y: 10 + Math.random() * 80,
    });
  };

  const handleSkip = () => {
    if (timeLeft > 0) return;
    setSessionExpiry();
    onComplete();
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (!nextMuted) {
      // Warm synth chord initialization sound
      setTimeout(() => playSound(261.63, "sine", 0.1), 0);
      setTimeout(() => playSound(329.63, "sine", 0.1), 50);
      setTimeout(() => playSound(392.00, "sine", 0.2), 100);
    }
  };

  // If handled natively, we show a clean loading overlay while the native SDK does its work
  if (nativeActive) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-black/95 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white/80 mb-4" />
        <h2 className="text-lg font-semibold text-white">Loading Monetag Ad...</h2>
        <p className="text-xs text-white/50 mt-2 max-w-xs">
          The video ad is loading via native mobile SDK Tag ID `
          {MONETAG_CONFIG.tagId}`
        </p>
        <button 
          onClick={() => {
            setSessionExpiry();
            onComplete();
          }}
          className="mt-8 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded text-xs transition-colors"
        >
          Skip Ad (Debug Fallback)
        </button>
      </div>
    );
  }

  return (
    <div
      id="ad-gateway"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-4 bg-black/95 backdrop-blur-xl"
    >
      {/* Top Header Controls */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-1.5 bg-black/60 px-3 py-1.5 rounded-full border border-white/10">
          <span className="text-[10px] text-white/40 uppercase tracking-widest font-mono">
            Monetag Ads Playable {MONETAG_CONFIG.testMode && "(Test)"}
          </span>
        </div>
        <button 
          onClick={toggleMute}
          className="p-2.5 rounded-full bg-black/60 border border-white/10 hover:bg-white/10 text-white/80 transition-colors"
          aria-label={muted ? "Unmute" : "Mute"}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>

      <div className="text-center max-w-sm w-full space-y-6">
        {/* Monetag Interstitial & Interactive Box */}
        <div 
          onClick={handleAdClick}
          className="aspect-square w-full max-w-[320px] mx-auto rounded-2xl relative overflow-hidden flex flex-col items-center justify-center border border-white/10 shadow-2xl bg-slate-950/70 cursor-pointer group"
          style={{
            backgroundImage: `radial-gradient(circle at center, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.9) 100%), url(${campaign.bannerUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {/* Target for Playable Game */}
          {timeLeft > 0 && (
            <button
              onClick={handleTargetClick}
              className="absolute w-12 h-12 rounded-full flex items-center justify-center text-2xl select-none animate-pulse hover:scale-110 active:scale-95 transition-all shadow-[0_0_20px_rgba(255,255,255,0.4)] focus:outline-none cursor-pointer"
              style={{
                left: `${targetPos.x}%`,
                top: `${targetPos.y}%`,
                transform: "translate(-50%, -50%)",
                backgroundColor: "rgba(0,0,0,0.5)",
                border: "2px solid rgba(255,255,255,0.8)",
                backdropFilter: "blur(4px)",
                transition: "left 0.4s ease-out, top 0.4s ease-out",
              }}
            >
              {campaign.icon}
            </button>
          )}

          {/* Gameplay Instructions or Complete State */}
          <div className="absolute bottom-3 left-3 right-3 p-2 bg-black/75 backdrop-blur-md rounded-xl border border-white/10 text-left">
            {timeLeft > 0 ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gamepad2 size={14} className="text-cyan-400 animate-bounce" />
                  <div>
                    <div className="text-[11px] font-semibold text-white">Tap the bouncing target!</div>
                    <div className="text-[9px] text-white/50">Each tap skips 5 seconds</div>
                  </div>
                </div>
                <div className="text-xs font-bold text-cyan-400 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                  Hits: {score}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Award size={14} className="text-emerald-400 animate-pulse" />
                <div>
                  <div className="text-[11px] font-semibold text-emerald-400">Simulation Finished!</div>
                  <div className="text-[9px] text-white/50">Ready to enter your cloud music feed.</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action area */}
        <div className="space-y-4 px-2">
          <div 
            onClick={handleAdClick}
            className="cursor-pointer hover:opacity-80 transition-opacity"
          >
            <h3 className="text-base font-bold text-white tracking-tight leading-snug">{campaign.title}</h3>
            <p className="text-xs text-white/60 line-clamp-1 mt-0.5">{campaign.description}</p>
          </div>

          <button
            onClick={handleSkip}
            disabled={timeLeft > 0}
            className={`relative w-full py-4 rounded-full font-semibold transition-all overflow-hidden ${
              timeLeft > 0 
                ? "bg-white/5 text-white/30 cursor-not-allowed border border-white/5" 
                : "text-black bg-white hover:scale-[1.02] active:scale-95 shadow-lg shadow-white/10 cursor-pointer"
            }`}
          >
            {/* Progress ring background when disabled */}
            {timeLeft > 0 && (
              <div 
                className="absolute inset-y-0 left-0 bg-white/10 transition-all duration-300" 
                style={{ width: `${((30 - timeLeft) / 30) * 100}%` }} 
              />
            )}
            
            <span className="relative z-10 flex items-center justify-center gap-2 text-sm">
              {timeLeft > 0 ? (
                <>Skip ad in {timeLeft}s</>
              ) : (
                <>Continue to App</>
              )}
            </span>
          </button>
          
          <button 
            onClick={() => {
              window.dispatchEvent(new CustomEvent("open-paywall"));
            }}
            className="text-xs text-white/40 hover:text-white/70 hover:underline transition-colors block mx-auto py-1"
          >
            Upgrade to Premium to remove ads forever
          </button>
        </div>
      </div>
    </div>
  );
}
