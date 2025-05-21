import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule
  ],
  template: `
    <mat-toolbar color="primary" class="toolbar">
      <span class="toolbar-title">History Daily</span>
      <span class="toolbar-spacer"></span>
      <button mat-icon-button (click)="openInfo()" aria-label="Info">
        <mat-icon>info</mat-icon>
      </button>
      <button mat-icon-button (click)="toggleTheme()" aria-label="Toggle theme">
        <mat-icon>{{ isDarkTheme ? 'light_mode' : 'dark_mode' }}</mat-icon>
      </button>
    </mat-toolbar>

    <div class="history-banner">
      <h1>Test Your Historical Knowledge</h1>
      <p>Five questions each day to challenge your understanding of world history</p>
    </div>

    <main class="content">
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    .toolbar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1000;
    }

    .toolbar-title {
      font-size: 1.5rem;
      font-family: 'Book Antiqua', serif;
    }

    .toolbar-spacer {
      flex: 1 1 auto;
    }

    .content {
      margin-top: 64px;
      padding: 20px;
    }

    .history-banner {
      background: linear-gradient(135deg, #1a237e 0%, #0d47a1 100%);
      color: white;
      padding: 2rem;
      text-align: center;
      margin-bottom: 2rem;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }

    .history-banner h1 {
      margin: 0;
      font-size: 2.5rem;
      font-family: 'Book Antiqua', serif;
    }

    .history-banner p {
      margin: 1rem 0 0;
      font-size: 1.2rem;
      opacity: 0.9;
    }

    @media (max-width: 768px) {
      .content {
        margin-top: 56px;
        padding: 10px;
      }

      .history-banner h1 {
        font-size: 1.8rem;
      }

      .history-banner p {
        font-size: 1rem;
      }
    }
  `]
})
export class AppComponent implements OnInit {
  isDarkTheme = false;

  constructor(
    private themeService: ThemeService,
    private snackBar: MatSnackBar
  ) { }

  ngOnInit() {
    this.isDarkTheme = this.themeService.getIsDarkTheme();
    this.themeService.setTheme(this.isDarkTheme);
  }

  toggleTheme() {
    this.isDarkTheme = !this.isDarkTheme;
    this.themeService.setTheme(this.isDarkTheme);
  }

  openInfo() {
    this.snackBar.open(
      'Answer 5 history questions each day. Get points based on accuracy. Play once per day!',
      'Close',
      {
        duration: 5000,
        horizontalPosition: 'center',
        verticalPosition: 'bottom'
      }
    );
  }
} 