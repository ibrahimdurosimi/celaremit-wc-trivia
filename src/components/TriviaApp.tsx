import { useState, useEffect, useCallback, useRef } from "react";
import { TRIVIA_QUESTIONS } from "../data";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  limit,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../firebase";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  Save,
  Clock,
  Trophy,
  Play,
  Mail,
  User,
  Globe2,
  Share2,
} from "lucide-react";
import Leaderboard from "./Leaderboard";
import { LeaderboardEntry } from "../types";

// Generate a random ID for the session
const getSessionId = () => {
  let id = localStorage.getItem("trivia_session_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("trivia_session_id", id);
  }
  return id;
};

type GameState = "START" | "PLAYING" | "FINISHED" | "SUBMITTED";

export default function TriviaApp() {
  const [gameState, setGameState] = useState<GameState>("START");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [startTime, setStartTime] = useState<number>(0);
  const [timeTaken, setTimeTaken] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gameTimeLeft, setGameTimeLeft] = useState(60);
  const [questions, setQuestions] = useState<typeof TRIVIA_QUESTIONS>([]);
  const [consecutiveRightAnswers, setConsecutiveRightAnswers] = useState(0);
  const [showHatTrick, setShowHatTrick] = useState(false);
  const [showGoal, setShowGoal] = useState(false);
  const [showYellowCard, setShowYellowCard] = useState(false);
  const [showRedCard, setShowRedCard] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [yellowCards, setYellowCards] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, "leaderboard"),
      orderBy("score", "desc"),
      limit(100),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: LeaderboardEntry[] = [];
      snapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() } as LeaderboardEntry);
      });
      data.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.timeTaken - b.timeTaken;
      });
      setLeaderboard(data);
    });
    return () => unsubscribe();
  }, []);

  const finishGame = useCallback(() => {
    const elapsed = Date.now() - startTime;
    setTimeTaken(elapsed);
    setGameState("FINISHED");
    if (score >= 30) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#fe6766", "#002261", "#ffffff"],
      });
    }
  }, [startTime, score]);

  const finishGameRef = useRef(finishGame);
  useEffect(() => {
    finishGameRef.current = finishGame;
  }, [finishGame]);

  useEffect(() => {
    if (gameState === "PLAYING" && !showRedCard) {
      const interval = setInterval(() => {
        setGameTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            finishGameRef.current();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [gameState, showRedCard]);

  const currentQuestion = questions[currentIndex];

  const startGame = () => {
    if (!playerName.trim() || !email.trim()) {
      setError("Please provide both name and email to play.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setShowRules(true);
  };

  const confirmStartGame = () => {
    setShowRules(false);

    // Shuffle questions
    const shuffled = [...TRIVIA_QUESTIONS].sort(() => Math.random() - 0.5);
    setQuestions(shuffled);

    setGameState("PLAYING");
    setCurrentIndex(0);
    setScore(0);
    setYellowCards(0);
    setConsecutiveRightAnswers(0);
    setStartTime(Date.now());
    setSelectedOption(null);
    setIsAnswerRevealed(false);
    setGameTimeLeft(60);
    setShowGoal(false);
    setShowYellowCard(false);
    setShowRedCard(false);
    setShowHatTrick(false);
  };

  const handleNext = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswerRevealed(false);
      setShowGoal(false);
      setShowYellowCard(false);
      setShowHatTrick(false);
    } else {
      finishGame();
    }
  }, [currentIndex, questions.length, finishGame]);

  const handleOptionSelect = (index: number) => {
    if (isAnswerRevealed) return;
    setSelectedOption(index);
    setIsAnswerRevealed(true);

    if (index === currentQuestion?.answerIndex) {
      let earnedPoints = 1;
      const newConsecutive = consecutiveRightAnswers + 1;
      setConsecutiveRightAnswers(newConsecutive);

      if (newConsecutive === 3) {
        earnedPoints += 10;
        setShowHatTrick(true);
        setConsecutiveRightAnswers(0); // Reset after hat-trick
        confetti({
          particleCount: 200,
          spread: 100,
          origin: { y: 0.6 },
          colors: ["#fe6766", "#002261", "#ffffff", "#ffd700"],
        });
      } else {
        setShowGoal(true);
        confetti({
          particleCount: 50,
          spread: 50,
          origin: { y: 0.6 },
          colors: ["#fe6766", "#002261", "#ffffff"],
        });
      }

      setScore((prev) => prev + earnedPoints);

      setTimeout(() => {
        handleNext();
      }, 1000);
    } else {
      setConsecutiveRightAnswers(0);
      setYellowCards((prev) => {
        const next = prev + 1;
        if (next >= 3) {
          setShowRedCard(true);
          setTimeout(() => {
            setShowRedCard(false);
            finishGame();
          }, 3000);
        } else {
          setShowYellowCard(true);
          setTimeout(() => {
            handleNext();
          }, 1500);
        }
        return next;
      });
    }
  };

  const submitScore = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      await addDoc(collection(db, "leaderboard"), {
        userId: getSessionId(),
        name: playerName.trim(),
        email: email.trim(),
        score,
        timeTaken,
        createdAt: serverTimestamp(),
      });
      setGameState("SUBMITTED");
    } catch (err) {
      console.error("Error submitting score:", err);
      setError("Failed to submit score. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (gameState === "START") {
    return (
      <div className="max-w-5xl mx-auto w-full pt-8 pb-12 grid md:grid-cols-2 gap-8 items-start relative">
        {showRules && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#002261] rounded-3xl p-8 md:p-10 max-w-lg w-full shadow-2xl border border-white/20 relative animate-in fade-in zoom-in duration-300">
              <h2 className="text-3xl font-black text-white mb-6 flex items-center gap-3">
                📋 Match Rules
              </h2>
              <ul className="text-white/90 space-y-4 mb-8 font-medium">
                <li className="flex items-start gap-3">
                  <span className="text-2xl leading-none">⏱️</span>
                  <span>
                    <strong>60 Seconds:</strong> Answer as many questions
                    correctly as you can before the whistle blows.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-2xl leading-none">🎩</span>
                  <span>
                    <strong>Hat-Trick Bonus:</strong> Get 3 consecutive correct
                    answers for a +10 points bonus!
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-2xl leading-none">🟨</span>
                  <span>
                    <strong>Yellow Cards:</strong> Every wrong answer or timeout
                    gets you a yellow card.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-2xl leading-none">🟥</span>
                  <span>
                    <strong>Red Card:</strong> Accumulate 3 yellow cards and you
                    are sent off (Game Over)!
                  </span>
                </li>
              </ul>
              <div className="flex gap-4">
                <button
                  onClick={() => setShowRules(false)}
                  className="flex-1 bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmStartGame}
                  className="flex-1 bg-[#fe6766] hover:bg-[#ff7b7a] text-white font-black py-4 rounded-xl transition-transform transform hover:scale-[1.02] shadow-lg flex justify-center items-center gap-2"
                >
                  Let's Go! <Play className="w-5 h-5 fill-current" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Left Column - Form & CTA */}
        <div className="bg-[#002261]/80 backdrop-blur-md rounded-3xl p-8 md:p-10 shadow-2xl border border-white/20 text-center relative overflow-hidden h-full flex flex-col justify-center">
          {/* Pitch lines background pattern */}
          <div className="absolute inset-0 pointer-events-none opacity-20 z-0">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-4 border-white rounded-full"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-white rounded-full"></div>
            <div className="absolute top-1/2 left-0 -translate-y-1/2 w-16 h-40 border-4 border-l-0 border-white"></div>
            <div className="absolute top-1/2 right-0 -translate-y-1/2 w-16 h-40 border-4 border-r-0 border-white"></div>
            <div className="absolute top-1/2 left-0 w-full h-1 bg-white"></div>
            {/* Corner arcs */}
            <div className="absolute top-0 left-0 w-12 h-12 border-b-4 border-r-4 border-white rounded-br-full"></div>
            <div className="absolute top-0 right-0 w-12 h-12 border-b-4 border-l-4 border-white rounded-bl-full"></div>
            <div className="absolute bottom-0 left-0 w-12 h-12 border-t-4 border-r-4 border-white rounded-tr-full"></div>
            <div className="absolute bottom-0 right-0 w-12 h-12 border-t-4 border-l-4 border-white rounded-tl-full"></div>
          </div>

          {/* Floating World Cup/Football emojis for extra vibe */}
          <div className="absolute top-8 left-6 text-4xl opacity-30 transform -rotate-12 animate-pulse">
            ⚽
          </div>
          <div className="absolute bottom-16 right-6 text-5xl opacity-20 transform rotate-45">
            ⚽
          </div>
          <div className="absolute top-32 right-8 text-3xl opacity-30 transform rotate-12">
            🏆
          </div>
          <div className="absolute bottom-32 left-8 text-2xl opacity-20 transform -rotate-12">
            🏟️
          </div>

          <div className="relative z-10 flex flex-col items-center">
            <div className="w-24 h-24 bg-[#fe6766] rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(254,103,102,0.5)] border-4 border-white">
              <Trophy className="w-12 h-12 text-white" />
            </div>

            <h1 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight drop-shadow-md italic">
              Celaremit <span className="text-[#fe6766]">Kickoff</span>
            </h1>

            <p className="text-base text-white mb-8 font-bold bg-black/30 p-4 rounded-xl border border-white/10 backdrop-blur-sm max-w-sm">
              Are you the ultimate World Cup Guru? ⚽ Answer as many questions
              as you can in 60 seconds! ⏱️
            </p>

            <div className="space-y-4 text-left w-full max-w-sm mb-8">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-[#002261]/50" />
                </div>
                <input
                  type="text"
                  placeholder="Player Name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={50}
                  className="w-full pl-12 pr-4 py-4 rounded-xl border-none outline-none focus:ring-4 focus:ring-[#fe6766] bg-white text-[#002261] font-bold shadow-inner"
                />
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-[#002261]/50" />
                </div>
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={100}
                  className="w-full pl-12 pr-4 py-4 rounded-xl border-none outline-none focus:ring-4 focus:ring-[#fe6766] bg-white text-[#002261] font-bold shadow-inner"
                />
              </div>

              {error && (
                <p className="text-white text-sm font-bold text-center bg-[#fe6766] p-3 rounded-lg shadow-md animate-pulse">
                  {error}
                </p>
              )}
            </div>

            <button
              onClick={startGame}
              className="w-full max-w-sm bg-[#fe6766] hover:bg-[#ff7b7a] text-white font-black py-5 px-8 rounded-xl transition-all transform hover:scale-[1.05] active:scale-[0.98] shadow-[0_10px_20px_rgba(254,103,102,0.4)] flex items-center justify-center gap-3 text-xl uppercase tracking-wider group"
            >
              Start Match{" "}
              <Play className="w-6 h-6 fill-current group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* Right Column - Leaderboard */}
        <div className="bg-[#002261]/40 backdrop-blur-md rounded-3xl p-6 md:p-8 shadow-2xl border border-white/10 h-full max-h-[80vh] flex flex-col">
          <div className="flex items-center justify-between mb-6 shrink-0">
            <h3 className="text-2xl font-black text-white flex items-center gap-3 italic tracking-wide">
              <Globe2 className="w-7 h-7 text-[#fe6766]" /> Leaderboard
            </h3>
            <span className="text-xs bg-[#fe6766] text-white px-3 py-1.5 rounded-full font-black uppercase tracking-wider shadow-md">
              Top 10
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <Leaderboard isDemo={true} />
          </div>
        </div>
      </div>
    );
  }

  if (gameState === "PLAYING") {
    const progressPercent = (gameTimeLeft / 60) * 100;

    // Estimate current position based on total time taken so far
    const currentElapsed = Math.floor((Date.now() - startTime) / 1000);
    let estimatedRank = 1;
    for (const entry of leaderboard) {
      if (score > entry.score) break;
      if (score === entry.score && currentElapsed * 1000 < entry.timeTaken)
        break;
      estimatedRank++;
    }

    const isDramatic = gameTimeLeft <= 10;

    return (
      <div className="max-w-4xl mx-auto w-full pt-4 pb-12 flex flex-col h-[calc(100vh-80px)] relative">
        {showGoal && !showHatTrick && (
          <div className="absolute inset-0 pointer-events-none z-50 flex items-center justify-center overflow-hidden">
            <div className="animate-bounce text-7xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] italic tracking-tighter transform -rotate-12">
              GOAL!!!!
            </div>
          </div>
        )}

        {showHatTrick && (
          <div className="absolute inset-0 pointer-events-none z-50 flex flex-col items-center justify-center overflow-hidden">
            <div className="animate-bounce text-7xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] italic tracking-tighter transform -rotate-12">
              HAT-TRICK!
            </div>
            <div className="text-4xl font-black text-white bg-black/50 px-8 py-3 rounded-2xl mt-4 tracking-widest uppercase shadow-[0_0_30px_rgba(255,215,0,0.8)]">
              +10 PTS
            </div>
          </div>
        )}

        {showYellowCard && (
          <div className="absolute inset-0 pointer-events-none z-50 flex flex-col items-center justify-center overflow-hidden">
            <div className="animate-bounce text-9xl transform rotate-12 drop-shadow-2xl">
              🟨
            </div>
            <div className="text-3xl font-black text-yellow-300 bg-black/50 px-6 py-2 rounded-xl mt-4 tracking-widest uppercase">
              Yellow Card!
            </div>
          </div>
        )}

        <div className="text-center mb-6">
          <h1 className="text-3xl font-black text-white italic drop-shadow-md tracking-tight">
            Celaremit <span className="text-[#fe6766]">WorldCup Trivia</span>
          </h1>
        </div>

        {/* Top Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div
            className={`backdrop-blur-md p-4 rounded-2xl border transition-colors duration-300 flex flex-col justify-center ${isDramatic ? "bg-red-500/20 border-red-500/50 animate-pulse scale-105" : "bg-white/10 border-white/20"}`}
          >
            <p className="text-xs uppercase tracking-widest text-white/60 font-bold mb-1">
              Time Left
            </p>
            <p
              className={`text-2xl font-mono font-bold leading-none flex items-center gap-2 ${isDramatic ? "text-red-400" : "text-[#fe6766]"}`}
            >
              <Clock
                className={`w-5 h-5 ${isDramatic ? "animate-spin" : ""}`}
              />{" "}
              {gameTimeLeft}s
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-widest text-white/60 font-bold mb-1">
              Score
            </p>
            <p className="text-2xl font-bold text-white leading-none">
              {score} <span className="text-sm opacity-60">pts</span>
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-widest text-white/60 font-bold mb-1">
              Yellows
            </p>
            <p className="text-2xl font-bold text-yellow-400 leading-none">
              {yellowCards} <span className="text-sm opacity-60">/ 3</span>
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-widest text-white/60 font-bold mb-1">
              Rank (Est.)
            </p>
            <p className="text-2xl font-bold text-yellow-400 leading-none">
              #{estimatedRank}
            </p>
          </div>
        </div>

        {/* Progress */}
        <div className="w-full bg-black/20 h-2 rounded-full mb-6 overflow-hidden backdrop-blur-sm">
          <div
            className="bg-gradient-to-r from-[#fe6766] to-yellow-400 h-full transition-all duration-1000 ease-linear"
            style={{ width: `${progressPercent}%` }}
          ></div>
        </div>

        {/* Question Card */}
        <div className="flex-1 flex flex-col">
          <div className="bg-[#002261]/80 backdrop-blur-md rounded-3xl border border-white/20 shadow-[0_10px_30px_rgba(0,0,0,0.3)] p-8 mb-6 flex-shrink-0 relative overflow-hidden">
            {/* Field lines */}
            <div className="absolute inset-0 pointer-events-none opacity-20 z-0">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-4 border-white rounded-full"></div>
              <div className="absolute top-1/2 left-0 -translate-y-1/2 w-12 h-32 border-4 border-l-0 border-white"></div>
              <div className="absolute top-1/2 right-0 -translate-y-1/2 w-12 h-32 border-4 border-r-0 border-white"></div>
              <div className="absolute top-1/2 left-0 w-full h-1 bg-white"></div>
            </div>

            <h2 className="text-2xl md:text-3xl font-black text-white leading-snug relative z-10 text-center tracking-tight">
              {currentQuestion.question}
            </h2>
          </div>

          <div className="grid gap-4 flex-1 content-start">
            {currentQuestion.options.map((option, idx) => {
              let btnClass =
                "bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 text-white";
              let iconClass = "border-white/40";

              if (isAnswerRevealed) {
                if (
                  idx === currentQuestion.answerIndex &&
                  selectedOption === idx
                ) {
                  btnClass =
                    "bg-green-500 border-green-400 text-white shadow-[0_0_20px_rgba(34,197,94,0.4)]";
                  iconClass = "border-transparent";
                } else if (idx === selectedOption) {
                  btnClass = "bg-[#fe6766] border-red-400 text-white";
                  iconClass = "border-transparent";
                } else {
                  btnClass = "bg-black/20 border-white/5 text-white/40";
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleOptionSelect(idx)}
                  disabled={isAnswerRevealed}
                  className={`w-full p-5 rounded-2xl border-2 transition-all text-left font-bold text-lg flex justify-between items-center group ${btnClass}`}
                >
                  <span>{option}</span>
                  <div
                    className={`w-6 h-6 rounded-full border-2 ${iconClass} flex items-center justify-center shrink-0`}
                  >
                    {isAnswerRevealed &&
                      idx === currentQuestion.answerIndex &&
                      selectedOption === idx && (
                        <CheckCircle2 className="w-5 h-5 text-white" />
                      )}
                    {isAnswerRevealed &&
                      idx === selectedOption &&
                      idx !== currentQuestion.answerIndex && (
                        <XCircle className="w-5 h-5 text-white" />
                      )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (gameState === "FINISHED") {
    const isRedCard = yellowCards >= 3;
    let ratingTitle = "Benchwarmer";
    if (isRedCard) ratingTitle = "Sent Off 🟥";
    else if (score >= 50) ratingTitle = "FIFA 2026 Guru";
    else if (score >= 30) ratingTitle = "World Cup Expert";
    else if (score >= 10) ratingTitle = "Football Fan";

    const shareText = isRedCard
      ? `I got a Red Card on the Celaremit FIFA 2026 World Cup Trivia! Can you do better?`
      : `I just scored ${score} points and earned the title of "${ratingTitle}" on the Celaremit FIFA 2026 World Cup Trivia!`;
    const shareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;

    return (
      <div className="max-w-xl mx-auto w-full pt-12 pb-24">
        <div className="bg-white rounded-3xl p-8 md:p-12 shadow-2xl border-b-8 border-[#002261] text-center relative overflow-hidden">
          <div
            className={`absolute top-0 left-0 w-full h-32 -skew-y-3 origin-top-left -mt-8 z-0 ${isRedCard ? "bg-red-600" : "bg-[#002261]"}`}
          ></div>

          <div className="relative z-10">
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl border-4 border-white ${isRedCard ? "bg-red-500 text-white" : "bg-yellow-400 text-yellow-900"}`}
            >
              {isRedCard ? (
                <XCircle className="w-10 h-10" />
              ) : (
                <Trophy className="w-10 h-10" />
              )}
            </div>

            <h2 className="text-4xl font-extrabold text-[#002261] mb-2 tracking-tight">
              {isRedCard ? "Match Over!" : "Full Time!"}
            </h2>
            <p className="text-[#fe6766] text-xl font-bold mb-8">
              {ratingTitle}
            </p>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                  Final Score
                </p>
                <p className="text-4xl font-black text-[#002261]">
                  {score}
                  <span className="text-xl text-slate-400 font-bold"> pts</span>
                </p>
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center justify-center gap-1">
                  <Clock className="w-3 h-3" /> Time
                </p>
                <p className="text-4xl font-mono font-black text-[#fe6766]">
                  {(timeTaken / 1000).toFixed(1)}s
                </p>
              </div>
            </div>

            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-[#25D366] hover:bg-[#128C7E] text-white font-bold py-4 px-6 rounded-xl transition-all flex items-center justify-center gap-3 text-lg shadow-md mb-8"
            >
              <Share2 className="w-5 h-5" /> Share on WhatsApp
            </a>

            {!isRedCard && (
              <div className="bg-[#002261]/5 rounded-2xl p-6 text-left border border-[#002261]/10">
                <h3 className="font-bold text-[#002261] mb-2 flex items-center gap-2">
                  <Globe2 className="w-5 h-5 text-[#fe6766]" /> Join Leaderboard
                </h3>
                <p className="text-sm text-slate-600 mb-6 font-medium">
                  Submit your score to the official Celaremit World Cup
                  Leaderboard.
                </p>

                <button
                  onClick={submitScore}
                  disabled={isSubmitting}
                  className="w-full bg-[#002261] hover:bg-[#001845] disabled:opacity-50 text-white font-extrabold py-4 px-6 rounded-xl transition-all flex items-center justify-center gap-3 text-lg shadow-lg"
                >
                  {isSubmitting ? "Submitting..." : "Submit to Leaderboard"}
                  {!isSubmitting && <Save className="w-5 h-5" />}
                </button>
                {error && (
                  <p className="text-[#fe6766] text-sm font-bold text-center mt-3">
                    {error}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // SUBMITTED state
  return (
    <div className="max-w-4xl mx-auto w-full pt-8 pb-24 grid md:grid-cols-2 gap-8 items-start">
      <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 md:p-12 shadow-2xl border border-white/20 text-center sticky top-8">
        <div className="w-20 h-20 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl border-4 border-white text-white">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-extrabold text-white mb-4">
          Score Recorded!
        </h2>
        <p className="text-white/80 mb-10 font-medium">
          You scored <strong className="text-white">{score} points</strong> in{" "}
          <strong className="text-white">
            {(timeTaken / 1000).toFixed(1)}s
          </strong>
          .
        </p>
      </div>

      <div className="bg-[#002261]/40 backdrop-blur-md rounded-3xl p-6 md:p-8 shadow-2xl border border-white/10">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-yellow-400" /> Leaderboard
          </h3>
          <span className="text-xs bg-[#fe6766] text-white px-3 py-1 rounded-full font-bold uppercase">
            Top 10
          </span>
        </div>
        <Leaderboard />
      </div>
    </div>
  );
}
