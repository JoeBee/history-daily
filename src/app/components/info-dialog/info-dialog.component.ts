import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-info-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Time Traveler's Guide</h2>
    <mat-dialog-content>
      <ul>
        <li>Answer 5 history questions each day</li>
        <li>Get points based on your accuracy</li>
        <li>Answers are case-insensitive</li>
        <li>All answers are 3 words or less</li>
        <li>Questions are different each day</li>
        <li>You can only play once per day</li>
        <li>Embark on a new journey through history each day to test your knowledge as a true time traveler</li>
      </ul>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="dialogRef.close()">Close</button>
    </mat-dialog-actions>
  `,
  styles: [`
    mat-dialog-content {
      padding: 20px;
    }
    ul {
      padding-left: 20px;
    }
    li {
      margin-bottom: 10px;
      line-height: 1.5;
    }
  `]
})
export class InfoDialogComponent {
  constructor(public dialogRef: MatDialogRef<InfoDialogComponent>) { }
} 