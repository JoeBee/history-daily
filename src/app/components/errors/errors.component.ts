import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { collection, getDocs, query, orderBy, limit, where } from 'firebase/firestore';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { FirestoreService } from '../../services/firestore.service';
import { ErrorDetailsDialogComponent } from './error-details-dialog.component';
import { ErrorLog } from '../../models/error-log.models';

@Component({
  selector: 'app-errors',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatDialogModule,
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
    <div class="errors-container">
      <h2>Error Logs</h2>

      <form [formGroup]="filterForm" class="filter-form">
        <div class="filter-row">
          <mat-form-field appearance="outline">
            <mat-label>Context</mat-label>
            <mat-select formControlName="context">
              <mat-option value="">All</mat-option>
              <mat-option *ngFor="let context of contexts" [value]="context">
                {{ context }}
              </mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Environment</mat-label>
            <mat-select formControlName="environment">
              <mat-option value="">All</mat-option>
              <mat-option value="production">Production</mat-option>
              <mat-option value="development">Development</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Error Message Contains</mat-label>
            <input matInput formControlName="errorMessage" placeholder="Filter error messages...">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Date Range</mat-label>
            <mat-date-range-input [rangePicker]="picker">
              <input matStartDate formControlName="startDate" placeholder="Start date">
              <input matEndDate formControlName="endDate" placeholder="End date">
            </mat-date-range-input>
            <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
            <mat-date-range-picker #picker></mat-date-range-picker>
          </mat-form-field>

          <button mat-raised-button color="primary" type="button" (click)="applyFilters()">Apply Filters</button>
          <button mat-button type="button" (click)="clearFilters()">Clear</button>
        </div>
      </form>

      <div class="table-wrapper">
        <table mat-table [dataSource]="dataSource" matSort (matSortChange)="sortData($event)" class="mat-elevation-z2">
          <ng-container matColumnDef="timestamp">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Timestamp</th>
            <td mat-cell *matCellDef="let error">{{ error.timestamp | date:'medium' }}</td>
          </ng-container>

          <ng-container matColumnDef="context">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Context</th>
            <td mat-cell *matCellDef="let error">{{ error.context }}</td>
          </ng-container>

          <ng-container matColumnDef="errorMessage">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Error Message</th>
            <td mat-cell *matCellDef="let error">{{ getErrorMessage(error) }}</td>
          </ng-container>

          <ng-container matColumnDef="environment">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Environment</th>
            <td mat-cell *matCellDef="let error">{{ error.environment }}</td>
          </ng-container>

          <ng-container matColumnDef="details">
            <th mat-header-cell *matHeaderCellDef>Details</th>
            <td mat-cell *matCellDef="let error">
              <button mat-button (click)="showDetails(error)">View</button>
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          <tr class="mat-row no-data-row" *matNoDataRow>
            <td class="mat-cell no-data-cell" [attr.colspan]="displayedColumns.length">
              No error logs found.
            </td>
          </tr>
        </table>

        <mat-paginator
          [pageSize]="10"
          [pageSizeOptions]="[5, 10, 25, 100]"
          aria-label="Select page">
        </mat-paginator>
      </div>
    </div>
  `,
  styles: [`
    .errors-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 8px;
    }
    .filter-form {
      margin-bottom: 16px;
    }
    .filter-row {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
    }
    mat-form-field {
      min-width: 200px;
    }
    .table-wrapper {
      overflow-x: auto;
      border: 1px solid var(--hd-border);
      border-radius: 8px;
      background-color: var(--hd-surface);
    }
    table {
      width: 100%;
    }
    .mat-column-details {
      width: 100px;
      text-align: center;
    }
    .no-data-cell {
      padding: 24px 16px;
      text-align: center;
      color: var(--hd-text-muted);
      font-style: italic;
    }
  `]
})
export class ErrorsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  displayedColumns: string[] = ['timestamp', 'context', 'errorMessage', 'environment', 'details'];
  dataSource = new MatTableDataSource<ErrorLog>([]);
  filterForm: FormGroup;
  contexts: string[] = [];

  private allLoadedErrors: ErrorLog[] = [];
  private destroy$ = new Subject<void>();

  constructor(
    private dialog: MatDialog,
    private fb: FormBuilder,
    private firestoreService: FirestoreService
  ) {
    this.filterForm = this.fb.group({
      context: [''],
      environment: [''],
      errorMessage: [''],
      startDate: [null],
      endDate: [null]
    });

    this.filterForm.get('errorMessage')?.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.applyMessageFilter();
      });
  }

  async ngOnInit(): Promise<void> {
    await this.loadErrors();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  getErrorMessage(error: ErrorLog): string {
    if (typeof error.error === 'string') {
      return error.error || 'No message';
    }
    return error.error?.message || 'No message';
  }

  applyFilters(): void {
    void this.loadErrors();
  }

  clearFilters(): void {
    this.filterForm.reset({
      context: '',
      environment: '',
      errorMessage: '',
      startDate: null,
      endDate: null
    });
    void this.loadErrors();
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
          return this.compare(this.getErrorMessage(a), this.getErrorMessage(b), isAsc);
        case 'environment':
          return this.compare(a.environment, b.environment, isAsc);
        default:
          return 0;
      }
    });
  }

  showDetails(error: ErrorLog): void {
    this.dialog.open(ErrorDetailsDialogComponent, {
      width: '800px',
      maxWidth: '94vw',
      data: error
    });
  }

  private async loadErrors(): Promise<void> {
    try {
      const db = this.firestoreService.getFirestore();
      const errorsRef = collection(db, 'error_logs');
      let q = query(errorsRef, orderBy('timestamp', 'desc'), limit(100));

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
      const errors: ErrorLog[] = [];
      const contextSet = new Set<string>();

      querySnapshot.forEach(docSnapshot => {
        const error = { id: docSnapshot.id, ...docSnapshot.data() } as ErrorLog;
        errors.push(error);
        if (error.context) {
          contextSet.add(error.context);
        }
      });

      this.contexts = Array.from(contextSet).sort();
      this.allLoadedErrors = errors;
      this.applyMessageFilter();
    } catch (error) {
      console.error('Error loading error logs:', error);
    }
  }

  private applyMessageFilter(): void {
    const searchTerm = (this.filterForm.get('errorMessage')?.value ?? '').trim().toLowerCase();
    const filtered = searchTerm
      ? this.allLoadedErrors.filter(err => this.getErrorMessage(err).toLowerCase().includes(searchTerm))
      : this.allLoadedErrors;

    this.dataSource.data = filtered;
    this.paginator?.firstPage();
  }

  private compare(a: string | number, b: string | number, isAsc: boolean): number {
    return (a < b ? -1 : a > b ? 1 : 0) * (isAsc ? 1 : -1);
  }
}
