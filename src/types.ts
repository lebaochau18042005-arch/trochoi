export interface Question {
  id?: string;
  subjectId: string;
  content: string;
  type: 'multiple-choice' | 'text' | 'true-false' | 'fill-in-the-blank' | 'short-answer' | 'geo-calculation';
  options?: string[];
  correctAnswer: string;
  explanation?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  createdBy: string;
  attachmentUrl?: string;
  attachmentType?: 'image' | 'video' | 'none';
  createdAt?: string;
  updatedAt?: string;
}

export interface Room {
  id?: string;
  pin: string;
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  currentQuestionIndex: number;
  questionIds: string[];
  createdAt: string;
  settings: {
    timePerQuestion: number;
    allowRescue: boolean;
    lifelines: {
      fiftyFifty: { enabled: boolean; count: number };
      removeWrong: { enabled: boolean; count: number };
    };
    maxQuestions: number;
  };
}

export interface Participant {
  id?: string;
  uid: string;
  displayName: string;
  avatar?: string;
  score: number;
  isEliminated: boolean;
  lastAnswer?: string;
  lastAnswerTime?: string;
  isCorrect?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'teacher' | 'student';
  settings?: any;
}

export interface AppData {
  subjects: { id: string; name: string; icon: string; questionsCount: number }[];
  questions: Question[];
  sessions: any[];
  progress: {
    totalAttempts: number;
    averageScore: number;
    streakDays: number;
    weakTopics: string[];
  };
}
