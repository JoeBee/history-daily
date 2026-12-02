import { Component, OnDestroy, OnInit, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { DateTime } from 'luxon';
import { Subject, filter, takeUntil } from 'rxjs';
import { ThemeService } from './services/theme.service';
import { InfoDialogComponent } from './components/info-dialog/info-dialog.component';
import { TIMEZONE } from './config/constants';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterOutlet,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatSnackBarModule,
    MatTooltipModule
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {
  todayDateString = '';
  currentYear = DateTime.now().setZone(TIMEZONE).year;
  isDarkTheme = false;
  private destroy$ = new Subject<void>();

  constructor(
    private themeService: ThemeService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    @Optional() private swUpdate: SwUpdate | null
  ) { }

  ngOnInit(): void {
    this.themeService.isDarkTheme$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isDark => {
        this.isDarkTheme = isDark;
      });

    const nowInZone = DateTime.now().setZone(TIMEZONE);
    this.todayDateString = nowInZone.toFormat('LLLL d, yyyy');
    this.currentYear = nowInZone.year;

    if (this.swUpdate?.isEnabled) {
      this.swUpdate.versionUpdates
        .pipe(
          filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'),
          takeUntil(this.destroy$)
        )
        .subscribe(() => {
          const snackBarRef = this.snackBar.open(
            'A new version of History Daily is available.',
            'Reload',
            { duration: 0 }
          );
          snackBarRef.onAction().subscribe(() => {
            document.location.reload();
          });
        });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  openInfo(): void {
    this.dialog.open(InfoDialogComponent, {
      width: '440px',
      maxWidth: '94vw',
      autoFocus: 'dialog'
    });
  }
}
