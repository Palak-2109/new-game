window.AppRoot = function AppRoot() {
  // Parse initial room and game parameters from URL (e.g. ?game=cinehint&room=ABCDE)
  const initialParams = React.useMemo(() => {
    const search = new URLSearchParams(window.location.search);
    const room = (search.get('room') || '').toUpperCase().trim();
    const gameParam = search.get('game');
    return {
      game: gameParam || (room ? 'cinehint' : 'home'),
      room
    };
  }, []);

  const [activeView, setActiveView] = React.useState(initialParams.game);
  const [initialRoomCode, setInitialRoomCode] = React.useState(initialParams.room);
  const [movies, setMovies] = React.useState(window.CINE_MOVIES || []);
  const [session, setSession] = React.useState({
    total_score: 0,
    current_streak: 0,
    games_played: 0,
    best_streak: 0
  });
  const [isStatsOpen, setIsStatsOpen] = React.useState(false);

  const clearRoomUrlParams = React.useCallback(() => {
    setInitialRoomCode('');
    if (window.location.search) {
      window.history.pushState({}, '', window.location.pathname);
    }
  }, []);

  // Initialize Session on Load
  const initSession = React.useCallback(() => {
    const savedSessId = localStorage.getItem('cineguess_session_id') || '';
    fetch('/api/session/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: savedSessId })
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.session) {
          setSession(data.session);
          localStorage.setItem('cineguess_session_id', data.session.session_id);
        }
      })
      .catch((err) => console.warn('Session init error:', err));
  }, []);

  // Fetch Movie Database from API if available
  React.useEffect(() => {
    initSession();
    fetch('/api/movies')
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.movies && data.movies.length > 0) {
          setMovies(data.movies);
        }
      })
      .catch((err) => console.warn('Movies API fetch error, fallback to local data:', err));
  }, [initSession]);

  const handleNavigate = React.useCallback(
    (view) => {
      if (view === 'home') {
        clearRoomUrlParams();
      }
      setActiveView(view);
    },
    [clearRoomUrlParams]
  );

  const handleBackFromGame = React.useCallback(() => {
    clearRoomUrlParams();
    setActiveView('home');
  }, [clearRoomUrlParams]);

  return (
    <div className="min-h-screen flex flex-col justify-between selection:bg-amber-500 selection:text-slate-950">
      <div>
        {/* Top Navigation */}
        <window.Navbar
          activeGame={activeView !== 'home'}
          onNavigate={handleNavigate}
          onOpenStats={() => setIsStatsOpen(true)}
          stats={session}
        />

        {/* Global Top Sponsor Ad Banner */}
        <window.AdBanner type="banner" />

        {/* Main Content Router */}
        <main className="py-4">
          {activeView === 'home' && (
            <window.GameCardSelector
              onSelectGame={(gameKey) => {
                clearRoomUrlParams();
                setActiveView(gameKey);
              }}
            />
          )}

          {activeView === 'cinehint' && (
            <window.CineHintGame
              movies={movies}
              session={session}
              initialRoomCode={initialRoomCode}
              onStatsUpdated={initSession}
              onBack={handleBackFromGame}
            />
          )}

          {activeView === 'vowelvanish' && (
            <window.VowelVanishGame
              movies={movies}
              session={session}
              initialRoomCode={initialRoomCode}
              onStatsUpdated={initSession}
              onBack={handleBackFromGame}
            />
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 py-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-serif-cinzel font-bold text-slate-300">CINEGUESS</span>
            <span>• Movie Party Games & Trivia Portal</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Modular Architecture Ready for Ads & Sessions</span>
            <span>•</span>
            <button onClick={() => setIsStatsOpen(true)} className="hover:text-amber-400 underline">
              View Stats & Leaderboard
            </button>
          </div>
        </div>
      </footer>

      {/* Statistics & Leaderboard Modal */}
      <window.StatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
        stats={session}
      />
    </div>
  );
};
```[cite: 4]

### What This Ensures in `app.jsx`
* **No Join Room on Home:** Selecting a game on the home page only switches `activeView` to that game, where **Play Online** presents the **Create Room** and **Join Room** options[cite: 4, 5].
* **Shared Link Support:** If someone opens `?game=cinehint&room=ABCDE` (or `?room=ABCDE`), `initialRoomCode` is passed directly to the game so it can prompt for their name and enter that room's lobby[cite: 4, 5].
* **Clean Exit:** Navigating back to Home clears `initialRoomCode` and strips `?game=...&room=...` from the browser URL so stale room codes don't linger[cite: 4].

Would you like the updated `CineHintGame.jsx` code next to implement the name prompt, lobby player list, invite link, and host Start button?