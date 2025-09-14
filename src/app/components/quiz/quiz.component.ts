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
import { GoogleGenerativeAI } from '@google/generative-ai';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc as getFirestoreDoc, setDoc, deleteDoc, collection, getDocs, addDoc, query, where, writeBatch, DocumentSnapshot, DocumentData } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { AnalyticsService } from '../../services/analytics.service';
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
  private genAI: GoogleGenerativeAI;
  private db: any;
  results: QuizResults | null = null;

  today = DateTime.now().setZone('America/New_York').toISODate() ?? '';
  todaysCategory: TriviaCategory | null = null;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private shareService: ShareService,
    private analyticsService: AnalyticsService
  ) {
    // Initialize Firebase
    const app = initializeApp(environment.firebase);
    this.db = getFirestore(app);

    // Initialize Gemini AI
    this.genAI = new GoogleGenerativeAI(environment.geminiApiKey);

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
          await this.getCategoryFromFirebase();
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
        ...additionalInfo
      };

      // Add to error_logs collection
      await addDoc(collection(this.db, 'error_logs'), errorLog);
    } catch (logError) {
      // If logging fails, at least log to console
      console.error('Failed to log error to Firebase:', logError);
    }
  }


  // DAILY QUESTIONS PROMPT
  private async generateQuestionsHistory() {
    const model = this.genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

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
        const result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: questionGenerationAiPrompt }] }],
          generationConfig: { temperature: 1.3 } // 0 = most predictable, 1 = most random
        });

        const response = await result.response;
        const responseText = response.text();
        const cleaned = responseText.replace(/```json|```/g, '').trim();
        const data = JSON.parse(cleaned);
        this.questions = data.questions;

        await setDoc(doc(this.db, 'daily_data', this.today), {
          date: this.today,
          questions: this.questions,
          todaysCategory: this.todaysCategory
        });
      } catch (geminiError) {
        // Special handling for Gemini AI errors
        await this.logErrorToFirebase(geminiError,
          'generateQuestions_gemini',
          {
            prompt: questionGenerationAiPrompt,
            randomSeed,
            previousQuestionsCount: 0
          });
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error) {
      await this.logErrorToFirebase(error, 'generateQuestions', { today: this.today });
      this.snackBar.open('Error generating questions. Please try again.', 'Close', { duration: 5000 });
    }
  }

  areAllQuestionsAnswered(questions: Question[]): boolean {
    return questions.every(q =>
      q.user_answer !== undefined && q.user_answer.trim() !== '');
  }

  async submitAnswerHistory(index: number) {
    if (!this.questions[index].user_answer) return;

    const startTime = performance.now();
    const model = this.genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    try {

      const answerAiPrompt = promptAnswerHistory(this.questions[index]);

      try {

        // PROMPT ANSWER GRADING
        const result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: answerAiPrompt }] }],
          generationConfig: { temperature: 0.0 } // 0 = most predictable, 1 = most random
        });

        const response = await result.response;
        const responseText = response.text();
        const scoreMatch = responseText.match(/Score:\s*(\d+)/);
        const explanationMatch = responseText.match(/Explanation:\s*([\s\S]*?)(?=\n\n|$)/);

        const score = scoreMatch ? parseInt(scoreMatch[1]) : 0;
        const explanation = explanationMatch ? explanationMatch[1].trim() : '';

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
      } catch (geminiError) {
        // Special handling for Gemini AI errors
        await this.logErrorToFirebase(geminiError, 'submitAnswerHistory_gemini', {
          questionIndex: index,
          question: this.questions[index].question,
          userAnswer: this.questions[index].user_answer,
          prompt: answerAiPrompt
        });
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error) {
      await this.logErrorToFirebase(error, 'submitAnswerHistory', {
        questionIndex: index,
        question: this.questions[index].question,
        userAnswer: this.questions[index].user_answer
      });
      this.snackBar.open('Error grading answer. Please try again.', 'Close', { duration: 5000 });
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

  async getCategoryFromFirebase() {

    const docRef = doc(this.db, 'daily_data', this.today);
    const docFromFirestore = await getFirestoreDoc(docRef);
    const data = docFromFirestore.data() as QuizResults;
    this.todaysCategory = data.todaysCategory;
  }


} 