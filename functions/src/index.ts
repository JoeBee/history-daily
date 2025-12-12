import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { fetch as undiciFetch } from "undici";

// Initialize Firebase Admin (needed for Firestore if used elsewhere)
admin.initializeApp();

// Use undici fetch instead of Node.js built-in fetch to avoid automatic ADC injection
// Node.js fetch in Firebase Functions automatically uses Application Default Credentials
// which causes OAuth scope errors. undici gives us explicit control.
const safeFetch = undiciFetch;

// Note: We use API key authentication for Gemini API, not service account OAuth
// This avoids the "insufficient authentication scopes" error
// IMPORTANT: We use direct REST API calls with API key to avoid OAuth credential conflicts
// The @google/generative-ai SDK may pick up Application Default Credentials in Firebase Functions

/**
 * Get Gemini API key from multiple sources
 * Priority: 1. Secret 2. Firestore 3. Config 4. Environment variable 5. Fallback
 */
async function getGeminiApiKey(): Promise<string> {
  // Try Firebase Functions secrets first (recommended)
  // To set: firebase functions:secrets:set GEMINI_API_KEY
  const secretKey = process.env.GEMINI_API_KEY;
  if (secretKey && secretKey !== "YOUR_API_KEY") {
    return secretKey;
  }

  // Try Firestore (common locations)
  try {
    const db = admin.firestore();

    // Try common Firestore locations for API keys
    const possiblePaths = [
      { collection: 'config', doc: 'api_keys', field: 'gemini_api_key' },
      { collection: 'config', doc: 'api_keys', field: 'apiKey' },
      { collection: 'secrets', doc: 'gemini', field: 'api_key' },
      { collection: 'secrets', doc: 'gemini', field: 'apiKey' },
      { collection: 'settings', doc: 'api', field: 'gemini_api_key' },
      { collection: 'api_config', doc: 'gemini', field: 'api_key' },
      { collection: 'config', doc: 'gemini', field: 'api_key' },
    ];

    for (const path of possiblePaths) {
      try {
        const docRef = db.collection(path.collection).doc(path.doc);
        const docSnap = await docRef.get();

        if (docSnap.exists) {
          const data = docSnap.data();
          const apiKey = data?.[path.field] || data?.GEMINI_API_KEY || data?.geminiApiKey;

          if (apiKey && typeof apiKey === 'string' && apiKey.startsWith('AIza')) {
            console.log(`Found API key in Firestore: ${path.collection}/${path.doc}/${path.field}`);
            return apiKey;
          }
        }
      } catch (err) {
        // Continue to next path
        continue;
      }
    }
  } catch (err) {
    console.warn('Error reading from Firestore:', err);
  }

  // Try Firebase config (legacy method)
  const configKey = functions.config().gemini?.api_key;
  if (configKey && configKey !== "YOUR_API_KEY") {
    return configKey;
  }

  // Fallback to hardcoded key (should be replaced with secret)
  const fallbackKey: string = "AIzaSyB7Bdz-VrkQgHoyv_3KXjwytG-LU-i8dJ4";
  if (fallbackKey && fallbackKey.length > 0) {
    console.warn("Using fallback API key. Consider setting GEMINI_API_KEY as a Firebase secret.");
    return fallbackKey;
  }

  throw new Error("GEMINI_API_KEY not configured. Please set it using: firebase functions:secrets:set GEMINI_API_KEY");
}

interface GenerateContentRequest {
  prompt: string;
  model?: string;
  temperature?: number;
}

interface GradeAnswerRequest {
  question: string;
  correctAnswer: string;
  userAnswer: string;
}

/**
 * Generate questions using Gemini API via Vertex AI
 * Using onRequest with CORS support
 */
export const generateQuestions = functions.runWith({
  secrets: ['GEMINI_API_KEY']
}).https.onRequest(
  async (req, res) => {
    // Enable CORS - must be set before any response
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '3600'
    };

    // Set CORS headers
    Object.keys(corsHeaders).forEach(key => {
      res.set(key, corsHeaders[key as keyof typeof corsHeaders]);
    });

    // Handle preflight requests
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    // Only allow POST
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const data = req.body as GenerateContentRequest;

    try {
      // Get API key using helper function
      const apiKey = await getGeminiApiKey();
      console.log("Using API key authentication (first 10 chars):", apiKey.substring(0, 10) + "...");

      const model = data.model || "gemini-flash-latest";
      // Use direct REST API with API key in URL query parameter
      // This ensures we ONLY use API key auth and avoid any OAuth credentials
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const requestBody = {
        contents: [
          {
            role: "user",
            parts: [{ text: data.prompt }],
          },
        ],
        generationConfig: {
          temperature: data.temperature || 1.0,
          maxOutputTokens: 2048,
        },
      };

      // CRITICAL: Ensure we're NOT using Application Default Credentials
      // Firebase Functions may have ADC configured, which causes OAuth scope errors
      // We explicitly use ONLY API key authentication via URL parameter
      const originalCredentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;

      try {
        // Temporarily unset ADC environment variables to prevent OAuth
        if (originalCredentials) {
          delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
          console.log("Temporarily disabled GOOGLE_APPLICATION_CREDENTIALS");
        }

        // Use undici fetch which doesn't automatically inject ADC credentials
        // Make request with ONLY API key in URL - explicitly NO Authorization header
        // The API key in the URL query parameter is sufficient for authentication
        const response = await safeFetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // CRITICAL: Do NOT include Authorization header - this would trigger OAuth
            // The API key in the URL is sufficient
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`Gemini API error: ${response.status}`, errorText);
          throw new Error(`Generative Language API error: ${response.status} - ${errorText}`);
        }

        const result = await response.json() as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string }>;
            };
          }>;
        };

        // Extract text from Generative Language API response
        const responseText = result.candidates?.[0]?.content?.parts?.[0]?.text || "";

        if (!responseText || responseText.trim().length === 0) {
          throw new Error("No text in response from Gemini API");
        }

        res.status(200).json({
          success: true,
          text: responseText,
          fullResponse: result
        });
      } finally {
        // Restore original credentials if they existed
        if (originalCredentials !== undefined) {
          process.env.GOOGLE_APPLICATION_CREDENTIALS = originalCredentials;
        }
      }
    } catch (error: any) {
      console.error("Error in generateQuestions:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to generate questions"
      });
    }
  }
);

/**
 * Grade an answer using Gemini API via Vertex AI
 * Using onRequest with CORS support
 */
export const gradeAnswer = functions.runWith({
  secrets: ['GEMINI_API_KEY']
}).https.onRequest(
  async (req, res) => {
    // Enable CORS - must be set before any response
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '3600'
    };

    // Set CORS headers
    Object.keys(corsHeaders).forEach(key => {
      res.set(key, corsHeaders[key as keyof typeof corsHeaders]);
    });

    // Handle preflight requests
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    // Only allow POST
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const data = req.body as GradeAnswerRequest;

    try {
      // Get API key using helper function
      const apiKey = await getGeminiApiKey();
      console.log("Using API key authentication (first 10 chars):", apiKey.substring(0, 10) + "...");

      const prompt = `
Grade the following answer for historical accuracy.
Partial credit is allowed if the answer is close to the correct answer.

For dates, deduct 1 point for every year off, maximum deduction of 100 points for this question.
For names, if the core identifier is present, partial credit is allowed.
Partial credit for spelling errors.
Ignore capitalization and punctuation. Do not deduct points for this.

Please provide your response in the following format:
Score: [number between 0-100].
Explanation: [brief explanation of the grade].

- Question: "${data.question}" 
- Correct Answer: "${data.correctAnswer}" 
- User Answer: "${data.userAnswer}"
        `;

      const model = "gemini-flash-latest";
      // Use direct REST API with API key in URL query parameter
      // This ensures we ONLY use API key auth and avoid any OAuth credentials
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const requestBody = {
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.0,
          maxOutputTokens: 512,
        },
      };

      // CRITICAL: Ensure we're NOT using Application Default Credentials
      // Firebase Functions may have ADC configured, which causes OAuth scope errors
      // We explicitly use ONLY API key authentication via URL parameter
      const originalCredentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;

      try {
        // Temporarily unset ADC environment variables to prevent OAuth
        if (originalCredentials) {
          delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
          console.log("Temporarily disabled GOOGLE_APPLICATION_CREDENTIALS");
        }

        // Use undici fetch which doesn't automatically inject ADC credentials
        // Make request with ONLY API key in URL - explicitly NO Authorization header
        // The API key in the URL query parameter is sufficient for authentication
        const response = await safeFetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // CRITICAL: Do NOT include Authorization header - this would trigger OAuth
            // The API key in the URL is sufficient
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`Gemini API error: ${response.status}`, errorText);
          throw new Error(`Generative Language API error: ${response.status} - ${errorText}`);
        }

        const result = await response.json() as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string }>;
            };
          }>;
        };

        // Extract text from Generative Language API response
        const responseText = result.candidates?.[0]?.content?.parts?.[0]?.text || "";

        if (!responseText || responseText.trim().length === 0) {
          throw new Error("No text in response from Gemini API");
        }

        res.status(200).json({
          success: true,
          text: responseText,
          fullResponse: result
        });
      } finally {
        // Restore original credentials if they existed
        if (originalCredentials !== undefined) {
          process.env.GOOGLE_APPLICATION_CREDENTIALS = originalCredentials;
        }
      }
    } catch (error: any) {
      console.error("Error in gradeAnswer:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to grade answer"
      });
    }
  }
);

