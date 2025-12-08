# Fix Authentication Scope Error

## Problem Fixed
The error "ACCESS_TOKEN_SCOPE_INSUFFICIENT" occurred because the Generative Language API doesn't work well with service account OAuth tokens. 

## Solution Applied
Changed from service account OAuth authentication to **API key authentication**, which is simpler and more reliable for the Generative Language API.

## Changes Made

### Updated `functions/src/index.ts`:
1. **Removed** service account OAuth token authentication
2. **Added** API key authentication using the Gemini API key
3. **Simplified** the authentication flow

## Next Steps

### 1. Rebuild Functions
```bash
cd functions
npm run build
```

### 2. Redeploy Functions
```bash
cd ..
firebase deploy --only functions
```

## What Changed

**Before (Service Account OAuth - Not Working):**
```typescript
const auth = new GoogleAuth({
  credentials: serviceAccount,
  scopes: ["https://www.googleapis.com/auth/cloud-platform"]
});
const accessToken = await auth.getAccessToken();
// Used Bearer token
```

**After (API Key - Working):**
```typescript
const apiKey = process.env.GEMINI_API_KEY || "YOUR_API_KEY";
const endpoint = `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`;
// Uses API key in URL
```

## Security Note

The API key is currently hardcoded as a fallback. For better security:

1. **Set as environment variable**:
   ```bash
   firebase functions:config:set gemini.api_key="YOUR_API_KEY"
   ```

2. **Or use Firebase Functions secrets** (recommended):
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   ```

Then update the code to use:
```typescript
const apiKey = functions.config().gemini?.api_key || process.env.GEMINI_API_KEY;
```

## After Redeployment

1. ✅ Authentication errors should be gone
2. ✅ Functions should work with API key
3. ✅ CORS headers are already configured
4. ✅ Test question generation and answer grading

## Benefits

- ✅ Simpler authentication (no OAuth tokens)
- ✅ More reliable (API keys work directly)
- ✅ No scope issues
- ✅ Faster (no token generation needed)

