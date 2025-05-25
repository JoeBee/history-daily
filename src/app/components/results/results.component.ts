import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';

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
    private router: Router,
    private shareService: ShareService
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
    this.shareService.shareResults(this.results);
  }

  goBack() {
    this.router.navigate(['/']);
  }

  getScoreEmoji(): string {
    if (!this.results) return '';
    const score = this.results.totalScore / this.results.questions.length;
    if (score === 100) return '🏆';
    if (score >= 80) return '🌟';
    if (score >= 50) return '👍';
    return '😕';
  }
} 