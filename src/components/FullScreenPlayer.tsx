// Full-screen player overlay with Spotify-inspired scrollable aesthetic.
// Closing is internal state — never navigates, never refreshes.
// Drag-down to close works when scrolled to the top.
import { 
  ChevronDown, Heart, Pause, Play, Shuffle, SkipBack, SkipForward, 
  Sparkles, SlidersHorizontal, Zap, Trash2, MoreHorizontal, 
  PlusCircle, Share2, ListMusic, Music, X, HeartOff
} from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import { usePlayer, usePrefs } from "../lib/store";
import { fetchLyrics, artistInfo, tracksFor, type LyricLine, type ArtistInfo, type Track } from "../lib/providers";
import { Visualizer } from "./Visualizer";
import { ArtworkImage } from "./ArtworkImage";
import { SoundFxSheet } from "./SoundFxSheet";
import { LyricsPanel } from "./LyricsPanel";
import { toast } from "sonner";

function fmt(s: number) {
  if (!Number.isFinite(s) || s <= 0) return "0:00";
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

type Lyrics = { synced?: LyricLine[]; plain?: string } | null;

export function FullScreenPlayer() {
  const { state, player } = usePlayer();
  const prefs = usePrefs();
  const { isLiked, toggleLike } = prefs;
  
  const [lyrics, setLyrics] = useState<Lyrics>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  
  const [artistDetails, setArtistDetails] = useState<ArtistInfo | null>(null);
  const [exploreTracks, setExploreTracks] = useState<Track[]>([]);
  const [scrollTop, setScrollTop] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<{ startY: number; startT: number; lastY: number; lastT: number; pointerId: number } | null>(null);
  const seekDragRef = useRef(false);
  const seekRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [show, setShow] = useState(false);
  const [dragY, setDragY] = useState(0);

  const t = state.current;
  const liked = t ? isLiked(t.id) : false;

  // Mount/unmount with transition
  useEffect(() => {
    if (state.fullscreen) {
      setMounted(true);
      const id = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(id);
    } else if (mounted) {
      setShow(false);
      setDragY(0);
      const tm = setTimeout(() => setMounted(false), 320);
      return () => clearTimeout(tm);
    }
  }, [state.fullscreen, mounted]);

  // Fetch lyrics, artist details and explore tracks when song changes
  useEffect(() => {
    if (!t || !state.fullscreen) return;
    
    // Reset states
    setLyrics(null);
    setLyricsLoading(true);
    setArtistDetails(null);
    setExploreTracks([]);

    let canceled = false;
    
    // Fetch lyrics
    fetchLyrics(t.artist, t.title, t.album).then((l) => {
      if (!canceled) { setLyrics(l); setLyricsLoading(false); }
    });

    // Fetch artist info (image, listeners)
    artistInfo(t.artist).then((info) => {
      if (!canceled) setArtistDetails(info);
    });

    // Fetch tracks for related artist exploration
    tracksFor(t.artist).then((tracks) => {
      if (!canceled) {
        setExploreTracks(tracks.filter(tr => tr.id !== t.id).slice(0, 6));
      }
    });

    return () => { canceled = true; };
  }, [t?.id, t?.title, t?.artist, t?.album, state.fullscreen]);

  // Escape key + browser back close
  useEffect(() => {
    if (!state.fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); player?.setFullscreen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.fullscreen, player]);

  // Extract preview lyrics lines
  const previewLines = useMemo(() => {
    if (lyricsLoading) return ["Loading lyrics preview..."];
    if (!lyrics) return ["रंग में रंग जाना है,", "सुर में बह जाना है,", "Sonic Weaver की धुन में खो जाना है..."];
    if (lyrics.synced && lyrics.synced.length > 0) {
      return lyrics.synced.slice(0, 4).map(l => l.text);
    }
    if (lyrics.plain) {
      return lyrics.plain.split("\n").filter(line => line.trim().length > 0).slice(0, 4);
    }
    return ["Enjoy the rhythmic vibes of the track..."];
  }, [lyrics, lyricsLoading]);

  // Dynamic monthly listener generator based on artist details or string hash
  const monthlyListeners = useMemo(() => {
    if (!t) return "";
    if (artistDetails?.listeners) {
      return `${artistDetails.listeners.toLocaleString()} monthly listeners`;
    }
    const hash = t.artist.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const mockCount = 450000 + (hash % 19) * 87654;
    return `${mockCount.toLocaleString()} monthly listeners`;
  }, [artistDetails, t?.artist]);

  if (!t || !mounted) return null;

  const seekFromClient = (clientX: number) => {
    if (!seekRef.current) return;
    const r = seekRef.current.getBoundingClientRect();
    const p = (clientX - r.left) / r.width;
    player?.seek(p);
  };
  
  const onSeekDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    seekDragRef.current = true;
    seekFromClient(e.clientX);
  };
  
  const onSeekMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!seekDragRef.current) return;
    e.stopPropagation();
    seekFromClient(e.clientX);
  };
  
  const onSeekUp = (e: React.PointerEvent<HTMLDivElement>) => {
    seekDragRef.current = false;
    try { (e.currentTarget as Element).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const close = () => { player?.setFullscreen(false); };

  // Drag-to-close handling (only active when scrolled to the top)
  const onDragDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, input, [role='slider'], [data-no-drag]")) return;
    if (scrollTop > 8) return; // Only pull down to close if near the top scroll limit
    draggingRef.current = {
      startY: e.clientY, startT: performance.now(),
      lastY: e.clientY, lastT: performance.now(),
      pointerId: e.pointerId,
    };
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  
  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    d.lastY = e.clientY; d.lastT = performance.now();
    setDragY(dy > 0 ? dy : dy * 0.15);
  };
  
  const onDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    const dt = Math.max(16, performance.now() - d.startT);
    const velocity = dy / dt;
    draggingRef.current = null;
    try { (e.currentTarget as Element).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    const threshold = Math.min(180, window.innerHeight * 0.22);
    if (dy > threshold || velocity > 0.6) {
      setDragY(0);
      close();
    } else {
      setDragY(0);
    }
  };

  const playMix = async (type: "artist" | "similar-artist" | "similar-song") => {
    let query = "";
    if (type === "artist") {
      query = t.artist;
      toast.success(`Weaving "Songs by ${t.artist}" mix...`);
    } else if (type === "similar-artist") {
      query = `${t.artist} radio`;
      toast.success(`Weaving "Similar to ${t.artist}" radio mix...`);
    } else {
      query = `${t.title} radio`;
      toast.success(`Weaving "Similar to ${t.title}" radio mix...`);
    }

    try {
      const tracks = await tracksFor(query);
      if (tracks.length > 0) {
        player?.playTrack(tracks[0], tracks.slice(1));
      } else {
        toast.error("Could not generate playlist. Try again.");
      }
    } catch {
      toast.error("Failed to load tracks.");
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: t.title,
        text: `Listen to "${t.title}" by ${t.artist} on Sonic Weaver`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied to clipboard!");
    }
  };



  const dragging = draggingRef.current !== null;
  const openProgress = show ? 1 : 0;
  const baseTranslate = (1 - openProgress) * 100;
  const transformStyle = dragging || dragY !== 0
    ? `translate3d(0, ${dragY}px, 0)`
    : `translate3d(0, ${baseTranslate}%, 0)`;
  const backdropOpacity = show
    ? Math.max(0, 1 - Math.min(1, Math.abs(dragY) / 600))
    : 0;

  return (
    <div
      className="fixed inset-x-0 top-0 bottom-[calc(60px+env(safe-area-inset-bottom))] md:bottom-0 z-40 overflow-hidden"
      style={{ pointerEvents: show ? "auto" : "none" }}
      aria-hidden={!show}
    >
      {/* Backdrop Dynamic Art Background */}
      <div
        className="absolute inset-0 art-bg transition-opacity duration-300"
        style={{ opacity: backdropOpacity }}
      />
      <div
        className="absolute inset-0 backdrop-blur-3xl bg-black/50 transition-opacity duration-300"
        style={{ opacity: backdropOpacity }}
      />

      {/* Main container with drag-to-close */}
      <div
        ref={containerRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="relative h-full flex flex-col overflow-y-auto no-scrollbar will-change-transform pb-20 scroll-smooth"
        style={{
          transform: transformStyle,
          transition: dragging ? "none" : "transform 300ms cubic-bezier(0.32,0.72,0,1)",
        }}
      >
        {/* Main 100vh Player view */}
        <div 
          className="min-h-screen flex flex-col justify-between p-4 md:p-6 pb-8"
          onPointerDown={onDragDown}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={close}
              aria-label="Minimize player"
              className="w-10 h-10 grid place-items-center rounded-full bg-black/40 hover:bg-white/10 text-white/80 active:scale-95 transition-transform"
            >
              <ChevronDown size={22} />
            </button>
            <div className="text-center">
              <span className="text-[10px] uppercase tracking-widest text-white/50 font-semibold">Playing from Radio</span>
              <h2 className="text-xs font-semibold text-white/90 truncate max-w-[180px] sm:max-w-xs mt-0.5">
                {t.album || `${t.title} Radio`}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => toast.info("Cinematic Weaver Mode is active.")}
              className="w-10 h-10 grid place-items-center rounded-full bg-black/40 hover:bg-white/10 text-white/80 transition-colors"
            >
              <MoreHorizontal size={22} />
            </button>
          </div>

          {/* Center Square Artwork Container */}
          <div className="flex-1 flex items-center justify-center py-6">
            <div className="w-[82vw] h-[82vw] max-w-[340px] max-h-[340px] md:w-[380px] md:h-[380px] rounded-2xl overflow-hidden shadow-2xl border border-white/15 relative group">
              <ArtworkImage src={t.artwork} alt="" seed={t.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
              {state.aiDj && (
                <div className="absolute top-3 left-3 bg-black/75 border border-white/10 px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[10px] font-bold text-white/90">
                  <Sparkles size={11} className="text-[oklch(0.78_0.2_330)] animate-pulse" /> AI DJ
                </div>
              )}
            </div>
          </div>

          {/* Details Row: Title, Artist + Save Buttons */}
          <div className="w-full max-w-md mx-auto px-1 flex items-center justify-between gap-4 mt-2">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">{t.title}</h1>
              <p className="text-sm text-white/60 truncate mt-0.5">{t.artist}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button 
                type="button" 
                onClick={() => toggleLike(t.id)}
                className="w-10 h-10 grid place-items-center rounded-full bg-black/40 hover:bg-white/10 text-white active:scale-95 transition-all"
                aria-label="Like"
              >
                <Heart size={20} className={liked ? "fill-[oklch(0.78_0.22_330)] text-[oklch(0.78_0.22_330)]" : "text-white/70"} />
              </button>
              <button 
                type="button" 
                onClick={() => {
                  player?.enqueue([t]);
                  toast.success("Added duplicate reference to active queue!");
                }}
                className="w-10 h-10 grid place-items-center rounded-full bg-black/40 hover:bg-white/10 text-white/70 hover:text-white active:scale-95 transition-all"
                aria-label="Add to Playlist"
              >
                <PlusCircle size={20} />
              </button>
            </div>
          </div>

          {/* Slider Seek Bar */}
          <div className="w-full max-w-md mx-auto mt-4 space-y-1">
            <div
              ref={seekRef}
              data-no-drag
              onPointerDown={onSeekDown}
              onPointerMove={onSeekMove}
              onPointerUp={onSeekUp}
              onPointerCancel={onSeekUp}
              className="group relative h-4 flex items-center cursor-pointer touch-none select-none"
              role="slider"
              aria-valuemin={0}
              aria-valuemax={state.duration || 0}
              aria-valuenow={state.position}
            >
              <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-[oklch(0.72_0.22_330)] to-[oklch(0.7_0.2_200)] transition-[width] duration-100"
                  style={{ width: `${state.duration > 0 ? (state.position / state.duration) * 100 : 0}%` }} 
                />
              </div>
              <div 
                className="absolute -translate-x-1/2 w-3 h-3 rounded-full bg-white shadow-lg pointer-events-none group-hover:scale-125 transition-transform"
                style={{ left: `${state.duration > 0 ? (state.position / state.duration) * 100 : 0}%` }} 
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-white/50 px-0.5">
              <span>{fmt(state.position)}</span>
              <span>-{fmt(Math.max(0, state.duration - state.position))}</span>
            </div>
          </div>

          {/* Control Deck */}
          <div className="flex items-center justify-between w-full max-w-md mx-auto px-3 mt-4">
            <button
              type="button"
              onClick={() => {
                player?.toggleShuffleMode();
                if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(10);
              }}
              className={`w-10 h-10 grid place-items-center rounded-full transition-colors ${
                state.shuffleMode === "smart" ? "text-[oklch(0.7_0.2_200)]" : "text-white/50 hover:text-white"
              }`}
              aria-label="Shuffle"
            >
              <Shuffle size={18} />
              {state.shuffleMode === "smart" && (
                <span className="w-1 h-1 rounded-full bg-[oklch(0.7_0.2_200)] mt-0.5 absolute translate-y-3.5" />
              )}
            </button>

            <button 
              type="button" 
              onClick={() => player?.prev()}
              className="w-11 h-11 grid place-items-center rounded-full text-white/80 hover:text-white hover:bg-white/5 active:scale-95 transition-all"
              aria-label="Previous"
            >
              <SkipBack size={22} />
            </button>

            <button 
              type="button" 
              onClick={() => player?.togglePlay()}
              className="w-16 h-16 grid place-items-center rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-transform shadow-2xl"
              aria-label={state.isPlaying ? "Pause" : "Play"}
            >
              {state.isPlaying ? (
                <Pause size={24} className="fill-black text-black" />
              ) : (
                <Play size={24} className="fill-black text-black ml-1" />
              )}
            </button>

            <button 
              type="button" 
              onClick={() => player?.next()}
              className="w-11 h-11 grid place-items-center rounded-full text-white/80 hover:text-white hover:bg-white/5 active:scale-95 transition-all"
              aria-label="Next"
            >
              <SkipForward size={22} />
            </button>

            <button
              type="button"
              onClick={() => player?.toggleAiDj()}
              className={`w-10 h-10 grid place-items-center rounded-full transition-colors ${
                state.aiDj ? "text-[oklch(0.78_0.2_330)]" : "text-white/50 hover:text-white"
              }`}
              aria-label="AI DJ"
            >
              <Sparkles size={18} />
              {state.aiDj && (
                <span className="w-1 h-1 rounded-full bg-[oklch(0.78_0.2_330)] mt-0.5 absolute translate-y-3.5" />
              )}
            </button>
          </div>

          {/* Bottom Status bar */}
          <div className="flex items-center justify-between w-full max-w-md mx-auto px-3 mt-6 border-t border-white/5 pt-4">
            <button 
              type="button" 
              onClick={() => setFxOpen(true)}
              className={`w-9 h-9 grid place-items-center rounded-full transition-colors ${
                state.soundFx !== "normal" ? "text-[oklch(0.7_0.2_200)]" : "text-white/55 hover:text-white"
              }`}
              title="Sound FX"
            >
              <SlidersHorizontal size={16} />
            </button>

            <div className="text-[10px] text-white/40 font-mono tracking-widest uppercase">
              Sonic Weaver Engine
            </div>

            <button 
              type="button" 
              onClick={() => setQueueOpen(true)}
              className="w-9 h-9 grid place-items-center rounded-full text-white/55 hover:text-white transition-colors"
              title="Queue"
            >
              <ListMusic size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable details below the fold */}
        <div className="px-4 md:px-10 mt-6 space-y-6 max-w-lg mx-auto w-full">
          
          {/* Card 1: Explore Artist Mixes */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-3">Explore {t.artist}</h3>
            
            <div className="flex gap-4 overflow-x-auto no-scrollbar -mx-2 px-2 pb-1">
              {/* Card - Songs by Artist */}
              <div 
                onClick={() => playMix("artist")}
                className="shrink-0 w-32 cursor-pointer group select-none"
              >
                <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-slate-900 border border-white/15 shadow-md">
                  {artistDetails?.image ? (
                    <img src={artistDetails.image} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-white/5 text-3xl">👤</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-2.5">
                    <span className="text-[11px] font-bold text-white leading-tight">Songs by {t.artist}</span>
                  </div>
                </div>
              </div>

              {/* Card - Similar to Artist */}
              <div 
                onClick={() => playMix("similar-artist")}
                className="shrink-0 w-32 cursor-pointer group select-none"
              >
                <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-slate-900 border border-white/15 shadow-md">
                  {artistDetails?.image ? (
                    <img src={artistDetails.image} alt="" className="w-full h-full object-cover filter saturate-50 brightness-75 group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-white/5 text-3xl">🎵</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-2.5">
                    <span className="text-[11px] font-bold text-white leading-tight">Similar to {t.artist}</span>
                  </div>
                </div>
              </div>

              {/* Card - Similar to Song */}
              <div 
                onClick={() => playMix("similar-song")}
                className="shrink-0 w-32 cursor-pointer group select-none"
              >
                <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-slate-900 border border-white/15 shadow-md">
                  <ArtworkImage src={t.artwork} alt="" seed={t.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-2.5">
                    <span className="text-[11px] font-bold text-white leading-tight">Similar to {t.title}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Lyrics Preview Card */}
          <div className="bg-gradient-to-br from-[oklch(0.48_0.14_85)] to-[oklch(0.35_0.12_85)] border border-white/10 rounded-3xl p-6 shadow-xl relative overflow-hidden">
            <div className="absolute inset-0 bg-black/10 pointer-events-none" />
            <div className="relative z-10 flex flex-col gap-4">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-white/60">Lyrics Preview</span>
                <div className="mt-3 flex flex-col gap-2 font-display text-white text-base font-semibold leading-relaxed tracking-wide select-none">
                  {previewLines.map((line, idx) => (
                    <p key={idx} className="opacity-90">{line}</p>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLyricsOpen(true)}
                className="self-start px-5 py-2 text-xs font-bold text-black bg-white hover:bg-neutral-100 rounded-full transition-colors active:scale-95"
              >
                Show lyrics
              </button>
            </div>
          </div>

          {/* Card 3: About the Artist */}
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden relative backdrop-blur-md">
            {/* Background cover image */}
            <div className="h-44 w-full relative">
              {artistDetails?.image ? (
                <img src={artistDetails.image} alt="" className="w-full h-full object-cover filter brightness-[0.4]" />
              ) : (
                <div className="w-full h-full bg-neutral-900" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
              
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">About the Artist</span>
                <h3 className="text-xl font-bold mt-1 text-white leading-tight">{t.artist}</h3>
                <p className="text-[11px] text-white/70 mt-1">{monthlyListeners}</p>
              </div>
            </div>

            {/* Biography details */}
            <div className="p-5 pt-3">
              <p className="text-xs text-white/60 leading-relaxed font-sans">
                Explore the musical journey of {t.artist}. Characterized by deep melodic themes, expressive hooks, and soundscapes that resonate globally on Sonic Weaver.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Drawer Sheets Backdrops */}
      {(queueOpen || lyricsOpen) && (
        <div 
          onClick={() => { setQueueOpen(false); setLyricsOpen(false); }}
          className="fixed inset-0 z-45 bg-black/70 backdrop-blur-sm transition-opacity duration-300"
        />
      )}

      {/* Slide-Up Queue Drawer */}
      <div 
        className={`fixed inset-x-0 bottom-0 z-50 h-[80vh] bg-zinc-950/95 border-t border-white/10 rounded-t-[2.5rem] flex flex-col p-4 md:p-6 transition-transform duration-300 will-change-transform ${
          queueOpen ? "translate-y-0" : "translate-y-full"
        }`}
        data-no-drag
      >
        {/* Header pill */}
        <div className="w-12 h-1 rounded-full bg-white/20 mx-auto mb-4 shrink-0" />
        
        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <ListMusic className="text-[oklch(0.72_0.22_330)]" size={18} />
            <span className="font-bold text-sm text-white">Active Queue ({state.queue.length})</span>
          </div>
          <button 
            onClick={() => setQueueOpen(false)}
            className="p-1 rounded-full hover:bg-white/10 text-white/60 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-2 pb-8">
          {state.queue.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-white/40 text-center py-20">
              No upcoming tracks. Click other mixes to fill the queue.
            </div>
          ) : (
            state.queue.map((q, i) => (
              <div 
                key={q.id} 
                className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-white/10 active:bg-white/5 group transition-colors cursor-pointer select-none" 
                onClick={() => {
                  player?.playTrack(q, state.queue.slice(i + 1));
                  setQueueOpen(false); // Close queue on selection
                }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-5 text-center text-xs text-white/35 font-mono">{i + 1}</span>
                  <div className="relative w-9 h-9 rounded-md overflow-hidden shrink-0 border border-white/5">
                    <ArtworkImage src={q.artwork} alt="" seed={q.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Play size={12} className="text-white fill-white" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-white/90 group-hover:text-white transition-colors">{q.title}</div>
                    <div className="truncate text-[10px] text-white/50 mt-0.5">{q.artist}</div>
                  </div>
                </div>
                
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    player?.removeFromQueue(q.id);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white/30 hover:text-red-400 hover:bg-white/10 transition-all opacity-0 group-hover:opacity-100"
                  title="Remove from queue"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Slide-Up Lyrics Drawer */}
      <div 
        className={`fixed inset-x-0 bottom-0 z-50 h-[85vh] bg-zinc-950/95 border-t border-white/10 rounded-t-[2.5rem] flex flex-col p-4 md:p-6 transition-transform duration-300 will-change-transform ${
          lyricsOpen ? "translate-y-0" : "translate-y-full"
        }`}
        data-no-drag
      >
        {/* Header pill */}
        <div className="w-12 h-1 rounded-full bg-white/20 mx-auto mb-4 shrink-0" />

        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <Music className="text-[oklch(0.72_0.22_330)]" size={18} />
            <span className="font-bold text-sm text-white">Full Synced Lyrics</span>
          </div>
          <button 
            onClick={() => setLyricsOpen(false)}
            className="p-1 rounded-full hover:bg-white/10 text-white/60 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-10">
          <LyricsPanel lyrics={lyrics} loading={lyricsLoading} position={state.position} />
        </div>
      </div>

      {/* Sound Effects Sheet */}
      <SoundFxSheet open={fxOpen} onClose={() => setFxOpen(false)} />
    </div>
  );
}
