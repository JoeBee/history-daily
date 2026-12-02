import { Injectable } from '@angular/core';
import { QuizResults } from '../models/quiz.models';

@Injectable({
    providedIn: 'root'
})
export class QuizStorageService {
    hasPlayed(date: string): boolean {
        return localStorage.getItem(`played_${date}`) === 'true';
    }

    getResults(date: string): QuizResults | null {
        const raw = localStorage.getItem(`results_${date}`);
        if (!raw) {
            return null;
        }
        try {
            return JSON.parse(raw) as QuizResults;
        } catch (error) {
            console.error('Error parsing saved quiz results:', error);
            return null;
        }
    }

    saveResults(date: string, results: QuizResults): void {
        localStorage.setItem(`played_${date}`, 'true');
        localStorage.setItem(`results_${date}`, JSON.stringify(results));
    }

    clearResults(date: string): void {
        localStorage.removeItem(`played_${date}`);
        localStorage.removeItem(`results_${date}`);
    }
}
