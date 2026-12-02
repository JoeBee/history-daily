import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DateTime } from 'luxon';
import { Router } from '@angular/router';
import { TIMEZONE } from '../../config/constants';
import { QuizStorageService } from '../../services/quiz-storage.service';

@Component({
  selector: 'app-info-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatSnackBarModule],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <div class="header-title">
          <img src="assets/icons/parchment_1991929.png" alt="" class="dialog-emblem" width="32" height="32" />
          <h2 mat-dialog-title>Time Traveler's Guide</h2>
        </div>
        <button mat-icon-button (click)="dialogRef.close()" aria-label="Close dialog">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-dialog-content>
        <ul class="guide-list">
          <li>Answer 5 history questions each day</li>
          <li>Earn up to 100 points per question based on accuracy</li>
          <li>Answers are case-insensitive (max 35 characters)</li>
          <li>A new category and fresh questions appear every day</li>
          <li>Share your daily score with friends when you finish</li>
        </ul>
      </mat-dialog-content>

      <mat-dialog-actions>
        <button mat-stroked-button color="warn" class="reset-button" (click)="clearDailyAnswers()">
          <mat-icon>restart_alt</mat-icon>
          Reset Today's Quiz
        </button>
        <span class="spacer"></span>
        <button mat-raised-button color="primary" (click)="dialogRef.close()">Got it</button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .dialog-container {
      background-color: var(--hd-surface);
      color: var(--hd-text);
      padding: 8px 4px;
    }

    .dialog-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px 4px 20px;
      border-bottom: 1px solid var(--hd-border);
    }

    .header-title {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .dialog-emblem {
      flex-shrink: 0;
    }

    h2[mat-dialog-title] {
      margin: 0;
      padding: 0;
      font-family: var(--hd-font-serif);
      font-size: 1.3rem;
      color: var(--hd-text);
    }

    mat-dialog-content {
      padding: 16px 24px !important;
    }

    .guide-list {
      margin: 0;
      padding-left: 20px;

      li {
        margin-bottom: 10px;
        line-height: 1.5;
        color: var(--hd-text);

        &:last-child {
          margin-bottom: 0;
        }
      }
    }

    mat-dialog-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 20px 12px !important;
      border-top: 1px solid var(--hd-border);
    }

    .reset-button {
      font-size: 0.85rem;
    }

    .spacer {
      flex: 1 1 auto;
    }
  `]
})
export class InfoDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<InfoDialogComponent>,
    private snackBar: MatSnackBar,
    private router: Router,
    private quizStorage: QuizStorageService
  ) { }

  clearDailyAnswers(): void {
    const today = DateTime.now().setZone(TIMEZONE).toISODate() ?? '';
    this.quizStorage.clearResults(today);

    this.snackBar.open('Daily answers cleared! You can now retake today\'s quiz.', 'Close', {
      duration: 3000
    });

    this.dialogRef.close();
    this.router.navigate(['/']).then(() => {
      window.location.reload();
    });
  }
}
