import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { DateTime } from 'luxon';
import { ShareService } from '../../services/share.service';
import { FirestoreService } from '../../services/firestore.service';
import { QuizStorageService } from '../../services/quiz-storage.service';
import { TriviaCategory } from '@app/prompts/categories';
import { QuizResults } from '../../models/quiz.models';
import { TIMEZONE } from '../../config/constants';
import { getScoreDescription, getScoreEmoji, getTimeUntilNextQuiz } from '../../utils/quiz.utils';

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
export class ResultsComponent implements OnInit, OnDestroy {
  results: QuizResults | null = null;
  todaysCategory: TriviaCategory | null = null;
  nextQuizCountdown = getTimeUntilNextQuiz(TIMEZONE);
  private countdownTimer?: ReturnType<typeof setInterval>;

  constructor(
    private router: Router,
    private shareService: ShareService,
    private firestoreService: FirestoreService,
    private quizStorage: QuizStorageService
  ) { }

  async ngOnInit(): Promise<void> {
    this.countdownTimer = setInterval(() => {
      this.nextQuizCountdown = getTimeUntilNextQuiz(TIMEZONE);
    }, 1000);

    const today = DateTime.now().setZone(TIMEZONE).toISODate() ?? '';
    this.results = this.quizStorage.getResults(today);
    this.todaysCategory = await this.firestoreService.getCategoryFromFirebase(today);
  }

  ngOnDestroy(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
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
    if (!this.results || this.results.questions.length === 0) {
      return '';
    }
    const score = this.results.totalScore / this.results.questions.length;
    return getScoreEmoji(score);
  }
}
