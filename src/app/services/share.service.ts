import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TriviaCategory } from '@app/prompts/categories';
import { DateTime } from 'luxon';
import { QuizResults } from '../models/quiz.models';
import { getScoreEmoji } from '../utils/quiz.utils';

@Injectable({
    providedIn: 'root'
})
export class ShareService {
    constructor(private snackBar: MatSnackBar) { }

    shareResults(results: QuizResults | null, category: TriviaCategory | null): void {
        if (!results) {
            return;
        }

        const shareText = this.generateShareText(results, category);

        navigator.clipboard.writeText(shareText).then(() => {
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

    private generateShareText(results: QuizResults, category: TriviaCategory | null): string {
        const formattedDate = DateTime.fromISO(results.date).toFormat('MM-dd-yyyy');
        let body = `My History Daily Results for ${formattedDate}\n\n`;

        if (category) {
            body += `🌍 Today's Category: ${category.category}\n\n`;
        }

        let totalScore = 0;
        results.questions.forEach((q, index) => {
            const score = q.score ?? 0;
            const emoji = getScoreEmoji(score);
            body += `Q${index + 1}: ${score} ${emoji}\n`;
            totalScore += score;
        });

        const perfectScore = results.questions.length * 100;
        const averageScore = results.questions.length > 0 ? totalScore / results.questions.length : 0;
        const overallEmoji = results.totalScore === perfectScore ? '👑' : getScoreEmoji(averageScore);

        body += `\nTotal Score: ${results.totalScore} ${overallEmoji}`;
        body += results.totalScore === perfectScore ? '👑👑👑👑\n\n' : '\n\n';
        body += '📜 Take your own daily history quiz at https://history-daily.com/\n';

        return body;
    }
}
