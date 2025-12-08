# How to Fix Gemini API Quota Error

## Problem
You're getting quota exceeded errors for `gemini-2.0-flash` with limit: 0, which means this model is **not available on the free tier**.

## Solution Applied ✅

I've updated your code to use **`gemini-1.5-flash`** instead, which is available on the free tier.

### Changes Made:
- Changed model from `gemini-2.0-flash` to `gemini-1.5-flash` in `quiz.component.ts`
- Made the model configurable via a class property for easy switching

## Additional Steps to Fix Quota Issues

### 1. Verify Your Google Cloud Project Setup

1. **Go to Google Cloud Console**: https://console.cloud.google.com/
2. **Select your project**: `history-daily` (Project ID: history-daily)
3. **Enable the Gemini API**:
   - Navigate to: APIs & Services → Library
   - Search for "Generative Language API"
   - Click "Enable" if not already enabled

### 2. Check Billing Status

Even for the free tier, you need billing enabled:

1. **Go to**: https://console.cloud.google.com/billing
2. **Verify**:
   - A billing account is linked to your project
   - The billing account is active
   - Even if you stay within free tier limits, billing must be enabled

### 3. Check Quota Limits

1. **Go to**: https://console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas
2. **Look for**:
   - `generate_content_free_tier_requests` - Should show a limit > 0
   - `generate_content_free_tier_input_token_count` - Should show a limit > 0
3. **If limits are 0**:
   - You may need to enable billing
   - Or request a quota increase

### 4. Verify API Key

1. **Go to**: https://console.cloud.google.com/apis/credentials
2. **Check your API key**:
   - Ensure it's enabled
   - Check that it has access to the Generative Language API
   - Verify it's associated with the correct project

### 5. Monitor Usage

Visit: https://ai.dev/usage?tab=rate-limit
- Check your current usage
- See when quotas reset
- Monitor rate limits

## Model Comparison

### gemini-1.5-flash ✅ (Recommended for Free Tier)
- **Available on free tier**: Yes
- **Speed**: Fast
- **Quality**: Good for most use cases
- **Cost**: Free tier available

### gemini-2.0-flash ❌ (Requires Paid Plan)
- **Available on free tier**: No (limit: 0)
- **Speed**: Fast
- **Quality**: Latest features
- **Cost**: Requires paid plan

### gemini-1.5-pro (Alternative)
- **Available on free tier**: Limited (very low quota)
- **Speed**: Slower
- **Quality**: Higher quality responses
- **Cost**: Mostly paid

## Testing the Fix

After updating to `gemini-1.5-flash`:

1. **Rebuild your app**:
   ```bash
   npm run build
   ```

2. **Test locally**:
   ```bash
   npm start
   ```

3. **Try generating questions** - Should work with the free tier

## If Issues Persist

### Option 1: Enable Billing (Recommended)
1. Go to: https://console.cloud.google.com/billing
2. Link a billing account to your project
3. Even if you stay within free limits, billing must be enabled

### Option 2: Request Quota Increase
1. Go to: https://console.cloud.google.com/iam-admin/quotas
2. Search for: `generativelanguage.googleapis.com`
3. Select the quota you need
4. Click "Edit Quotas" → Request increase

### Option 3: Use Different Model
If `gemini-1.5-flash` still doesn't work, try:
- `gemini-1.5-pro` (very limited free tier)
- Or upgrade to a paid plan

## Code Changes Summary

The model is now set in `quiz.component.ts`:
```typescript
private readonly geminiModel = 'gemini-1.5-flash';
```

To change models in the future, just update this one line.

## Next Steps

1. ✅ Code updated to use `gemini-1.5-flash`
2. ⏳ Verify billing is enabled in Google Cloud Console
3. ⏳ Check quota limits are > 0
4. ⏳ Test the application
5. ⏳ Monitor usage to stay within free tier limits

## Free Tier Limits (Approximate)

- **Requests per minute**: ~15 RPM
- **Requests per day**: ~1,500 requests/day
- **Tokens**: Varies by model
- **Note**: Limits may change, check official docs

## Official Documentation

- **Rate Limits**: https://ai.google.dev/gemini-api/docs/rate-limits
- **Quotas**: https://ai.google.dev/gemini-api/docs/quota
- **Models**: https://ai.google.dev/gemini-api/docs/models

