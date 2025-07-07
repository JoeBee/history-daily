interface Question {
    id: number;
    question: string;
    correct_answer: string;
    user_answer?: string;
    score?: number;
    explanation?: string;
}

export async function promptGenerator(
    previousQuestionsText: string,
    randomSeed: number): Promise<string> {

    // Use this random seed for variety: ${randomSeed}.

    // previousQuestionsText set here: getAllPreviousQuestionsHistory()

    return `
Generate 5 historical questions with their correct answers.
**Crucially, ensure the correct answer is not a direct word or phrase found within the question itself. 
- Avoid answers that are merely a component or direct repetition of the question's phrasing.**
- Each answer should be very short.
- All questions asked should have an unambiguous correct answer.

- The first 3 questions should be at a middle school level.
- The fourth question should be at an 8th grade level.
- The fifth question should be at an easy 9th grade level.
- Do not repeat any of these questions: "${previousQuestionsText}".

Format as JSON: {questions: [{id: number, question: string, correct_answer: string}]}
`;
}

export function promptAnswer(question: Question): string {
    return `
    Grade the following answer for historical accuracy.
    Partial credit is allowed if the answer is close to the correct answer.

    For dates, decuct 1 point for every year off, maximum deduction of 100 points for this question.
    For names, if the core identifier is present, partial credit is allowed.

    Partial credit for spelling errors.

    Do not deduct points for the user's answer not being in the exact same format as the correct answer.
    Do not deduct points for capitalization.
    Do not deduct points for punctuation.
    Please provide your response in the following format:
    Score: [number between 0-100].
    Explanation: [brief explanation of the grade].

    'Explanation' should explain the grade in a way that is easy to understand and provide the correct answer.

    - Question: "${question.question}" 
    - Correct Answer: "${question.correct_answer}" 
    - User Answer: "${question.user_answer}"`;;
}

