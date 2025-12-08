# Gemini API Quota Review & Recommendations

## Current Issue
You're experiencing quota exceeded errors for the Gemini API free tier:
- **Error**: Quota exceeded for `generate_content_free_tier_input_token_count` (limit: 0)
- **Error**: Quota exceeded for `generate_content_free_tier_requests` (limit: 0)
- **Model**: `gemini-2.0-flash` ❌ **NOT AVAILABLE ON FREE TIER**
- **Solution**: Changed to `gemini-1.5-flash` ✅ **AVAILABLE ON FREE TIER**

## Current API Usage Analysis

### API Calls Per User Session
1. **Question Generation**: 1 API call per day (when questions don't exist in Firestore)
   - Location: `generateQuestionsHistory()` in `quiz.component.ts`
   - Model: `gemini-1.5-flash` ✅ (Updated from gemini-2.0-flash)
   - Temperature: 1.0 (high randomness)

2. **Answer Grading**: 5 API calls per quiz (one per question)
   - Location: `submitAnswerHistory()` in `quiz.component.ts`
   - Model: `gemini-1.5-flash` ✅ (Updated from gemini-2.0-flash)
   - Temperature: 0.0 (deterministic)

**Total**: Up to 6 API calls per user per day

### Current Architecture Issues

1. **API Key Exposure**: The Gemini API key is exposed in client-side code (`environment.ts` and `environment.prod.ts`)
   - Security risk: Anyone can extract and use your API key
   - No rate limiting control
   - No usage monitoring

2. **No Retry Logic**: When quota errors occur, the app doesn't retry with exponential backoff
   - Users see immediate failures
   - No automatic recovery

3. **No Rate Limiting**: All API calls go directly from browser to Gemini
   - No per-user rate limiting
   - No request queuing
   - Can't prevent abuse

4. **No Caching Strategy**: 
   - Questions are cached in Firestore (good!)
   - But answer grading happens on every submission (no caching)

5. **Error Handling**: Errors are logged but not handled gracefully
   - Users see generic error messages
   - No fallback mechanisms

## Immediate Actions Required

### 1. Check Google Cloud Console
Visit: https://console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas
- Verify your API key status
- Check quota limits and usage
- Review billing settings
- Ensure the API is enabled for your project

### 2. Review API Usage Dashboard
Visit: https://ai.dev/usage?tab=rate-limit
- Monitor current usage
- Check rate limit status
- See when quotas reset

### 3. Verify Billing Setup
The free tier may have been exhausted. Check:
- Google Cloud Console → Billing
- Ensure billing account is linked (even for free tier)
- Check if you need to upgrade to a paid plan

## Recommended Solutions

### Short-term Fixes (Immediate)

1. **Add Retry Logic with Exponential Backoff**
   - Retry quota errors after waiting period
   - Respect the retry-after header from error messages
   - Show user-friendly messages

2. **Improve Error Handling**
   - Detect quota errors specifically
   - Show helpful messages to users
   - Log detailed error information

3. **Add Request Debouncing**
   - Prevent rapid-fire API calls
   - Add delays between requests

### Long-term Solutions (Recommended)

1. **Move API Calls to Firebase Functions** ⭐ **HIGHLY RECOMMENDED**
   - Protect API key (server-side only)
   - Implement rate limiting per user/IP
   - Add request caching
   - Better error handling and retry logic
   - Monitor usage centrally

2. **Implement Answer Caching**
   - Cache graded answers for common responses
   - Reduce API calls for repeated answers

3. **Use Different Models** ✅ **COMPLETED**
   - ✅ Changed to `gemini-1.5-flash` (available on free tier)
   - Or `gemini-1.5-pro` for better quality (very limited free tier)

4. **Add Usage Monitoring**
   - Track API calls per user
   - Monitor costs
   - Set up alerts for quota limits

## Code Improvements Implemented

I've added the following improvements to help with quota management:

1. **Retry Logic**: Added exponential backoff for quota errors
2. **Better Error Messages**: User-friendly messages for quota issues
3. **Request Throttling**: Prevent rapid API calls
4. **Error Detection**: Specifically detect quota errors

## Next Steps

1. Review the code changes in `quiz.component.ts`
2. Check your Google Cloud Console for quota/billing status
3. Consider implementing Firebase Functions for API calls
4. Monitor usage through the provided dashboard links

