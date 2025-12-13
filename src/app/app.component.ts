import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { ThemeService } from './services/theme.service';
import { InfoDialogComponent } from './components/info-dialog/info-dialog.component';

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
  isDarkTheme = false;
  TodayDateString = '';

  constructor(
    private themeService: ThemeService,
    private dialog: MatDialog
  ) { }

  private readonly TIMEZONE = 'America/New_York';

  ngOnInit(): void {
    this.isDarkTheme = false;
    this.themeService.setTheme(this.isDarkTheme);

    const today = new Date();
    const estDate = new Date(today.toLocaleString('en-US', { timeZone: this.TIMEZONE }));
    const month = estDate.toLocaleString('default', { month: 'long' });
    const day = estDate.getDate();
    const year = estDate.getFullYear();
    this.TodayDateString = `${month} ${day}, ${year}`;
  }

  openInfo(): void {
    this.dialog.open(InfoDialogComponent, {
      width: '400px'
    });
  }
} 