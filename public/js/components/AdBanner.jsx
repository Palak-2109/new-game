window.AdBanner = function AdBanner({ type = "banner", onAdWatched }) {
  const [adState, setAdState] = React.useState('idle'); // idle | watching | rewarded
  const [timer, setTimer] = React.useState(3);

  const handleWatchAd = () => {
    setAdState('watching');
    setTimer(3);
    const interval = setInterval(() => {
      setTimer((t) => {
        if (t <= 1) {
          clearInterval(interval);
          setAdState('rewarded');
          if (onAdWatched) onAdWatched();
          setTimeout(() => setAdState('idle'), 3000);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  if (type === "reward") {
    return (
      <div className="p-4 rounded-xl bg-gradient-to-r from-purple-900/30 via-slate-900 to-indigo-900/30 border border-purple-500/30 text-center my-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider bg-purple-500/20 text-purple-300 rounded">
                Sponsor Ad Slot
              </span>
              <span className="text-xs text-purple-200/80">Need extra time or hint?</span>
            </div>
            <p className="text-xs text-slate-300 mt-1">Watch a 3s preview ad to add +10s to your active timer!</p>
          </div>

          {adState === 'idle' && (
            <button
              onClick={handleWatchAd}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-purple-600/20"
            >
              <span>📺</span>
              <span>Watch Short Ad (+10s)</span>
            </button>
          )}

          {adState === 'watching' && (
            <div className="flex items-center gap-2 text-purple-300 font-semibold text-xs py-1">
              <span className="animate-spin">⏳</span>
              <span>Sponsor ad playing... ({timer}s)</span>
            </div>
          )}

          {adState === 'rewarded' && (
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs py-1">
              <span>✅</span>
              <span>+10 Seconds Added!</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (type === "sidebar") {
    return (
      <div className="p-4 rounded-2xl glass-panel text-center border border-slate-800/80 flex flex-col items-center justify-center min-h-[220px]">
        <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase mb-2">
          Sponsored Space
        </span>
        <div className="w-full py-6 rounded-xl bg-slate-900/80 border border-dashed border-slate-700/60 flex flex-col items-center justify-center gap-2">
          <span className="text-2xl">🍿</span>
          <span className="text-xs font-semibold text-amber-400">CineStream+ Offer</span>
          <p className="text-[11px] text-slate-400 px-3">Unlimited movie nights with 4K HDR streaming.</p>
          <span className="mt-2 text-[10px] px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 font-bold">
            Ad Placeholder Slot
          </span>
        </div>
      </div>
    );
  }

  // Standard Top Banner Ad
  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-2">
      <div className="w-full py-2.5 px-4 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 text-[9px] font-bold bg-slate-800 text-slate-400 rounded">AD</span>
          <span>⚡ <strong>CinePass Monthly:</strong> Unlock 50+ new daily movie trivia packs & zero ad wait time.</span>
        </div>
        <button 
          onClick={() => alert("Ad click simulation - CinePass details page.")}
          className="text-[11px] font-bold text-amber-400 hover:underline hidden sm:block"
        >
          Learn More →
        </button>
      </div>
    </div>
  );
};
