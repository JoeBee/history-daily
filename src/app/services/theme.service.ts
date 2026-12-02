import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    private readonly storageKey = 'theme';
    private themeSubject = new BehaviorSubject<boolean>(false);
    isDarkTheme$ = this.themeSubject.asObservable();

    constructor() {
        const savedTheme = localStorage.getItem(this.storageKey);
        if (savedTheme === 'dark' || savedTheme === 'light') {
            this.applyTheme(savedTheme === 'dark', false);
        } else {
            const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
            this.applyTheme(prefersDark, false);
        }
    }

    getIsDarkTheme(): boolean {
        return this.themeSubject.value;
    }

    setTheme(isDark: boolean): void {
        this.applyTheme(isDark, true);
    }

    toggleTheme(): void {
        this.applyTheme(!this.themeSubject.value, true);
    }

    private applyTheme(isDark: boolean, persist: boolean): void {
        this.themeSubject.next(isDark);
        if (persist) {
            localStorage.setItem(this.storageKey, isDark ? 'dark' : 'light');
        }
        document.body.classList.toggle('dark-theme', isDark);
    }
}
