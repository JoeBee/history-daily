import { Component, OnInit, QueryList, ViewChildren, AfterViewInit, ElementRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { AnalyticsService } from '../../services/analytics.service';
import { FirestoreService } from '../../services/firestore.service';
import { GeminiService } from '../../services/gemini.service';
import { ErrorLoggingService } from '../../services/error-logging.service';
import { QuizStorageService } from '../../services/quiz-storage.service';
import { getScoreDescription, getScoreEmoji, getTimeUntilNextQuiz } from '../../utils/quiz.utils';
import { TIMEZONE } from '../../config/constants';
import { potentialCategories, TriviaCategory } from '@app/prompts/categories';
import { Question, QuizResults } from '../../models/quiz.models';

const QUIZ_CONSTANTS = {
  MAX_ANSWER_LENGTH: 35,
  MIN_SCORE: 0,
  MAX_SCORE: 100,
  PERFECT_SCORE: 100,
  CATEGORY_START_DATE: '2025-01-01',
  TIMEZONE,
  FOCUS_DELAY: 100
} as const;

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatInputModule,
    MatButtonModule,
    MatSnackBarModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './quiz.component.html',
  styleUrls: ['./quiz.component.scss']
})
export class QuizComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChildren('answerInput') answerInputs!: QueryList<ElementRef<HTMLInputElement>>;

  readonly maxAnswerLength = QUIZ_CONSTANTS.MAX_ANSWER_LENGTH;
  questions: Question[] = [];
  currentQuestionIndex = 0;
  totalScore = 0;

  isOnline = navigator.onLine;
  hasPlayedToday = false;
  isLoading = true;
  isSubmitting = false;
  loadError: string | null = null;
  results: QuizResults | null = null;

  readonly today = DateTime.now().setZone(QUIZ_CONSTANTS.TIMEZONE).toISODate() ?? '';
  todaysCategory: TriviaCategory | null = null;
  nextQuizCountdown = getTimeUntilNextQuiz(QUIZ_CONSTANTS.TIMEZONE);

  private countdownTimer?: ReturnType<typeof setInterval>;
  private readonly onlineHandler = (): void => {
    this.isOnline = true;
  };
  private readonly offlineHandler = (): void => {
    this.isOnline = false;
  };

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private shareService: ShareService,
    private analyticsService: AnalyticsService,
    private firestoreService: FirestoreService,
    private geminiService: GeminiService,
    private errorLoggingService: ErrorLoggingService,
    private quizStorage: QuizStorageService
  ) {
    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.offlineHandler);
    this.countdownTimer = setInterval(() => {
      this.nextQuizCountdown = getTimeUntilNextQuiz(QUIZ_CONSTANTS.TIMEZONE);
    }, 1000);
  }

  ngOnDestroy(): void {
    window.removeEventListener('online', this.onlineHandler);
    window.removeEventListener('offline', this.offlineHandler);
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
  }

  async ngOnInit(): Promise<void> {
    await this.initializeQuiz();
  }

  ngAfterViewInit(): void {
    this.focusCurrentInput();
  }

  async retryLoad(): Promise<void> {
    await this.initializeQuiz();
  }

  trackByQuestionId(_index: number, question: Question): number {
    return question.id;
  }

  hasValidAnswer(answer: string | undefined): boolean {
    return (answer ?? '').trim().length > 0;
  }

  areAllQuestionsAnswered(questions: Question[]): boolean {
    return questions.length > 0 && questions.every(q => this.hasValidAnswer(q.user_answer));
  }

  async submitAnswer(index: number): Promise<void> {
    if (this.isSubmitting) {
      return;
    }

    const question = this.questions[index];
    if (!question || question.score !== undefined) {
      return;
    }

    if (!this.hasValidAnswer(question.user_answer)) {
      this.snackBar.open('Please enter an answer before submitting.', 'Close', { duration: 3000 });
      return;
    }

    this.isSubmitting = true;
    const startTime = performance.now();

    try {
      const responseText = await this.geminiService.gradeAnswer(
        question.question,
        question.correct_answer,
        question.user_answer?.trim() ?? '',
        waitMs => this.notifyRetry(waitMs)
      );

      if (!responseText.trim()) {
        throw new Error('Empty response from Gemini API when grading answer');
      }

      const scoreMatch = responseText.match(/Score:\s*(\d+)/i);
      const explanationMatch = responseText.match(/Explanation:\s*([\s\S]*?)(?=\n\n|$)/i);

      const parsedScore = scoreMatch ? parseInt(scoreMatch[1], 10) : 0;
      const validatedScore = Math.max(
        QUIZ_CONSTANTS.MIN_SCORE,
        Math.min(QUIZ_CONSTANTS.MAX_SCORE, parsedScore)
      );
      const explanation = explanationMatch ? explanationMatch[1].trim() : '';

      question.score = validatedScore;
      question.explanation = this.highlightCorrectAnswer(explanation, question.correct_answer);
      this.totalScore += validatedScore;

      if (index < this.questions.length - 1) {
        this.currentQuestionIndex++;
        this.focusCurrentInput();
      } else if (this.areAllQuestionsAnswered(this.questions)) {
        this.currentQuestionIndex++;
      }

      this.saveResults();

      const timeSpent = Math.round(performance.now() - startTime);
      this.analyticsService.trackQuestionAnswer(
        this.today,
        question.id.toString(),
        question.score === QUIZ_CONSTANTS.PERFECT_SCORE,
        timeSpent
      );

      if (this.areAllQuestionsAnswered(this.questions)) {
        this.analyticsService.trackQuizComplete(this.today, this.totalScore, this.questions.length);
      }
    } catch (error: unknown) {
      await this.handleGeminiError(error, 'submitAnswer_gemini', {
        questionIndex: index,
        question: question.question,
        userAnswer: question.user_answer
      });
    } finally {
      this.isSubmitting = false;
    }
  }

  getScoreDescription(): string {
    if (this.questions.length === 0) {
      return '';
    }
    return getScoreDescription({
      date: this.today,
      questions: this.questions,
      totalScore: this.totalScore
    });
  }

  getAverageScoreEmoji(): string {
    if (this.questions.length === 0) {
      return '';
    }
    return getScoreEmoji(this.totalScore / this.questions.length);
  }

  getQuestionEmoji(score: number | undefined): string {
    return getScoreEmoji(score ?? 0);
  }

  getStepStatus(index: number, question: Question): string {
    if (question.score !== undefined) {
      if (question.score === QUIZ_CONSTANTS.PERFECT_SCORE) {
        return 'perfect';
      }
      return question.score >= 50 ? 'good' : 'low';
    }
    return index === this.currentQuestionIndex ? 'current' : 'upcoming';
  }

  viewResults(): void {
    this.analyticsService.trackFeatureInteraction('results', 'view');
    this.router.navigate(['/results']);
  }

  shareResults(): void {
    this.analyticsService.trackFeatureInteraction('share', 'click');
    const savedResults = this.quizStorage.getResults(this.today);
    if (savedResults) {
      this.results = savedResults;
    }
    this.shareService.shareResults(this.results, this.todaysCategory);
  }

  highlightCorrectAnswer(explanation: string, correctAnswer: string): string {
    if (!explanation) {
      return '';
    }

    const safeExplanation = this.escapeHtml(explanation);
    if (!correctAnswer) {
      return safeExplanation;
    }

    const escapedAnswer = this.escapeHtml(correctAnswer).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b(${escapedAnswer})\\b`, 'gi');
    return safeExplanation.replace(regex, '<mark class="correct-answer-highlight">$1</mark>');
  }

  private async initializeQuiz(): Promise<void> {
    this.isLoading = true;
    this.loadError = null;

    try {
      if (!this.isOnline) {
        this.snackBar.open('You are offline. Please check your internet connection.', 'Close', {
          duration: 5000
        });
        return;
      }

      const savedResults = this.quizStorage.getResults(this.today);
      if (this.quizStorage.hasPlayed(this.today) && savedResults) {
        this.todaysCategory = await this.firestoreService.getCategoryFromFirebase(this.today);
        this.results = savedResults;
        this.questions = savedResults.questions;
        this.totalScore = savedResults.totalScore;

        const nextUnansweredIndex = this.questions.findIndex(q => q.score === undefined);
        this.currentQuestionIndex = nextUnansweredIndex === -1
          ? this.questions.length
          : nextUnansweredIndex;
        this.hasPlayedToday = this.currentQuestionIndex === this.questions.length;
      } else {
        await this.loadQuestions();

        if (this.questions.length === 0) {
          this.loadError = "Unable to load today's quiz. The backend may be unavailable — please try again later.";
          return;
        }

        this.analyticsService.trackQuizStart(this.today);
        this.focusCurrentInput();
      }
    } catch (error) {
      this.loadError = this.getLoadErrorMessage(error);
      console.error('Error initializing quiz:', error);
      void this.errorLoggingService.logError(error, 'initializeQuiz', { today: this.today });
      this.snackBar.open('Error initializing quiz. Please try again.', 'Close', { duration: 5000 });
    } finally {
      this.isLoading = false;
    }
  }

  private async loadQuestions(): Promise<void> {
    try {
      const dailyData = await this.firestoreService.getDailyQuiz(this.today);

      if (dailyData) {
        this.questions = dailyData.questions;
        this.todaysCategory = dailyData.todaysCategory ?? null;
        this.mergeSavedProgress();
      } else {
        await this.generateQuestions();
      }
    } catch (error) {
      void this.errorLoggingService.logError(error, 'loadQuestions', { today: this.today });
      throw error;
    }
  }

  private mergeSavedProgress(): void {
    const savedData = this.quizStorage.getResults(this.today);
    if (!savedData) {
      return;
    }

    this.questions = this.questions.map(q => {
      const savedQuestion = savedData.questions.find(sq => sq.id === q.id);
      if (!savedQuestion) {
        return q;
      }
      return {
        ...q,
        user_answer: savedQuestion.user_answer,
        score: savedQuestion.score,
        explanation: savedQuestion.explanation
      };
    });
    this.totalScore = savedData.totalScore;

    const nextUnansweredIndex = this.questions.findIndex(q => q.score === undefined);
    this.currentQuestionIndex = nextUnansweredIndex === -1
      ? this.questions.length
      : nextUnansweredIndex;
  }

  private async generateQuestions(): Promise<void> {
    const category = this.getCategoryForToday();
    this.todaysCategory = category;

    try {
      const responseText = await this.geminiService.generateQuestions(
        category,
        this.today,
        waitMs => this.notifyRetry(waitMs)
      );

      if (!responseText.trim()) {
        throw new Error('Empty response from Gemini API');
      }

      const cleaned = responseText.replace(/```json|```/g, '').trim();
      const data = JSON.parse(cleaned) as { questions?: Question[] };

      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('Invalid response format: missing questions array');
      }

      this.questions = data.questions;
      try {
        await this.firestoreService.saveDailyQuiz(this.today, this.questions, this.todaysCategory);
      } catch {
        // Server-side generateQuestions persists daily_data when Firestore rules are client read-only
      }
    } catch (error: unknown) {
      await this.handleGeminiError(error, 'generateQuestions_gemini', {
        today: this.today,
        category: category.category
      });
      throw error;
    }
  }

  private getCategoryForToday(): TriviaCategory {
    const start = DateTime.fromISO(QUIZ_CONSTANTS.CATEGORY_START_DATE, {
      zone: QUIZ_CONSTANTS.TIMEZONE
    }).startOf('day');
    const now = DateTime.now().setZone(QUIZ_CONSTANTS.TIMEZONE).startOf('day');
    const daysSinceStart = Math.floor(now.diff(start, 'days').days);
    const total = potentialCategories.length;
    const categoryIndex = ((daysSinceStart % total) + total) % total;
    return potentialCategories[categoryIndex];
  }

  private saveResults(): void {
    const payload: QuizResults = {
      date: this.today,
      questions: this.questions,
      totalScore: this.totalScore
    };
    this.results = payload;
    this.quizStorage.saveResults(this.today, payload);
  }

  private focusCurrentInput(): void {
    setTimeout(() => {
      const inputs = this.answerInputs?.toArray() ?? [];
      if (inputs.length > 0) {
        inputs[inputs.length - 1].nativeElement.focus();
      }
    }, QUIZ_CONSTANTS.FOCUS_DELAY);
  }

  private notifyRetry(waitMs: number): void {
    this.snackBar.open(
      `API quota limit reached. Retrying in ${Math.ceil(waitMs / 1000)} seconds...`,
      'Close',
      { duration: Math.min(waitMs, 10000) }
    );
  }

  private getLoadErrorMessage(error: unknown): string {
    const message = (error instanceof Error ? error.message : String(error)).toLowerCase();

    if (message.includes('timed out') || message.includes('offline') || message.includes('unavailable')) {
      return 'Unable to connect to the quiz server. The backend may be temporarily unavailable.';
    }

    if (message.includes('permission') || message.includes('suspended')) {
      return 'The quiz backend is unavailable. Check that the Firebase project is active and billing is enabled.';
    }

    return 'Something went wrong loading the quiz. Please try again.';
  }

  private async handleGeminiError(
    error: unknown,
    context: string,
    additionalInfo: Record<string, unknown> = {}
  ): Promise<void> {
    console.error(`Gemini API error in ${context}:`, error);
    const errorMessage = error instanceof Error ? error.message : String(error);

    await this.errorLoggingService.logError(error, context, additionalInfo);

    if (this.geminiService.isQuotaError(error)) {
      this.snackBar.open(
        'API quota limit reached. Please try again in a moment.',
        'Close',
        { duration: 10000 }
      );
    } else if (errorMessage.includes('blocked') || errorMessage.includes('blocked-keys')) {
      this.snackBar.open(
        'Gemini API key was blocked. Update the GEMINI_API_KEY Firebase Functions secret.',
        'Close',
        { duration: 12000 }
      );
    } else {
      this.snackBar.open('Something went wrong communicating with the quiz server. Please try again.', 'Close', {
        duration: 6000
      });
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
