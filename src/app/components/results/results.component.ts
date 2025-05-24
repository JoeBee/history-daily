import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { DateTime } from 'luxon';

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
  templateUrl: './results.component.html',
  styleUrls: ['./results.component.scss']
})
export class ResultsComponent implements OnInit {
  results: QuizResults | null = null;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router
  ) { }

  ngOnInit() {
    const today = DateTime.now().setZone('America/New_York').toISODate() ?? '';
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

    // const emailSubject = `My History Daily Results for ${this.results.date}`;
    const emailBody = this.generateEmailBody();

    // Copy to clipboard
    navigator.clipboard.writeText(emailBody).then(() => {
      this.snackBar.open('Results copied to clipboard', 'Close', {
        duration: 2000,
        horizontalPosition: 'center',
        verticalPosition: 'bottom'
      });
    }).catch(err => {
      this.snackBar.open('Failed to copy results', 'Close', {
        duration: 2000,
        horizontalPosition: 'center',
        verticalPosition: 'bottom'
      });
    });

    // const mailtoLink = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    // console.log(emailBody);
    // window.location.href = mailtoLink;
  }

  private generateEmailBody(): string {
    if (!this.results) return '';

    let body = `My History Daily Results for ${this.results.date}\n\n`;
    body += `Total Score: ${this.results.totalScore}\n\n`;

    let totalScore = 0;
    this.results.questions.forEach((q, index) => {
      // body += `Question ${index + 1}: ${q.question}\n`;
      // body += `My Answer: ${q.user_answer}\n`;
      // body += `Correct Answer: ${q.correct_answer}\n`;
      body += `Q${index + 1}: ${q.score}\n`;
      totalScore += q.score ?? 0;
    });

    body += `Total Score: ${totalScore}\n\n`;

    // // Show snackbar message
    // this.snackBar.open('Score copied to clipboard', 'Close', {
    //   duration: 2000,
    //   horizontalPosition: 'center',
    //   verticalPosition: 'bottom'
    // });

    return body;
  }

  goBack() {
    this.router.navigate(['/']);
  }
} 