# History Daily

A Progressive Web App (PWA) that provides daily history quizzes, similar to Wordle. Test your historical knowledge with 5 questions each day!

## Features

- Daily history quiz with 5 questions
- AI-powered answer grading using Google's Gemini AI
- Dark/Light mode support
- Responsive design for both mobile and desktop
- Local storage for daily results
- Share results via email
- No authentication required
- Progressive Web App (PWA) support

## Technical Stack

- Angular (Latest version)
- TypeScript
- Angular Material
- Bootstrap
- Firebase (Firestore)
- Google Gemini AI
- PWA capabilities

## Prerequisites

- Node.js (v14 or higher)
- npm (v6 or higher)
- Angular CLI
- Internet connection for playing

## Setup Instructions

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   - Create a `.env` file in the root directory
   - Add your Firebase and Gemini AI credentials

4. Start the development server:
   ```bash
   ng serve
   ```

5. Build for production:
   ```bash
   ng build --prod
   ```

## Environment Variables

Create a `.env` file with the following variables:
```
GOOGLE_APPLICATION_CREDENTIALS=your_credentials_path
GEMINI_API_KEY=your_gemini_api_key
```

## Firebase Configuration

The application uses Firebase Firestore for storing daily questions. Make sure to:
1. Create a Firebase project named "History-Daily"
2. Enable Firestore
3. Set up appropriate security rules

## Development

- Components are standalone
- Follows Angular best practices
- Uses TypeScript for type safety
- Implements responsive design
- Includes error handling for offline scenarios

## License

MIT License

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a new Pull Request 