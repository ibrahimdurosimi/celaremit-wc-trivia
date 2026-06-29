import { useEffect, useState } from "react";
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../firebase";
import { LeaderboardEntry } from "../types";
import { Trophy } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const DEMO_DATA: LeaderboardEntry[] = [
  {
    id: "1",
    userId: "u1",
    name: "Victor O.",
    email: "v@o.com",
    score: 10,
    timeTaken: 21000,
    createdAt: 0,
  },
  {
    id: "2",
    userId: "u2",
    name: "Ademola L.",
    email: "a@l.com",
    score: 10,
    timeTaken: 23000,
    createdAt: 0,
  },
  {
    id: "3",
    userId: "u3",
    name: "Jay-Jay O.",
    email: "j@o.com",
    score: 10,
    timeTaken: 25000,
    createdAt: 0,
  },
  {
    id: "4",
    userId: "u4",
    name: "Nwankwo K.",
    email: "n@k.com",
    score: 9,
    timeTaken: 24000,
    createdAt: 0,
  },
  {
    id: "5",
    userId: "u5",
    name: "Samuel C.",
    email: "s@c.com",
    score: 9,
    timeTaken: 26000,
    createdAt: 0,
  },
  {
    id: "6",
    userId: "u6",
    name: "Alex I.",
    email: "a@i.com",
    score: 9,
    timeTaken: 28000,
    createdAt: 0,
  },
  {
    id: "7",
    userId: "u7",
    name: "Taiwo A.",
    email: "t@a.com",
    score: 8,
    timeTaken: 22000,
    createdAt: 0,
  },
  {
    id: "8",
    userId: "u8",
    name: "Mikel O.",
    email: "m@o.com",
    score: 8,
    timeTaken: 25000,
    createdAt: 0,
  },
  {
    id: "9",
    userId: "u9",
    name: "Kelechi I.",
    email: "k@i.com",
    score: 7,
    timeTaken: 21000,
    createdAt: 0,
  },
  {
    id: "10",
    userId: "u10",
    name: "Wilfred N.",
    email: "w@n.com",
    score: 7,
    timeTaken: 24000,
    createdAt: 0,
  },
];

export default function Leaderboard({ isDemo = false }: { isDemo?: boolean }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(
    isDemo ? DEMO_DATA : [],
  );
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemo) {
      const interval = setInterval(() => {
        setEntries((prev) => {
          const newEntries = [...prev];
          // Randomly swap two adjacent elements to simulate live movement
          const idx = Math.floor(Math.random() * (newEntries.length - 1));
          const temp = newEntries[idx];
          newEntries[idx] = newEntries[idx + 1];
          newEntries[idx + 1] = temp;
          return newEntries;
        });
      }, 2000);
      return () => clearInterval(interval);
    }

    const q = query(
      collection(db, "leaderboard"),
      orderBy("score", "desc"),
      limit(10),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let data: LeaderboardEntry[] = [];
        snapshot.forEach((doc) => {
          data.push({ id: doc.id, ...doc.data() } as LeaderboardEntry);
        });
        // Sort locally by timeTaken to break ties since Firestore composite index might be missing
        data.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return a.timeTaken - b.timeTaken;
        });
        setEntries(data);
        setLoading(false);
      },
      (err) => {
        console.error("Leaderboard error:", err);
        setError("Failed to load leaderboard.");
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [isDemo]);

  if (loading)
    return (
      <div className="text-center py-8 text-white/60 animate-pulse text-sm font-bold">
        Loading Leaderboard...
      </div>
    );
  if (error)
    return (
      <div className="text-center py-8 text-[#fe6766] text-sm font-bold">
        {error}
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      {entries.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center border-2 border-dashed border-white/20 rounded-2xl bg-white/5">
          <Trophy className="w-12 h-12 text-white/30 mb-4" />
          <p className="text-white/60 font-bold text-lg mb-1">
            The pitch is empty!
          </p>
          <p className="text-[#fe6766] font-bold text-sm">
            Be the first to set a high score.
          </p>
        </div>
      ) : (
        <AnimatePresence>
          {entries.map((entry, index) => (
            <motion.div
              layout
              key={entry.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="flex items-center gap-3 bg-slate-800/30 p-3 rounded-xl border border-slate-700/50 hover:bg-slate-800/50 transition-colors"
            >
              <span className="text-slate-500 font-mono w-4 text-xs">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                  index === 0
                    ? "bg-yellow-500/20 text-yellow-500"
                    : index === 1
                      ? "bg-slate-300/20 text-slate-300"
                      : index === 2
                        ? "bg-amber-600/20 text-amber-500"
                        : "bg-slate-700 text-slate-300"
                }`}
              >
                {entry.name.substring(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-200 truncate">
                  {entry.name}
                </p>
                <p className="text-[10px] text-emerald-500/70">
                  {entry.score} pts • {(entry.timeTaken / 1000).toFixed(1)}s
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      )}
    </div>
  );
}
