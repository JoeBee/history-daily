import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import type { Request, Response } from "express";
import { fetch as undiciFetch } from "undici";
import { potentialCategories, TriviaCategory } from "./categories";

admin.initializeApp();

const GEMINI_MODEL = "gemini-2.5-flash";
const QUIZ_TIMEZONE = "America/New_York";
const ALLOWED_ORIGINS = new Set<string>([
  "https://history-daily.com",
  "https://www.history-daily.com",
  "https://history-daily.web.app",
  "https://history-daily.firebaseapp.com",
  "http://localhost:4200",
]);

interface GenerateQuestionsRequest {
  category?: TriviaCategory;
  date?: string;
}

interface GeneratedQuestion {
  id: number;
  question: string;
  correct_answer: string;
}

interface GradeAnswerRequest {
  question?: string;
  correctAnswer?: string;
  userAnswer?: string;
}

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

/**
 * Apply allowlisted CORS headers and handle preflight / method validation.
 * Returns true if the handler has already sent a response.
 */
function handleCorsAndMethod(req: Request, res: Response): boolean {
  const origin = req.headers.origin;
  res.set("Vary", "Origin");

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
  } else if (origin) {
    res.status(403).json({ success: false, error: "Origin not allowed" });
    return true;
  }

  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, X-Firebase-AppCheck");
  res.set("Access-Control-Max-Age", "3600");

  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return true;
  }

  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Method Not Allowed" });
    return true;
  }

  return false;
}

/**
 * Verifies Firebase App Check token when ENFORCE_APP_CHECK="true" is set.
 */
async function verifyAppCheckIfEnforced(req: Request, res: Response): Promise<boolean> {
  if (process.env.ENFORCE_APP_CHECK !== "true") {
    return true;
  }

  const token = req.header("X-Firebase-AppCheck");
  if (!token) {
    res.status(401).json({ success: false, error: "Missing App Check token" });
    return false;
  }

  try {
    await admin.appCheck().verifyToken(token);
    return true;
  } catch (error) {
    console.warn("App Check verification failed:", error);
    res.status(401).json({ success: false, error: "Invalid App Check token" });
    return false;
  }
}

/**
 * Retrieve the Gemini API key from Firebase Functions secrets (with Firestore fallback).
 */
async function getGeminiApiKey(): Promise<string> {
  const secretKey = process.env.GEMINI_API_KEY;
  if (secretKey && secretKey !== "YOUR_API_KEY") {
    return secretKey;
  }

  const db = admin.firestore();
  const possiblePaths = [
    { collection: "config", doc: "api_keys", field: "gemini_api_key" },
    { collection: "config", doc: "api_keys", field: "apiKey" },
    { collection: "secrets", doc: "gemini", field: "api_key" },
    { collection: "secrets", doc: "gemini", field: "apiKey" },
    { collection: "config", doc: "gemini", field: "api_key" },
  ];

  for (const path of possiblePaths) {
    try {
      const docSnap = await db.collection(path.collection).doc(path.doc).get();
      if (docSnap.exists) {
        const data = docSnap.data();
        const apiKey = data?.[path.field] || data?.GEMINI_API_KEY || data?.geminiApiKey;
        if (typeof apiKey === "string" && apiKey.startsWith("AIza")) {
          return apiKey;
        }
      }
    } catch {
      continue;
    }
  }

  throw new Error(
    "GEMINI_API_KEY not configured. Set it using: firebase functions:secrets:set GEMINI_API_KEY"
  );
}

/**
 * Call the Gemini REST API directly with an API key header (avoiding ADC/OAuth conflicts).
 */
async function callGeminiApi(
  prompt: string,
  generationConfig: Record<string, number>
): Promise<{ text: string; fullResponse: GeminiCandidateResponse }> {
  const apiKey = await getGeminiApiKey();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const response = await undiciFetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      generationConfig,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Gemini API error: ${response.status}`, errorText);
    throw new Error(`Generative Language API error: ${response.status} - ${errorText}`);
  }

  const result = (await response.json()) as GeminiCandidateResponse;
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

  if (!text) {
    throw new Error("No text in response from Gemini API");
  }

  return { text, fullResponse: result };
}

function buildDailyQuestionsPrompt(category: TriviaCategory): string {
  return `Generate 5 historical trivia questions with their correct answers.
Crucially, ensure the correct answer is not a direct word or phrase found within the question itself.

- All questions must relate specifically to the category: "${category.category}"
- Questions should be based on the description: "${category.description}"
- All questions must be clear and easy to understand.
- Questions must start very easy and become progressively more difficult.
- The most difficult question should be at a 6th or 7th grade level.
- Avoid answers that are merely a component or direct repetition of the question's phrasing.
- Each answer should be very short (under 35 characters).
- All questions must have an unambiguous correct answer.

Respond ONLY with valid JSON in this exact format:
{"questions": [{"id": 1, "question": "...", "correct_answer": "..."}]}`;
}

function getTodayIsoInQuizTimezone(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: QUIZ_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getCategoryForDate(dateIso: string): TriviaCategory {
  const [year, month, day] = dateIso.split("-").map(Number);
  const startUtc = Date.UTC(2025, 0, 1);
  const targetUtc = Date.UTC(year, month - 1, day);
  const daysSinceStart = Math.floor((targetUtc - startUtc) / (1000 * 60 * 60 * 24));
  const total = potentialCategories.length;
  const index = ((daysSinceStart % total) + total) % total;
  return potentialCategories[index];
}

function parseQuestionsJson(rawText: string): GeneratedQuestion[] {
  const cleaned = rawText.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(cleaned) as { questions?: GeneratedQuestion[] };
  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error("Invalid Gemini JSON format: missing questions array");
  }
  return parsed.questions;
}

/**
 * Scheduled job: pre-generates today's quiz at midnight America/New_York
 * so the first player never waits on Gemini and daily_data can stay client read-only.
 */
export const generateDailyQuizScheduled = functions.runWith({
  secrets: ["GEMINI_API_KEY"],
}).pubsub
  .schedule("0 0 * * *")
  .timeZone(QUIZ_TIMEZONE)
  .onRun(async () => {
    const todayIso = getTodayIsoInQuizTimezone();
    const docRef = admin.firestore().collection("daily_data").doc(todayIso);
    const existingDoc = await docRef.get();

    if (existingDoc.exists) {
      console.log(`Daily quiz for ${todayIso} already exists; skipping.`);
      return null;
    }

    const todaysCategory = getCategoryForDate(todayIso);
    const prompt = buildDailyQuestionsPrompt(todaysCategory);
    const { text } = await callGeminiApi(prompt, {
      temperature: 1.0,
      maxOutputTokens: 2048,
    });

    const questions = parseQuestionsJson(text);
    await docRef.set({
      date: todayIso,
      questions,
      todaysCategory,
    });

    console.log(`Generated daily quiz for ${todayIso} (${todaysCategory.category}).`);
    return null;
  });

/**
 * Generate daily history questions server-side (prevents open arbitrary-prompt abuse).
 */
export const generateQuestions = functions.runWith({
  secrets: ["GEMINI_API_KEY"],
}).https.onRequest(async (req, res) => {
  if (handleCorsAndMethod(req, res)) {
    return;
  }

  if (!(await verifyAppCheckIfEnforced(req, res))) {
    return;
  }

  const body = (req.body ?? {}) as GenerateQuestionsRequest;
  const categoryName = body.category?.category?.trim() ?? "";
  const categoryDescription = body.category?.description?.trim() ?? "";
  const date = body.date?.trim();

  if (
    !categoryName ||
    !categoryDescription ||
    categoryName.length > 100 ||
    categoryDescription.length > 300
  ) {
    res.status(400).json({
      success: false,
      error: "A valid category name and description are required.",
    });
    return;
  }

  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({
      success: false,
      error: "Invalid date format. Expected YYYY-MM-DD.",
    });
    return;
  }

  try {
    // If today's quiz already exists in Firestore, return it instead of re-generating
    if (date) {
      const existingDoc = await admin.firestore().collection("daily_data").doc(date).get();
      if (existingDoc.exists) {
        const existingData = existingDoc.data();
        const existingQuestions = existingData?.questions;
        if (Array.isArray(existingQuestions) && existingQuestions.length > 0) {
          res.status(200).json({
            success: true,
            text: JSON.stringify({ questions: existingQuestions }),
          });
          return;
        }
      }
    }

    const prompt = buildDailyQuestionsPrompt({
      category: categoryName,
      description: categoryDescription,
    });

    const { text, fullResponse } = await callGeminiApi(prompt, {
      temperature: 1.0,
      maxOutputTokens: 2048,
    });

    if (date) {
      try {
        const questions = parseQuestionsJson(text);
        await admin.firestore().collection("daily_data").doc(date).set({
          date,
          questions,
          todaysCategory: {
            category: categoryName,
            description: categoryDescription,
          },
        });
      } catch (persistError) {
        console.warn("Could not persist generated quiz to Firestore:", persistError);
      }
    }

    res.status(200).json({
      success: true,
      text,
      fullResponse,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to generate questions";
    console.error("Error in generateQuestions:", error);
    res.status(500).json({
      success: false,
      error: message,
    });
  }
});

/**
 * Grade a quiz answer using Gemini API.
 */
export const gradeAnswer = functions.runWith({
  secrets: ["GEMINI_API_KEY"],
}).https.onRequest(async (req, res) => {
  if (handleCorsAndMethod(req, res)) {
    return;
  }

  if (!(await verifyAppCheckIfEnforced(req, res))) {
    return;
  }

  const body = (req.body ?? {}) as GradeAnswerRequest;
  const question = body.question?.trim() ?? "";
  const correctAnswer = body.correctAnswer?.trim() ?? "";
  const userAnswer = body.userAnswer?.trim() ?? "";

  if (
    !question ||
    !correctAnswer ||
    !userAnswer ||
    question.length > 500 ||
    correctAnswer.length > 100 ||
    userAnswer.length > 100
  ) {
    res.status(400).json({
      success: false,
      error: "Valid question, correctAnswer, and userAnswer fields are required.",
    });
    return;
  }

  try {
    const prompt = `Grade this answer. Give partial credit if close.

Rules:
- Dates: -1 point per year off (max -100)
- Names: Partial credit if main name is present
- Ignore spelling, capitalization, punctuation

Format (respond with ONLY these two lines):
Score: [0-100]
Explanation: [Provide a clear, informative explanation. If correct, explain why it's right. If incorrect or partially correct, explain what was wrong and what the correct answer is. Include relevant context or reasoning for the score given.]

Question: "${question}"
User's Answer: "${userAnswer}"
Correct Answer: "${correctAnswer}"`;

    const { text, fullResponse } = await callGeminiApi(prompt, {
      temperature: 0.0,
      maxOutputTokens: 1000,
      candidateCount: 1,
    });

    res.status(200).json({
      success: true,
      text,
      fullResponse,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to grade answer";
    console.error("Error in gradeAnswer:", error);
    res.status(500).json({
      success: false,
      error: message,
    });
  }
});
