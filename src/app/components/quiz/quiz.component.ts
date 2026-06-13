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
import { doc, getDoc, setDoc, collection, addDoc, Firestore } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { AnalyticsService } from '../../services/analytics.service';
import { FirestoreService } from '../../services/firestore.service';
import { GeminiService } from '../../services/gemini.service';
import { promptQuestionsGenerator_Categories as promptGenerator } from '../../prompts/history-prompts';
import { getScoreDescription } from '../../utils/quiz.utils';
import { TIMEZONE } from '../../config/constants';
import { potentialCategories, TriviaCategory } from '@app/prompts/categories';
import { Question, QuizResults } from '../../models/quiz.models';


const QUIZ_CONSTANTS = {
  QUESTIONS_COUNT: 5,
  MAX_ANSWER_LENGTH: 35,
  MAX_RETRIES: 3,
  DEFAULT_RETRY_DELAY: 5000,
  MIN_SCORE: 0,
  MAX_SCORE: 100,
  PERFECT_SCORE: 100,
  CATEGORY_START_DATE: '2025-01-01T00:00:00',
  TIMEZONE,
  GEMINI_MODEL: 'gemini-2.5-flash',
  FOCUS_DELAY: 100,
  INPUT_FOCUS_DELAY: 100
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
  @ViewChildren('answerInput') answerInputs!: QueryList<ElementRef>;
  questions: Question[] = [];

  currentQuestionIndex = 0;
  totalScore = 0;

  isOnline = navigator.onLine;
  hasPlayedToday = false;
  isLoading = true;
  loadError: string | null = null;
  private db: Firestore;
  results: QuizResults | null = null;
  private readonly geminiModel = QUIZ_CONSTANTS.GEMINI_MODEL;
  private onlineHandler?: () => void;
  private offlineHandler?: () => void;

  today = DateTime.now().setZone(QUIZ_CONSTANTS.TIMEZONE).toISODate() ?? '';
  todaysCategory: TriviaCategory | null = null;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private shareService: ShareService,
    private analyticsService: AnalyticsService,
    private firestoreService: FirestoreService,
    private geminiService: GeminiService
  ) {
    // Initialize Firebase through FirestoreService
    this.db = this.firestoreService.getFirestore();

    // Set up online/offline handlers with proper cleanup
    this.onlineHandler = () => this.isOnline = true;
    this.offlineHandler = () => this.isOnline = false;
    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.offlineHandler);
  }

  ngOnDestroy(): void {
    // Clean up event listeners
    if (this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
    }
    if (this.offlineHandler) {
      window.removeEventListener('offline', this.offlineHandler);
    }
  }

  async ngOnInit(): Promise<void> {
    await this.initializeQuiz();
  }

  async retryLoad(): Promise<void> {
    await this.initializeQuiz();
  }

  private async initializeQuiz(): Promise<void> {
    this.isLoading = true;
    this.loadError = null;

    try {
      if (!this.isOnline) {
        this.showOfflineMessage();
        return;
      }

      const hasPlayed = localStorage.getItem(`played_${this.today}`);
      const savedResults = localStorage.getItem(`results_${this.today}`);

      if (hasPlayed && savedResults) {
        const parsedResults = JSON.parse(savedResults) as QuizResults;

        if (parsedResults) {
          this.todaysCategory = await this.firestoreService.getCategoryFromFirebase(this.today);
          this.results = parsedResults;
          this.questions = parsedResults.questions;
          this.totalScore = parsedResults.totalScore;

          const lastAnsweredIndex = this.questions.findIndex(q => !q.user_answer);
          this.currentQuestionIndex = lastAnsweredIndex === -1 ? this.questions.length : lastAnsweredIndex;
          this.hasPlayedToday = this.currentQuestionIndex === this.questions.length;
        }
      } else {
        await this.loadQuestions();

        if (this.questions.length === 0) {
          this.loadError = 'Unable to load today\'s quiz. The backend may be unavailable — please try again later.';
          return;
        }

        this.analyticsService.trackQuizStart(this.today);
      }
    } catch (error) {
      this.loadError = this.getLoadErrorMessage(error);
      console.error('Error initializing quiz:', error);
      void this.logErrorToFirebase(error, 'initializeQuiz', { today: this.today });
      this.snackBar.open('Error initializing quiz. Please try again.', 'Close', { duration: 5000 });
    } finally {
      this.isLoading = false;
    }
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

  ngAfterViewInit(): void {
    setTimeout(() => {
      const focusTarget = document.getElementById(
        `focus-target_${this.currentQuestionIndex + 1}`);
      if (focusTarget instanceof HTMLElement) {
        focusTarget.focus();
      }
    }, QUIZ_CONSTANTS.FOCUS_DELAY);
  }

  private withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
      )
    ]);
  }

  private async loadQuestions(): Promise<void> {
    try {
      const docRef = doc(this.db, 'daily_data', this.today);
      const docSnapshot = await this.withTimeout(getDoc(docRef), 10000, 'loadQuestions');

      if (docSnapshot.exists()) {
        const data = docSnapshot.data() as QuizResults;
        this.questions = data.questions;
        this.todaysCategory = data.todaysCategory ?? null;

        const savedResults = localStorage.getItem(`results_${this.today}`);
        if (savedResults) {
          const savedData = JSON.parse(savedResults) as QuizResults;
          this.questions = this.questions.map(q => {
            const savedQuestion = savedData.questions.find((sq: Question) => sq.id === q.id);
            if (savedQuestion) {
              return {
                ...q,
                user_answer: savedQuestion.user_answer,
                score: savedQuestion.score,
                explanation: savedQuestion.explanation
              };
            }
            return q;
          });
          this.totalScore = savedData.totalScore;

          const lastAnsweredIndex = this.questions.findIndex(q => !q.user_answer);
          this.currentQuestionIndex = lastAnsweredIndex === -1 ? this.questions.length : lastAnsweredIndex;
        }
      } else {
        await this.generateQuestions();
      }
    } catch (error) {
      void this.logErrorToFirebase(error, 'loadQuestions', { today: this.today });
      throw error;
    }
  }

  private async logErrorToFirebase(error: unknown, context: string, additionalInfo: Record<string, unknown> = {}): Promise<void> {
    try {
      // Helper function to remove undefined values (Firebase doesn't allow undefined)
      const removeUndefined = (obj: unknown): unknown => {
        if (obj === null || obj === undefined) {
          return null;
        }
        if (Array.isArray(obj)) {
          return obj.map(removeUndefined);
        }
        if (typeof obj === 'object') {
          const cleaned: Record<string, unknown> = {};
          for (const key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key) && (obj as Record<string, unknown>)[key] !== undefined) {
              cleaned[key] = removeUndefined((obj as Record<string, unknown>)[key]);
            }
          }
          return cleaned;
        }
        return obj;
      };

      const cleanedAdditionalInfo = removeUndefined(additionalInfo) as Record<string, unknown>;
      const errorLog = {
        timestamp: new Date().toISOString(),
        context,
        error: error instanceof Error ? {
          message: error.message,
          stack: error.stack,
          name: error.name
        } : String(error),
        environment: environment.production ? 'production' : 'development',
        userAgent: navigator.userAgent,
        ...cleanedAdditionalInfo
      };

      // Remove undefined values from the final log object
      const cleanedLog = removeUndefined(errorLog) as Record<string, unknown>;

      // Add to error_logs collection
      await addDoc(collection(this.db, 'error_logs'), cleanedLog);
    } catch (logError) {
      // If logging fails, at least log to console
      console.error('Failed to log error to Firebase:', logError);
    }
  }

  /**
   * Checks if an error is a quota exceeded error
   */
  private isQuotaError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const errorObj = error as Record<string, unknown>;
    const errorObjError = errorObj['error'] as Record<string, unknown> | undefined;
    const errorObjResponse = errorObj['response'] as Record<string, unknown> | undefined;
    const responseError = errorObjResponse?.['error'] as Record<string, unknown> | undefined;

    const errorMessage = (
      (errorObj['message'] as string) ||
      (errorObjError?.['message'] as string) ||
      (errorObj['statusText'] as string) ||
      (responseError?.['message'] as string) ||
      String(error) ||
      ''
    ).toLowerCase();

    // Check status codes
    const statusCode = errorObj['status'] || errorObj['code'] || errorObjResponse?.['status'];

    return errorMessage.includes('quota') ||
      errorMessage.includes('quota exceeded') ||
      errorMessage.includes('resource_exhausted') ||
      errorMessage.includes('rate limit') ||
      statusCode === 429 ||
      statusCode === 'RESOURCE_EXHAUSTED';
  }

  /**
   * Extracts retry delay from error message (in milliseconds)
   */
  private extractRetryDelay(error: unknown): number {
    if (!error || typeof error !== 'object') {
      return QUIZ_CONSTANTS.DEFAULT_RETRY_DELAY;
    }

    const errorObj = error as Record<string, unknown>;
    const errorObjError = errorObj['error'] as Record<string, unknown> | undefined;
    const errorObjResponse = errorObj['response'] as Record<string, unknown> | undefined;
    const responseError = errorObjResponse?.['error'] as Record<string, unknown> | undefined;

    const errorMessage = (
      (errorObj['message'] as string) ||
      (errorObjError?.['message'] as string) ||
      (responseError?.['message'] as string) ||
      String(error) ||
      ''
    );

    // Try to extract retry delay from error message
    const match = errorMessage.match(/Please retry in ([\d.]+)s/i) ||
      errorMessage.match(/retry.*?(\d+\.?\d*)\s*second/i);

    if (match && match[1]) {
      return Math.ceil(parseFloat(match[1])) * 1000; // Convert to milliseconds
    }

    // Check for retry-after header
    const responseHeaders = errorObjResponse?.['headers'] as Record<string, string> | undefined;
    const directHeaders = errorObj['headers'] as Record<string, string> | undefined;
    const headers = responseHeaders || directHeaders;
    const retryAfter = headers?.['retry-after'];
    if (retryAfter) {
      return parseInt(retryAfter, 10) * 1000;
    }

    return QUIZ_CONSTANTS.DEFAULT_RETRY_DELAY;
  }

  /**
   * Retries an API call with exponential backoff for quota errors
   */
  private async retryWithBackoff<T>(
    apiCall: () => Promise<T>,
    maxRetries: number = QUIZ_CONSTANTS.MAX_RETRIES,
    context: string = 'api_call'
  ): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await apiCall();
      } catch (error: unknown) {
        lastError = error;

        // If it's a quota error, wait and retry
        if (this.isQuotaError(error) && attempt < maxRetries) {
          const delay = this.extractRetryDelay(error);
          const waitTime = delay + (attempt * 1000); // Add extra second per attempt

          console.warn(`Quota error on attempt ${attempt + 1}/${maxRetries + 1} (${context}). Retrying in ${waitTime}ms...`);

          // Show user-friendly message
          this.snackBar.open(
            `API quota limit reached. Retrying in ${Math.ceil(waitTime / 1000)} seconds...`,
            'Close',
            { duration: Math.min(waitTime, 10000) }
          );

          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        // For non-quota errors or final attempt, throw immediately
        throw error;
      }
    }

    throw lastError;
  }


  private async generateQuestions(): Promise<void> {
    try {
      const randomSeed = Math.floor(Math.random() * 1000000);
      const allCategories = potentialCategories;

      const startDate = new Date(QUIZ_CONSTANTS.CATEGORY_START_DATE);
      const currentDate = new Date();

      // Set both dates to midnight to ensure an accurate day count
      const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      const end = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());

      // Calculate the time difference in milliseconds
      const timeDifference = end.getTime() - start.getTime();
      const daysSinceStart = Math.floor(timeDifference / (1000 * 60 * 60 * 24));
      const categoryIndex = daysSinceStart % allCategories.length;
      this.todaysCategory = allCategories[categoryIndex];

      const questionGenerationAiPrompt = await promptGenerator(
        randomSeed,
        this.todaysCategory
      );

      try {
        // Call Firebase Function instead of direct API
        const responseText = await this.retryWithBackoff(async () => {
          return await this.geminiService.generateQuestions(
            questionGenerationAiPrompt,
            this.geminiModel,
            1.0
          );
        }, QUIZ_CONSTANTS.MAX_RETRIES, 'generateQuestions');

        if (!responseText || responseText.trim().length === 0) {
          throw new Error('Empty response from Gemini API');
        }

        const cleaned = responseText.replace(/```json|```/g, '').trim();

        let data: { questions?: Question[] };
        try {
          data = JSON.parse(cleaned) as { questions?: Question[] };
        } catch (parseError) {
          console.error('Failed to parse Gemini response:', cleaned);
          throw new Error(`Invalid JSON response from Gemini API: ${parseError}`);
        }

        if (!data.questions || !Array.isArray(data.questions)) {
          throw new Error('Invalid response format: missing questions array');
        }

        this.questions = data.questions;

        await setDoc(doc(this.db, 'daily_data', this.today), {
          date: this.today,
          questions: this.questions,
          todaysCategory: this.todaysCategory
        });
      } catch (geminiError: unknown) {
        await this.handleGeminiError(geminiError, 'generateQuestions_gemini', {
          prompt: questionGenerationAiPrompt,
          randomSeed
        });
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error: unknown) {
      console.error('Error in generateQuestions:', error);
      await this.logErrorToFirebase(error, 'generateQuestions', {
        today: this.today,
        errorDetails: {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        }
      }).catch(logError => {
        console.error('Failed to log error to Firebase:', logError);
      });

      // Only show snackbar if not already shown by inner catch
      if (!this.isQuotaError(error)) {
        this.snackBar.open('Error generating questions. Please try again.', 'Close', { duration: 5000 });
      }
    }
  }

  private async handleGeminiError(error: unknown, context: string, additionalInfo: Record<string, unknown> = {}): Promise<void> {
    // Log the full error for debugging
    console.error(`Gemini API error in ${context}:`, error);

    const errorObj = error as Record<string, unknown>;
    const errorMessage = (errorObj['message'] as string) || String(error);

    // Special handling for Gemini AI errors
    const errorObjResponse = errorObj['response'] as Record<string, unknown> | undefined;
    await this.logErrorToFirebase(error, context, {
      ...additionalInfo,
      errorDetails: {
        message: errorMessage,
        status: errorObj['status'],
        code: errorObj['code'],
        response: errorObjResponse?.['error']
      }
    }).catch(logError => {
      console.error('Failed to log error to Firebase:', logError);
    });

    // Show user-friendly error message
    if (this.isQuotaError(error)) {
      this.snackBar.open(
        'API quota limit reached. Please check your Google Cloud Console billing settings or try again later.',
        'Close',
        { duration: 10000 }
      );
    } else if (errorMessage.includes('blocked') || errorMessage.includes('blocked-keys')) {
      this.snackBar.open(
        'Gemini API key was blocked by Google. Create a new key and update the GEMINI_API_KEY Firebase Functions secret.',
        'Close',
        { duration: 12000 }
      );
    } else if (errorMessage.includes('not found') || errorMessage.includes('404')) {
      // Model not found error
      this.snackBar.open(
        `Model '${this.geminiModel}' not found. Check API key permissions or try a different model. See console for details.`,
        'Close',
        { duration: 12000 }
      );
      console.error(`Model '${this.geminiModel}' is not available. Possible solutions:`);
      console.error('1. Check API key has access to Generative Language API');
      console.error('2. Verify model name is correct (try: gemini-1.5-pro, gemini-1.5-flash-001, gemini-pro)');
      console.error('3. Check Google Cloud Console → APIs & Services → Enabled APIs');
      console.error('4. Visit: https://ai.google.dev/gemini-api/docs/models for available models');
    } else {
      // Show generic error for other API errors
      this.snackBar.open(
        `Error: ${errorMessage.substring(0, 100)}`,
        'Close',
        { duration: 8000 }
      );
    }
  }

  hasValidAnswer(answer: string | undefined): boolean {
    return (answer ?? '').trim().length > 0;
  }

  areAllQuestionsAnswered(questions: Question[]): boolean {
    return questions.every(q => this.hasValidAnswer(q.user_answer));
  }

  async submitAnswer(index: number): Promise<void> {
    if (!this.hasValidAnswer(this.questions[index]?.user_answer)) {
      this.snackBar.open('Please enter an answer before submitting.', 'Close', { duration: 3000 });
      return;
    }

    const startTime = performance.now();

    try {
      // PROMPT ANSWER GRADING with retry logic - using Firebase Function
      const responseText = await this.retryWithBackoff(async () => {
        return await this.geminiService.gradeAnswer(
          this.questions[index].question,
          this.questions[index].correct_answer,
          this.questions[index].user_answer || ''
        );
      }, QUIZ_CONSTANTS.MAX_RETRIES, 'submitAnswer');

      if (!responseText || responseText.trim().length === 0) {
        throw new Error('Empty response from Gemini API when grading answer');
      }

      const scoreMatch = responseText.match(/Score:\s*(\d+)/i);
      const explanationMatch = responseText.match(/Explanation:\s*([\s\S]*?)(?=\n\n|$)/i);

      const score = scoreMatch ? parseInt(scoreMatch[1], 10) : 0;
      const explanation = explanationMatch ? explanationMatch[1].trim() : '';

      // Validate score is within expected range
      const validatedScore = Math.max(QUIZ_CONSTANTS.MIN_SCORE, Math.min(QUIZ_CONSTANTS.MAX_SCORE, score));
      if (score !== validatedScore) {
        console.warn(`Score ${score} was clamped to valid range: ${validatedScore}`);
      }

      this.questions[index].score = validatedScore;
      this.questions[index].explanation = this.highlightCorrectAnswer(
        explanation,
        this.questions[index].correct_answer
      );
      this.totalScore += validatedScore;

      if (index < this.questions.length - 1) {
        this.currentQuestionIndex++;
        setTimeout(() => {
          const inputs = this.answerInputs.toArray();
          if (inputs.length > 0) {
            inputs[inputs.length - 1].nativeElement.focus();
          }
        }, QUIZ_CONSTANTS.INPUT_FOCUS_DELAY);
      } else if (this.areAllQuestionsAnswered(this.questions)) {
        this.currentQuestionIndex++;
      }
      this.saveResults();

      const endTime = performance.now();
      const timeSpent = Math.round(endTime - startTime);

      this.analyticsService.trackQuestionAnswer(
        this.today,
        this.questions[index].id.toString(),
        this.questions[index].score === QUIZ_CONSTANTS.PERFECT_SCORE,
        timeSpent
      );

      if (this.areAllQuestionsAnswered(this.questions)) {
        this.analyticsService.trackQuizComplete(
          this.today,
          this.totalScore,
          this.questions.length
        );
      }
    } catch (error: unknown) {
      // Check if it's a Gemini-specific error that needs special handling
      const errorObj = error as Record<string, unknown>;
      const isGeminiError = errorObj['message'] || errorObj['status'] || errorObj['code'];

      if (isGeminiError) {
        await this.handleGeminiError(error, 'submitAnswer_gemini', {
          questionIndex: index,
          question: this.questions[index]?.question,
          userAnswer: this.questions[index]?.user_answer
        });
      } else {
        console.error('Error in submitAnswer:', error);
        await this.logErrorToFirebase(error, 'submitAnswer', {
          questionIndex: index,
          question: this.questions[index]?.question,
          userAnswer: this.questions[index]?.user_answer,
          errorDetails: {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined
          }
        }).catch(logError => {
          console.error('Failed to log error to Firebase:', logError);
        });
      }

      // Only show snackbar if not already shown by handleGeminiError
      if (!this.isQuotaError(error) && !isGeminiError) {
        this.snackBar.open('Error grading answer. Please try again.', 'Close', { duration: 5000 });
      }
    }
  }

  private saveResults(): void {
    localStorage.setItem(`played_${this.today}`, 'true');
    localStorage.setItem(`results_${this.today}`, JSON.stringify({
      date: this.today,
      questions: this.questions,
      totalScore: this.totalScore
    }));
  }

  getScoreDescription(): string {
    if (this.questions.length === 0) return '';
    const results = {
      date: this.today,
      questions: this.questions,
      totalScore: this.totalScore
    };
    return getScoreDescription(results);
  }

  viewResults(): void {
    this.analyticsService.trackFeatureInteraction('results', 'view');
    this.router.navigate(['/results']);
  }

  shareResults(): void {
    this.analyticsService.trackFeatureInteraction('share', 'click');
    const today = DateTime.now().setZone(QUIZ_CONSTANTS.TIMEZONE).toISODate() ?? '';
    const savedResults = localStorage.getItem(`results_${today}`);
    if (savedResults) {
      this.results = JSON.parse(savedResults) as QuizResults;
    }
    this.shareService.shareResults(this.results, this.todaysCategory);
  }

  private showOfflineMessage(): void {
    this.snackBar.open('You are offline. Please check your internet connection.', 'Close', {
      duration: 5000
    });
  }

  /**
   * Highlights the correct answer in the explanation text
   */
  highlightCorrectAnswer(explanation: string, correctAnswer: string): string {
    if (!explanation || !correctAnswer) {
      return explanation;
    }

    // Create a case-insensitive regex to find the correct answer
    // Use word boundaries to avoid partial matches
    const escapedAnswer = correctAnswer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b(${escapedAnswer})\\b`, 'gi');

    // Wrap matches in a <mark> tag for highlighting
    return explanation.replace(regex, '<mark class="correct-answer-highlight">$1</mark>');
  }
} 