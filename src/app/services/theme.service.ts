import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    private themeSubject = new BehaviorSubject<boolean>(false);
    isDarkTheme$ = this.themeSubject.asObservable();

    constructor() {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            this.themeSubject.next(savedTheme === 'dark');
        } else {
            // Check system preference
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            this.themeSubject.next(prefersDark);
        }
    }

    getIsDarkTheme(): boolean {
        return this.themeSubject.value;
    }

    setTheme(isDark: boolean): void {
        this.themeSubject.next(isDark);
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        document.body.classList.toggle('dark-theme', isDark);
    }
} 