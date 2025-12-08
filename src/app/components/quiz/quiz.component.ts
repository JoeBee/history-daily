import { Component, OnInit, ViewChild, ElementRef, QueryList, ViewChildren, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc as getFirestoreDoc, setDoc, deleteDoc, collection, getDocs, addDoc, query, where, writeBatch, DocumentSnapshot, DocumentData } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { AnalyticsService } from '../../services/analytics.service';
import { FirestoreService } from '../../services/firestore.service';
import { GeminiService } from '../../services/gemini.service';
// import { promptQuestionsGenerator_ThisDayInHistory as promptGeneratorHistory, promptAnswer as promptAnswerHistory, promptQuestionsGenerator_Categories as promptGeneratorCategories } from '../../prompts/history-prompts';
import { promptQuestionsGenerator_Categories as promptGeneratorHistory, promptAnswer as promptAnswerHistory, promptQuestionsGenerator_Categories as promptGeneratorCategories } from '../../prompts/history-prompts';
import { potentialCategories, TriviaCategory } from '@app/prompts/categories';
// import { promptGenerator as promptGeneratorCitizenship, promptAnswer as promptAnswerCitizenship } from '../../prompts/citizenship-prompts';




interface Question {
  id: number;
  question: string;
  correct_answer: string;
  user_answer?: string;
  score?: number;
  explanation?: string;
}

interface QuizResults {
  date: string;
  questions: Question[];
  totalScore: number;
  todaysCategory: TriviaCategory;
}


@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatInputModule,
    MatButtonModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatIconModule
  ],
  templateUrl: './quiz.component.html',
  styleUrls: ['./quiz.component.scss']
})
export class QuizComponent implements OnInit, AfterViewInit {
  @ViewChildren('answerInput') answerInputs!: QueryList<ElementRef>;
  questions: Question[] = [];

  currentQuestionIndexHistory = 0;
  totalScore = 0;

  isOnline = navigator.onLine;
  hasPlayedTodayHistory = false;
  quickPausing = true;
  private db: any;
  results: QuizResults | null = null;
  // Model name - try these in order if one doesn't work:
  // 1. gemini-1.5-pro (most likely to work)
  // 2. gemini-1.5-flash-001 (with version suffix)
  // 3. gemini-pro (older but widely supported)
  // If none work, check API key permissions in Google Cloud Console
  private readonly geminiModel = 'gemini-1.5-pro';

  today = DateTime.now().setZone('America/New_York').toISODate() ?? '';
  todaysCategory: TriviaCategory | null = null;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private shareService: ShareService,
    private analyticsService: AnalyticsService,
    private firestoreService: FirestoreService,
    private geminiService: GeminiService
  ) {
    // Initialize Firebase
    const app = initializeApp(environment.firebase);
    this.db = getFirestore(app);

    // Check online status
    window.addEventListener('online', () => this.isOnline = true);
    window.addEventListener('offline', () => this.isOnline = false);

  }

  async ngOnInit() {
    try {
      if (!this.isOnline) {
        this.showOfflineMessage();
        return;
      }

      const hasPlayedHistory = localStorage.getItem(`played_${this.today}`);
      const savedResultsHistory = localStorage.getItem(`results_${this.today}`);

      if (hasPlayedHistory && savedResultsHistory) {
        const parsedResultsHistory = JSON.parse(savedResultsHistory) as QuizResults;

        if (parsedResultsHistory) {
          this.todaysCategory = await this.firestoreService.getCategoryFromFirebase(this.today);
          this.results = parsedResultsHistory;
          this.questions = parsedResultsHistory.questions;
          this.totalScore = parsedResultsHistory.totalScore;

          const lastAnsweredIndexHistory = this.questions.findIndex(q => !q.user_answer);
          this.currentQuestionIndexHistory = lastAnsweredIndexHistory === -1 ? this.questions.length : lastAnsweredIndexHistory;
          this.hasPlayedTodayHistory = this.currentQuestionIndexHistory === this.questions.length;
        }
      } else {
        await this.loadQuestions();
        this.analyticsService.trackQuizStart(this.today);
      }

      this.quickPausing = false;
    } catch (error) {
      await this.logErrorToFirebase(error, 'ngOnInit', { today: this.today });
      this.snackBar.open('Error initializing quiz. Please refresh the page.', 'Close', { duration: 5000 });
    }
  }

  ngAfterViewInit() {
    setTimeout(() => {
      const focusTarget = document.getElementById(
        'focus-target_' + (this.currentQuestionIndexHistory + 1));
      if (focusTarget instanceof HTMLElement) {
        focusTarget.focus();
      }
    }, 0);
  }

  private async loadQuestions() {
    try {
      const docRef = doc(this.db, 'daily_data', this.today);
      const docFromFirestore = await getFirestoreDoc(docRef);

      console.log('docFromFirestore:', docFromFirestore.data());

      if (docFromFirestore.exists()) {
        console.log('Document exists:', docFromFirestore.data());
        const data = docFromFirestore.data() as QuizResults;
        this.questions = data.questions;
        this.todaysCategory = data.todaysCategory;

        const savedResults = localStorage.getItem(`results_${this.today}`);
        if (savedResults) {
          const savedData = JSON.parse(savedResults);
          this.questions = this.questions.map(q => {
            const savedQuestion = savedData.questions.find((sq: Question) => sq.id === q.id);
            if (savedQuestion) {
              return { ...q, user_answer: savedQuestion.user_answer, score: savedQuestion.score, explanation: savedQuestion.explanation };
            }
            return q;
          });
          this.totalScore = savedData.totalScore;

          const lastAnsweredIndex = this.questions.findIndex(q => !q.user_answer);
          this.currentQuestionIndexHistory = lastAnsweredIndex === -1 ? this.questions.length : lastAnsweredIndex;
        }
      } else {
        // // Need to call firebase to get category
        // const data = docFromFirestore.data() as QuizResults;
        // this.todaysCategory = data.todaysCategory;
        await this.generateQuestionsHistory();
      }
    } catch (error) {
      await this.logErrorToFirebase(error, 'loadQuestions', { today: this.today });
      throw error; // Re-throw to be caught by ngOnInit
    }
  }
  /*
    private async getAllPreviousQuestionsHistory(): Promise<string[]> {
      const questionsSet = new Set<string>();
      const querySnapshot = await getDocs(collection(this.db, 'daily_data'));
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data['questions'] && Array.isArray(data['questions'])) {
          data['questions'].forEach((q: any) => {
            if (q.question) questionsSet.add(q.question);
          });
        }
      });
  
  
      // *** Set number of questions back here ***
      // Convert Set to Array and get the last 100 questions (20 days of questions)
      // Set number of days/questions back here 
      // 100 questions is 20 days
      // 250 questions is 50 days
      const allQuestions = Array.from(questionsSet);
      const previousQuestions = allQuestions.slice(-500);
  
      return previousQuestions;
    }
    */

  private async logErrorToFirebase(error: any, context: string, additionalInfo: any = {}) {
    try {
      // Helper function to remove undefined values (Firebase doesn't allow undefined)
      const removeUndefined = (obj: any): any => {
        if (obj === null || obj === undefined) {
          return null;
        }
        if (Array.isArray(obj)) {
          return obj.map(removeUndefined);
        }
        if (typeof obj === 'object') {
          const cleaned: any = {};
          for (const key in obj) {
            if (obj[key] !== undefined) {
              cleaned[key] = removeUndefined(obj[key]);
            }
          }
          return cleaned;
        }
        return obj;
      };

      const errorLog = {
        timestamp: new Date().toISOString(),
        context,
        error: error instanceof Error ? {
          message: error.message,
          stack: error.stack,
          name: error.name
        } : error,
        environment: environment.production ? 'production' : 'development',
        userAgent: navigator.userAgent,
        ...removeUndefined(additionalInfo)
      };

      // Remove undefined values from the final log object
      const cleanedLog = removeUndefined(errorLog);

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
  private isQuotaError(error: any): boolean {
    // Check various error message locations
    const errorMessage = (
      error?.message || 
      error?.error?.message ||
      error?.statusText ||
      error?.response?.error?.message ||
      error?.toString() || 
      ''
    ).toLowerCase();
    
    // Check status codes
    const statusCode = error?.status || error?.code || error?.response?.status;
    
    return errorMessage.includes('quota') || 
           errorMessage.includes('quota exceeded') ||
           errorMessage.includes('resource_exhausted') ||
           errorMessage.includes('rate limit') ||
           statusCode === 429 ||
           statusCode === 'RESOURCE_EXHAUSTED';
  }

  /**
   * Extracts retry delay from error message (in seconds)
   */
  private extractRetryDelay(error: any): number {
    // Check various error message locations
    const errorMessage = (
      error?.message || 
      error?.error?.message ||
      error?.response?.error?.message ||
      error?.toString() || 
      ''
    );
    
    // Try to extract retry delay from error message
    const match = errorMessage.match(/Please retry in ([\d.]+)s/i) || 
                  errorMessage.match(/retry.*?(\d+\.?\d*)\s*second/i);
    
    if (match) {
      return Math.ceil(parseFloat(match[1])) * 1000; // Convert to milliseconds
    }
    
    // Check for retry-after header
    const retryAfter = error?.response?.headers?.['retry-after'] || 
                       error?.headers?.['retry-after'];
    if (retryAfter) {
      return parseInt(retryAfter) * 1000;
    }
    
    return 5000; // Default 5 seconds
  }

  /**
   * Retries an API call with exponential backoff for quota errors
   */
  private async retryWithBackoff<T>(
    apiCall: () => Promise<T>,
    maxRetries: number = 3,
    context: string = 'api_call'
  ): Promise<T> {
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await apiCall();
      } catch (error: any) {
        lastError = error;
        
        // If it's a quota error, wait and retry
        if (this.isQuotaError(error) && attempt < maxRetries) {
          const delay = this.extractRetryDelay(error);
          const waitTime = delay + (attempt * 1000); // Add extra second per attempt
          
          console.warn(`Quota error on attempt ${attempt + 1}/${maxRetries + 1}. Retrying in ${waitTime}ms...`);
          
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


  // DAILY QUESTIONS PROMPT
  private async generateQuestionsHistory() {
    try {

      /* --- Removed for 'categories'
      const previousQuestions = await this.getAllPreviousQuestionsHistory();
      const previousQuestionsText = previousQuestions.length > 0
        ? previousQuestions.map(q => `- ${q}`).join('\n')
        : 'None';
      */
      // console.log('*** previousQuestions - 20 DAYS', previousQuestions);

      // 'randomSeed' not used as of 7-6-2025
      const randomSeed = Math.floor(Math.random() * 1000000);

      // Days since 1-1-25 to determine category
      const allCategories = potentialCategories;

      const startDate: Date = new Date('2025-01-01T00:00:00');
      const currentDate: Date = new Date();

      // Set both dates to midnight to ensure an accurate day count
      const start: Date = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      const end: Date = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());

      // Calculate the time difference in milliseconds
      const timeDifference: number = end.getTime() - start.getTime();
      const daysSinceStart: number = Math.floor(timeDifference / (1000 * 60 * 60 * 24));
      const categoryIndex = daysSinceStart % allCategories.length;
      this.todaysCategory = allCategories[categoryIndex];

      console.log('* todaysCategory:', categoryIndex, this.todaysCategory);

      const questionGenerationAiPrompt =

        // --- Removed for 'categories'
        // await promptGeneratorHistory(
        //   previousQuestionsText,
        //   randomSeed);

        // --


        await promptGeneratorHistory(
          randomSeed,
          this.todaysCategory);

      console.log('category:', this.todaysCategory);

      try {
        // Call Firebase Function instead of direct API
        const responseText = await this.retryWithBackoff(async () => {
          return await this.geminiService.generateQuestions(
            questionGenerationAiPrompt,
            this.geminiModel,
            1.0
          );
        }, 3, 'generateQuestions');
        
        if (!responseText || responseText.trim().length === 0) {
          throw new Error('Empty response from Gemini API');
        }
        
        const cleaned = responseText.replace(/```json|```/g, '').trim();
        
        let data;
        try {
          data = JSON.parse(cleaned);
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
      } catch (geminiError: any) {
        // Log the full error for debugging
        console.error('Gemini API error in generateQuestions:', geminiError);
        
        // Special handling for Gemini AI errors
        await this.logErrorToFirebase(geminiError,
          'generateQuestions_gemini',
          {
            prompt: questionGenerationAiPrompt,
            randomSeed,
            previousQuestionsCount: 0,
            errorDetails: {
              message: geminiError?.message,
              status: geminiError?.status,
              code: geminiError?.code,
              response: geminiError?.response?.error
            }
          }).catch(logError => {
            console.error('Failed to log error to Firebase:', logError);
          });
        
        // Show user-friendly error message
        if (this.isQuotaError(geminiError)) {
          this.snackBar.open(
            'API quota limit reached. Please check your Google Cloud Console billing settings or try again later.',
            'Close',
            { duration: 10000 }
          );
        } else if (geminiError?.message?.includes('not found') || geminiError?.message?.includes('404')) {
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
          const errorMsg = geminiError?.message || 'Unknown error occurred';
          this.snackBar.open(
            `Error generating questions: ${errorMsg.substring(0, 100)}`,
            'Close',
            { duration: 8000 }
          );
        }
        
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error: any) {
      console.error('Error in generateQuestions:', error);
      await this.logErrorToFirebase(error, 'generateQuestions', { 
        today: this.today,
        errorDetails: {
          message: error?.message,
          stack: error?.stack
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

  areAllQuestionsAnswered(questions: Question[]): boolean {
    return questions.every(q =>
      q.user_answer !== undefined && q.user_answer.trim() !== '');
  }

  async submitAnswerHistory(index: number) {
    if (!this.questions[index].user_answer) return;
    
    const startTime = performance.now();

    try {

      const answerAiPrompt = promptAnswerHistory(this.questions[index]);

      try {

        // PROMPT ANSWER GRADING with retry logic - using Firebase Function
        const responseText = await this.retryWithBackoff(async () => {
          return await this.geminiService.gradeAnswer(
            this.questions[index].question,
            this.questions[index].correct_answer,
            this.questions[index].user_answer || ''
          );
        }, 3, 'submitAnswer');
        
        if (!responseText || responseText.trim().length === 0) {
          throw new Error('Empty response from Gemini API when grading answer');
        }
        
        const scoreMatch = responseText.match(/Score:\s*(\d+)/i);
        const explanationMatch = responseText.match(/Explanation:\s*([\s\S]*?)(?=\n\n|$)/i);

        const score = scoreMatch ? parseInt(scoreMatch[1], 10) : 0;
        const explanation = explanationMatch ? explanationMatch[1].trim() : '';
        
        // Validate score is within expected range
        if (score < 0 || score > 100) {
          console.warn(`Unexpected score value: ${score}, defaulting to 0`);
        }

        this.questions[index].score = score;
        this.questions[index].explanation = explanation;
        this.totalScore += score;

        if (index < this.questions.length - 1) {
          this.currentQuestionIndexHistory++;
          setTimeout(() => {
            const inputs = this.answerInputs.toArray();
            inputs[inputs.length - 1].nativeElement.focus();
          }, 100);
        } else {
          if (this.areAllQuestionsAnswered(this.questions)) {
            this.currentQuestionIndexHistory++;
            this.saveResults();
          }
        }
        this.saveResults();

        const endTime = performance.now();
        const timeSpent = Math.round(endTime - startTime);

        this.analyticsService.trackQuestionAnswer(
          this.today,
          this.questions[index].id.toString(),
          this.questions[index].score === 1,
          timeSpent
        );

        if (this.areAllQuestionsAnswered(this.questions)) {
          this.analyticsService.trackQuizComplete(
            this.today,
            this.totalScore,
            this.questions.length
          );
        }
      } catch (geminiError: any) {
        // Log the full error for debugging
        console.error('Gemini API error in submitAnswer:', geminiError);
        
        // Special handling for Gemini AI errors
        await this.logErrorToFirebase(geminiError, 'submitAnswerHistory_gemini', {
          questionIndex: index,
          question: this.questions[index].question,
          userAnswer: this.questions[index].user_answer,
          prompt: answerAiPrompt,
          errorDetails: {
            message: geminiError?.message,
            status: geminiError?.status,
            code: geminiError?.code,
            response: geminiError?.response?.error
          }
        }).catch(logError => {
          console.error('Failed to log error to Firebase:', logError);
        });
        
        // Show user-friendly error message
        if (this.isQuotaError(geminiError)) {
          this.snackBar.open(
            'API quota limit reached. Please check your Google Cloud Console billing settings or try again later.',
            'Close',
            { duration: 10000 }
          );
        } else if (geminiError?.message?.includes('not found') || geminiError?.message?.includes('404')) {
          // Model not found error
          this.snackBar.open(
            `Model '${this.geminiModel}' not found. Check API key permissions or try a different model.`,
            'Close',
            { duration: 12000 }
          );
          console.error(`Model '${this.geminiModel}' is not available for answer grading.`);
        } else {
          // Show generic error for other API errors
          const errorMsg = geminiError?.message || 'Unknown error occurred';
          this.snackBar.open(
            `Error grading answer: ${errorMsg.substring(0, 100)}`,
            'Close',
            { duration: 8000 }
          );
        }
        
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error: any) {
      console.error('Error in submitAnswerHistory:', error);
      await this.logErrorToFirebase(error, 'submitAnswerHistory', {
        questionIndex: index,
        question: this.questions[index].question,
        userAnswer: this.questions[index].user_answer,
        errorDetails: {
          message: error?.message,
          stack: error?.stack
        }
      }).catch(logError => {
        console.error('Failed to log error to Firebase:', logError);
      });
      
      // Only show snackbar if not already shown by inner catch
      if (!this.isQuotaError(error)) {
        this.snackBar.open('Error grading answer. Please try again.', 'Close', { duration: 5000 });
      }
    }
  }

  private saveResults() {
    localStorage.setItem(`played_${this.today}`, 'true');
    localStorage.setItem(`results_${this.today}`, JSON.stringify({
      date: this.today,
      questions: this.questions,
      totalScore: this.totalScore
    }));
  }

  getScoreDescription(): string {
    const score = this.totalScore / this.questions.length;
    if (score >= 90) return "Outstanding! You're a true historian of the ages!";
    if (score >= 75) return "Excellent! Your command of the past rivals the great scholars!";
    if (score >= 60) return "Well done! You've got a solid grasp of history's key events!";
    if (score >= 40) return "Not bad! You're on your way to becoming a time-traveling expert!";
    return "Keep digging! Every historian starts with curiosity!";
  }

  viewResults() {
    this.analyticsService.trackFeatureInteraction('results', 'view');
    this.router.navigate(['/results']);
  }

  shareResults() {
    this.analyticsService.trackFeatureInteraction('share', 'click');
    const today = DateTime.now().setZone('America/New_York').toISODate() ?? '';
    const savedResults = localStorage.getItem(`results_${today}`);
    if (savedResults) {
      this.results = JSON.parse(savedResults);
    }
    this.shareService.shareResults(this.results, this.todaysCategory);
  }

  private showOfflineMessage() {
    this.snackBar.open('You are offline. Please check your internet connection.', 'Close', {
      duration: 5000
    });
  }

  async cleanupOldLogs() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const logsRef = collection(this.db, 'error_logs');
    const q = query(logsRef, where('timestamp', '<', thirtyDaysAgo.toISOString()));
    const snapshot = await getDocs(q);

    const batch = writeBatch(this.db);
    snapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    await batch.commit();
  }



} 