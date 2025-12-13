import { TriviaCategory } from './categories';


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

    return dailyQuestionsPrompt;
}

