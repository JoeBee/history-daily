# How to Retrieve API Key from Firestore

## Step 1: Access Firestore Console

1. **Go to Firebase Console**:
   - Visit: https://console.firebase.google.com/
   - Sign in with your Google account
   - Select your project: `history-daily`

2. **Open Firestore Database**:
   - Click on "Firestore Database" in the left sidebar
   - You'll see all your collections

## Step 2: Find Your API Key

Look for collections or documents that might contain your API key. Common places:

### Common Collection/Document Names:
- `config` or `configuration`
- `secrets` or `api_keys`
- `settings` or `app_settings`
- `gemini_config` or `gemini_api`
- `api_config` or `api_keys`

### How to Search:
1. Browse through your collections
2. Click on collections that might contain config data
3. Look for documents with fields like:
   - `apiKey`
   - `api_key`
   - `geminiApiKey`
   - `gemini_api_key`
   - `GEMINI_API_KEY`

## Step 3: Retrieve the Key

Once you find the document:

1. **Click on the document** to view its fields
2. **Find the field** containing your API key (starts with `AIza...`)
3. **Copy the value**

## Step 4: Update Code to Read from Firestore (Optional)

If you want the code to automatically read from Firestore, I can update the `getGeminiApiKey()` function to check Firestore. Common approaches:

### Option A: Store in a `config` collection
```typescript
// Document path: config/api_keys
// Field: gemini_api_key
```

### Option B: Store in a `secrets` collection
```typescript
// Document path: secrets/gemini
// Field: api_key
```

## Quick Access via Firebase Console

**Direct Link to Firestore**:
https://console.firebase.google.com/project/history-daily/firestore

## Alternative: Query via Code

If you want me to add code to read from Firestore, tell me:
1. **Collection name** (e.g., `config`, `secrets`)
2. **Document ID** (e.g., `api_keys`, `gemini`)
3. **Field name** (e.g., `api_key`, `geminiApiKey`)

Then I can update the `getGeminiApiKey()` function to read from Firestore.

## Once You Have the Key

After retrieving your API key from Firestore:

1. **Set it as a Firebase Functions secret** (recommended):
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   ```
   Paste your key when prompted.

2. **Or update the code** to read directly from Firestore (I can help with this).

## Need Help?

If you can't find the key in Firestore, let me know:
- What collections you see
- Any document names that look relevant
- And I can help you search or update the code to read from the right place
