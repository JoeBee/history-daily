# Fix Summary: Gemini API Authentication Error

## Problem
The application was experiencing a `403 Permission Denied` error with the message "Request had insufficient authentication scopes" when calling the Gemini API through Firebase Functions.

## Root Cause
Firebase Functions was attempting to use OAuth authentication (service account credentials) instead of API key authentication when making requests to the Gemini API. The Generative Language API requires API key authentication and doesn't work well with OAuth tokens that don't have the proper scopes.

## Solution Applied

### 1. Updated Firebase Functions Code (`functions/src/index.ts`)
- **Changed from**: Raw `fetch` requests that might pick up OAuth credentials
- **Changed to**: Using the official `@google/generative-ai` SDK which properly handles API key authentication
- **Benefits**:
  - SDK handles authentication correctly
  - No risk of OAuth credentials being automatically added
  - Cleaner, more maintainable code
  - Better error handling

### 2. Improved API Key Management
- Created a `getGeminiApiKey()` helper function that checks multiple sources:
  1. Firebase Functions secrets (`process.env.GEMINI_API_KEY`)
  2. Firebase config (`functions.config().gemini?.api_key`)
  3. Fallback hardcoded key (for immediate testing)

### 3. Code Changes Summary
- ✅ Replaced `fetch` calls with `GoogleGenerativeAI` SDK
- ✅ Proper API key authentication (no OAuth)
- ✅ Better error handling
- ✅ Code compiles successfully
- ✅ No linting errors

## Next Steps to Deploy

### Option 1: Use Fallback Key (Quick Test)
The code currently has a fallback API key hardcoded, so you can deploy immediately:

```bash
cd functions
npm run build
cd ..
firebase deploy --only functions
```

### Option 2: Set Up Firebase Secret (Recommended for Production)

1. **Set the secret**:
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   ```
   When prompted, enter: `AIzaSyApNs8hfB0PwnwyZ3Nh1DGUiH566BPaBfs`

2. **Rebuild and deploy**:
   ```bash
   cd functions
   npm run build
   cd ..
   firebase deploy --only functions
   ```

## Testing

After deployment, test the function:

```bash
curl -X POST https://us-central1-history-daily.cloudfunctions.net/generateQuestions \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Generate 5 history questions", "model": "gemini-1.5-pro", "temperature": 1.0}'
```

You should get a successful response with generated questions.

## Files Modified

1. ✅ `functions/src/index.ts` - Updated to use `@google/generative-ai` SDK
2. ✅ `SETUP_GEMINI_API_KEY.md` - Created setup guide

## Expected Results

- ✅ No more "insufficient authentication scopes" errors
- ✅ API calls work correctly with API key authentication
- ✅ Both `generateQuestions` and `gradeAnswer` functions work
- ✅ Better error messages if API key is missing

## Security Notes

- ✅ API key is server-side only (never exposed to client)
- ✅ All API calls go through Firebase Functions
- ⚠️ Consider removing the hardcoded fallback key after setting up the secret
- ✅ Secret management via Firebase Functions secrets is recommended

## Troubleshooting

If you still see authentication errors after deployment:

1. **Verify the secret is set**:
   ```bash
   firebase functions:secrets:access GEMINI_API_KEY
   ```

2. **Check function logs**:
   ```bash
   firebase functions:log --only generateQuestions
   ```

3. **Verify API key is valid**:
   - Check Google Cloud Console → APIs & Services → Credentials
   - Ensure the API key has access to Generative Language API

4. **Check API is enabled**:
   - Google Cloud Console → APIs & Services → Enabled APIs
   - Ensure "Generative Language API" is enabled
