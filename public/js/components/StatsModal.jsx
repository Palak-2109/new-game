window.StatsModal = function StatsModal({ isOpen, onClose, stats }) {
  const [leaderboard, setLeaderboard] = React.useState({ topSessions: [], recentGames: [] });
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch('./api/leaderboard')
        .then(r => r.json())
        .then(data => {
          if (data.ok) {
            setLeaderboard(data);
          }
        })
        .catch(err => console.warn('Leaderboard fetch error:', err))
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl rounded-2xl glass-panel-gold border border-amber-500/30 p-6 sm:p-8 text-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-900 border border-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
        >
          ✕
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg shadow-amber-500/20">
            🏆
          </div>
          <div>
            <h2 className="text-2xl font-bold font-serif-cinzel text-amber-300">
              Player Statistics & Records
            </h2>
            <p className="text-xs text-slate-400">Track your movie guessing score, streaks & global standings</p>
          </div>
        </div>

        {/* User Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Total Points</div>
            <div className="text-2xl font-black text-amber-400 mt-1">{stats.total_score || 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Games Played</div>
            <div className="text-2xl font-black text-slate-200 mt-1">{stats.games_played || 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Current Streak</div>
            <div className="text-2xl font-black text-orange-400 mt-1">🔥 {stats.current_streak || 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Best Streak</div>
            <div className="text-2xl font-black text-emerald-400 mt-1">⚡ {stats.best_streak || 0}</div>
          </div>
        </div>

        {/* Session Info */}
        <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 flex items-center justify-between mb-6">
          <span>Session ID: <code className="text-amber-400/90 font-mono-code">{stats.session_id || 'Active Session'}</code></span>
          <span className="text-emerald-400 font-medium">● Connected</span>
        </div>

        {/* Global Leaderboard Section */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <span>📊</span> Global High Scores
          </h3>

          {loading ? (
            <div className="py-8 text-center text-slate-500 text-xs animate-pulse">Loading standings...</div>
          ) : (
            <div className="space-y-2">
              {leaderboard.topSessions && leaderboard.topSessions.length > 0 ? (
                leaderboard.topSessions.map((sess, idx) => (
                  <div 
                    key={sess.session_id || idx}
                    className={`flex items-center justify-between p-3 rounded-xl border text-xs ${
                      sess.session_id === stats.session_id 
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-200 font-bold'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-6 text-center font-bold ${idx === 0 ? 'text-amber-400 text-base' : idx === 1 ? 'text-slate-300' : idx === 2 ? 'text-amber-600' : 'text-slate-500'}`}>
                        #{idx + 1}
                      </span>
                      <span className="font-mono-code text-[11px]">
                        {sess.session_id === stats.session_id ? 'YOU (Active Session)' : sess.session_id.substring(0, 16) + '...'}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span>{sess.games_played} games</span>
                      <span className="text-amber-400 font-extrabold">{sess.total_score} pts</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center text-xs text-slate-400">
                  You are the first player in this session! Play games to build the leaderboard.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Action */}
        <div className="mt-6 text-right">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shadow-md shadow-amber-500/20"
          >
            Back to Game Hub
          </button>
        </div>
      </div>
    </div>
  );
};
