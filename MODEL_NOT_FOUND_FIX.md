# Fixing "Model Not Found" Error

## Current Issue
The Gemini API is returning 404 errors saying the model is not found. This can happen for several reasons:

## Possible Causes

1. **API Key Permissions**: Your API key might not have access to the Generative Language API
2. **Model Name**: The model name might be incorrect or deprecated
3. **API Version**: The model might not be available in the API version you're using
4. **Package Version**: The `@google/generative-ai` package might be outdated

## Solutions to Try

### Solution 1: Verify API Key Permissions ✅ **DO THIS FIRST**

1. **Go to Google Cloud Console**: https://console.cloud.google.com/
2. **Select your project**: `history-daily`
3. **Navigate to**: APIs & Services → Credentials
4. **Click on your API key**
5. **Check**:
   - API restrictions → Make sure "Generative Language API" is enabled
   - Or set to "Don't restrict key" (for testing)
6. **Save** and wait a few minutes for changes to propagate

### Solution 2: Enable the API ✅ **REQUIRED**

1. **Go to**: https://console.cloud.google.com/apis/library
2. **Search for**: "Generative Language API"
3. **Click**: "Enable" if not already enabled
4. **Wait** a few minutes for activation

### Solution 3: Try Different Model Names

The code currently uses `gemini-1.5-pro`. Try these alternatives:

**Option A: Update to gemini-1.5-flash-001** (with version suffix)
```typescript
private readonly geminiModel = 'gemini-1.5-flash-001';
```

**Option B: Use gemini-pro** (older but widely supported)
```typescript
private readonly geminiModel = 'gemini-pro';
```

**Option C: Use gemini-1.5-flash** (without version)
```typescript
private readonly geminiModel = 'gemini-1.5-flash';
```

### Solution 4: Update the Package Version

Your current version is `@google/generative-ai@^0.1.3` which is quite old.

1. **Check latest version**:
   ```bash
   npm view @google/generative-ai version
   ```

2. **Update the package**:
   ```bash
   npm install @google/generative-ai@latest
   ```

3. **Rebuild**:
   ```bash
   npm run build
   ```

### Solution 5: Check Available Models Programmatically

Add this helper function to list available models:

```typescript
async listAvailableModels() {
  try {
    // Note: This requires the API key to have proper permissions
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models?key=${environment.geminiApiKey}`
    );
    const data = await response.json();
    console.log('Available models:', data);
  } catch (error) {
    console.error('Error listing models:', error);
  }
}
```

## Step-by-Step Troubleshooting

1. ✅ **Verify API is enabled** (Solution 2)
2. ✅ **Check API key permissions** (Solution 1)
3. ✅ **Try different model names** (Solution 3)
4. ✅ **Update package version** (Solution 4)
5. ✅ **Check billing status** - Even free tier needs billing enabled
6. ✅ **Wait a few minutes** - API changes can take time to propagate

## Quick Test

After making changes, test in browser console:

```javascript
// Test API key access
fetch(`https://generativelanguage.googleapis.com/v1/models?key=YOUR_API_KEY`)
  .then(r => r.json())
  .then(console.log)
  .catch(console.error);
```

Replace `YOUR_API_KEY` with your actual API key from `environment.ts`.

## Current Model Configuration

The model is set in `src/app/components/quiz/quiz.component.ts`:

```typescript
private readonly geminiModel = 'gemini-1.5-pro';
```

Change this line to try different models.

## Still Not Working?

If none of these work:

1. **Check Google Cloud Console** for any error messages
2. **Verify billing account** is linked (even for free tier)
3. **Check API quotas** aren't exhausted
4. **Review error logs** in Firebase Console
5. **Contact Google Cloud Support** if issues persist

## Useful Links

- **API Documentation**: https://ai.google.dev/gemini-api/docs
- **Available Models**: https://ai.google.dev/gemini-api/docs/models
- **Troubleshooting**: https://ai.google.dev/gemini-api/docs/troubleshooting
- **Google Cloud Console**: https://console.cloud.google.com/

