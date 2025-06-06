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
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs, addDoc, query, where, writeBatch } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { AnalyticsService } from '../../services/analytics.service';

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
}

// interface QuizResults2 {
//   date: string;
//   questions: Question[];
//   totalScore: number;
// }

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
  // answers: (string | undefined)[];
  currentQuestionIndex = 0;
  totalScore = 0;

  isOnline = navigator.onLine;
  hasPlayedToday = false;
  quickPausing = true;
  private genAI: GoogleGenerativeAI;
  private db: any;
  results: QuizResults | null = null;

  today = DateTime.now().setZone('America/New_York').toISODate() ?? '';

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

      const hasPlayed = localStorage.getItem(`played_${this.today}`);
      const savedResults = localStorage.getItem(`results_${this.today}`);

      if (hasPlayed && savedResults) {
        const parsedResults = JSON.parse(savedResults) as QuizResults;

        if (parsedResults) {
          this.results = parsedResults;
          this.questions = parsedResults.questions;
          this.totalScore = parsedResults.totalScore;

          const lastAnsweredIndex = this.questions.findIndex(q => !q.user_answer);
          this.currentQuestionIndex = lastAnsweredIndex === -1 ? this.questions.length : lastAnsweredIndex;
          this.hasPlayedToday = this.currentQuestionIndex === this.questions.length;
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
      const focusTarget = document.getElementById('focus-target_' + (this.currentQuestionIndex + 1));
      if (focusTarget instanceof HTMLElement) {
        focusTarget.focus();
      }
    }, 0);
  }

  private async loadQuestions() {
    try {
      const docRef = doc(this.db, 'daily_data', this.today);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        console.log('Document exists:', docSnap.data());
        const data = docSnap.data() as QuizResults;
        this.questions = data.questions;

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
          this.currentQuestionIndex = lastAnsweredIndex === -1 ? this.questions.length : lastAnsweredIndex;
        }
      } else {
        await this.generateQuestions();
      }
    } catch (error) {
      await this.logErrorToFirebase(error, 'loadQuestions', { today: this.today });
      throw error; // Re-throw to be caught by ngOnInit
    }
  }

  private async getAllPreviousQuestions(): Promise<string[]> {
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

    return Array.from(questionsSet);
  }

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

  private async generateQuestions() {
    const model = this.genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    try {
      const previousQuestions = await this.getAllPreviousQuestions();
      const previousQuestionsText = previousQuestions.length > 0
        ? previousQuestions.map(q => `- ${q}`).join('\n')
        : 'None';

      const randomSeed = Math.floor(Math.random() * 1000000);
      const questionGenerationAiPrompt = `
Generate 5 historical questions with their correct answers.
Do not repeat any of these previous 100 days of questions.
Previous questions: "${previousQuestionsText}".
**Crucially, ensure the correct answer is NOT a direct word or phrase found within the question itself. 
  The answer should be a distinct, related piece of information that requires inferring or knowing more 
  than just the words in the question. Avoid answers that are merely a component or direct repetition 
  of the question's phrasing.**
The answer should be a distinct piece of information not directly contained in the question's phrasing.

Each answer should be very short.
All questions asked should have an unambiguous correct answer.

The first 3 questions should be at a middle school level.
The fourth question should be at an 8th grade level.
The fifth question should be at an easy 9th grade level.

Use this random seed for variety: ${randomSeed}.
Format as JSON: {questions: [{id: number, question: string, correct_answer: string}]}
`;

      try {
        const result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: questionGenerationAiPrompt }] }],
          generationConfig: { temperature: 2.0 }
        });
        const response = await result.response;
        const responseText = response.text();
        const cleaned = responseText.replace(/```json|```/g, '').trim();
        const data = JSON.parse(cleaned);
        this.questions = data.questions;

        await setDoc(doc(this.db, 'daily_data', this.today), {
          date: this.today,
          questions: this.questions
        });
      } catch (geminiError) {
        // Special handling for Gemini AI errors
        await this.logErrorToFirebase(geminiError, 'generateQuestions_gemini', {
          prompt: questionGenerationAiPrompt,
          randomSeed,
          previousQuestionsCount: previousQuestions.length
        });
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error) {
      await this.logErrorToFirebase(error, 'generateQuestions', { today: this.today });
      this.snackBar.open('Error generating questions. Please try again.', 'Close', { duration: 5000 });
    }
  }

  areAllQuestionsAnswered(): boolean {
    return this.questions.every(q => q.user_answer !== undefined && q.user_answer.trim() !== '');
  }

  async submitAnswer(index: number) {
    if (!this.questions[index].user_answer) return;

    const startTime = performance.now();
    const model = this.genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    try {
      const answerAiPrompt = `
    Grade the following answer for historical accuracy.
    Partial credit is allowed if the answer is close to the correct answer.

    For dates, decuct 1 point for every year off, maximum deduction of 100 points for this question.
    For names, if the core identifier is present, partial credit is allowed.

    Partial credit for spelling errors.

    Do not deduct points for the user's answer not being in the exact same format as the correct answer.
    Do not deduct points for capitalization.
    Do not deduct points for punctuation.
    Please provide your response in the following format:
    Score: [number between 0-100].
    Explanation: [brief explanation of the grade].

    'Explanation' should explain the grade in a way that is easy to understand and provide the correct answer.

    - Question: "${this.questions[index].question}" 
    - Correct Answer: "${this.questions[index].correct_answer}" 
    - User Answer: "${this.questions[index].user_answer}"`;

      try {
        const result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: answerAiPrompt }] }],
          generationConfig: { temperature: 0.0 }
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
          this.currentQuestionIndex++;
          setTimeout(() => {
            const inputs = this.answerInputs.toArray();
            inputs[inputs.length - 1].nativeElement.focus();
          }, 100);
        } else {
          if (this.areAllQuestionsAnswered()) {
            this.currentQuestionIndex++;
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

        if (this.areAllQuestionsAnswered()) {
          this.analyticsService.trackQuizComplete(
            this.today,
            this.totalScore,
            this.questions.length
          );
        }
      } catch (geminiError) {
        // Special handling for Gemini AI errors
        await this.logErrorToFirebase(geminiError, 'submitAnswer_gemini', {
          questionIndex: index,
          question: this.questions[index].question,
          userAnswer: this.questions[index].user_answer,
          prompt: answerAiPrompt
        });
        throw geminiError; // Re-throw to be caught by outer try-catch
      }
    } catch (error) {
      await this.logErrorToFirebase(error, 'submitAnswer', {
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
    this.shareService.shareResults(this.results);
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