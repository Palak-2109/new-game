window.Navbar = function Navbar({ activeGame, onNavigate, onOpenStats, stats }) {
  const [isMuted, setIsMuted] = React.useState(window.soundEngine ? window.soundEngine.muted : false);

  const toggleSound = () => {
    if (window.soundEngine) {
      const muted = window.soundEngine.toggleMute();
      setIsMuted(muted);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <div 
          onClick={() => onNavigate('home')} 
          className="flex items-center gap-3 cursor-pointer group select-none"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-200 p-[2px] shadow-lg shadow-amber-500/20 group-hover:scale-105 transition-transform duration-300">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <span className="text-xl font-black text-amber-400 group-hover:rotate-12 transition-transform">🎬</span>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black font-serif-cinzel tracking-wider bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 bg-clip-text text-transparent">
                CINEGUESS
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-bold tracking-widest text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-full uppercase">
                PRO
              </span>
            </div>
            <p className="text-xs text-slate-400">Movie Party Games</p>
          </div>
        </div>

        {/* Navigation / Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          {activeGame && (
            <button
              onClick={() => onNavigate('home')}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
            >
              <span>← All Games</span>
            </button>
          )}

          {/* User Score Badge */}
          <div 
            onClick={onOpenStats}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition text-xs sm:text-sm"
            title="View Stats & Leaderboard"
          >
            <div className="flex items-center gap-1.5 text-amber-400 font-bold">
              <span>⭐</span>
              <span>{stats.total_score || 0} pts</span>
            </div>
            <div className="h-4 w-[1px] bg-slate-800 hidden sm:block"></div>
            <div className="hidden sm:flex items-center gap-1 text-slate-400">
              <span>🔥</span>
              <span>{stats.current_streak || 0} streak</span>
            </div>
          </div>

          {/* Mute Button */}
          <button
            onClick={toggleSound}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-amber-400 hover:border-slate-700 transition"
            title={isMuted ? "Unmute sound" : "Mute sound"}
          >
            {isMuted ? '🔇' : '🔊'}
          </button>

          {/* Leaderboard & Stats Trigger */}
          <button
            onClick={onOpenStats}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-amber-500/20 hover:brightness-110 active:scale-95 transition flex items-center gap-1.5"
          >
            <span>🏆</span>
            <span className="hidden sm:inline">Stats</span>
          </button>
        </div>
      </div>
    </header>
  );
};
