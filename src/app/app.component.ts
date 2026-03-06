import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { ThemeService } from './services/theme.service';
import { InfoDialogComponent } from './components/info-dialog/info-dialog.component';
import { TIMEZONE } from './config/constants';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  todayDateString = '';

  constructor(
    private themeService: ThemeService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.themeService.setTheme(this.themeService.getIsDarkTheme());

    const today = new Date();
    const estDate = new Date(today.toLocaleString('en-US', { timeZone: TIMEZONE }));
    const month = estDate.toLocaleString('default', { month: 'long' });
    const day = estDate.getDate();
    const year = estDate.getFullYear();
    this.todayDateString = `${month} ${day}, ${year}`;
  }

  openInfo(): void {
    this.dialog.open(InfoDialogComponent, {
      width: '400px'
    });
  }
} 