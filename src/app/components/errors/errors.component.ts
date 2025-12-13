import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, orderBy, limit, where, type Firestore } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { ErrorDetailsDialogComponent } from './error-details-dialog.component';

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
  [key: string]: any; // For additional info
}

@Component({
  selector: 'app-errors',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    FormsModule,
    ReactiveFormsModule
  ],
  template: `
    <div class="container mt-4">
      <h2>Error Logs</h2>
      
      <!-- Filters -->
      <form [formGroup]="filterForm" class="filter-form">
        <div class="filter-row">
          <mat-form-field>
            <mat-label>Context</mat-label>
            <mat-select formControlName="context">
              <mat-option value="">All</mat-option>
              <mat-option *ngFor="let context of contexts" [value]="context">
                {{context}}
              </mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Environment</mat-label>
            <mat-select formControlName="environment">
              <mat-option value="">All</mat-option>
              <mat-option value="production">Production</mat-option>
              <mat-option value="development">Development</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Error Message Contains</mat-label>
            <input matInput formControlName="errorMessage" placeholder="Filter error messages...">
          </mat-form-field>

          <mat-form-field>
            <mat-label>Date Range</mat-label>
            <mat-date-range-input [rangePicker]="picker">
              <input matStartDate formControlName="startDate" placeholder="Start date">
              <input matEndDate formControlName="endDate" placeholder="End date">
            </mat-date-range-input>
            <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
            <mat-date-range-picker #picker></mat-date-range-picker>
          </mat-form-field>

          <button mat-raised-button color="primary" (click)="applyFilters()">Apply Filters</button>
          <button mat-button (click)="clearFilters()">Clear</button>
        </div>
      </form>

      <!-- Existing table -->
      <table mat-table [dataSource]="dataSource" matSort (matSortChange)="sortData($event)" class="mat-elevation-z8">
        <!-- Timestamp Column -->
        <ng-container matColumnDef="timestamp">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Timestamp</th>
          <td mat-cell *matCellDef="let error">{{error.timestamp | date:'medium'}}</td>
        </ng-container>

        <!-- Context Column -->
        <ng-container matColumnDef="context">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Context</th>
          <td mat-cell *matCellDef="let error">{{error.context}}</td>
        </ng-container>

        <!-- Error Message Column -->
        <ng-container matColumnDef="errorMessage">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Error Message</th>
          <td mat-cell *matCellDef="let error">{{error.error?.message || 'No message'}}</td>
        </ng-container>

        <!-- Environment Column -->
        <ng-container matColumnDef="environment">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Environment</th>
          <td mat-cell *matCellDef="let error">{{error.environment}}</td>
        </ng-container>

        <!-- Details Column -->
        <ng-container matColumnDef="details">
          <th mat-header-cell *matHeaderCellDef>Details</th>
          <td mat-cell *matCellDef="let error">
            <button mat-button (click)="showDetails(error)">View</button>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
        <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
      </table>

      <mat-paginator
        [pageSize]="10"
        [pageSizeOptions]="[5, 10, 25, 100]"
        (page)="onPageChange($event)"
        aria-label="Select page">
      </mat-paginator>
    </div>
  `,
  styles: [`
    .container {
      padding: 20px;
    }
    .filter-form {
      margin-bottom: 20px;
    }
    .filter-row {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
    }
    mat-form-field {
      min-width: 200px;
    }
    table {
      width: 100%;
    }
    .mat-column-details {
      width: 100px;
      text-align: center;
    }
  `]
})
export class ErrorsComponent implements OnInit {
  displayedColumns: string[] = ['timestamp', 'context', 'errorMessage', 'environment', 'details'];
  dataSource = new MatTableDataSource<ErrorLog>([]);
  private db: Firestore;
  filterForm: FormGroup;
  contexts: string[] = [];

  constructor(
    private dialog: MatDialog,
    private fb: FormBuilder
  ) {
    const app = initializeApp(environment.firebase);
    this.db = getFirestore(app);

    this.filterForm = this.fb.group({
      context: [''],
      environment: [''],
      errorMessage: [''],
      startDate: [null],
      endDate: [null]
    });

    // Subscribe to error message filter changes
    this.filterForm.get('errorMessage')?.valueChanges.subscribe(() => {
      this.applyFilters();
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadErrors();
  }

  private async loadErrors(): Promise<void> {
    try {
      const errorsRef = collection(this.db, 'error_logs');
      let q = query(errorsRef, orderBy('timestamp', 'desc'), limit(100));

      // Apply filters if they exist
      const filters = this.filterForm.value;
      if (filters.context) {
        q = query(q, where('context', '==', filters.context));
      }
      if (filters.environment) {
        q = query(q, where('environment', '==', filters.environment));
      }
      if (filters.startDate) {
        q = query(q, where('timestamp', '>=', filters.startDate.toISOString()));
      }
      if (filters.endDate) {
        q = query(q, where('timestamp', '<=', filters.endDate.toISOString()));
      }

      const querySnapshot = await getDocs(q);

      let errors: ErrorLog[] = [];
      const contextSet = new Set<string>();

      querySnapshot.forEach((docSnapshot) => {
        const error = { id: docSnapshot.id, ...docSnapshot.data() } as ErrorLog;
        errors.push(error);
        contextSet.add(error.context);
      });

      this.contexts = Array.from(contextSet).sort();

      // Apply client-side error message filtering
      if (filters.errorMessage) {
        const searchTerm = filters.errorMessage.toLowerCase();
        errors = errors.filter(error =>
          error.error?.message?.toLowerCase().includes(searchTerm)
        );
      }

      this.dataSource.data = errors;
    } catch (error) {
      console.error('Error loading error logs:', error);
    }
  }

  applyFilters(): void {
    this.loadErrors();
  }

  clearFilters(): void {
    this.filterForm.reset();
    this.loadErrors();
  }

  sortData(sort: Sort): void {
    const data = this.dataSource.data.slice();
    if (!sort.active || sort.direction === '') {
      this.dataSource.data = data;
      return;
    }

    this.dataSource.data = data.sort((a, b) => {
      const isAsc = sort.direction === 'asc';
      switch (sort.active) {
        case 'timestamp':
          return this.compare(a.timestamp, b.timestamp, isAsc);
        case 'context':
          return this.compare(a.context, b.context, isAsc);
        case 'errorMessage':
          return this.compare(a.error?.message || '', b.error?.message || '', isAsc);
        case 'environment':
          return this.compare(a.environment, b.environment, isAsc);
        default:
          return 0;
      }
    });
  }

  private compare(a: any, b: any, isAsc: boolean) {
    return (a < b ? -1 : 1) * (isAsc ? 1 : -1);
  }

  onPageChange(event: PageEvent) {
    // Handle pagination if needed
  }

  showDetails(error: ErrorLog) {
    this.dialog.open(ErrorDetailsDialogComponent, {
      width: '800px',
      data: error
    });
  }
} 