import { useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SearchModal({
  isOpen,
  onClose,
  onPlay,
}: {
  isOpen: boolean;
  onClose: () => void;
  onPlay: (url: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    // Simulate minor delay for UI polish, then trigger play
    setTimeout(() => {
      onPlay(url.trim());
      setLoading(false);
      setUrl("");
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
      
      {/* Modal Container */}
      <div className="relative w-full max-w-md overflow-hidden rounded-[1.5rem] border border-white/10 bg-bg/80 shadow-[0_0_80px_rgba(0,0,0,0.8)] backdrop-blur-2xl transition-all scale-in-95 animate-in slide-in-from-bottom-8 duration-500 ease-out">
        {/* Glow behind modal */}
        <div className="pointer-events-none absolute -inset-px rounded-[1.5rem] bg-gradient-to-b from-accent/20 to-transparent opacity-50" />
        
        <div className="relative flex items-center justify-between border-b border-white/[0.06] px-6 py-4 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-accent/10 shadow-inner">
              <Search className="size-4 text-accent" />
            </div>
            <h2 className="text-lg font-bold tracking-wide text-fg">Search Music</h2>
          </div>
          <button 
            onClick={onClose} 
            className="rounded-full p-2 text-muted transition-colors hover:bg-white/10 hover:text-fg"
          >
            <X className="size-5" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="relative p-6">
          <p className="mb-5 text-xs text-muted/80 leading-relaxed">
            Paste a <span className="text-fg font-medium">YouTube</span> or <span className="text-fg font-medium">YouTube Music</span> link below to play it instantly.
          </p>
          <div className="group relative flex items-center">
            {/* Input Glow */}
            <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-accent/40 to-accent/0 opacity-0 blur transition duration-500 group-focus-within:opacity-100" />
            
            <Search className="absolute left-4 z-10 size-5 text-muted transition-colors group-focus-within:text-accent" />
            <input
              type="text"
              autoFocus
              placeholder="https://youtube.com/watch?v=..."
              className="relative w-full rounded-xl border border-white/10 bg-black/40 py-3.5 pl-12 pr-5 text-sm text-fg placeholder:text-muted/50 backdrop-blur-sm transition-all focus:border-accent/50 focus:bg-black/60 focus:outline-none focus:ring-1 focus:ring-accent/50"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading}
            />
          </div>
          
          <div className="mt-6 flex justify-end">
            <button 
              type="submit" 
              disabled={!url.trim() || loading} 
              className="relative flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-xs font-bold text-bg transition-all hover:bg-accent/90 hover:shadow-[0_0_15px_rgba(var(--accent),0.4)] hover:scale-105 active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : null}
              Play Audio
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
