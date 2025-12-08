# Set Gemini API Key as Firebase Functions Secret

## Quick Setup

You found your Gemini API key: `AIzaSyApNs8hfB0PwnwyZ3Nh1DGUiH566BPaBfs`

### Step 1: Set as Firebase Functions Secret

Run this command from your project root:

```bash
firebase functions:secrets:set GEMINI_API_KEY
```

When prompted, paste your API key: `AIzaSyApNs8hfB0PwnwyZ3Nh1DGUiH566BPaBfs`

### Step 2: Rebuild and Deploy

```bash
cd functions
npm run build
cd ..
firebase deploy --only functions
```

## Why Use Secrets Instead of Hardcoded?

✅ **More Secure**: Secrets are encrypted and not visible in code  
✅ **Easier to Update**: Change the key without redeploying code  
✅ **Better Practice**: Follows Firebase security best practices  
✅ **No Code Changes**: The code already checks for secrets first

## Current Status

Your code will work right now because:
- The API key is hardcoded as a fallback
- The code checks secrets first, then falls back to the hardcoded key
- After setting the secret, it will use the secret instead

## Verify It's Working

After deployment, check the function logs:

```bash
firebase functions:log --only generateQuestions
```

You should see: `"Using API key authentication (first 10 chars): AIzaSyApNs..."`

If you see a warning about using the fallback key, the secret wasn't set correctly. If you don't see the warning, the secret is being used!
