import { Injectable } from '@angular/core';
import { addDoc, collection } from 'firebase/firestore';
import { environment } from '@environments/environment';
import { FirestoreService } from './firestore.service';

@Injectable({
    providedIn: 'root'
})
export class ErrorLoggingService {
    constructor(private firestoreService: FirestoreService) { }

    async logError(
        error: unknown,
        context: string,
        additionalInfo: Record<string, unknown> = {}
    ): Promise<void> {
        try {
            const db = this.firestoreService.getFirestore();
            const cleanedAdditionalInfo = this.removeUndefined(additionalInfo) as Record<string, unknown>;

            const errorLog = {
                timestamp: new Date().toISOString(),
                context,
                error: error instanceof Error
                    ? {
                        message: error.message,
                        stack: error.stack,
                        name: error.name
                    }
                    : {
                        message: String(error),
                        name: 'Error'
                    },
                environment: environment.production ? 'production' : 'development',
                userAgent: navigator.userAgent,
                ...cleanedAdditionalInfo
            };

            const cleanedLog = this.removeUndefined(errorLog) as Record<string, unknown>;
            await addDoc(collection(db, 'error_logs'), cleanedLog);
        } catch (logError) {
            console.error('Failed to log error to Firebase:', logError);
        }
    }

    private removeUndefined(obj: unknown): unknown {
        if (obj === null || obj === undefined) {
            return null;
        }
        if (Array.isArray(obj)) {
            return obj.map(item => this.removeUndefined(item));
        }
        if (typeof obj === 'object') {
            const cleaned: Record<string, unknown> = {};
            const record = obj as Record<string, unknown>;
            for (const key of Object.keys(record)) {
                if (record[key] !== undefined) {
                    cleaned[key] = this.removeUndefined(record[key]);
                }
            }
            return cleaned;
        }
        return obj;
    }
}
