import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';

interface Question {
  id: number;
  question: string;
  correct_answer: string;
  user_answer?: string;
  score?: number;
}

interface QuizResults {
  date: string;
  questions: Question[];
  totalScore: number;
}

@Component({
  selector: 'app-results',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule
  ],
  template: `
    <div class="results-container">
      <mat-card *ngIf="results">
        <mat-card-header>
          <mat-card-title>Your Results for {{results.date}}</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="total-score">
            <h2>Total Score: {{results.totalScore}}</h2>
            <p class="score-description">{{getScoreDescription()}}</p>
          </div>

          <div class="questions-results">
            <div *ngFor="let question of results.questions" class="question-result">
              <h3>Question {{question.id}}</h3>
              <p class="question-text">{{question.question}}</p>
              <div class="answer-details">
                <p><strong>Your Answer:</strong> {{question.user_answer}}</p>
                <p><strong>Correct Answer:</strong> {{question.correct_answer}}</p>
                <p class="score" [ngClass]="{'perfect-answer': question.score === 100, 'wrong-answer': question.score !== undefined && question.score < 50}">
                  Score: {{question.score}}
                </p>
              </div>
            </div>
          </div>
        </mat-card-content>
        <mat-card-actions>
          <button mat-raised-button color="primary" (click)="shareResults()">
            <mat-icon>share</mat-icon>
            Share Results
          </button>
          <button mat-raised-button (click)="goBack()">
            <mat-icon>arrow_back</mat-icon>
            Back to Quiz
          </button>
        </mat-card-actions>
      </mat-card>

      <mat-card *ngIf="!results" class="no-results">
        <mat-card-content>
          <h2>No Results Found</h2>
          <p>You haven't completed today's quiz yet.</p>
          <button mat-raised-button color="primary" (click)="goBack()">
            Take Today's Quiz
          </button>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .results-container {
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
    }

    .total-score {
      text-align: center;
      margin: 20px 0;
      padding: 20px;
      background: #f5f5f5;
      border-radius: 8px;
    }

    .score-description {
      font-size: 1.2rem;
      color: #666;
      margin-top: 10px;
    }

    .questions-results {
      margin-top: 30px;
    }

    .question-result {
      margin-bottom: 30px;
      padding: 20px;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }

    .question-text {
      font-size: 1.1rem;
      margin: 10px 0;
    }

    .answer-details {
      margin-top: 15px;
      padding: 15px;
      background: #f9f9f9;
      border-radius: 4px;
    }

    .score {
      font-size: 1.2rem;
      font-weight: bold;
      margin-top: 10px;
    }

    mat-card-actions {
      display: flex;
      justify-content: space-between;
      padding: 16px;
    }

    .no-results {
      text-align: center;
      padding: 40px;
    }

    @media (max-width: 768px) {
      .results-container {
        padding: 10px;
      }

      mat-card-actions {
        flex-direction: column;
        gap: 10px;
      }

      mat-card-actions button {
        width: 100%;
      }
    }
  `]
})
export class ResultsComponent implements OnInit {
  results: QuizResults | null = null;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router
  ) { }

  ngOnInit() {
    const today = new Date().toISOString().split('T')[0];
    const savedResults = localStorage.getItem(`results_${today}`);
    if (savedResults) {
      this.results = JSON.parse(savedResults);
    }
  }

  getScoreDescription(): string {
    if (!this.results) return '';
    const score = this.results.totalScore / this.results.questions.length;
    if (score >= 90) return 'Outstanding! You\'re a history master!';
    if (score >= 75) return 'Excellent! Your historical knowledge is impressive!';
    if (score >= 60) return 'Good job! You know your history well!';
    if (score >= 40) return 'Not bad! Keep learning about history!';
    return 'Keep studying! History is fascinating!';
  }

  shareResults() {
    if (!this.results) return;

    const emailSubject = `My History Daily Results for ${this.results.date}`;
    const emailBody = this.generateEmailBody();
    const mailtoLink = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

    window.location.href = mailtoLink;
  }

  private generateEmailBody(): string {
    if (!this.results) return '';

    let body = `My History Daily Results for ${this.results.date}\n\n`;
    body += `Total Score: ${this.results.totalScore}\n\n`;

    this.results.questions.forEach((q, index) => {
      body += `Question ${index + 1}: ${q.question}\n`;
      body += `My Answer: ${q.user_answer}\n`;
      body += `Correct Answer: ${q.correct_answer}\n`;
      body += `Score: ${q.score}\n\n`;
    });

    return body;
  }

  goBack() {
    this.router.navigate(['/']);
  }
} 