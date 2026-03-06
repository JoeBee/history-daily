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
import { QuizResults } from '../../models/quiz.models';
import { TIMEZONE } from '../../config/constants';
import { getScoreDescription, getScoreEmoji } from '../../utils/quiz.utils';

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
    const today = DateTime.now().setZone(TIMEZONE).toISODate() ?? '';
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
    return getScoreDescription(this.results);
  }

  shareResults(): void {
    this.shareService.shareResults(this.results, this.todaysCategory);
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  getScoreEmoji(): string {
    if (!this.results || this.results.questions.length === 0) return '';
    const score = this.results.totalScore / this.results.questions.length;
    return getScoreEmoji(score);
  }
}
