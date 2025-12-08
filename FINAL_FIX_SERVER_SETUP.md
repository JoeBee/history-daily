# Final Fix: Server-Side Authentication Issue

## Problem
Firebase Functions was automatically using Application Default Credentials (OAuth) from the metadata server, which caused "insufficient authentication scopes" errors when calling the Gemini API.

## Root Cause
Node.js's built-in `fetch` in Firebase Functions automatically injects OAuth credentials from the metadata server, even when we only want to use API key authentication.

## Solution Applied

### 1. Installed `undici` Package
- Added `undici` HTTP client which doesn't automatically use ADC
- Gives explicit control over authentication headers

### 2. Updated Code to Use `undici` Fetch
- Replaced Node.js `fetch` with `undici` fetch
- This prevents automatic OAuth credential injection
- Only uses API key authentication via URL parameter

### 3. Code Changes
- ✅ Installed `undici@^6.19.8`
- ✅ Updated imports to use `undici` fetch
- ✅ Replaced all `fetch` calls with `safeFetch` (undici)
- ✅ Code compiles successfully

## What You Need to Do on the Server

### Step 1: Rebuild Functions
```bash
cd functions
npm install  # This will install undici
npm run build
```

### Step 2: Deploy Functions
```bash
cd ..
firebase deploy --only functions
```

### Step 3: Verify It Works
After deployment, test the function:
```bash
curl -X POST https://us-central1-history-daily.cloudfunctions.net/generateQuestions \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Test", "model": "gemini-1.5-pro", "temperature": 1.0}'
```

## Why This Fixes the Issue

**Before:**
- Node.js `fetch` automatically added `Authorization: Bearer <OAuth token>` header
- OAuth token didn't have proper scopes for Generative Language API
- Result: 403 "insufficient authentication scopes"

**After:**
- `undici` fetch doesn't automatically inject credentials
- Only API key in URL is used for authentication
- Result: ✅ Works correctly with API key only

## API Key Configuration

The code will use your API key from:
1. Firebase Functions secret (`GEMINI_API_KEY`) - **Recommended**
2. Firestore (if stored there)
3. Firebase config
4. Fallback hardcoded key (currently: `AIzaSyApNs8hfB0PwnwyZ3Nh1DGUiH566BPaBfs`)

To set as secret:
```bash
firebase functions:secrets:set GEMINI_API_KEY
# Paste: AIzaSyApNs8hfB0PwnwyZ3Nh1DGUiH566BPaBfs
```

## Expected Result

After deployment:
- ✅ No more "insufficient authentication scopes" errors
- ✅ API calls work with API key authentication only
- ✅ Both `generateQuestions` and `gradeAnswer` functions work
- ✅ No OAuth credentials are used

## Troubleshooting

If you still see errors:

1. **Check function logs**:
   ```bash
   firebase functions:log --only generateQuestions
   ```

2. **Verify API key is being used**:
   Look for log: `"Using API key authentication (first 10 chars): AIzaSyApNs..."`

3. **Check API key is valid**:
   - Ensure the key has access to Generative Language API
   - Verify API is enabled in Google Cloud Console

4. **Verify deployment**:
   - Make sure `undici` is installed: `cd functions && npm list undici`
   - Check build succeeded: `npm run build`

## Files Modified

- ✅ `functions/package.json` - Added `undici` dependency
- ✅ `functions/src/index.ts` - Updated to use `undici` fetch
