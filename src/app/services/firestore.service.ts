import { Injectable } from '@angular/core';
import { getApps, initializeApp, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, Firestore } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { TriviaCategory } from '@app/prompts/categories';
import { QuizResults } from '../models/quiz.models';

@Injectable({
    providedIn: 'root'
})
export class FirestoreService {
    private db: Firestore;

    constructor() {
        const app = getApps().length === 0 ? initializeApp(environment.firebase) : getApp();
        this.db = getFirestore(app);
    }

    /**
     * Gets the Firestore instance
     * @returns Firestore instance
     */
    getFirestore(): Firestore {
        return this.db;
    }

    /**
     * Retrieves today's category from Firestore database
     * @param date - The date in ISO format (e.g., '2025-01-15')
     * @returns Promise<TriviaCategory | null> - The category for the given date
     */
    private withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
        return Promise.race([
            promise,
            new Promise<T>((_, reject) =>
                setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
            )
        ]);
    }

    async getCategoryFromFirebase(date: string): Promise<TriviaCategory | null> {
        try {
            const docRef = doc(this.db, 'daily_data', date);
            const docSnapshot = await this.withTimeout(getDoc(docRef), 10000, 'getCategoryFromFirebase');

            if (docSnapshot.exists()) {
                const data = docSnapshot.data() as QuizResults;
                return data.todaysCategory ?? null;
            }

            return null;
        } catch (error) {
            console.error('Error retrieving category from Firebase:', error);
            return null;
        }
    }
}
