import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DateTime } from 'luxon';
import { Router } from '@angular/router';

@Component({
  selector: 'app-info-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatSnackBarModule],
  template: `
    <div class="dialog-container">
      <button mat-icon-button class="close-button" (click)="dialogRef.close()" aria-label="Close dialog">
        <mat-icon>close</mat-icon>
      </button>
      
      <h2 mat-dialog-title>Time Traveler's Guide</h2>
      <mat-dialog-content>
        <ul>
          <li>Answer 5 history questions each day</li>
          <li>Get points based on your accuracy</li>
          <li>Answers are case-insensitive</li>
          <li>Max. 35 character answers</li>
          <li>Questions are different each day</li>
          <li>You can only play once per day</li>
          <li>Embark on a new journey through history each day to test your knowledge as a true time traveler</li>
        </ul>
      </mat-dialog-content>
      <mat-dialog-actions>
        <div class="clear-answers-section">
          <button mat-button class="clear-button" color="warn" (click)="clearDailyAnswers()">
            <span>Clear Daily Answers</span>
            <span class="clear-description">You will be able to<br>retake today's quiz</span>
          </button>
        </div>
        <span class="spacer"></span>
        <button mat-button class="close-action-button" (click)="dialogRef.close()">Close</button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .dialog-container {
      position: relative;
      background-image: url('/assets/icons/parchment_1991929.png');
      background-repeat: repeat;
      background-size: 200px 200px;
      background-position: center;
      background-blend-mode: multiply;
      background-color: rgba(255, 255, 255, 0.95);
      padding: 20px;
      border-radius: 4px;
    }

    .close-button {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 10;
      background-color: rgba(255, 255, 255, 0.9);
      border: 1px solid #ccc;
    }

    .close-button:hover {
      background-color: rgba(255, 255, 255, 1);
    }

    h2 {
      margin: 0;
      padding: 10px 15px;
      background-color: #e0e0e0;
      border-radius: 4px;
      display: inline-flex;
      align-items: center;
      padding-right: 50px;
    }

    mat-dialog-content {
      padding: 20px;
      position: relative;
      z-index: 1;
    }

    ul {
      padding-left: 20px;
      background-color: rgba(255, 255, 255, 0.8);
      padding: 15px 20px 15px 35px;
      border-radius: 4px;
    }

    li {
      margin-bottom: 10px;
      line-height: 1.5;
      color: #000000;
    }

    mat-dialog-actions {
      position: relative;
      z-index: 1;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .clear-answers-section {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }

    .clear-button {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      font-size: 12px;
      padding: 16px 12px;
      min-width: auto;
      min-height: 60px;
      line-height: 1.2;
      background-color: rgba(255, 255, 255, 0.9);
      border: 2px solid #f44336;
      border-radius: 4px;
    }

    .clear-button span {
      display: block;
    }

    .clear-description {
      margin: 0;
      margin-top: 2px;
      font-size: 10px;
      font-style: italic;
      color: #666;
    }

    .spacer {
      flex: 1 1 auto;
    }

    .close-action-button {
      background-color: #e0e0e0;
    }

    .close-action-button:hover {
      background-color: #d0d0d0;
    }
  `]
})
export class InfoDialogComponent {
  private readonly TIMEZONE = 'America/New_York';

  constructor(
    public dialogRef: MatDialogRef<InfoDialogComponent>,
    private snackBar: MatSnackBar,
    private router: Router
  ) { }

  clearDailyAnswers(): void {
    const today = DateTime.now().setZone(this.TIMEZONE).toISODate() ?? '';

    // Clear today's localStorage entries
    localStorage.removeItem(`played_${today}`);
    localStorage.removeItem(`results_${today}`);

    // Show confirmation message
    this.snackBar.open('Daily answers cleared! You can now retake today\'s quiz.', 'Close', {
      duration: 3000
    });

    // Close the dialog
    this.dialogRef.close();

    // Navigate to home/quiz page and reload
    this.router.navigate(['/']).then(() => {
      window.location.reload();
    });
  }
} 