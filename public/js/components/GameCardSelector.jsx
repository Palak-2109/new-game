window.GameCardSelector = function GameCardSelector({ onSelectGame }) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Hero Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 border border-slate-800 p-8 sm:p-12 mb-12 shadow-2xl">
        <div className="absolute -right-12 -bottom-12 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-wider mb-4">
            <span>✨ Party & Trivia Games</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black font-serif-cinzel text-white leading-tight mb-4">
            Test Your Cinema Knowledge
          </h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-6">
            Choose from our flagship interactive movie party games. Guess movies from subtle film hints before time runs out, or decipher vowelless movie titles in rapid fire rounds!
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800">
              ⚡ Configurable Timers
            </span>
            <span className="flex items-center gap-1.5 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800">
              🎯 Multi-Category Hints
            </span>
            <span className="flex items-center gap-1.5 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800">
              🎴 3D Card Flip Revealer
            </span>
          </div>
        </div>
      </div>

      {/* Game Selection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        
        {/* GAME 1 CARD: CineHint */}
        <div className="group relative rounded-3xl glass-panel border border-slate-800/80 hover:border-amber-500/50 transition-all duration-300 hover:shadow-2xl hover:shadow-amber-500/10 flex flex-col justify-between overflow-hidden">
          <div className="p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center text-3xl shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
                🎬
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 text-xs font-bold">
                Game 1 • Time Reveal
              </span>
            </div>

            <h3 className="text-2xl font-bold font-serif-cinzel text-white mb-2 group-hover:text-amber-300 transition-colors">
              CineHint
            </h3>
            <p className="text-xs font-semibold text-amber-400/90 mb-4 uppercase tracking-wider">
              Movie Hint Time Challenge
            </p>
            <p className="text-slate-300 text-sm leading-relaxed mb-6">
              A cryptic movie hint is displayed on screen while a customizable countdown timer ticks down. Guess the movie title or watch the card flip to reveal the answer, trivia, and full clues!
            </p>

            {/* Game Features Checklist */}
            <div className="space-y-2 mb-8 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span className="text-amber-400">✓</span>
                <span>Configurable timer duration (10s – 60s)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-amber-400">✓</span>
                <span>Choose movie categories (Sci-Fi, Classics, ALL)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-amber-400">✓</span>
                <span>3D Card Flip reveal with sound & confetti</span>
              </div>
            </div>
          </div>

          <div className="p-6 bg-slate-950/60 border-t border-slate-800/80">
            <button
              onClick={() => onSelectGame('cinehint')}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-sm transition shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 group-hover:gap-3"
            >
              <span>Play CineHint</span>
              <span>→</span>
            </button>
          </div>
        </div>

        {/* GAME 2 CARD: VowelVanish */}
        <div className="group relative rounded-3xl glass-panel border border-slate-800/80 hover:border-cyan-500/50 transition-all duration-300 hover:shadow-2xl hover:shadow-cyan-500/10 flex flex-col justify-between overflow-hidden">
          <div className="p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-400 flex items-center justify-center text-3xl shadow-lg shadow-cyan-500/20 group-hover:scale-110 transition-transform">
                🔤
              </div>
              <span className="px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-bold">
                Game 2 • Decipher Title
              </span>
            </div>

            <h3 className="text-2xl font-bold font-serif-cinzel text-white mb-2 group-hover:text-cyan-300 transition-colors">
              VowelVanish
            </h3>
            <p className="text-xs font-semibold text-cyan-400/90 mb-4 uppercase tracking-wider">
              Vowelless Movie Title Guess
            </p>
            <p className="text-slate-300 text-sm leading-relaxed mb-6">
              All vowels (A, E, I, O, U) have been stripped from famous movie titles! Can you recognize "NT R ST LL R" or "TH G DF TH R" before time runs out?
            </p>

            {/* Game Features Checklist */}
            <div className="space-y-2 mb-8 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span className="text-cyan-400">✓</span>
                <span>Fast-paced vowelless letter puzzle</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-cyan-400">✓</span>
                <span>Optional hint unlock & letter clues</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-cyan-400">✓</span>
                <span>Configurable timer & instant answer check</span>
              </div>
            </div>
          </div>

          <div className="p-6 bg-slate-950/60 border-t border-slate-800/80">
            <button
              onClick={() => onSelectGame('vowelvanish')}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black text-sm transition shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 group-hover:gap-3"
            >
              <span>Play VowelVanish</span>
              <span>→</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
