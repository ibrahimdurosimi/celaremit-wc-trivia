export interface LeaderboardEntry {
  id?: string;
  userId: string;
  name: string;
  email: string;
  score: number;
  timeTaken: number;
  createdAt: number;
}

export interface Question {
  id: number;
  question: string;
  options: string[];
  answerIndex: number;
}
