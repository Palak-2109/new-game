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
```[cite: 5]

---

### `index.ts` (Full File Content)

```ts
import { DurableObject } from "cloudflare:workers";
import { Hono } from "hono";
import { cors } from "hono/cors";

// Hardcoded movie database for starter content
const MOVIES_DATABASE = [
  {
    id: "m1",
    title: "INCEPTION",
    year: 2010,
    category: "Sci-Fi & Thriller",
    director: "Christopher Nolan",
    hints: [
      "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea.",
      "Key elements: Spinning top totem, multi-layered dreams, elevator inside memories, gravity-defying hotel hallway fight.",
      "Starring Leonardo DiCaprio, Joseph Gordon-Levitt, and Marion Cotillard."
    ],
    vowelless: "N C P T N",
    vowelsRemovedDisplay: "N C P T N",
    quoteHint: "You mustn't be afraid to dream a little bigger, darling.",
    difficulty: "Medium",
    trivia: "Inception won 4 Academy Awards, including Best Cinematography and Visual Effects."
  },
  {
    id: "m2",
    title: "THE GODFATHER",
    year: 1972,
    category: "Classics & Drama",
    director: "Francis Ford Coppola",
    hints: [
      "The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant youngest son.",
      "Key elements: Horse head in bed, cannoli quote, orange peels as omen of death, Sicilian wedding.",
      "Starring Marlon Brando, Al Pacino, and James Caan."
    ],
    vowelless: "TH G DF TH R",
    vowelsRemovedDisplay: "TH  G D F TH R",
    quoteHint: "I'm gonna make him an offer he can't refuse.",
    difficulty: "Hard",
    trivia: "Marlon Brando declined his Best Actor Oscar for The Godfather in protest of Hollywood's depiction of Native Americans."
  },
  {
    id: "m3",
    title: "INTERSTELLAR",
    year: 2014,
    category: "Sci-Fi & Thriller",
    director: "Christopher Nolan",
    hints: [
      "When Earth becomes uninhabitable, a team of ex-NASA pilots travels through a wormhole near Saturn in search of a new home for humanity.",
      "Key elements: TARS robot, Gargantua black hole, time dilation on water planet, tesseract bookshelf.",
      "Starring Matthew McConaughey, Anne Hathaway, and Jessica Chastain."
    ],
    vowelless: "NT R ST LL R",
    vowelsRemovedDisplay: "NT R ST LL R",
    quoteHint: "Love is the one thing we're capable of perceiving that transcends dimensions of time and space.",
    difficulty: "Medium",
    trivia: "Theoretical physicist Kip Thorne served as scientific consultant and executive producer."
  },
  {
    id: "m4",
    title: "PULP FICTION",
    year: 1994,
    category: "Classics & Drama",
    director: "Quentin Tarantino",
    hints: [
      "The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption.",
      "Key elements: Glowing mysterious briefcase, Jack Rabbit Slim's twist contest, adrenaline shot to heart, Ezekiel 25:17 passage.",
      "Starring John Travolta, Samuel L. Jackson, and Uma Thurman."
    ],
    vowelless: "P LP F CT N",
    vowelsRemovedDisplay: "P LP  F CT N",
    quoteHint: "Royale with Cheese.",
    difficulty: "Easy",
    trivia: "Pulp Fiction won the Palme d'Or at the 1994 Cannes Film Festival."
  }
];

function createGameApp(getStorageSql?: () => any) {
  const app = new Hono();

  app.use("*", cors());

  // In-memory fallback storage if SQLite SQL engine is unavailable
  const memoryStore = {
    sessions: new Map<string, any>(),
    logs: [] as any[],
    rooms: new Map<string, any>(),
    roomPlayers: new Map<string, any[]>()
  };

  // Health check
  app.get("/api/health", (c) => {
    return c.json({ status: "ok", service: "CineGuess Backend DO Engine", time: new Date().toISOString() });
  });

  // Get movie database
  app.get("/api/movies", (c) => {
    const category = c.req.query("category");
    let list = MOVIES_DATABASE;
    if (category && category !== "ALL") {
      list = list.filter((m) => m.category.toLowerCase().includes(category.toLowerCase()));
    }
    return c.json({ ok: true, movies: list });
  });

  // Initialize or refresh Session
  app.post("/api/session/init", async (c) => {
    const body = await c.req.json().catch(() => ({})) as { sessionId?: string };
    let sessionId = body.sessionId;
    const now = Date.now();

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        if (!sessionId) {
          sessionId = "sess_" + Math.random().toString(36).substring(2, 10) + "_" + now.toString(36);
          sql.exec(
            `INSERT INTO user_sessions (session_id, created_at, last_active) VALUES (?, ?, ?)`,
            sessionId, now, now
          );
        } else {
          const rows = sql.exec(`SELECT * FROM user_sessions WHERE session_id = ?`, sessionId).toArray();
          if (rows.length === 0) {
            sql.exec(`INSERT INTO user_sessions (session_id, created_at, last_active) VALUES (?, ?, ?)`, sessionId, now, now);
          } else {
            sql.exec(`UPDATE user_sessions SET last_active = ? WHERE session_id = ?`, now, sessionId);
          }
        }
        const session = sql.exec(`SELECT * FROM user_sessions WHERE session_id = ?`, sessionId).one();
        return c.json({ ok: true, session });
      } catch (err) {
        console.warn("SQL session fallback:", err);
      }
    }

    if (!sessionId || !memoryStore.sessions.has(sessionId)) {
      sessionId = sessionId || "sess_" + Math.random().toString(36).substring(2, 10) + "_" + now.toString(36);
      memoryStore.sessions.set(sessionId, {
        session_id: sessionId,
        created_at: now,
        last_active: now,
        total_score: 0,
        games_played: 0,
        current_streak: 0,
        best_streak: 0
      });
    } else {
      const sess = memoryStore.sessions.get(sessionId);
      sess.last_active = now;
    }

    return c.json({ ok: true, session: memoryStore.sessions.get(sessionId) });
  });

  // Submit Game Result
  app.post("/api/stats/submit", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      sessionId: string;
      gameId: string;
      movieTitle: string;
      timeTaken: number;
      score: number;
      won: boolean;
    };

    const { sessionId, gameId, movieTitle, timeTaken, score, won } = body;
    const now = Date.now();

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        sql.exec(
          `INSERT INTO game_logs (session_id, game_id, movie_title, time_taken, score, won, played_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          sessionId || "anonymous", gameId, movieTitle, timeTaken, score, won ? 1 : 0, now
        );

        if (sessionId) {
          const sessRows = sql.exec(`SELECT * FROM user_sessions WHERE session_id = ?`, sessionId).toArray();
          if (sessRows.length > 0) {
            const s = sessRows[0];
            const newTotalScore = (s.total_score || 0) + (score || 0);
            const newGamesPlayed = (s.games_played || 0) + 1;
            const newCurrentStreak = won ? (s.current_streak || 0) + 1 : 0;
            const newBestStreak = Math.max(s.best_streak || 0, newCurrentStreak);

            sql.exec(
              `UPDATE user_sessions SET total_score = ?, games_played = ?, current_streak = ?, best_streak = ?, last_active = ? WHERE session_id = ?`,
              newTotalScore, newGamesPlayed, newCurrentStreak, newBestStreak, now, sessionId
            );
          }
        }
        return c.json({ ok: true, message: "Game stats recorded successfully" });
      } catch (err) {
        console.warn("SQL stats fallback:", err);
      }
    }

    memoryStore.logs.push({ session_id: sessionId, game_id: gameId, movie_title: movieTitle, time_taken: timeTaken, score, won, played_at: now });
    if (sessionId && memoryStore.sessions.has(sessionId)) {
      const s = memoryStore.sessions.get(sessionId);
      s.total_score += (score || 0);
      s.games_played += 1;
      s.current_streak = won ? s.current_streak + 1 : 0;
      s.best_streak = Math.max(s.best_streak, s.current_streak);
      s.last_active = now;
    }

    return c.json({ ok: true, message: "Game stats recorded successfully" });
  });

  // Create Multiplayer Room (starts in 'lobby' until host starts)
  app.post("/api/room/create", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      hostName: string;
      playerId: string;
      gameId: string;
      category?: string;
      timerDuration?: number;
    };

    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    const now = Date.now();
    let movies = MOVIES_DATABASE;
    if (body.category && body.category !== "ALL") {
      movies = movies.filter((m) => m.category.toLowerCase().includes(body.category!.toLowerCase()));
    }
    const movieIds = movies.map((m) => m.id);

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        sql.exec(
          `INSERT INTO rooms (code, host_id, host_name, game_id, category, timer_duration, current_movie_index, movie_ids_json, status, round_started_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'lobby', NULL, ?)`,
          code, body.playerId, body.hostName || "Host", body.gameId || "cinehint", body.category || "ALL", body.timerDuration || 30, JSON.stringify(movieIds), now
        );

        sql.exec(
          `INSERT INTO room_players (room_code, player_id, name, score, joined_at) VALUES (?, ?, ?, 0, ?)`,
          code, body.playerId, body.hostName || "Host", now
        );

        return c.json({ ok: true, roomCode: code, message: "Room created successfully" });
      } catch (err) {
        console.warn("SQL create room fallback:", err);
      }
    }

    memoryStore.rooms.set(code, {
      code,
      host_id: body.playerId,
      host_name: body.hostName || "Host",
      game_id: body.gameId || "cinehint",
      category: body.category || "ALL",
      timer_duration: body.timerDuration || 30,
      current_movie_index: 0,
      movie_ids: movieIds,
      status: "lobby",
      round_started_at: null,
      winner_name: null,
      created_at: now
    });

    memoryStore.roomPlayers.set(code, [{
      player_id: body.playerId,
      name: body.hostName || "Host",
      score: 0,
      joined_at: now
    }]);

    return c.json({ ok: true, roomCode: code, message: "Room created successfully" });
  });

  // Join Multiplayer Room
  app.post("/api/room/join", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerName: string;
      playerId: string;
    };

    const code = (body.roomCode || "").toUpperCase().trim();

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        const roomRows = sql.exec(`SELECT * FROM rooms WHERE code = ?`, code).toArray();
        if (roomRows.length === 0) {
          return c.json({ ok: false, error: "Room not found. Check code and try again." }, 404);
        }

        const existingPlayer = sql.exec(`SELECT * FROM room_players WHERE room_code = ? AND player_id = ?`, code, body.playerId).toArray();
        if (existingPlayer.length === 0) {
          sql.exec(
            `INSERT INTO room_players (room_code, player_id, name, score, joined_at) VALUES (?, ?, ?, 0, ?)`,
            code, body.playerId, body.playerName || "Player", Date.now()
          );
        } else {
          sql.exec(`UPDATE room_players SET name = ? WHERE room_code = ? AND player_id = ?`, body.playerName || "Player", code, body.playerId);
        }

        return c.json({ ok: true, roomCode: code });
      } catch (err) {
        console.warn("SQL join room fallback:", err);
      }
    }

    if (!memoryStore.rooms.has(code)) {
      return c.json({ ok: false, error: "Room not found. Check code and try again." }, 404);
    }

    const players = memoryStore.roomPlayers.get(code) || [];
    const idx = players.findIndex((p) => p.player_id === body.playerId);
    if (idx === -1) {
      players.push({ player_id: body.playerId, name: body.playerName || "Player", score: 0, joined_at: Date.now() });
    } else {
      players[idx].name = body.playerName || "Player";
    }
    memoryStore.roomPlayers.set(code, players);

    return c.json({ ok: true, roomCode: code });
  });

  // Start Game from Lobby (Host action)
  app.post("/api/room/start", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerId: string;
    };

    const code = (body.roomCode || "").toUpperCase().trim();
    let room: any = null;

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        const rows = sql.exec(`SELECT * FROM rooms WHERE code = ?`, code).toArray();
        if (rows.length > 0) room = rows[0];
      } catch (_) {}
    }

    if (!room && memoryStore.rooms.has(code)) {
      room = memoryStore.rooms.get(code);
    }

    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);
    if (body.playerId && room.host_id && body.playerId !== room.host_id) {
      return c.json({ ok: false, error: "Only the host can start the game." }, 403);
    }

    const now = Date.now();
    room.status = "playing";
    room.round_started_at = now;
    room.winner_name = null;

    if (getStorageSql) {
      try {
        getStorageSql().exec(
          `UPDATE rooms SET status = 'playing', round_started_at = ?, winner_name = NULL WHERE code = ?`,
          now, code
        );
      } catch (_) {}
    }

    return c.json({ ok: true, status: "playing" });
  });

  // Get Room Live State
  app.get("/api/room/state", (c) => {
    const code = (c.req.query("code") || "").toUpperCase().trim();

    let room: any = null;
    let players: any[] = [];

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        const roomRows = sql.exec(`SELECT * FROM rooms WHERE code = ?`, code).toArray();
        if (roomRows.length > 0) {
          room = roomRows[0];
          players = sql.exec(`SELECT player_id, name, score FROM room_players WHERE room_code = ? ORDER BY score DESC`, code).toArray();
          room.movie_ids = JSON.parse(room.movie_ids_json || "[]");
        }
      } catch (err) {
        console.warn("SQL state fallback:", err);
      }
    }

    if (!room) {
      if (!memoryStore.rooms.has(code)) {
        return c.json({ ok: false, error: "Room not found" }, 404);
      }
      room = memoryStore.rooms.get(code);
      players = (memoryStore.roomPlayers.get(code) || []).sort((a, b) => b.score - a.score);
    }

    const movieIds = room.movie_ids || [];
    const currentMovieId = movieIds[room.current_movie_index % movieIds.length];
    const movie = MOVIES_DATABASE.find((m) => m.id === currentMovieId) || MOVIES_DATABASE[0];

    const elapsed =
      room.status === "playing" && room.round_started_at
        ? Math.floor((Date.now() - room.round_started_at) / 1000)
        : 0;
    const timeLeft = Math.max(0, room.timer_duration - elapsed);

    let status = room.status;
    if (status === "playing" && timeLeft === 0) {
      status = "revealed";
      room.status = "revealed";
      if (getStorageSql) {
        try {
          getStorageSql().exec(`UPDATE rooms SET status = 'revealed' WHERE code = ?`, code);
        } catch (_) {}
      }
    }

    return c.json({
      ok: true,
      room: {
        code: room.code,
        hostId: room.host_id,
        hostName: room.host_name,
        gameId: room.game_id,
        category: room.category,
        timerDuration: room.timer_duration,
        currentMovieIndex: room.current_movie_index,
        totalMovies: movieIds.length,
        status,
        timeLeft,
        winnerName: room.winner_name || null,
      },
      movie: {
        id: movie.id,
        category: movie.category,
        director: movie.director,
        year: movie.year,
        hints: movie.hints,
        quoteHint: movie.quoteHint,
        vowelless: movie.vowelless,
        vowelsRemovedDisplay: movie.vowelsRemovedDisplay,
        trivia: movie.trivia,
        title: status === "revealed" ? movie.title : undefined,
      },
      players
    });
  });

  // Submit Guess in Room
  app.post("/api/room/guess", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerId: string;
      playerName: string;
      guess: string;
    };

    const code = (body.roomCode || "").toUpperCase().trim();
    let room: any = null;

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        const roomRows = sql.exec(`SELECT * FROM rooms WHERE code = ?`, code).toArray();
        if (roomRows.length > 0) room = roomRows[0];
      } catch (_) {}
    }

    if (!room && memoryStore.rooms.has(code)) {
      room = memoryStore.rooms.get(code);
    }

    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);
    if (room.status !== "playing") return c.json({ ok: true, correct: false, message: "Round is not active" });

    const movieIds = room.movie_ids || JSON.parse(room.movie_ids_json || "[]");
    const currentMovieId = movieIds[room.current_movie_index % movieIds.length];
    const movie = MOVIES_DATABASE.find((m) => m.id === currentMovieId) || MOVIES_DATABASE[0];

    const userGuess = (body.guess || "").trim().toLowerCase();
    const actualTitle = movie.title.toLowerCase();

    if (userGuess === actualTitle || (actualTitle.includes(userGuess) && userGuess.length >= 4)) {
      const elapsed =
        room.round_started_at
          ? Math.floor((Date.now() - room.round_started_at) / 1000)
          : 0;
      const timeLeft = Math.max(0, room.timer_duration - elapsed);
      const points = 100 + (timeLeft * 5);

      room.status = "revealed";
      room.winner_name = body.playerName || "Player";

      if (getStorageSql) {
        try {
          const sql = getStorageSql();
          sql.exec(`UPDATE room_players SET score = score + ? WHERE room_code = ? AND player_id = ?`, points, code, body.playerId);
          sql.exec(`UPDATE rooms SET status = 'revealed', winner_name = ? WHERE code = ?`, body.playerName || "Player", code);
        } catch (_) {}
      }

      const players = memoryStore.roomPlayers.get(code) || [];
      const p = players.find((pl) => pl.player_id === body.playerId);
      if (p) p.score += points;

      return c.json({ ok: true, correct: true, pointsGained: points, winnerName: body.playerName, title: movie.title });
    }

    return c.json({ ok: true, correct: false, message: "Incorrect guess, try again!" });
  });

  // Advance Next Movie in Room
  app.post("/api/room/next", async (c) => {
    const body = await c.req.json().catch(() => ({})) as { roomCode: string; playerId: string };
    const code = (body.roomCode || "").toUpperCase().trim();

    let room: any = null;
    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        const roomRows = sql.exec(`SELECT * FROM rooms WHERE code = ?`, code).toArray();
        if (roomRows.length > 0) room = roomRows[0];
      } catch (_) {}
    }

    if (!room && memoryStore.rooms.has(code)) {
      room = memoryStore.rooms.get(code);
    }

    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);

    const movieIds = room.movie_ids || JSON.parse(room.movie_ids_json || "[]");
    const nextIndex = (room.current_movie_index + 1) % movieIds.length;
    const now = Date.now();

    room.current_movie_index = nextIndex;
    room.status = "playing";
    room.winner_name = null;
    room.round_started_at = now;

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        sql.exec(
          `UPDATE rooms SET current_movie_index = ?, status = 'playing', winner_name = NULL, round_started_at = ? WHERE code = ?`,
          nextIndex, now, code
        );
      } catch (_) {}
    }

    return c.json({ ok: true, nextIndex });
  });

  // Leaderboard API
  app.get("/api/leaderboard", (c) => {
    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        const topSessions = sql.exec(`SELECT session_id, total_score, games_played, best_streak FROM user_sessions ORDER BY total_score DESC LIMIT 10`).toArray();
        const recentGames = sql.exec(`SELECT game_id, movie_title, score, won, played_at FROM game_logs ORDER BY played_at DESC LIMIT 5`).toArray();
        return c.json({ ok: true, topSessions, recentGames });
      } catch (_) {}
    }

    const topSessions = Array.from(memoryStore.sessions.values()).sort((a, b) => b.total_score - a.total_score).slice(0, 10);
    const recentGames = memoryStore.logs.slice(-5).reverse();
    return c.json({ ok: true, topSessions, recentGames });
  });

  return app;
}

export class App extends DurableObject {
  private app: Hono;
  private initialized = false;

  constructor(ctx: DurableObjectState, env: Record<string, unknown>) {
    super(ctx, env);
    this.app = createGameApp(() => {
      this.initDatabase();
      return this.ctx.storage.sql;
    });
  }

  private initDatabase() {
    if (this.initialized) return;
    try {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS user_sessions (
          session_id TEXT PRIMARY KEY,
          created_at INTEGER,
          last_active INTEGER,
          total_score INTEGER DEFAULT 0,
          games_played INTEGER DEFAULT 0,
          current_streak INTEGER DEFAULT 0,
          best_streak INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS game_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id TEXT,
          game_id TEXT,
          movie_title TEXT,
          time_taken INTEGER,
          score INTEGER,
          won INTEGER,
          played_at INTEGER
        );

        CREATE TABLE IF NOT EXISTS rooms (
          code TEXT PRIMARY KEY,
          host_id TEXT,
          host_name TEXT,
          game_id TEXT,
          category TEXT,
          timer_duration INTEGER,
          current_movie_index INTEGER DEFAULT 0,
          movie_ids_json TEXT,
          status TEXT DEFAULT 'lobby',
          round_started_at INTEGER,
          winner_name TEXT,
          created_at INTEGER
        );

        CREATE TABLE IF NOT EXISTS room_players (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          room_code TEXT,
          player_id TEXT,
          name TEXT,
          score INTEGER DEFAULT 0,
          joined_at INTEGER
        );
      `);
      this.initialized = true;
    } catch (err) {
      console.warn("DO initDatabase error:", err);
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Handle CORS preflight OPTIONS
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS, PUT, DELETE",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    // Normalize request path so Hono matches /api/* routes even under preview URL prefixes
    let reqToFetch = request;
    if (url.pathname.includes("/api/")) {
      const apiPath = url.pathname.substring(url.pathname.indexOf("/api/"));
      const targetUrl = new URL(apiPath + url.search, url.origin);

      const init: RequestInit & { duplex?: string } = {
        method: request.method,
        headers: request.headers,
      };

      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
        init.duplex = "half";
      }

      reqToFetch = new Request(targetUrl.toString(), init);
    }

    const res = await this.app.fetch(reqToFetch);

    // Attach CORS headers
    const headers = new Headers(res.headers);
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers
    });
  }
}

export interface Env {
  APP: DurableObjectNamespace<App>;
  ASSETS?: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Route all /api/* requests to a shared Durable Object instance for room & session state
    if (url.pathname.includes("/api/")) {
      const id = env.APP.idFromName("cineguess-global-rooms");
      const stub = env.APP.get(id);
      return stub.fetch(request);
    }

    // Serve static frontend files from ./public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
};