import { Injectable } from '@angular/core';
import { getApps, initializeApp } from 'firebase/app';
import { environment } from '@environments/environment';
import { TriviaCategory } from '@app/prompts/categories';

interface FunctionApiResponse {
  success: boolean;
  text?: string;
  fullResponse?: {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  error?: string;
}

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 5000;

@Injectable({
  providedIn: 'root'
})
export class GeminiService {
  private readonly functionsUrl: string;

  constructor() {
    if (getApps().length === 0) {
      initializeApp(environment.firebase);
    }

    const projectId = environment.firebase.projectId;
    const region = 'us-central1';
    this.functionsUrl = `https://${region}-${projectId}.cloudfunctions.net`;
  }

  async generateQuestions(
    category: TriviaCategory,
    date: string,
    onRetry?: (waitMs: number, attempt: number) => void
  ): Promise<string> {
    return this.retryWithBackoff(
      () => this.callFunction('generateQuestions', { category, date }),
      DEFAULT_MAX_RETRIES,
      onRetry
    );
  }

  async gradeAnswer(
    question: string,
    correctAnswer: string,
    userAnswer: string,
    onRetry?: (waitMs: number, attempt: number) => void
  ): Promise<string> {
    return this.retryWithBackoff(
      () => this.callFunction('gradeAnswer', { question, correctAnswer, userAnswer }),
      DEFAULT_MAX_RETRIES,
      onRetry
    );
  }

  isQuotaError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const errorObj = error as Record<string, unknown>;
    const errorObjError = errorObj['error'] as Record<string, unknown> | undefined;
    const errorObjResponse = errorObj['response'] as Record<string, unknown> | undefined;
    const responseError = errorObjResponse?.['error'] as Record<string, unknown> | undefined;

    const errorMessage = (
      (errorObj['message'] as string) ||
      (errorObjError?.['message'] as string) ||
      (errorObj['statusText'] as string) ||
      (responseError?.['message'] as string) ||
      String(error) ||
      ''
    ).toLowerCase();

    const statusCode = errorObj['status'] || errorObj['code'] || errorObjResponse?.['status'];

    return errorMessage.includes('quota') ||
      errorMessage.includes('resource_exhausted') ||
      errorMessage.includes('rate limit') ||
      statusCode === 429 ||
      statusCode === 'RESOURCE_EXHAUSTED';
  }

  private async callFunction(endpointName: string, payload: Record<string, unknown>): Promise<string> {
    const response = await fetch(`${this.functionsUrl}/${endpointName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      const err = new Error(`HTTP error! status: ${response.status}, message: ${errorText}`) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }

    const data = (await response.json()) as FunctionApiResponse;

    if (data.success && data.text) {
      return data.text;
    }

    if (data.success && data.fullResponse) {
      const fallbackText = data.fullResponse.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (fallbackText) {
        return fallbackText;
      }
      throw new Error('No text in response');
    }

    throw new Error(data.error || 'Invalid response format');
  }

  private extractRetryDelay(error: unknown): number {
    if (!error || typeof error !== 'object') {
      return DEFAULT_RETRY_DELAY_MS;
    }

    const errorObj = error as Record<string, unknown>;
    const errorMessage = (errorObj['message'] as string) || String(error) || '';
    const match = errorMessage.match(/Please retry in ([\d.]+)s/i) ||
      errorMessage.match(/retry.*?(\d+\.?\d*)\s*second/i);

    if (match?.[1]) {
      return Math.ceil(parseFloat(match[1])) * 1000;
    }

    return DEFAULT_RETRY_DELAY_MS;
  }

  private async retryWithBackoff<T>(
    apiCall: () => Promise<T>,
    maxRetries: number,
    onRetry?: (waitMs: number, attempt: number) => void
  ): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await apiCall();
      } catch (error: unknown) {
        lastError = error;

        if (this.isQuotaError(error) && attempt < maxRetries) {
          const waitTime = this.extractRetryDelay(error) + attempt * 1000;
          onRetry?.(waitTime, attempt + 1);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        throw error;
      }
    }

    throw lastError;
  }
}
