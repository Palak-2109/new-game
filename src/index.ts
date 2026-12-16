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

function moviesForCategory(category?: string) {
  if (!category || category === "ALL") return MOVIES_DATABASE;
  const needle = category.toLowerCase();
  return MOVIES_DATABASE.filter((m) => m.category.toLowerCase().includes(needle));
}

function clampRounds(value: unknown, fallback = 5) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(20, Math.round(n)));
}

function clampTimer(value: unknown, fallback = 30) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(5, Math.min(120, Math.round(n)));
}

function pickMovieId(category: string | undefined, used: string[]) {
  const pool = moviesForCategory(category);
  if (pool.length === 0) return null;
  const fresh = pool.filter((m) => !used.includes(m.id));
  const list = fresh.length > 0 ? fresh : pool;
  return list[Math.floor(Math.random() * list.length)].id;
}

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

  const loadRoom = (code: string): any | null => {
    let room: any = null;
    if (getStorageSql) {
      try {
        const rows = getStorageSql().exec(`SELECT * FROM rooms WHERE code = ?`, code).toArray();
        if (rows.length > 0) room = rows[0];
      } catch (_) {}
    }
    if (!room && memoryStore.rooms.has(code)) {
      room = memoryStore.rooms.get(code);
    }
    if (!room) return null;
    if (!Array.isArray(room.movie_ids)) {
      try {
        const parsed = JSON.parse(room.movie_ids_json || "[]");
        room.movie_ids = Array.isArray(parsed) ? parsed : [];
      } catch {
        room.movie_ids = [];
      }
    }
    room.total_rounds = clampRounds(room.total_rounds, 5);
    room.round_number = Math.max(0, Number(room.round_number || 0));
    room.timer_duration = clampTimer(room.timer_duration, 30);
    room.current_movie_index = Math.max(0, Number(room.current_movie_index || 0));
    room.category = room.category || "ALL";
    return room;
  };

  const saveRoom = (code: string, room: any) => {
    memoryStore.rooms.set(code, room);
    if (!getStorageSql) return;
    try {
      getStorageSql().exec(
        `UPDATE rooms SET category = ?, timer_duration = ?, current_movie_index = ?, movie_ids_json = ?, status = ?, round_started_at = ?, winner_name = ?, total_rounds = ?, round_number = ?, next_at = ? WHERE code = ?`,
        room.category || "ALL",
        room.timer_duration || 30,
        room.current_movie_index || 0,
        JSON.stringify(room.movie_ids || []),
        room.status || "lobby",
        room.round_started_at ?? null,
        room.winner_name ?? null,
        room.total_rounds || 5,
        room.round_number || 0,
        room.next_at ?? null,
        code
      );
    } catch (err) {
      console.warn("saveRoom SQL:", err);
    }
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

  // Create Multiplayer Room (starts in 'lobby'; category and timer are chosen per round)
  app.post("/api/room/create", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      hostName: string;
      playerId: string;
      gameId: string;
      totalRounds?: number;
    };

    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    const now = Date.now();
    const totalRounds = clampRounds(body.totalRounds, 5);

    if (getStorageSql) {
      try {
        const sql = getStorageSql();
        sql.exec(
          `INSERT INTO rooms (code, host_id, host_name, game_id, category, timer_duration, current_movie_index, movie_ids_json, status, round_started_at, created_at, total_rounds, round_number)
           VALUES (?, ?, ?, ?, 'ALL', 30, 0, '[]', 'lobby', NULL, ?, ?, 0)`,
          code, body.playerId, body.hostName || "Host", body.gameId || "cinehint", now, totalRounds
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
      category: "ALL",
      timer_duration: 30,
      current_movie_index: 0,
      movie_ids: [],
      status: "lobby",
      round_started_at: null,
      winner_name: null,
      total_rounds: totalRounds,
      round_number: 0,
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

  // Host sets how many rounds the match will run (lobby only)
  app.post("/api/room/settings", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerId: string;
      totalRounds?: number;
    };

    const code = (body.roomCode || "").toUpperCase().trim();
    const room = loadRoom(code);
    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);
    if (body.playerId && room.host_id && body.playerId !== room.host_id) {
      return c.json({ ok: false, error: "Only the host can change match settings." }, 403);
    }
    if (room.status !== "lobby") {
      return c.json({ ok: false, error: "Round count can only be changed before the match starts." }, 400);
    }

    room.total_rounds = clampRounds(body.totalRounds, room.total_rounds || 5);
    saveRoom(code, room);
    return c.json({ ok: true, totalRounds: room.total_rounds });
  });

  // Start the next round from the lobby or after a reveal (host chooses category + timer)
  app.post("/api/room/start", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerId: string;
      category?: string;
      timerDuration?: number;
      totalRounds?: number;
    };

    const code = (body.roomCode || "").toUpperCase().trim();
    const room = loadRoom(code);
    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);
    if (body.playerId && room.host_id && body.playerId !== room.host_id) {
      return c.json({ ok: false, error: "Only the host can start the round." }, 403);
    }
    if (room.status !== "lobby") {
      return c.json({ ok: false, error: "This match has already started." }, 409);
    }

    if (room.status === "lobby" && body.totalRounds != null) {
      room.total_rounds = clampRounds(body.totalRounds, room.total_rounds || 5);
    }

    const category = body.category || room.category || "ALL";
    const movieId = pickMovieId(category, room.movie_ids || []);
    if (!movieId) {
      return c.json({ ok: false, error: "No movies found for that category." }, 400);
    }

    const used: string[] = room.movie_ids || [];
    used.push(movieId);
    room.movie_ids = used;
    room.current_movie_index = used.length - 1;
    room.category = category;
    room.timer_duration = clampTimer(body.timerDuration, room.timer_duration || 30);
    room.round_number = (room.round_number || 0) + 1;
    room.status = "playing";
    room.round_started_at = Date.now();
    room.winner_name = null;
    saveRoom(code, room);

    return c.json({
      ok: true,
      status: "playing",
      roundNumber: room.round_number,
      totalRounds: room.total_rounds,
      category: room.category,
      timerDuration: room.timer_duration
    });
  });

  // Clear scores and return the same room to the lobby
  app.post("/api/room/rematch", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerId: string;
    };

    const code = (body.roomCode || "").toUpperCase().trim();
    const room = loadRoom(code);
    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);
    if (body.playerId && room.host_id && body.playerId !== room.host_id) {
      return c.json({ ok: false, error: "Only the host can start a rematch." }, 403);
    }

    room.next_at = null;
    room.status = "lobby";
    room.round_number = 0;
    room.current_movie_index = 0;
    room.movie_ids = [];
    room.winner_name = null;
    room.round_started_at = null;
    saveRoom(code, room);

    if (getStorageSql) {
      try {
        getStorageSql().exec(`UPDATE room_players SET score = 0 WHERE room_code = ?`, code);
      } catch (_) {}
    }
    const players = memoryStore.roomPlayers.get(code) || [];
    players.forEach((p) => { p.score = 0; });

    return c.json({ ok: true, status: "lobby" });
  });

  function revealRound(room: any, now: number) {
    room.status = "revealed";
    room.next_at = room.round_number < room.total_rounds ? now + 5000 : null;
    saveRoom(room.code, room);
  }

  // The shared Durable Object advances once on the first poll after the reveal.
  // No host tab or per-player timer is responsible for starting the next round.
  function advanceIfReady(room: any, now: number) {
    if (room.status !== "revealed" || room.round_number >= room.total_rounds) return;
    if (room.next_at == null) return revealRound(room, now);
    if (now < room.next_at) return;
    const id = pickMovieId(room.category, room.movie_ids);
    if (!id) return;
    room.movie_ids.push(id);
    room.current_movie_index = room.movie_ids.length - 1;
    room.round_number++;
    room.status = "playing";
    room.round_started_at = now;
    room.next_at = null;
    room.winner_name = null;
    saveRoom(room.code, room);
  }

  // Get Room Live State
  app.get("/api/room/state", (c) => {
    c.header("Cache-Control", "no-store");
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

    if (!Array.isArray(room.movie_ids)) room.movie_ids = [];
    room.total_rounds = clampRounds(room.total_rounds, 5);
    room.round_number = Math.max(0, Number(room.round_number || 0));
    room.timer_duration = clampTimer(room.timer_duration, 30);
    room.current_movie_index = Math.max(0, Number(room.current_movie_index || 0));

    advanceIfReady(room, Date.now());
    const movieIds: string[] = room.movie_ids;
    const currentMovieId = movieIds.length > 0
      ? movieIds[Math.min(room.current_movie_index, movieIds.length - 1)]
      : null;
    const movie = currentMovieId
      ? MOVIES_DATABASE.find((m) => m.id === currentMovieId) || null
      : null;

    let timeLeft = 0;
    if (room.status === "playing" && room.round_started_at) {
      const elapsed = Math.floor((Date.now() - room.round_started_at) / 1000);
      timeLeft = Math.max(0, room.timer_duration - elapsed);
    }

    let status = room.status;
    if (status === "playing" && timeLeft === 0 && movie) {
      status = "revealed";
      revealRound(room, Date.now());
    }

    const matchComplete = status === "revealed" && room.round_number >= room.total_rounds;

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
        totalRounds: room.total_rounds,
        roundNumber: room.round_number,
        matchComplete,
        nextAt: room.next_at ?? null,
        serverTime: Date.now(),
        nextIn: room.next_at ? Math.max(0, Math.ceil((room.next_at - Date.now()) / 1000)) : null,
        status,
        timeLeft,
        winnerName: room.winner_name || null,
      },
      movie: movie ? {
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
      } : null,
      players
    });
  });

  // Submit Guess in Room
  app.post("/api/room/guess", async (c) => {
    const body = await c.req.json().catch(() => ({})) as {
      roomCode: string;
      playerId: string;
      playerName: string;
      roundNumber?: number;
      guess: string;
    };

    const code = (body.roomCode || "").toUpperCase().trim();
    const room = loadRoom(code);

    if (!room) return c.json({ ok: false, error: "Room not found" }, 404);
    if (room.status !== "playing") return c.json({ ok: true, correct: false, message: "Round is not active" });

    if (body.roundNumber != null && body.roundNumber !== room.round_number)
      return c.json({ ok: true, correct: false, message: "Round changed" });
    if (Date.now() >= room.round_started_at + room.timer_duration * 1000) {
      revealRound(room, Date.now());
      return c.json({ ok: true, correct: false, message: "Time is up" });
    }

    const movieIds: string[] = room.movie_ids || [];
    const currentMovieId = movieIds.length > 0
      ? movieIds[Math.min(room.current_movie_index, movieIds.length - 1)]
      : null;
    const movie = currentMovieId ? MOVIES_DATABASE.find((m) => m.id === currentMovieId) : null;
    if (!movie) return c.json({ ok: false, error: "No active movie in this round." }, 400);

    const userGuess = (body.guess || "").trim().toLowerCase();
    const actualTitle = movie.title.toLowerCase();

    if (userGuess === actualTitle || (actualTitle.includes(userGuess) && userGuess.length >= 4)) {
      const elapsed =
        room.round_started_at
          ? Math.floor((Date.now() - room.round_started_at) / 1000)
          : 0;
      const timeLeft = Math.max(0, room.timer_duration - elapsed);
      const points = 100 + (timeLeft * 5);

      room.winner_name = body.playerName || "Player";
      revealRound(room, Date.now());

      if (getStorageSql) {
        try {
          getStorageSql().exec(`UPDATE room_players SET score = score + ? WHERE room_code = ? AND player_id = ?`, points, code, body.playerId);
        } catch (_) {}
      }

      const players = memoryStore.roomPlayers.get(code) || [];
      const p = players.find((pl) => pl.player_id === body.playerId);
      if (p) p.score += points;

      return c.json({ ok: true, correct: true, pointsGained: points, winnerName: body.playerName, title: movie.title });
    }

    return c.json({ ok: true, correct: false, message: "Incorrect guess, try again!" });
  });

  // A timer and regular state polls can race. Only advance the expected reveal.
  app.post("/api/room/next", async (c) => {
    const body = await c.req.json();
    const room = loadRoom(String(body.roomCode || "").trim().toUpperCase());
    if (!room) return c.json({ok:false}, 404);
    if (room.round_number === body.roundNumber) advanceIfReady(room, Date.now());
    return c.json({ok:true, roundNumber:room.round_number});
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
          created_at INTEGER,
          total_rounds INTEGER DEFAULT 5,
          round_number INTEGER DEFAULT 0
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
      for (const statement of [
        `ALTER TABLE rooms ADD COLUMN total_rounds INTEGER DEFAULT 5`,
        `ALTER TABLE rooms ADD COLUMN round_number INTEGER DEFAULT 0`,
        `ALTER TABLE rooms ADD COLUMN next_at INTEGER`
      ]) {
        try {
          this.ctx.storage.sql.exec(statement);
        } catch (_) {}
      }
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