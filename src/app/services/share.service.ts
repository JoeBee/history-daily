import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TriviaCategory } from '@app/prompts/categories';
import { DateTime } from 'luxon';
import { FirestoreService } from './firestore.service';
import { Question, QuizResults } from '../models/quiz.models';

@Injectable({
    providedIn: 'root'
})
export class ShareService {
    constructor(
        private snackBar: MatSnackBar,
        private firestoreService: FirestoreService
    ) { }

    shareResults(results: QuizResults | null, category: TriviaCategory | null): void {
        if (!results) {
            return;
        }

        const emailBody = this.generateEmailBody(results, category);

        // Copy to clipboard
        navigator.clipboard.writeText(emailBody).then(() => {
            this.snackBar.open('Results copied to clipboard', 'Close', {
                duration: 2000,
                horizontalPosition: 'center',
                verticalPosition: 'bottom'
            });
        }).catch(() => {
            this.snackBar.open('Failed to copy results', 'Close', {
                duration: 2000,
                horizontalPosition: 'center',
                verticalPosition: 'bottom'
            });
        });
    }

    private getScoreEmoji(score: number): string {
        if (score === 100) return '🏆';
        if (score >= 90) return '🌟';  // Star 
        if (score >= 75) return '✨';  // Sparkles
        if (score >= 60) return '😊';  // Smiling face
        if (score >= 40) return '👍';  // Thumbs up
        if (score >= 20) return '😕';
        return '📖';  // Book
    }

    private generateEmailBody(results: QuizResults, category: TriviaCategory | null): string {
        const formattedDate = DateTime.fromISO(results.date).toFormat('MM-dd-yyyy');
        let body = `My History Daily Results for ${formattedDate}\n\n`;

        if (category) {
            body += `🌍 Today's Category: ${category.category}\n\n`;
        } else {
            body += '\n';
        }

        let totalScore = 0;
        results.questions.forEach((q, index) => {
            const score = q.score ?? 0;
            const emoji = this.getScoreEmoji(score);
            body += `Q${index + 1}: ${score} ${emoji}\n`;
            totalScore += score;
        });

        const PERFECT_SCORE = 500;
        const averageScore = totalScore / results.questions.length;
        let overallEmoji = results.totalScore === PERFECT_SCORE ? '👑' : this.getScoreEmoji(averageScore);

        body += `\nTotal Score: ${results.totalScore} ${overallEmoji}`;
        body += results.totalScore === PERFECT_SCORE ? `👑👑👑👑\n\n` : '\n\n';
        body += `📜 Take your own daily history quiz at https://history-daily.com/\n`;

        return body;
    }
}

