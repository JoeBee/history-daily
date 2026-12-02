import { Injectable } from '@angular/core';
import { getApps, initializeApp, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, Firestore } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { TriviaCategory } from '@app/prompts/categories';
import { Question, QuizResults } from '../models/quiz.models';

const DEFAULT_TIMEOUT_MS = 10000;

@Injectable({
    providedIn: 'root'
})
export class FirestoreService {
    private db: Firestore;

    constructor() {
        const app = getApps().length === 0 ? initializeApp(environment.firebase) : getApp();
        this.db = getFirestore(app);
    }

    getFirestore(): Firestore {
        return this.db;
    }

    async getDailyQuiz(date: string): Promise<QuizResults | null> {
        const docRef = doc(this.db, 'daily_data', date);
        const docSnapshot = await this.withTimeout(
            getDoc(docRef),
            DEFAULT_TIMEOUT_MS,
            'getDailyQuiz'
        );

        if (!docSnapshot.exists()) {
            return null;
        }
        return docSnapshot.data() as QuizResults;
    }

    async saveDailyQuiz(
        date: string,
        questions: Question[],
        todaysCategory: TriviaCategory | null
    ): Promise<void> {
        await setDoc(doc(this.db, 'daily_data', date), {
            date,
            questions,
            todaysCategory
        });
    }

    async getCategoryFromFirebase(date: string): Promise<TriviaCategory | null> {
        try {
            const data = await this.getDailyQuiz(date);
            return data?.todaysCategory ?? null;
        } catch (error) {
            console.error('Error retrieving category from Firebase:', error);
            return null;
        }
    }

    private withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
        return Promise.race([
            promise,
            new Promise<T>((_, reject) =>
                setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
            )
        ]);
    }
}
