import { DateTime } from 'luxon';
import { QuizResults } from '../models/quiz.models';
import { TIMEZONE } from '../config/constants';

/** Returns a human-readable score description based on average score */
export function getScoreDescription(results: QuizResults | null): string {
  if (!results || results.questions.length === 0) {
    return '';
  }
  const score = results.totalScore / results.questions.length;
  if (score >= 90) return "Outstanding! You're a true historian of the ages!";
  if (score >= 75) return "Excellent! Your command of the past rivals the great scholars!";
  if (score >= 60) return "Well done! You've got a solid grasp of history's key events!";
  if (score >= 40) return "Not bad! You're on your way to becoming a time-traveling expert!";
  return "Keep digging! Every historian starts with curiosity!";
}

/** Returns an emoji representing the score */
export function getScoreEmoji(score: number): string {
  if (score === 100) return '🏆';
  if (score >= 90) return '🌟';
  if (score >= 75) return '✨';
  if (score >= 60) return '😊';
  if (score >= 40) return '👍';
  if (score >= 20) return '😕';
  return '📖';
}

/** Formats remaining time until the next midnight in the quiz timezone */
export function getTimeUntilNextQuiz(timezone: string = TIMEZONE): string {
  const now = DateTime.now().setZone(timezone);
  const nextMidnight = now.plus({ days: 1 }).startOf('day');
  const diff = nextMidnight.diff(now, ['hours', 'minutes', 'seconds']);
  const hours = Math.max(0, Math.floor(diff.hours));
  const minutes = Math.max(0, Math.floor(diff.minutes));
  const seconds = Math.max(0, Math.floor(diff.seconds));
  const pad = (n: number): string => n.toString().padStart(2, '0');
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}
