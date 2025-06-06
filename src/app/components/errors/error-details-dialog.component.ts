import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

interface ErrorLog {
    id?: string;
    timestamp: string;
    context: string;
    error: {
        message?: string;
        stack?: string;
        name?: string;
    };
    environment: string;
    userAgent: string;
    [key: string]: any;
}

@Component({
    selector: 'app-error-details-dialog',
    standalone: true,
    imports: [CommonModule, MatDialogModule, MatButtonModule],
    template: `
    <h2 mat-dialog-title>Error Details</h2>
    <mat-dialog-content>
      <div class="error-details">
        <div class="detail-row">
          <strong>Timestamp:</strong>
          <span>{{data.timestamp | date:'medium'}}</span>
        </div>
        <div class="detail-row">
          <strong>Context:</strong>
          <span>{{data.context}}</span>
        </div>
        <div class="detail-row">
          <strong>Environment:</strong>
          <span>{{data.environment}}</span>
        </div>
        <div class="detail-row">
          <strong>Error Name:</strong>
          <span>{{data.error?.name || 'N/A'}}</span>
        </div>
        <div class="detail-row">
          <strong>Error Message:</strong>
          <span>{{data.error?.message || 'N/A'}}</span>
        </div>
        <div class="detail-row" *ngIf="data.error?.stack">
          <strong>Stack Trace:</strong>
          <pre>{{data.error.stack}}</pre>
        </div>
        <div class="detail-row">
          <strong>User Agent:</strong>
          <span>{{data.userAgent}}</span>
        </div>
        <div class="detail-row" *ngFor="let key of additionalInfoKeys">
          <strong>{{key}}:</strong>
          <pre>{{data[key] | json}}</pre>
        </div>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="dialogRef.close()">Close</button>
    </mat-dialog-actions>
  `,
    styles: [`
    .error-details {
      padding: 16px;
    }
    .detail-row {
      margin-bottom: 16px;
    }
    .detail-row strong {
      display: block;
      margin-bottom: 4px;
      color: #666;
    }
    pre {
      background: #f5f5f5;
      padding: 8px;
      border-radius: 4px;
      overflow-x: auto;
      margin: 0;
    }
  `]
})
export class ErrorDetailsDialogComponent {
    additionalInfoKeys: string[];

    constructor(
        public dialogRef: MatDialogRef<ErrorDetailsDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: ErrorLog
    ) {
        // Get keys that are not part of the standard ErrorLog interface
        this.additionalInfoKeys = Object.keys(data).filter(key =>
            !['id', 'timestamp', 'context', 'error', 'environment', 'userAgent'].includes(key)
        );
    }
} 