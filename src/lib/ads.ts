export interface UnityAdsConfig {
  gameId: string;
  bannerPlacement: string;
  interstitialPlacement: string;
  rewardedPlacement: string;
  orgId: string;
  testMode: boolean;
}

// User-configurable API keys/Ids for Unity Ads
export const UNITY_ADS_CONFIG: UnityAdsConfig = {
  gameId: "800002064",
  bannerPlacement: "Banner_Android",
  interstitialPlacement: "Interstitial_Android",
  rewardedPlacement: "Rewarded_Android",
  orgId: "13469928785544",
  testMode: false, // Set to false for production readiness with actual keys
};

export interface MonetagConfig {
  tagId: string;
  testMode: boolean;
}

// User-configurable API keys/Ids for Monetag Ads
export const MONETAG_CONFIG: MonetagConfig = {
  tagId: "010ece993543d793d6d78c7fe7cc2d96", // Provided Monetag Tag ID
  testMode: false,
};

// Monetag SmartLink/Direct Link for web ad fallbacks
export const MONETAG_SMART_LINK = "https://omg10.com/4/11084153";

export interface UnityAdCampaign {
  id: string;
  title: string;
  developer: string;
  description: string;
  ctaText: string;
  rating: number;
  downloads: string;
  bannerUrl: string;
  accentColor: string;
  icon: string;
  genre: string;
}

export const FALLBACK_CAMPAIGNS: UnityAdCampaign[] = [
  {
    id: "space-drifter",
    title: "Space Drifter: Nebula",
    developer: "Antigravity Games",
    description: "Drift through quantum space in a neon-drenched cosmic racer. Feel the zero-g physics!",
    ctaText: "Play Demo",
    rating: 4.8,
    downloads: "5M+",
    accentColor: "from-cyan-500/80 to-blue-600/80",
    bannerUrl: "https://images.unsplash.com/photo-1614741118887-7a4ee193a5fa?w=800&auto=format&fit=crop&q=60",
    icon: "🚀",
    genre: "Racing"
  },
  {
    id: "cyberpunk-beats",
    title: "Beat Blade: Cyberpunk",
    developer: "Lumi Games",
    description: "Slash the beats, dodge laser traps, and ride the synthwave rhythm. The ultimate music runner!",
    ctaText: "Install Now",
    rating: 4.9,
    downloads: "10M+",
    accentColor: "from-fuchsia-500/80 to-pink-600/80",
    bannerUrl: "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=60",
    icon: "⚔️",
    genre: "Action"
  },
  {
    id: "zen-garden",
    title: "Zen Garden: Odyssey",
    developer: "InnerPeace Studio",
    description: "Find your focus in a relaxing puzzle adventure with gravity-defying stones and fluid water mechanics.",
    ctaText: "Relax Now",
    rating: 4.7,
    downloads: "1M+",
    accentColor: "from-emerald-400/80 to-teal-600/80",
    bannerUrl: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&auto=format&fit=crop&q=60",
    icon: "🌸",
    genre: "Puzzle"
  }
];

/**
 * Triggers native bridge calls when the web app is wrapped inside iOS or Android WebViews,
 * or using Capacitor / Cordova.
 * Returns true if a bridge call was successfully handled by a native platform,
 * or false if it should fall back to the web mock interface.
 */
export function triggerNativeUnityAd(type: "banner" | "interstitial" | "rewarded"): boolean {
  if (typeof window === "undefined") return false;

  let placementId = UNITY_ADS_CONFIG.interstitialPlacement;
  if (type === "banner") {
    placementId = UNITY_ADS_CONFIG.bannerPlacement;
  } else if (type === "rewarded") {
    placementId = UNITY_ADS_CONFIG.rewardedPlacement;
  }

  const detail = {
    gameId: UNITY_ADS_CONFIG.gameId,
    placementId,
    testMode: UNITY_ADS_CONFIG.testMode,
  };

  console.log(`[UnityAds Bridge] Requesting native ${type} ad:`, detail);

  // 1. Dispatch custom window event
  const event = new CustomEvent(`unity-ad-${type}`, { detail });
  window.dispatchEvent(event);

  // 2. Capacitor Plugins bridge check
  const cap = (window as any).Capacitor;
  if (cap?.Plugins?.UnityAds) {
    try {
      if (type === "banner") {
        cap.Plugins.UnityAds.showBanner(detail);
      } else if (type === "rewarded") {
        cap.Plugins.UnityAds.showRewarded(detail);
      } else {
        cap.Plugins.UnityAds.showInterstitial(detail);
      }
      return true;
    } catch (err) {
      console.error("[UnityAds Bridge] Capacitor plugin call failed", err);
    }
  }

  // 3. Android WebView Javascript Interface (window.AndroidInterface or window.AndroidUnityAds)
  const androidBridge = (window as any).AndroidUnityAds || (window as any).AndroidInterface;
  if (androidBridge) {
    try {
      if (type === "banner" && typeof androidBridge.showBanner === "function") {
        androidBridge.showBanner(detail.gameId, detail.placementId, detail.testMode);
        return true;
      } else if (type === "rewarded" && typeof androidBridge.showRewarded === "function") {
        androidBridge.showRewarded(detail.gameId, detail.placementId, detail.testMode);
        return true;
      } else if (type === "interstitial" && typeof androidBridge.showInterstitial === "function") {
        androidBridge.showInterstitial(detail.gameId, detail.placementId, detail.testMode);
        return true;
      }
    } catch (err) {
      console.error("[UnityAds Bridge] Android bridge call failed", err);
    }
  }

  // 4. iOS WebKit Message Handlers (window.webkit.messageHandlers.unityAds)
  const webkit = (window as any).webkit;
  const iosHandler = webkit?.messageHandlers?.unityAds || webkit?.messageHandlers?.UnityAds;
  if (iosHandler && typeof iosHandler.postMessage === "function") {
    try {
      iosHandler.postMessage({ type, ...detail });
      return true;
    } catch (err) {
      console.error("[UnityAds Bridge] iOS WKWebView bridge call failed", err);
    }
  }

  return false;
}

export function triggerNativeMonetagAd(type: "banner" | "interstitial"): boolean {
  if (typeof window === "undefined") return false;

  const detail = {
    tagId: MONETAG_CONFIG.tagId,
    testMode: MONETAG_CONFIG.testMode,
    type,
  };

  console.log(`[Monetag Bridge] Requesting native ${type} ad:`, detail);

  // 1. Dispatch custom window event
  const event = new CustomEvent(`monetag-ad-${type}`, { detail });
  window.dispatchEvent(event);

  // 2. Capacitor Plugins bridge check
  const cap = (window as any).Capacitor;
  if (cap?.Plugins?.Monetag || cap?.Plugins?.MonetagAds) {
    try {
      const plugin = cap.Plugins.Monetag || cap.Plugins.MonetagAds;
      if (type === "banner") {
        plugin.showBanner(detail);
      } else {
        plugin.showInterstitial(detail);
      }
      return true;
    } catch (err) {
      console.error("[Monetag Bridge] Capacitor plugin call failed", err);
    }
  }

  // 3. Android WebView Javascript Interface
  const androidBridge = (window as any).AndroidMonetag || (window as any).AndroidInterface;
  if (androidBridge) {
    try {
      if (type === "banner" && typeof androidBridge.showMonetagBanner === "function") {
        androidBridge.showMonetagBanner(detail.tagId, detail.testMode);
        return true;
      } else if (type === "banner" && typeof androidBridge.showBanner === "function") {
        androidBridge.showBanner(detail.tagId, detail.testMode); // Fallback standard showBanner
        return true;
      } else if (type === "interstitial" && typeof androidBridge.showMonetagInterstitial === "function") {
        androidBridge.showMonetagInterstitial(detail.tagId, detail.testMode);
        return true;
      } else if (type === "interstitial" && typeof androidBridge.showInterstitial === "function") {
        androidBridge.showInterstitial(detail.tagId, detail.testMode);
        return true;
      }
    } catch (err) {
      console.error("[Monetag Bridge] Android bridge call failed", err);
    }
  }

  // 4. iOS WebKit Message Handlers
  const webkit = (window as any).webkit;
  const iosHandler = webkit?.messageHandlers?.monetag || webkit?.messageHandlers?.monetagAds;
  if (iosHandler && typeof iosHandler.postMessage === "function") {
    try {
      iosHandler.postMessage(detail);
      return true;
    } catch (err) {
      console.error("[Monetag Bridge] iOS WKWebView bridge call failed", err);
    }
  }

  return false;
}


