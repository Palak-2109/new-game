window.CineHintGame = function CineHintGame({ movies, session, initialRoomCode, onStatsUpdated, onBack }) {
  // Game Play Mode: 'couch' | 'online'
  const [playMode, setPlayMode] = React.useState(initialRoomCode ? 'online' : 'couch');

  // Online Tabs: 'create' | 'join'
  const [onlineTab, setOnlineTab] = React.useState('create');

  // Game Setup Configuration
  const [selectedCategory, setSelectedCategory] = React.useState("ALL");
  const [timerDuration, setTimerDuration] = React.useState(30);

  // Online Multiplayer State
  const [playerName, setPlayerName] = React.useState(localStorage.getItem('cineguess_player_name') || '');
  const [playerId] = React.useState(() => {
    let pid = localStorage.getItem('cineguess_player_id');
    if (!pid) {
      pid = 'ply_' + Math.random().toString(36).substring(2, 9);
      localStorage.setItem('cineguess_player_id', pid);
    }
    return pid;
  });
  const [roomCode, setRoomCode] = React.useState(initialRoomCode || '');
  const [joinCodeInput, setJoinCodeInput] = React.useState(initialRoomCode || '');
  const [roomState, setRoomState] = React.useState(null);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);

  // Game Play Local State: 'setup' | 'lobby' | 'playing' | 'flipped'
  const [gameState, setGameState] = React.useState('setup');
  const [currentMovieIndex, setCurrentMovieIndex] = React.useState(0);
  const [timeLeft, setTimeLeft] = React.useState(30);
  const [userGuess, setUserGuess] = React.useState('');
  const [hintLevel, setHintLevel] = React.useState(1);
  const [gameResult, setGameResult] = React.useState(null);
  const [scoreEarned, setScoreEarned] = React.useState(0);
  const [feedbackMessage, setFeedbackMessage] = React.useState('');

  // Filter movies by chosen category
  const filteredMovies = React.useMemo(() => {
    if (selectedCategory === "ALL") return movies;
    return movies.filter(m => m.category === selectedCategory);
  }, [movies, selectedCategory]);

  const currentMovie = filteredMovies[currentMovieIndex] || movies[0];

  // Save Player Name to LocalStorage
  const handleSavePlayerName = (name) => {
    setPlayerName(name);
    localStorage.setItem('cineguess_player_name', name);
  };

  // Timer Effect for Local (Couch) Mode
  React.useEffect(() => {
    let interval = null;
    if (playMode !== 'online' && gameState === 'playing') {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            handleTimeOut();
            return 0;
          }
          if (window.soundEngine && prev <= 6) {
            window.soundEngine.playTick();
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [gameState, playMode]);

  // Online Multiplayer Room State Polling (Lobby, Playing, Revealed)
  React.useEffect(() => {
    let pollInterval = null;
    if (playMode === 'online' && roomCode) {
      const fetchState = () => {
        fetch(`/api/room/state?code=${encodeURIComponent(roomCode)}`)
          .then(r => r.json())
          .then(data => {
            if (data.ok) {
              setRoomState(data);
              setTimeLeft(data.room.timeLeft);

              if (data.room.status === 'lobby') {
                setGameState('lobby');
                setGameResult(null);
                setFeedbackMessage('');
              } else if (data.room.status === 'revealed') {
                setGameState('flipped');
                if (data.room.winnerName) {
                  setGameResult('win');
                  setFeedbackMessage(`🏆 ${data.room.winnerName} guessed correctly first!`);
                } else {
                  setGameResult('timeout');
                  setFeedbackMessage("⏰ Time expired! Movie revealed.");
                }
              } else if (data.room.status === 'playing') {
                setGameState(prev => {
                  if (prev !== 'playing') {
                    setUserGuess('');
                    setHintLevel(1);
                    setGameResult(null);
                    setFeedbackMessage('');
                  }
                  return 'playing';
                });
              }
            }
          })
          .catch(err => console.warn('Room poll error:', err));
      };

      fetchState();
      pollInterval = setInterval(fetchState, 1500);
    }
    return () => clearInterval(pollInterval);
  }, [playMode, roomCode]);

  // Create Room -> enters waiting lobby
  const handleCreateOnlineRoom = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!playerName.trim()) {
      alert("Please enter your name first!");
      return;
    }
    fetch('/api/room/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hostName: playerName.trim(),
        playerId,
        gameId: 'cinehint',
        category: selectedCategory,
        timerDuration
      })
    })
      .then(r => r.json())
      .then(data => {
        if (data.ok && data.roomCode) {
          setRoomCode(data.roomCode);
          setJoinCodeInput(data.roomCode);
          setGameState('lobby');
          window.history.pushState({}, '', `?game=cinehint&room=${data.roomCode}`);
        } else {
          alert(data.error || "Failed to create room.");
        }
      })
      .catch(err => console.error("Create room error:", err));
  };

  // Join Room -> enters waiting lobby (or active round if already started)
  const handleJoinOnlineRoom = (e, codeOverride) => {
    if (e && e.preventDefault) e.preventDefault();
    const code = (codeOverride || joinCodeInput).toUpperCase().trim();
    if (!playerName.trim()) {
      alert("Please enter your name first!");
      return;
    }
    if (!code) {
      alert("Please enter a room code!");
      return;
    }
    fetch('/api/room/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: code,
        playerName: playerName.trim(),
        playerId
      })
    })
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          setRoomCode(code);
          setJoinCodeInput(code);
          setGameState('lobby');
          window.history.pushState({}, '', `?game=cinehint&room=${code}`);
        } else {
          alert(data.error || "Room not found.");
        }
      })
      .catch(err => console.error("Join room error:", err));
  };

  // Host Starts Game from Lobby
  const handleStartOnlineGame = () => {
    if (!roomCode) return;
    fetch('/api/room/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerId })
    })
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          setUserGuess('');
          setHintLevel(1);
          setGameResult(null);
          setFeedbackMessage('');
          setGameState('playing');
          if (window.soundEngine) window.soundEngine.playTick();
        } else {
          alert(data.error || "Unable to start game.");
        }
      })
      .catch(err => console.error("Start room error:", err));
  };

  const handleCopyRoomCode = () => {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleCopyInviteLink = () => {
    if (!roomCode) return;
    const link = `${window.location.origin}${window.location.pathname}?game=cinehint&room=${roomCode}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleStartGame = () => {
    setGameState('playing');
    setTimeLeft(timerDuration);
    setUserGuess('');
    setHintLevel(1);
    setGameResult(null);
    setFeedbackMessage('');
    if (window.soundEngine) window.soundEngine.playTick();
  };

  const handleNextMovie = () => {
    if (playMode === 'online' && roomCode) {
      fetch('/api/room/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, playerId })
      })
        .then(r => r.json())
        .then(data => {
          if (data.ok) {
            setUserGuess('');
            setHintLevel(1);
            setGameResult(null);
            setFeedbackMessage('');
            setGameState('playing');
          }
        });
    } else {
      setCurrentMovieIndex((prev) => (prev + 1) % filteredMovies.length);
      handleStartGame();
    }
  };

  const handleTimeOut = () => {
    setGameState('flipped');
    setGameResult('timeout');
    setScoreEarned(0);
    if (window.soundEngine) window.soundEngine.playBuzzer();
    submitResultToBackend(0, false);
  };

  const handleRevealClick = () => {
    if (gameState !== 'playing') return;
    setGameState('flipped');
    setGameResult('revealed');
    setScoreEarned(10);
    if (window.soundEngine) window.soundEngine.playFlip();
    submitResultToBackend(10, false);
  };

  const handleOnlineGuessSubmit = (e) => {
    e.preventDefault();
    if (!userGuess.trim() || !roomCode) return;

    fetch('/api/room/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode,
        playerId,
        playerName: playerName.trim() || 'Player',
        guess: userGuess.trim()
      })
    })
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          if (data.correct) {
            setUserGuess('');
            setGameState('flipped');
            setGameResult('win');
            setScoreEarned(data.pointsGained || 100);
            setFeedbackMessage(`🎉 You guessed correctly! +${data.pointsGained} PTS`);
            if (window.soundEngine) window.soundEngine.playWin();
            if (window.confetti) window.confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
          } else {
            if (window.soundEngine) window.soundEngine.playBuzzer();
            alert(data.message || "❌ Incorrect guess! Try again.");
          }
        }
      });
  };

  const submitResultToBackend = (score, won) => {
    const timeTaken = timerDuration - timeLeft;
    fetch('/api/stats/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: session?.session_id,
        gameId: 'cinehint',
        movieTitle: currentMovie.title,
        timeTaken,
        score,
        won
      })
    })
      .then(r => r.json())
      .then(() => {
        if (onStatsUpdated) onStatsUpdated();
      })
      .catch(err => console.warn('Submit stats error:', err));
  };

  const activeMovieObj = (playMode === 'online' && roomState?.movie) ? roomState.movie : currentMovie;
  const isHost = playMode === 'online' && roomState?.room?.hostId === playerId;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Top Header Navigation */}
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-2 transition"
        >
          <span>← Back to Games</span>
        </button>

        <div className="flex items-center gap-3 text-xs">
          <span className="px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-amber-400 font-bold">
            {playMode === 'couch' && '🛋️ Playing Together Physically'}
            {playMode === 'online' && (roomCode ? `🌐 Room: ${roomCode}` : '🌐 Play Online')}
          </span>
        </div>
      </div>

      {/* GAME SETUP SCREEN */}
      {gameState === 'setup' && (
        <div className="rounded-3xl glass-panel-gold p-6 sm:p-10 border border-amber-500/30 max-w-2xl mx-auto space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center text-3xl mx-auto mb-3">
              🎬
            </div>
            <h2 className="text-3xl font-black font-serif-cinzel text-amber-300 mb-1">
              CineHint Party Setup
            </h2>
            <p className="text-xs text-slate-300">
              Guess the movie from hints before the timer runs out!
            </p>
          </div>

          {/* Mode Selector */}
          <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800">
            <label className="block text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">
              Select Game Mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPlayMode('couch')}
                className={`p-4 rounded-xl border text-left transition ${
                  playMode === 'couch'
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-lg font-bold mb-1">🛋️ Couch Mode</div>
                <div className="text-[11px] text-slate-300">Playing together physically in person. Flip card and advance rounds together.</div>
              </button>

              <button
                type="button"
                onClick={() => setPlayMode('online')}
                className={`p-4 rounded-xl border text-left transition ${
                  playMode === 'online'
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-lg font-bold mb-1">🌐 Play Online</div>
                <div className="text-[11px] text-slate-300">Create or join a room, wait in the lobby, and start together!</div>
              </button>
            </div>
          </div>

          {/* Couch Mode Setup */}
          {playMode === 'couch' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">
                    Movie Category
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(window.GAME_CATEGORIES || ["ALL", "Sci-Fi", "Classics"]).map((cat) => (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                          selectedCategory === cat
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">
                    Hint Timer Duration
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[15, 30, 45].map((sec) => (
                      <button
                        type="button"
                        key={sec}
                        onClick={() => setTimerDuration(sec)}
                        className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                          timerDuration === sec
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        ⏱️ {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartGame}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-base shadow-xl shadow-amber-500/20 hover:brightness-110 transition active:scale-95"
              >
                Start Couch Party Game 🚀
              </button>
            </>
          )}

          {/* PLAY ONLINE: TWO TABS -> CREATE ROOM & JOIN ROOM */}
          {playMode === 'online' && (
            <div className="bg-slate-950/80 p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setOnlineTab('create')}
                  className={`py-2.5 rounded-lg text-xs font-black transition ${
                    onlineTab === 'create'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Create Room
                </button>
                <button
                  type="button"
                  onClick={() => setOnlineTab('join')}
                  className={`py-2.5 rounded-lg text-xs font-black transition ${
                    onlineTab === 'join'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Join Room
                </button>
              </div>

              {onlineTab === 'create' ? (
                <form onSubmit={handleCreateOnlineRoom} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Your Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={playerName}
                      onChange={(e) => handleSavePlayerName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400 font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">Category</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(window.GAME_CATEGORIES || ["ALL", "Sci-Fi", "Classics"]).map((cat) => (
                          <button
                            type="button"
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                              selectedCategory === cat
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-slate-900 text-slate-300 border-slate-800'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">Timer</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[15, 30, 45].map((sec) => (
                          <button
                            type="button"
                            key={sec}
                            onClick={() => setTimerDuration(sec)}
                            className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                              timerDuration === sec
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-slate-900 text-slate-300 border-slate-800'
                            }`}
                          >
                            ⏱️ {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition"
                  >
                    Create Room
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => handleJoinOnlineRoom(e)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Your Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={playerName}
                      onChange={(e) => handleSavePlayerName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Room Code <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter room code"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-mono uppercase tracking-wider focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition"
                  >
                    Join Room
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* WAITING LOBBY: COPY CODE/LINK + JOINED PLAYER NAMES + HOST-ONLY START */}
      {gameState === 'lobby' && (
        <div className="rounded-3xl glass-panel-gold p-6 sm:p-10 border border-amber-500/30 max-w-xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleCopyRoomCode}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/40 font-bold text-xs transition"
            >
              {copiedCode ? '✅ Room Code Copied' : `Copy Room Code (${roomCode})`}
            </button>

            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
            >
              {copiedLink ? '✅ Invite Link Copied' : 'Copy Invite Link'}
            </button>
          </div>

          <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            {(roomState?.players || []).map((p, idx) => (
              <div
                key={p.player_id || idx}
                className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-100 text-sm font-semibold"
              >
                {p.name}
              </div>
            ))}
          </div>

          {isHost && (
            <button
              type="button"
              onClick={handleStartOnlineGame}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-base shadow-xl shadow-amber-500/20 hover:brightness-110 transition active:scale-95"
            >
              Start Game
            </button>
          )}
        </div>
      )}

      {/* ACTIVE GAME CARD (3D PERSPECTIVE FLIPPER) */}
      {(gameState === 'playing' || gameState === 'flipped') && (
        <div className="space-y-6">
          <div className="perspective-1000 w-full">
            <div className={`relative w-full rounded-3xl transform-style-3d ${gameState === 'flipped' ? 'rotate-y-180' : ''}`}>

              {/* FRONT OF CARD (HINT DISPLAY & TIMER) */}
              <div className="w-full rounded-3xl card-face-gold p-6 sm:p-8 text-slate-100 backface-hidden shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 text-xs font-bold">
                    {activeMovieObj?.category} • {playMode === 'couch' ? 'Couch Mode' : 'Online Mode'}
                  </span>

                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono-code font-bold text-lg border ${
                    timeLeft <= 5
                      ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-bounce'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}>
                    <span>⏱️</span>
                    <span>{timeLeft}s</span>
                  </div>
                </div>

                <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden mb-6 border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-1000 ease-linear"
                    style={{ width: `${(timeLeft / (roomState?.room?.timerDuration || timerDuration)) * 100}%` }}
                  ></div>
                </div>

                <div className="p-6 sm:p-8 rounded-2xl bg-slate-950/80 border border-slate-800 text-center mb-6">
                  <span className="text-[10px] font-bold tracking-widest text-amber-400 uppercase mb-2 block">
                    Movie Hint Clue #{hintLevel}
                  </span>
                  <p className="text-base sm:text-xl font-medium text-slate-100 leading-relaxed italic">
                    "{activeMovieObj?.hints?.[hintLevel - 1] || activeMovieObj?.hints?.[0]}"
                  </p>
                </div>

                {activeMovieObj?.hints && activeMovieObj.hints.length > 1 && (
                  <div className="flex items-center justify-between text-xs mb-6 text-slate-400 px-1">
                    <span>Total Hints: {activeMovieObj.hints.length}</span>
                    {hintLevel < activeMovieObj.hints.length && (
                      <button
                        type="button"
                        onClick={() => setHintLevel(h => h + 1)}
                        className="text-amber-400 font-bold hover:underline"
                      >
                        💡 Unlock Next Clue
                      </button>
                    )}
                  </div>
                )}

                {playMode === 'couch' ? (
                  <div className="space-y-3 pt-2">
                    <button
                      type="button"
                      onClick={handleRevealClick}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-base shadow-xl shadow-amber-500/20 hover:brightness-110 transition active:scale-95"
                    >
                      🎴 Flip Card / Reveal Answer Now ➔
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleOnlineGuessSubmit} className="flex gap-2 mb-4">
                    <input
                      type="text"
                      value={userGuess}
                      onChange={(e) => setUserGuess(e.target.value)}
                      placeholder="Type the movie title to guess first..."
                      className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-amber-400 font-semibold"
                    />
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition"
                    >
                      Submit Speed Guess
                    </button>
                  </form>
                )}

                <window.AdBanner type="reward" onAdWatched={() => setTimeLeft(t => t + 10)} />
              </div>

              {/* BACK OF CARD (REVEALED MOVIE ANSWER & TRIVIA) */}
              <div className="absolute inset-0 w-full rounded-3xl card-face-gold p-6 sm:p-8 text-slate-100 rotate-y-180 backface-hidden shadow-2xl overflow-y-auto">
                <div className="text-center mb-6">
                  {feedbackMessage && (
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-extrabold mb-3">
                      {feedbackMessage}
                    </div>
                  )}

                  <h3 className="text-3xl sm:text-4xl font-black font-serif-cinzel text-amber-300 tracking-wider">
                    {activeMovieObj?.title} ({activeMovieObj?.year})
                  </h3>
                  <p className="text-xs font-semibold text-slate-400 mt-1">
                    Directed by {activeMovieObj?.director} • Category: {activeMovieObj?.category}
                  </p>
                </div>

                {activeMovieObj?.quoteHint && (
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-center mb-6">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest block mb-1">
                      Famous Quote
                    </span>
                    <p className="text-sm font-medium italic text-slate-200">
                      "{activeMovieObj.quoteHint}"
                    </p>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleNextMovie}
                    className="flex-1 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 hover:brightness-110 transition active:scale-95"
                  >
                    Next Movie ➔
                  </button>
                </div>
              </div>

            </div>
          </div>

          {/* ONLINE ROOM LEADERBOARD */}
          {playMode === 'online' && roomState?.players && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
              <h4 className="font-bold text-amber-400 uppercase tracking-wider mb-3 flex items-center justify-between">
                <span>🏆 Room Score Leaderboard</span>
                <span>{roomState.players.length} Players Connected</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {roomState.players.map((p, idx) => (
                  <div
                    key={p.player_id || idx}
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      p.player_id === playerId
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    <span>
                      {idx === 0 ? '👑 ' : `#${idx + 1} `}
                      {p.name} {p.player_id === roomState.room.hostId && '(Host)'}
                    </span>
                    <span className="font-mono text-amber-300">{p.score} pts</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
