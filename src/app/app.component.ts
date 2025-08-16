import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatDialog } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';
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
    MatIconModule,
    MatSidenavModule,
    MatRadioModule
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

  ngOnInit() {
    this.isDarkTheme = false;
    // TODO this.isDarkTheme = this.themeService.getIsDarkTheme();
    this.themeService.setTheme(this.isDarkTheme);


    const today = new Date();
    const estDate = new Date(today.toLocaleString("en-US", { timeZone: "America/New_York" }));
    const month = estDate.toLocaleString('default', { month: 'long' });
    const day = estDate.getDate();
    // const year = estDate.getFullYear();
    // const todayDate = `${month} ${day}, ${year}`;
    const todayDate = `${month} ${day}`;
    this.TodayDateString = `Today in history: ${todayDate}`;
  }

  // TODO: Add theme toggle
  // toggleTheme() {
  //   this.isDarkTheme = !this.isDarkTheme;
  //   this.themeService.setTheme(this.isDarkTheme);
  // }

  openInfo() {
    this.dialog.open(InfoDialogComponent, {
      width: '400px'
    });
  }

  clearLocalStorage() {
    // Clear all localStorage items that start with 'played_' or 'results_'
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('played_') || key.startsWith('results_')) {
        localStorage.removeItem(key);
      }
    });
    // Reload the page to reset the state
    window.location.reload();
  }
} 