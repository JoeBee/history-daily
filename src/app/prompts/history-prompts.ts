import { potentialCategories, TriviaCategory } from './categories';

interface Question {
    id: number;
    question: string;
    correct_answer: string;
    user_answer?: string;
    score?: number;
    explanation?: string;
}


// DAILY QUESTIONS PROMPT -- Categories
export async function promptQuestionsGenerator_Categories(
    randomSeed: number,
    category: TriviaCategory): Promise<string> {

    // Days since 1-1-25


    const dailyQuestionsPrompt = `
        Generate 5 historical questions with their correct answers.
        **Crucially, ensure the correct answer is not a direct word or phrase found within the question itself. 
        
        - All questions must relate specifically the category, '${category.category}'
        - Questions should be based on the description, '${category.description}'
        
        - All questions must be easy to understand and answer.
        - All answers must start very easy and become more difficult.
        - The most difficult question should be at a 6th or 7th grade level.
        - Avoid answers that are merely a component or direct repetition of the question's phrasing.**
        - Each answer should be very short.
        - All questions asked should have an unambiguous correct answer.
        
        Format as JSON: {questions: [{id: number, question: string, correct_answer: string}]}
        `;

    // console.log('dailyQuestionsPrompt:', dailyQuestionsPrompt);
    return dailyQuestionsPrompt;

}


/*
// DAILY QUESTIONS PROMPT -- This Day in History
export async function promptQuestionsGenerator_ThisDayInHistory(
    previousQuestionsText: string,
    randomSeed: number): Promise<string> {

    // Use this random seed for variety: ${randomSeed}.

    // previousQuestionsText set here: getAllPreviousQuestionsHistory()

    // Get today's date in the format of "August 15, 2025" Easter Time Zone
    // const today = new Date();
    // const month = today.toLocaleString('default', { month: 'long' });
    // const day = today.getDate();
    // const year = today.getFullYear();
    // const todayDate = `${month} ${day}, ${year}`;
    const today = new Date();
    const estDate = new Date(today.toLocaleString("en-US", { timeZone: "America/New_York" }));
    const month = estDate.toLocaleString('default', { month: 'long' });
    const day = estDate.getDate();
    const todayDate = `${month} ${day}`;


    const dailyQuestionsPrompt = `
Generate 5 historical questions with their correct answers.
**Crucially, ensure the correct answer is not a direct word or phrase found within the question itself. 
- All questions must relate to this date in history, ${todayDate}.
- All questions must relate specifically to the date, ${todayDate}, and not to any other date.
- All questions must relate specifically to events that occurred on the date, ${todayDate}, and not to any other date.
- Do not ask questions that require the player to calculate a different date (e.g., "What happened 3 days before this date?").

- All questions must be easy to understand and answer.
- All answers must be easy to get.
- Avoid answers that are merely a component or direct repetition of the question's phrasing.**
- Each answer should be very short.
- All questions asked should have an unambiguous correct answer.

Format as JSON: {questions: [{id: number, question: string, correct_answer: string}]}
`;

    console.log('dailyQuestionsPrompt:', dailyQuestionsPrompt);
    return dailyQuestionsPrompt;

    // - Do not repeat any of these questions: "${previousQuestionsText}".
    // - The first 3 questions should be at a middle school level.
    //     - The fourth question should be at an 8th grade level.
    //     - The fifth question should be at an easy 9th grade level.
}
*/

export function promptAnswer(question: Question): string {
    return `
    Grade the following answer for historical accuracy.
    Partial credit is allowed if the answer is close to the correct answer.

    For dates, decuct 1 point for every year off, maximum deduction of 100 points for this question.
    For names, if the core identifier is present, partial credit is allowed.

    Partial credit for spelling errors.

    Ignore capitalization and punctuation. Do not deduct points for this. Do not deduct points for capitalization or punctuation.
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

