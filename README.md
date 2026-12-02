# History Daily

A Progressive Web App (PWA) that delivers daily history trivia quizzes. Test your historical knowledge with 5 AI-generated questions each day!

## Features

- **Daily History Quiz**: Fresh set of 5 questions every day across rotating categories
- **AI-Powered Grading**: Partial-credit answer evaluation and explanations powered by Google Gemini via Firebase Functions
- **Dark/Light Mode**: Toolbar theme toggle with system preference detection
- **Responsive Design**: Clean Material layout for mobile and desktop
- **Local Progress Storage**: Persists daily progress and results in `localStorage`
- **One-Click Share**: Copies formatted emoji scorecards to your clipboard
- **Installable PWA**: Registered Angular Service Worker (`ngsw-worker.js`), update notifications, and full standard + maskable icon set

## Technical Stack

- **Frontend**: Angular 17 (standalone components), Angular Material, TypeScript, Luxon
- **Backend**: Firebase Cloud Functions (Node.js 22 / strict TypeScript)
- **Database**: Firebase Firestore
- **AI Integration**: Google Gemini API (server-side prompt generation & grading)
- **Hosting & PWA**: Firebase Hosting + `@angular/service-worker`

## Setup & Development

### 1. Install Dependencies

```bash
npm install
npm --prefix functions install
```

### 2. Configure Secrets & Firebase

1. Store your Gemini API key in Firebase Functions Secret Manager:
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   ```
2. Update `src/environments/environment.ts` and `src/environments/environment.prod.ts` with your Firebase web config.
3. *(Optional hardening)* Once Firebase App Check is enabled in the Firebase Console, set `ENFORCE_APP_CHECK=true` on your Cloud Functions environment to require verified App Check tokens.

### 3. Run Locally

```bash
npm start
```

Navigate to `http://localhost:4200/`. In development mode, `/errors` is also accessible for viewing Firestore error logs (disabled in production).

### 4. Build & Deploy

```bash
npm run build
npm --prefix functions run lint
npm --prefix functions run build
firebase deploy
```

## License

MIT License
