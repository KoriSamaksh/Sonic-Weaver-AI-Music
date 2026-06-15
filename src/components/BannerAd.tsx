// BannerAd — Unity banner ad for free users.
// Displays above the mini player. Automatically hidden if premium.
import { useState, useEffect, useMemo } from "react";
import { FALLBACK_CAMPAIGNS, triggerNativeMonetagAd, MONETAG_CONFIG, MONETAG_SMART_LINK } from "../lib/ads";
import { toast } from "sonner";
import { ExternalLink, Star } from "lucide-react";

export function BannerAd() {
  const [visible, setVisible] = useState(false);
  const [nativeHandled, setNativeHandled] = useState(false);

  // Pick a random campaign for this banner instance
  const campaign = useMemo(() => {
    const idx = Math.floor(Math.random() * FALLBACK_CAMPAIGNS.length);
    return FALLBACK_CAMPAIGNS[idx];
  }, []);

  useEffect(() => {
    // Attempt native bridge trigger
    const handled = triggerNativeMonetagAd("banner");
    setNativeHandled(handled);

    // Smooth fade in after a brief delay
    const t = setTimeout(() => {
      setVisible(true);
    }, 1000);
    return () => clearTimeout(t);
  }, []);

  const handleAdClick = () => {
    try {
      window.open(MONETAG_SMART_LINK, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.warn("Failed to open ad window:", e);
    }
  };

  // If handled natively, we can render a minimal transparent container so the native ad shows above it,
  // or return a standard small placeholder. Let's return a clean native indicator.
  if (nativeHandled) {
    return (
      <div className="w-full text-center py-2 text-[10px] text-white/30 uppercase tracking-widest">
        Monetag Native Banner Active
      </div>
    );
  }

  return (
    <div 
      className="banner-ad w-full px-2 pb-2 md:px-4 md:pb-4 transition-opacity duration-1000"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div className="relative w-full max-w-3xl mx-auto rounded-xl overflow-hidden shadow-lg border border-white/10 bg-black/60 backdrop-blur-md hover:border-white/20 transition-all duration-300">
        
        {/* Ad content area */}
        <div 
          onClick={handleAdClick}
          className="flex flex-col sm:flex-row items-center justify-between p-3 gap-3 cursor-pointer select-none group"
        >
          {/* Left info */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${campaign.accentColor} flex items-center justify-center text-2xl shadow-inner shrink-0 group-hover:scale-105 transition-transform duration-300`}>
              {campaign.icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-white truncate">{campaign.title}</span>
                <span className="text-[10px] bg-white/10 text-white/70 px-1.5 py-0.5 rounded font-mono">
                  {campaign.genre}
                </span>
              </div>
              <p className="text-xs text-white/60 truncate max-w-xs sm:max-w-md mt-0.5">
                {campaign.description}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-white/40 flex items-center gap-0.5">
                  <Star size={10} className="fill-amber-400 text-amber-400" />
                  {campaign.rating}
                </span>
                <span className="text-[10px] text-white/40">•</span>
                <span className="text-[10px] text-white/40">{campaign.downloads} downloads</span>
              </div>
            </div>
          </div>

          {/* Right action button */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end sm:justify-start">
            <div className="text-[9px] text-white/30 uppercase tracking-wider font-mono">
              Ad by Monetag {MONETAG_CONFIG.testMode && "(Test)"}
            </div>
            <button className="bg-white text-black hover:bg-white/90 active:scale-95 transition-all text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow-md shrink-0">
              {campaign.ctaText}
              <ExternalLink size={12} />
            </button>
          </div>
        </div>
        
        {/* Subtle upgrade CTA */}
        <button 
          onClick={(e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent("open-paywall"));
          }}
          className="absolute top-1 right-2 text-[10px] text-white/30 hover:text-white/60 transition-colors z-10 bg-black/60 px-1.5 py-0.5 rounded border border-white/5"
        >
          Remove Ads
        </button>
      </div>
    </div>
  );
}
