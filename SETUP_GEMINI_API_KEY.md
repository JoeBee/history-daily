# Setup Gemini API Key for Firebase Functions

## Problem
The application is getting "insufficient authentication scopes" errors because Firebase Functions needs the Gemini API key configured as a secret.

## Solution
We've updated the code to use the `@google/generative-ai` SDK which properly handles API key authentication. Now you need to set the API key as a Firebase Functions secret.

## Steps to Fix

### 1. Set the API Key as a Firebase Secret (Recommended)

```bash
# From the project root directory
firebase functions:secrets:set GEMINI_API_KEY
```

When prompted, enter your Gemini API key: `AIzaSyApNs8hfB0PwnwyZ3Nh1DGUiH566BPaBfs`

### 2. Grant Access to the Secret

After setting the secret, you need to grant your functions access to it:

```bash
firebase functions:secrets:access GEMINI_API_KEY
```

### 3. Update firebase.json (if needed)

Make sure your `firebase.json` includes the secret in the functions configuration. The code will automatically use the secret if it's set.

### 4. Rebuild Functions

```bash
cd functions
npm run build
```

### 5. Redeploy Functions

```bash
cd ..
firebase deploy --only functions
```

## Alternative: Using Environment Variable (Less Secure)

If you prefer to use an environment variable instead:

1. Set the environment variable in your Firebase project settings
2. The code will automatically pick it up from `process.env.GEMINI_API_KEY`

## Verification

After deployment, test the function:

```bash
curl -X POST https://us-central1-history-daily.cloudfunctions.net/generateQuestions \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Test prompt", "model": "gemini-1.5-pro", "temperature": 1.0}'
```

You should get a successful response with generated text.

## Troubleshooting

### Error: "GEMINI_API_KEY not configured"
- Make sure you've set the secret: `firebase functions:secrets:set GEMINI_API_KEY`
- Verify the secret is accessible: `firebase functions:secrets:access GEMINI_API_KEY`
- Redeploy functions after setting the secret

### Error: "insufficient authentication scopes"
- This should be fixed by using the `@google/generative-ai` SDK
- Make sure you've rebuilt and redeployed functions
- Verify the API key is valid and has access to the Generative Language API

### Error: "Model not found"
- Check that the model name is correct (e.g., `gemini-1.5-pro`)
- Verify the API key has access to the model
- Check Google Cloud Console → APIs & Services → Enabled APIs

## Security Notes

- ✅ API key is stored as a Firebase secret (encrypted)
- ✅ API key is never exposed to the client
- ✅ All API calls go through Firebase Functions (server-side)
- ⚠️ The fallback hardcoded key in the code should be removed after setting the secret
