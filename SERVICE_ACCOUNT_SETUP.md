# Service Account Setup Guide

## Overview
The app now uses Firebase Functions with a service account to securely call the Gemini API. This keeps credentials server-side and prevents exposure in client code.

## Architecture

```
Client (Angular) → Firebase Functions → Gemini API (Service Account)
```

## Setup Steps

### 1. Install Firebase Functions Dependencies

```bash
cd functions
npm install
```

### 2. Build Firebase Functions

```bash
cd functions
npm run build
```

### 3. Deploy Firebase Functions

```bash
# From project root
firebase deploy --only functions
```

### 4. Update Angular Dependencies

The Angular app needs `firebase/functions`:

```bash
npm install firebase
```

## Service Account Configuration

The service account credentials are stored in `functions/src/index.ts`. 

**⚠️ SECURITY NOTE**: These credentials are server-side only and should NEVER be exposed to the client.

### Current Service Account Details:
- **Project ID**: `history-daily-459913`
- **Service Account Email**: `history-daily@history-daily-459913.iam.gserviceaccount.com`

## Firebase Functions Created

### 1. `generateQuestions`
- **Purpose**: Generate quiz questions using Gemini API
- **Parameters**:
  - `prompt`: The prompt text
  - `model`: Model name (default: `gemini-1.5-pro`)
  - `temperature`: Temperature setting (default: 1.0)
- **Returns**: Generated text response

### 2. `gradeAnswer`
- **Purpose**: Grade user answers using Gemini API
- **Parameters**:
  - `question`: The question text
  - `correctAnswer`: The correct answer
  - `userAnswer`: The user's answer
- **Returns**: Grading response with score and explanation

## Testing Locally

### 1. Start Firebase Emulators

```bash
firebase emulators:start --only functions
```

### 2. Update Angular Service (for local testing)

In `src/app/services/gemini.service.ts`, you can use the emulator:

```typescript
constructor() {
  const app = initializeApp(environment.firebase);
  this.functions = getFunctions(app);
  
  // For local testing with emulator
  if (!environment.production) {
    connectFunctionsEmulator(this.functions, 'localhost', 5001);
  }
}
```

### 3. Test the Functions

```bash
# In one terminal
cd functions
npm run serve

# In another terminal
npm start
```

## Deployment

### Deploy Functions Only
```bash
firebase deploy --only functions
```

### Deploy Everything
```bash
firebase deploy
```

## Troubleshooting

### Function Not Found Error
- Ensure functions are deployed: `firebase deploy --only functions`
- Check function names match exactly
- Verify Firebase project is correct

### Authentication Errors
- Verify service account has proper permissions
- Check that Generative Language API is enabled
- Ensure service account has "Service Account User" role

### Model Not Found Errors
- Check model name is correct (`gemini-1.5-pro`)
- Verify API is enabled in Google Cloud Console
- Check service account has access to the API

## Security Best Practices

1. ✅ **Service account credentials are server-side only**
2. ✅ **Never commit credentials to git** (already in .gitignore)
3. ✅ **Use environment variables for sensitive data** (consider moving credentials to Firebase config)
4. ✅ **Implement rate limiting** (can be added to functions)
5. ✅ **Monitor function usage** in Firebase Console

## Next Steps

1. **Move credentials to Firebase Config** (more secure):
   ```bash
   firebase functions:config:set service_account.key="..."
   ```

2. **Add rate limiting** to prevent abuse

3. **Add caching** to reduce API calls

4. **Monitor costs** in Google Cloud Console

## Useful Commands

```bash
# View function logs
firebase functions:log

# View specific function logs
firebase functions:log --only generateQuestions

# Delete a function
firebase functions:delete generateQuestions

# List all functions
firebase functions:list
```

## Files Created/Modified

- ✅ `functions/package.json` - Functions dependencies
- ✅ `functions/tsconfig.json` - TypeScript config
- ✅ `functions/src/index.ts` - Function implementations
- ✅ `src/app/services/gemini.service.ts` - Angular service
- ✅ `src/app/components/quiz/quiz.component.ts` - Updated to use service
- ✅ `firebase.json` - Added functions configuration

