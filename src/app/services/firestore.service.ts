import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc as getFirestoreDoc } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { TriviaCategory } from '@app/prompts/categories';

interface QuizResults {
    date: string;
    questions: any[];
    totalScore: number;
    todaysCategory: TriviaCategory;
}

@Injectable({
    providedIn: 'root'
})
export class FirestoreService {
    private db: any;

    constructor() {
        // Initialize Firebase
        const app = initializeApp(environment.firebase);
        this.db = getFirestore(app);
    }

    /**
     * Retrieves today's category from Firestore database
     * @param date - The date in ISO format (e.g., '2025-01-15')
     * @returns Promise<TriviaCategory | null> - The category for the given date
     */
    async getCategoryFromFirebase(date: string): Promise<TriviaCategory | null> {
        try {
            const docRef = doc(this.db, 'daily_data', date);
            const docFromFirestore = await getFirestoreDoc(docRef);

            if (docFromFirestore.exists()) {
                const data = docFromFirestore.data() as QuizResults;
                return data.todaysCategory;
            }

            return null;
        } catch (error) {
            console.error('Error retrieving category from Firebase:', error);
            return null;
        }
    }
}
