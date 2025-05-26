import { Injectable } from '@angular/core';

declare let gtag: Function;

@Injectable({
    providedIn: 'root'
})
export class AnalyticsService {
    constructor() { }

    public eventEmitter(
        eventName: string,
        eventCategory: string,
        eventAction: string,
        eventLabel?: string,
        eventValue?: number
    ) {
        gtag('event', eventName, {
            event_category: eventCategory,
            event_label: eventLabel,
            value: eventValue,
            event_action: eventAction
        });
    }

    public pageView(url: string) {
        gtag('config', 'G-TXRHMEW26P', {
            page_path: url
        });
    }

    // Quiz-specific tracking methods
    public trackQuizStart(quizId: string) {
        this.eventEmitter(
            'quiz_start',
            'quiz',
            'start',
            `quiz_${quizId}`
        );
    }

    public trackQuizComplete(quizId: string, score: number, totalQuestions: number) {
        this.eventEmitter(
            'quiz_complete',
            'quiz',
            'complete',
            `quiz_${quizId}`,
            score
        );
    }

    public trackQuestionAnswer(quizId: string, questionId: string, isCorrect: boolean, timeSpent: number) {
        this.eventEmitter(
            'question_answer',
            'quiz',
            isCorrect ? 'correct' : 'incorrect',
            `quiz_${quizId}_question_${questionId}`,
            timeSpent
        );
    }

    public trackFeatureInteraction(featureName: string, action: string) {
        this.eventEmitter(
            'feature_interaction',
            'engagement',
            action,
            featureName
        );
    }
} 