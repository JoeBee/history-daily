import { TriviaCategory } from '@app/prompts/categories';

export interface Question {
  id: number;
  question: string;
  correct_answer: string;
  user_answer?: string;
  score?: number;
  explanation?: string;
}

export interface QuizResults {
  date: string;
  questions: Question[];
  totalScore: number;
  todaysCategory?: TriviaCategory;
}

