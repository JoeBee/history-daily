import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { DateTime } from 'luxon';

interface Question {
  id: number;
  question: string;
  correct_answer: string;
  user_answer?: string;
  score?: number;
  explanation?: string;
}

interface DailyData {
  date: string;
  questions: Question[];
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
    MatSnackBarModule
  ],
  template: `
    <div class="quiz-container">
      <div *ngIf="!isOnline" class="offline-message">
        <mat-card>
          <mat-card-content>
            <h2>You are offline</h2>
            <p>Please check your internet connection to play the quiz.</p>
          </mat-card-content>
        </mat-card>
      </div>

      <div *ngIf="isOnline && !hasPlayedToday" class="quiz-content">
        <div *ngFor="let question of questions; let i = index">
          <mat-card class="question-card" *ngIf="currentQuestionIndex === i">
            <mat-card-content>
              <h3>Question {{i + 1}} of 5</h3>
              <p class="question-text">{{question.question}}</p>
              <div class="answer-input">
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Your answer (max 3 words)</mat-label>
                  <input matInput
                         [(ngModel)]="question.user_answer"
                         (keyup.enter)="submitAnswer(i)"
                         maxlength="50"
                         placeholder="Type your answer here">
                </mat-form-field>
                <button mat-raised-button
                        color="primary"
                        (click)="submitAnswer(i)"
                        [disabled]="!question.user_answer">
                  Submit
                </button>
              </div>
              <div *ngIf="question.score !== undefined" class="score-display"
                   [ngClass]="{'perfect-answer': question.score === 100, 'wrong-answer': question.score < 50}">
                Score: {{question.score}}
              </div>
            </mat-card-content>
          </mat-card>
        </div>

        <div *ngIf="currentQuestionIndex === questions.length" class="quiz-complete">
          <mat-card>
            <mat-card-content>
              <h2>Quiz Complete!</h2>
              <p>Your total score: {{totalScore}}</p>
              <p class="score-description">{{getScoreDescription()}}</p>
              <button mat-raised-button color="primary" (click)="viewResults()">
                View Results
              </button>
            </mat-card-content>
          </mat-card>
        </div>
      </div>

      <div *ngIf="hasPlayedToday" class="already-played">
        <mat-card>
          <mat-card-content>
            <h2>You've already played today!</h2>
            <p>Come back tomorrow for new questions.</p>
            <button mat-raised-button color="primary" (click)="viewResults()">
              View Today's Results
            </button>
          </mat-card-content>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .quiz-container {
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
    }

    .question-card {
      margin-bottom: 20px;
    }

    .question-text {
      font-size: 1.2rem;
      margin: 20px 0;
    }

    .answer-input {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }

    .full-width {
      width: 100%;
    }

    .score-display {
      margin-top: 10px;
      font-size: 1.2rem;
      font-weight: bold;
    }

    .quiz-complete, .already-played, .offline-message {
      text-align: center;
      margin-top: 40px;
    }

    .score-description {
      font-size: 1.2rem;
      margin: 20px 0;
      color: #666;
    }

    @media (max-width: 768px) {
      .quiz-container {
        padding: 10px;
      }

      .answer-input {
        flex-direction: column;
      }

      .answer-input button {
        width: 100%;
      }
    }
  `]
})
export class QuizComponent implements OnInit {
  questions: Question[] = [];
  currentQuestionIndex = 0;
  totalScore = 0;
  isOnline = navigator.onLine;
  hasPlayedToday = false;
  private genAI: GoogleGenerativeAI;
  private db: any;

  // today = DateTime.now().setZone('America/New_York').toISODate() ?? '';
  today = '2025-05-23'; // TODO TODO TODO TODO: remove this 

  constructor(
    private snackBar: MatSnackBar,
    private router: Router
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
    if (!this.isOnline) {
      this.showOfflineMessage();
      return;
    }

    // const today = new Date().toISOString().split('T')[0];
    const hasPlayed = localStorage.getItem(`played_${this.today}`);
    if (hasPlayed) {
      this.hasPlayedToday = true;
      return;
    }

    await this.loadQuestions();
    console.log('Questions loaded:', this.questions);
  }

  private async loadQuestions() {
    // let today = new Date().toISOString().split('T')[0];

    // today = '5025-05-21'; // TODO TODO TODO TODO: remove this 
    // await deleteDoc(doc(this.db, 'daily_data', today)); // TODO TODO TODO TODO: remove this 

    const docRef = doc(this.db, 'daily_data', this.today);
    const docSnap = await getDoc(docRef);

    console.log('*** docSnap:', docSnap);
    // console.log('*** docSnap.data:', docSnap?.data());
    if (docSnap.exists()) {
      console.log('Document exists:', docSnap.data());
      const data = docSnap.data() as DailyData;
      this.questions = data.questions;
    } else {
      // Generate new questions using Gemini AI
      console.log('Generating new questions...');
      await this.generateQuestions();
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

  private async generateQuestions() {
    const model = this.genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    // Get all previous questions
    const previousQuestions = await this.getAllPreviousQuestions();
    const previousQuestionsText = previousQuestions.length > 0
      ? previousQuestions.map(q => `- ${q}`).join('\n')
      : 'None';

    const randomSeed = Math.floor(Math.random() * 1000000);
    const prompt = `
Generate 5 historical questions with their correct answers.
Do not repeat any of these previous questions:
${previousQuestionsText}
Each answer should be 3 words or less.
Question should be listed easiest to most difficult.
Use this random seed for variety: ${randomSeed}.
Format as JSON: {questions: [{id: number, question: string, correct_answer: string}]}
`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 2.0 }
      });
      const response = await result.response;
      const text = response.text();
      const cleaned = text.replace(/```json|```/g, '').trim();
      const data = JSON.parse(cleaned);
      this.questions = data.questions;

      // Save to Firebase
      // const today = new Date().toISOString().split('T')[0];
      await setDoc(doc(this.db, 'daily_data', this.today), {
        date: this.today,
        questions: this.questions
      });
    } catch (error) {
      console.error('Error generating questions:', error);
      this.snackBar.open('Error generating questions. Please try again.', 'Close', {
        duration: 5000
      });
    }
  }

  async submitAnswer(index: number) {
    if (!this.questions[index].user_answer) return;

    const model = this.genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
    const prompt = `
    Grade the following answer for historical accuracy 
    Partial credit is allowed if the answer is close to the correct answer.
    Patial credit for spelling errors.
    Return a score between 0 and 100 along with a short explanation.
    Grade on a scale of 0-100: 
    Question: "${this.questions[index].question}" 
    Correct Answer: "${this.questions[index].correct_answer}" 
    User Answer: "${this.questions[index].user_answer}"`;

    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const responseText = response.text();
      const scoreMatch = responseText.match(/\*\*Score:\s*(\d+)\/100\*\*/);
      const explanationMatch = responseText.match(/\*\*Explanation:\*\*\s*([\s\S]*?)(?=\n\n|$)/);

      const score = scoreMatch ? parseInt(scoreMatch[1]) : 0;
      const explanation = explanationMatch ? explanationMatch[1].trim() : '';

      console.log('*** score:', score);
      console.log('*** explanation:', explanation);

      this.questions[index].score = score;
      this.questions[index].explanation = explanation;
      this.totalScore += score;

      if (index < this.questions.length - 1) {
        this.currentQuestionIndex++;
      } else {
        this.saveResults();
      }
    } catch (error) {
      console.error('Error grading answer:', error);
      this.snackBar.open('Error grading answer. Please try again.', 'Close', {
        duration: 5000
      });
    }
  }

  private saveResults() {
    // const today = new Date().toISOString().split('T')[0];
    localStorage.setItem(`played_${this.today}`, 'true');
    localStorage.setItem(`results_${this.today}`, JSON.stringify({
      date: this.today,
      questions: this.questions,
      totalScore: this.totalScore
    }));
  }

  getScoreDescription(): string {
    const score = this.totalScore / this.questions.length;
    if (score >= 90) return 'Outstanding! You\'re a history master!';
    if (score >= 75) return 'Excellent! Your historical knowledge is impressive!';
    if (score >= 60) return 'Good job! You know your history well!';
    if (score >= 40) return 'Not bad! Keep learning about history!';
    return 'Keep studying! History is fascinating!';
  }

  viewResults() {
    this.router.navigate(['/results']);
  }

  private showOfflineMessage() {
    this.snackBar.open('You are offline. Please check your internet connection.', 'Close', {
      duration: 5000
    });
  }
} 