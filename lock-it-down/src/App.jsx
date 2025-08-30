import React, { useEffect, useMemo, useRef, useState } from "react";
import { Upload, Plus, TimerReset, Shuffle, CheckCircle2, XCircle, Info, FileText, Play, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const fmtMs = (ms) => `${Math.round(ms)} ms`;
const fmtSec = (ms) => `${(ms / 1000).toFixed(2)} s`;
const shuffleArray = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const sampleDeck = [
  { id: crypto.randomUUID(), word: "algorithm", definition: "A step-by-step procedure for solving a problem" },
  { id: crypto.randomUUID(), word: "encapsulation", definition: "Bundling data with methods that operate on that data" },
  { id: crypto.randomUUID(), word: "latency", definition: "Delay between a request and a response" },
  { id: crypto.randomUUID(), word: "idempotent", definition: "Operation that yields the same result if applied multiple times" },
  { id: crypto.randomUUID(), word: "entropy", definition: "A measure of randomness or disorder" },
  { id: crypto.randomUUID(), word: "closure", definition: "A function with preserved access to its lexical scope" },
];

const cardGlass = "backdrop-blur-xl bg-white/15 border border-white/20 shadow-xl rounded-3xl";
const glossyBtn =
  "relative rounded-2xl px-4 py-3 text-base font-semibold transition transform active:scale-95 border border-white/20 backdrop-blur-md bg-white/10 hover:bg-white/20";

export default function App() {
  const [deck, setDeck] = useState(() => {
    const saved = localStorage.getItem("lid_deck");
    return saved ? JSON.parse(saved) : sampleDeck;
  });
  const [screen, setScreen] = useState("home"); // home | quiz | results
  const [quiz, setQuiz] = useState({
    startedAt: 0,
    idx: 0,
    order: [],
    qStart: 0,
    answers: [], // {id, correct:boolean, rt:number}
  });
  const [showAdd, setShowAdd] = useState(false);
  const [fileError, setFileError] = useState("");
  const [feedback, setFeedback] = useState(null); // {correct, correctDef}

  useEffect(() => {
    localStorage.setItem("lid_deck", JSON.stringify(deck));
  }, [deck]);

  const canQuiz = deck.length >= 4;

  const startQuiz = () => {
    if (!canQuiz) return;
    const order = shuffleArray(deck.map((d) => d.id));
    const startedAt = performance.now();
    setQuiz({ startedAt, idx: 0, order, qStart: startedAt, answers: [] });
    setScreen("quiz");
  };

  const currentCard = useMemo(() => {
    if (screen !== "quiz") return null;
    const id = quiz.order[quiz.idx];
    return deck.find((d) => d.id === id) || null;
  }, [quiz, screen, deck]);

  const buildOptions = (card) => {
    const wrong = shuffleArray(deck.filter((d) => d.id !== card.id)).slice(0, 3).map((d) => d.definition);
    const opts = shuffleArray([card.definition, ...wrong]);
    return opts;
  };

  const [options, setOptions] = useState([]);
  useEffect(() => {
    if (currentCard) setOptions(buildOptions(currentCard));
  }, [currentCard]);

  const answer = (choice) => {
    if (!currentCard) return;
    const rt = performance.now() - quiz.qStart;
    const correct = choice === currentCard.definition;
    const record = { id: currentCard.id, correct, rt };
    const nextAnswers = [...quiz.answers, record];
    setFeedback({ correct, correctDef: currentCard.definition });
    setQuiz((q) => ({ ...q, answers: nextAnswers }));
  };

  const proceed = () => {
    const nextIdx = quiz.idx + 1;
    if (nextIdx >= quiz.order.length) {
      setScreen("results");
      return;
    }
    setFeedback(null);
    setQuiz((q) => ({ ...q, idx: nextIdx, qStart: performance.now() }));
  };

  const restart = () => {
    setScreen("home");
    setQuiz({ startedAt: 0, idx: 0, order: [], qStart: 0, answers: [] });
    setFeedback(null);
  };

  const stats = useMemo(() => {
    if (screen !== "results") return null;
    const total = quiz.answers.length;
    const correct = quiz.answers.filter((a) => a.correct).length;
    const accuracy = total ? Math.round((correct / total) * 100) : 0;
    const avgRt = total ? quiz.answers.reduce((s, a) => s + a.rt, 0) / total : 0;
    const elapsed = (quiz.answers.reduce((s, a) => s + a.rt, 0));
    const qpm = elapsed ? (total / (elapsed / 60000)) : 0;
    const effectiveness = Math.round(accuracy * (1 / (1 + avgRt / 4000)));
    const wrongList = quiz.answers.filter((a) => !a.correct).map((a) => deck.find((d) => d.id === a.id));
    return { total, correct, accuracy, avgRt, qpm, effectiveness, wrongList };
  }, [screen, quiz, deck]);

  const onFile = async (file) => {
    setFileError("");
    try {
      const text = await file.text();
      const lines = text.split(/\\r?\\n/).map((l) => l.trim()).filter(Boolean);
      const parsed = [];
      for (const line of lines) {
        const parts = line.split(/\\s-\\s|\\s:\\s|\\t|\\s+\\|\\s+/);
        if (parts.length < 2) continue;
        const word = parts[0].trim();
        const definition = parts.slice(1).join(" - ").trim();
        if (!word || !definition) continue;
        parsed.push({ id: crypto.randomUUID(), word, definition });
      }
      if (parsed.length < 2) {
        setFileError("Could not find enough 'word - definition' lines. Make sure each line looks like: term - meaning");
        return;
      }
      const newDeck = [...deck, ...parsed];
      const uniq = [];
      const seen = new Set();
      for (const d of newDeck) {
        const key = d.word.toLowerCase();
        if (seen.has(key)) continue; seen.add(key); uniq.push(d);
      }
      setDeck(uniq);
    } catch (e) {
      setFileError("Failed to read file. Try a simple UTF-8 .txt");
    }
  };

  const addWord = (word, definition) => {
    if (!word || !definition) return;
    setDeck((d) => [{ id: crypto.randomUUID(), word: word.trim(), definition: definition.trim() }, ...d]);
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-neutral-900 via-black to-[#111] text-white relative">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,0,0,0.2),transparent_50%),radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.08),transparent_45%)]" />

      <header className="sticky top-0 z-30 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="text-xs tracking-wider px-2 py-1 rounded-md bg-red-900/60 text-red-400 border border-red-800/60">more lock it down</div>
          <span className="text-lg md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-red-300">LOCK IT DOWN</span>
        </div>
        <div className="text-xs opacity-70 hidden sm:block">Flashcards • PWA-ready • iPhone aesthetic</div>
      </header>

      <main className="px-4 pb-24 max-w-5xl mx-auto w-full">
        <HomeScreen
          deck={deck}
          canQuiz={deck.length >= 4}
          onStart={startQuiz}
          onOpenAdd={() => setShowAdd(true)}
          onFile={onFile}
          fileError={fileError}
          screen={screen}
        />
        {screen === "quiz" && currentCard && (
          <QuizScreen
            key={currentCard.id}
            card={currentCard}
            idx={quiz.idx}
            total={quiz.order.length}
            options={options}
            onAnswer={answer}
            startedAt={quiz.startedAt}
          />
        )}
        {screen === "results" && stats && (
          <ResultsScreen stats={stats} onRestart={restart} onRetake={startQuiz} />
        )}
      </main>

      <Footer />

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className={`${cardGlass} w-full max-w-lg p-6`}
            >
              <div className="flex items-center gap-3 mb-4">
                {feedback.correct ? (
                  <CheckCircle2 className="text-emerald-400" />
                ) : (
                  <XCircle className="text-rose-400" />
                )}
                <h3 className="text-xl font-semibold">
                  {feedback.correct ? "Correct" : "Incorrect"}
                </h3>
              </div>
              {!feedback.correct && (
                <p className="text-sm md:text-base text-white/80">Correct answer: <span className="text-white font-semibold">{feedback.correctDef}</span></p>
              )}
              <div className="mt-6 flex justify-end">
                <button className={`${glossyBtn}`} onClick={() => { 
                  // call proceed via event dispatch
                  const ev = new CustomEvent('proceed-next')
                  window.dispatchEvent(ev)
                }}>OK</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HomeScreen({ deck, canQuiz, onStart, onOpenAdd, onFile, fileError, screen }) {
  if (screen !== "home") return null;
  return (
    <section className="mt-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className={`${cardGlass} p-6 min-h-[220px] flex flex-col justify-between`}>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10 border border-white/10"><Upload /></div>
            <div>
              <h2 className="text-xl font-semibold">Upload Deck (.txt)</h2>
              <p className="text-sm text-white/70">Format: <code>word - definition</code> (one per line). Tabs, colons, or <code> | </code> are okay too.</p>
            </div>
          </div>
          <div className="mt-4">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="file"
                accept=".txt"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
              />
              <span className={`${glossyBtn}`}>Choose File</span>
            </label>
            {fileError && <p className="text-rose-300 text-sm mt-2">{fileError}</p>}
          </div>
        </div>

        <button onClick={onOpenAdd} className={`${cardGlass} p-6 min-h-[220px] text-left hover:scale-[1.01] transition`}> 
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10 border border-white/10"><Plus /></div>
            <div>
              <h2 className="text-xl font-semibold">Add Words Manually</h2>
              <p className="text-sm text-white/70">Quickly append entries to your deck.</p>
            </div>
          </div>
          <p className="mt-4 text-white/70 text-sm">Tip: You can mix uploaded and manual entries. Duplicates by word are ignored.</p>
        </button>
      </div>

      <div className={`${cardGlass} p-6 mt-4`}>
        <div className="flex items-center gap-2 text-white/80">
          <FileText size={18} />
          <h3 className="font-semibold">Deck Overview</h3>
        </div>
        <p className="text-sm text-white/70 mt-2">Cards: <span className="font-semibold text-white">{deck.length}</span>. You need at least <b>4</b> to start a multiple-choice session.</p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button disabled={!canQuiz} onClick={onStart} className={`${glossyBtn} disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}>
            <Play size={18} /> Start Session
          </button>
          <div className="text-xs text-white/60 flex items-center gap-2"><Shuffle size={16}/> Options are shuffled per question.</div>
        </div>
      </div>
    </section>
  );
}

function QuizScreen({ card, idx, total, options, onAnswer, startedAt }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed(performance.now() - startedAt), 100);
    return () => clearInterval(id);
  }, [startedAt, idx]);

  useEffect(() => {
    const handler = () => {
      // used by OK button in feedback
      // move to next question happens in App via event, but here we just exist
    }
    window.addEventListener('proceed-next', handler)
    return () => window.removeEventListener('proceed-next', handler)
  }, [])

  return (
    <section className="mt-2">
      <div className={`${cardGlass} p-5 flex items-center justify-between`}> 
        <div className="text-sm text-white/70">Question <b className="text-white">{idx + 1}</b> / {total}</div>
        <div className="flex items-center gap-2 text-white/70"><TimerReset size={16}/> {fmtSec(elapsed)} elapsed</div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`${cardGlass} p-6 mt-3`}
      >
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">{card.word}</h2>
        <p className="text-white/60 text-sm mt-2">Choose the correct definition:</p>

        <div className="mt-5 grid gap-3">
          {options.map((opt, i) => (
            <GlossyAnswer key={i} label={opt} onClick={() => onAnswer(opt)} />
          ))}
        </div>
      </motion.div>

      <div className="mt-3 text-xs text-white/60 flex items-center gap-2"><Info size={14}/> Wrong answers advance automatically but show the correct one first.</div>
    </section>
  );
}

function GlossyAnswer({ label, onClick }) {
  return (
    <button onClick={onClick} className={`${glossyBtn} w-full text-left overflow-hidden`}> 
      <div className="relative">
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/30 to-transparent opacity-30" />
        <span className="relative block pr-2 py-1 text-white/90">{label}</span>
      </div>
    </button>
  );
}

function ResultsScreen({ stats, onRestart, onRetake }) {
  return (
    <section className="mt-4">
      <div className={`${cardGlass} p-6`}> 
        <h2 className="text-2xl font-bold">Session Results</h2>
        <div className="grid sm:grid-cols-3 gap-4 mt-4">
          <Stat label="Accuracy" value={`${stats.accuracy}%`} />
          <Stat label="Avg Response" value={fmtMs(stats.avgRt)} />
          <Stat label="Questions / min" value={stats.qpm.toFixed(2)} />
        </div>
        <div className="mt-4">
          <p className="text-sm text-white/70">Time-weighted effectiveness score: <b className="text-white">{stats.effectiveness}</b></p>
        </div>

        {stats.wrongList.length > 0 and (
          <div className="mt-6">
            <h3 className="font-semibold text-white/90">Review</h3>
            <ul className="mt-2 grid md:grid-cols-2 gap-2">
              {stats.wrongList.map((d) => (
                <li key={d.id} className="text-sm text-white/80 border border-white/10 rounded-xl p-3 bg-white/5"> 
                  <span className="font-semibold text-white">{d.word}</span> — {d.definition}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button className={`${glossyBtn} flex items-center gap-2`} onClick={onRetake}><Play size={18}/> Retake</button>
          <button className={`${glossyBtn} flex items-center gap-2`} onClick={onRestart}><RotateCcw size={18}/> Home</button>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className={`${cardGlass} p-4 text-center`}> 
      <div className="text-xs text-white/60">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="fixed bottom-0 inset-x-0 z-20 p-3">
      <div className={`${cardGlass} px-4 py-3 flex items-center justify-between text-xs text-white/70`}> 
        <span>© {new Date().getFullYear()} Lock It Down</span>
        <span className="hidden sm:block">Built for iPhone-style PWA • Glass & gloss UI</span>
      </div>
    </footer>
  );
}
