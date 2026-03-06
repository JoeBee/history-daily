import { Injectable } from '@angular/core';
import { getApps, initializeApp } from 'firebase/app';
import { environment } from '@environments/environment';

@Injectable({
  providedIn: 'root'
})
export class GeminiService {
  private functionsUrl: string;

  constructor() {
    if (getApps().length === 0) {
      initializeApp(environment.firebase);
    }

    // Get the functions URL - use the project ID from Firebase config
    // Firebase Functions URL format: https://REGION-PROJECT_ID.cloudfunctions.net/FUNCTION_NAME
    const projectId = environment.firebase.projectId;
    const region = 'us-central1'; // Default region - must match firebase.json if specified

    // Construct the base URL correctly (no double dashes)
    this.functionsUrl = `https://${region}-${projectId}.cloudfunctions.net`;
  }

  /**
   * Generate questions using Gemini API via Firebase Functions
   */
  async generateQuestions(prompt: string, model: string = 'gemini-1.5-pro', temperature: number = 1.0): Promise<string> {
    try {
      const url = `${this.functionsUrl}/generateQuestions`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          model,
          temperature
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json() as {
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
      };

      if (data.success && data.text) {
        return data.text;
      } else if (data.success && data.fullResponse) {
        // Fallback: extract text from full response
        const responseText = data.fullResponse.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!responseText) {
          throw new Error('No text in response');
        }
        return responseText;
      } else {
        throw new Error(data.error || 'Invalid response format');
      }
    } catch (error: unknown) {
      console.error('Error calling generateQuestions function:', error);
      throw error;
    }
  }

  /**
   * Grade an answer using Gemini API via Firebase Functions
   */
  async gradeAnswer(question: string, correctAnswer: string, userAnswer: string): Promise<string> {
    try {
      const url = `${this.functionsUrl}/gradeAnswer`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question,
          correctAnswer,
          userAnswer
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json() as {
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
      };

      if (data.success && data.text) {
        return data.text;
      } else if (data.success && data.fullResponse) {
        // Fallback: extract text from full response
        const responseText = data.fullResponse.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!responseText) {
          throw new Error('No text in response');
        }
        return responseText;
      } else {
        throw new Error(data.error || 'Invalid response format');
      }
    } catch (error: unknown) {
      console.error('Error calling gradeAnswer function:', error);
      throw error;
    }
  }
}

