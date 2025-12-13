# History Daily

A Progressive Web App (PWA) that delivers daily history quizzes, similar to Wordle. Test your historical knowledge with 5 AI-generated questions each day!

## Features

- **Daily History Quiz**: Fresh set of 5 questions every day
- **AI-Powered Grading**: Intelligent answer evaluation using Google's Gemini AI
- **Multiple Categories**: History, Science, Arts & Literature, Geography, and Famous Figures
- **Dark/Light Mode**: Toggle between themes for comfortable viewing
- **Responsive Design**: Optimized for both mobile and desktop devices
- **Local Storage**: Track your daily results and progress
- **Social Sharing**: Share your results via email
- **No Login Required**: Jump straight into the quiz
- **PWA Support**: Install and use offline

## Technical Stack

- **Frontend**: Angular (standalone components), TypeScript
- **UI Framework**: Angular Material, Bootstrap
- **Backend**: Firebase Functions (Node.js/TypeScript)
- **Database**: Firebase Firestore
- **AI Integration**: Google Gemini AI API
- **Hosting**: Firebase Hosting
- **PWA**: Service Workers with Angular PWA

## Project Structure

```
history-daily/
├── src/
│   ├── app/
│   │   ├── components/     # Quiz, Results, Errors, Info Dialog
│   │   ├── services/       # Gemini, Firestore, Theme, Analytics, Share
│   │   ├── models/         # TypeScript interfaces
│   │   └── prompts/        # AI prompt templates
│   └── assets/             # Images and icons
├── functions/              # Firebase Cloud Functions
│   └── src/
│       └── index.ts        # API key retrieval endpoint
└── firebase.json           # Firebase configuration
```

## Prerequisites

- Node.js (v18 or higher)
- npm (v9 or higher)
- Angular CLI (`npm install -g @angular/cli`)
- Firebase CLI (`npm install -g firebase-tools`)
- Firebase project with Firestore enabled
- Google Gemini API key

## Setup Instructions

### 1. Clone and Install

```bash
git clone https://github.com/yourusername/history-daily.git
cd history-daily
npm install
```

### 2. Firebase Setup

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Enable Firestore Database
3. Enable Firebase Functions
4. Install Firebase CLI: `npm install -g firebase-tools`
5. Login to Firebase: `firebase login`
6. Initialize Firebase: `firebase init`

### 3. Configure Gemini API

1. Get an API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Store the API key in Firebase Functions Secret Manager:
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   ```
3. Alternatively, store it in Firestore:
   - Collection: `config`
   - Document: `gemini`
   - Field: `apiKey` (your key value)

### 4. Deploy Functions

```bash
cd functions
npm install
cd ..
firebase deploy --only functions
```

### 5. Update Firebase Config

Update `src/app/app.config.ts` with your Firebase configuration from the Firebase Console.

## Development

### Run Locally

```bash
ng serve
```

Navigate to `http://localhost:4200/`

### Build for Production

```bash
ng build --configuration production
```

### Deploy to Firebase

```bash
firebase deploy
```

## How It Works

1. **Daily Questions**: The app generates 5 unique history questions daily using Gemini AI
2. **Categories**: Questions span multiple categories for variety
3. **Answer Grading**: User answers are evaluated by Gemini AI for accuracy
4. **Results**: View your score, see correct answers, and track your streak
5. **Sharing**: Share your daily results with friends

## Features in Detail

### Quiz Component
- Displays questions one at a time
- Text input for answers
- Progress tracking
- Category badges

### Results Component
- Score visualization
- Detailed answer review
- Share functionality
- Daily streak tracking

### Services
- **GeminiService**: AI integration for question generation and grading
- **FirestoreService**: Database operations
- **ThemeService**: Dark/light mode management
- **AnalyticsService**: Usage tracking
- **ShareService**: Email sharing functionality

## Environment Configuration

The app uses Firebase Functions to securely retrieve the Gemini API key. No client-side environment variables are needed for production.

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## License

MIT License - Feel free to use this project for learning or personal use.

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Acknowledgments

- Questions powered by Google Gemini AI
- Icons from [Icons8](https://icons8.com)
- Inspired by the daily puzzle format popularized by Wordle

## Support

For issues or questions, please open an issue on GitHub. 