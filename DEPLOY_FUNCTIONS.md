# Deploy Firebase Functions to Fix CORS Errors

## Current Issue
CORS errors are occurring because the Firebase Functions haven't been deployed yet, or the deployed version doesn't have CORS headers.

## Quick Fix Steps

### 1. Install Functions Dependencies
```bash
cd functions
npm install
```

### 2. Build Functions
```bash
cd functions
npm run build
```

### 3. Deploy Functions
```bash
# From project root
firebase deploy --only functions
```

### 4. Verify Deployment
After deployment, check the console output for the function URLs. They should look like:
```
https://us-central1-history-daily.cloudfunctions.net/generateQuestions
https://us-central1-history-daily.cloudfunctions.net/gradeAnswer
```

## Testing Locally (Alternative)

If you want to test locally before deploying:

### 1. Start Firebase Emulators
```bash
firebase emulators:start --only functions
```

### 2. Update Service for Local Testing
In `src/app/services/gemini.service.ts`, temporarily add:

```typescript
constructor() {
  const app = initializeApp(environment.firebase);
  this.functions = getFunctions(app);
  
  // For local testing
  if (!environment.production) {
    const { connectFunctionsEmulator } = require('firebase/functions');
    connectFunctionsEmulator(this.functions, 'localhost', 5001);
  }
  
  // Use callable functions for local emulator
  this.functionsUrl = environment.production 
    ? `https://us-central1-${environment.firebase.projectId}.cloudfunctions.net`
    : 'http://localhost:5001';
}
```

## Verify CORS is Working

After deployment, test with:

```bash
curl -X OPTIONS https://us-central1-history-daily.cloudfunctions.net/generateQuestions \
  -H "Origin: http://localhost:4200" \
  -H "Access-Control-Request-Method: POST" \
  -v
```

You should see `Access-Control-Allow-Origin: *` in the response headers.

## Common Issues

### Issue: Functions URL shows "us-centrall" (double 'l')
**Solution**: Check the region in `firebase.json` or ensure it's `us-central1` (not `us-centrall`)

### Issue: CORS still failing after deployment
**Solutions**:
1. Clear browser cache
2. Check function logs: `firebase functions:log`
3. Verify CORS headers in function code
4. Try hard refresh (Ctrl+Shift+R)

### Issue: Function not found (404)
**Solution**: 
1. Verify function name matches exactly
2. Check deployment succeeded: `firebase functions:list`
3. Wait a few minutes for propagation

## Deployment Commands Reference

```bash
# Deploy all functions
firebase deploy --only functions

# Deploy specific function
firebase deploy --only functions:generateQuestions

# View function logs
firebase functions:log

# View specific function logs
firebase functions:log --only generateQuestions

# List all deployed functions
firebase functions:list
```

## After Deployment

1. ✅ Functions should be accessible at:
   - `https://us-central1-history-daily.cloudfunctions.net/generateQuestions`
   - `https://us-central1-history-daily.cloudfunctions.net/gradeAnswer`

2. ✅ CORS headers should be present in responses

3. ✅ Test the app - CORS errors should be gone

## Next Steps

Once deployed and working:
1. Test question generation
2. Test answer grading
3. Monitor function logs for any errors
4. Check Google Cloud Console for API usage

