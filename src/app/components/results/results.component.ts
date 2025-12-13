import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { FirestoreService } from '../../services/firestore.service';
import { TriviaCategory } from '@app/prompts/categories';
import { Question, QuizResults } from '../../models/quiz.models';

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
  todaysCategory: TriviaCategory | null = null;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private shareService: ShareService,
    private firestoreService: FirestoreService
  ) { }

  async ngOnInit(): Promise<void> {
    const today = DateTime.now().setZone('America/New_York').toISODate() ?? '';
    const savedResults = localStorage.getItem(`results_${today}`);
    if (savedResults) {
      try {
        this.results = JSON.parse(savedResults) as QuizResults;
      } catch (error) {
        console.error('Error parsing saved results:', error);
        this.snackBar.open('Error loading saved results.', 'Close', { duration: 3000 });
      }
    }

    // Load today's category from Firestore
    this.todaysCategory = await this.firestoreService.getCategoryFromFirebase(today);
  }

  getScoreDescription(): string {
    if (!this.results || this.results.questions.length === 0) {
      return '';
    }
    const score = this.results.totalScore / this.results.questions.length;
    if (score >= 90) return "Outstanding! You’re a true historian of the ages!";
    if (score >= 75) return "Excellent! Your command of the past rivals the great scholars!";
    if (score >= 60) return "Well done! You've got a solid grasp of history’s key events!";
    if (score >= 40) return "Not bad! You’re on your way to becoming a time-traveling expert!";
    return "Keep digging! Every historian starts with curiosity!";
  }

  shareResults(): void {
    this.shareService.shareResults(this.results, this.todaysCategory);
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  getScoreEmoji(): string {
    if (!this.results || this.results.questions.length === 0) {
      return '';
    }
    const score = this.results.totalScore / this.results.questions.length;
    if (score === 100) return '🏆';
    if (score >= 90) return '🌟';  // Star 
    if (score >= 75) return '✨';  // Sparkles
    if (score >= 60) return '😊';  // Smiling face
    if (score >= 40) return '👍';  // Thumbs up
    if (score >= 20) return '😕';
    return '📖';  // Book
  }

} 