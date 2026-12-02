import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { ErrorLog } from '../../models/error-log.models';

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
          <span>{{ data.timestamp | date:'medium' }}</span>
        </div>
        <div class="detail-row">
          <strong>Context:</strong>
          <span>{{ data.context }}</span>
        </div>
        <div class="detail-row">
          <strong>Environment:</strong>
          <span>{{ data.environment }}</span>
        </div>
        <div class="detail-row">
          <strong>Error Name:</strong>
          <span>{{ errorName }}</span>
        </div>
        <div class="detail-row">
          <strong>Error Message:</strong>
          <span>{{ errorMessage }}</span>
        </div>
        <div class="detail-row" *ngIf="errorStack">
          <strong>Stack Trace:</strong>
          <pre>{{ errorStack }}</pre>
        </div>
        <div class="detail-row">
          <strong>User Agent:</strong>
          <span>{{ data.userAgent }}</span>
        </div>
        <div class="detail-row" *ngFor="let key of additionalInfoKeys">
          <strong>{{ key }}:</strong>
          <pre>{{ data[key] | json }}</pre>
        </div>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="dialogRef.close()">Close</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .error-details {
      padding: 8px 4px;
    }
    .detail-row {
      margin-bottom: 14px;
    }
    .detail-row strong {
      display: block;
      margin-bottom: 4px;
      color: var(--hd-text-muted);
    }
    pre {
      background: var(--hd-surface-muted);
      color: var(--hd-text);
      border: 1px solid var(--hd-border);
      padding: 8px;
      border-radius: 6px;
      overflow-x: auto;
      margin: 0;
    }
  `]
})
export class ErrorDetailsDialogComponent {
  additionalInfoKeys: string[];
  errorName: string;
  errorMessage: string;
  errorStack?: string;

  constructor(
    public dialogRef: MatDialogRef<ErrorDetailsDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ErrorLog
  ) {
    if (typeof data.error === 'string') {
      this.errorName = 'Error';
      this.errorMessage = data.error || 'N/A';
    } else {
      this.errorName = data.error?.name || 'N/A';
      this.errorMessage = data.error?.message || 'N/A';
      this.errorStack = data.error?.stack;
    }

    this.additionalInfoKeys = Object.keys(data).filter(key =>
      !['id', 'timestamp', 'context', 'error', 'environment', 'userAgent'].includes(key)
    );
  }
}
