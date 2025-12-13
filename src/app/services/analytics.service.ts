import { Injectable } from '@angular/core';

declare let gtag: Function;

@Injectable({
    providedIn: 'root'
})
export class AnalyticsService {
    constructor() { }

    private readonly GA_MEASUREMENT_ID = 'G-TXRHMEW26P';

    public eventEmitter(
        eventName: string,
        eventCategory: string,
        eventAction: string,
        eventLabel?: string,
        eventValue?: number
    ): void {
        if (typeof gtag !== 'undefined') {
            gtag('event', eventName, {
                event_category: eventCategory,
                event_label: eventLabel,
                value: eventValue,
                event_action: eventAction
            });
        }
    }

    public pageView(url: string): void {
        if (typeof gtag !== 'undefined') {
            gtag('config', this.GA_MEASUREMENT_ID, {
                page_path: url
            });
        }
    }

    // Quiz-specific tracking methods
    public trackQuizStart(quizId: string): void {
        this.eventEmitter(
            'quiz_start',
            'quiz',
            'start',
            `quiz_${quizId}`
        );
    }

    public trackQuizComplete(quizId: string, score: number, totalQuestions: number): void {
        this.eventEmitter(
            'quiz_complete',
            'quiz',
            'complete',
            `quiz_${quizId}`,
            score
        );
    }

    public trackQuestionAnswer(quizId: string, questionId: string, isCorrect: boolean, timeSpent: number): void {
        this.eventEmitter(
            'question_answer',
            'quiz',
            isCorrect ? 'correct' : 'incorrect',
            `quiz_${quizId}_question_${questionId}`,
            timeSpent
        );
    }

    public trackFeatureInteraction(featureName: string, action: string): void {
        this.eventEmitter(
            'feature_interaction',
            'engagement',
            action,
            featureName
        );
    }
} 