# Firebase Functions Deployment Instructions

## Status
✅ Functions code is built and ready
✅ Node.js version updated to 20
✅ Blaze billing plan is enabled

## Manual Deployment Steps

Since the automated deployment may timeout, please run these commands manually in your terminal:

### Step 1: Navigate to project root
```bash
cd C:\JB\GitHub\history-daily
```

### Step 2: Deploy Functions
```bash
firebase deploy --only functions
```

**Note**: First-time deployment can take 5-10 minutes. Be patient!

### Step 3: Verify Deployment
After deployment completes, you should see output like:
```
✔  functions[generateQuestions(us-central1)]: Successful create operation.
✔  functions[gradeAnswer(us-central1)]: Successful create operation.
```

### Step 4: Get Function URLs
The deployment output will show the function URLs. They should be:
- `https://us-central1-history-daily.cloudfunctions.net/generateQuestions`
- `https://us-central1-history-daily.cloudfunctions.net/gradeAnswer`

## Troubleshooting

### If deployment fails:

1. **Check Firebase login**:
   ```bash
   firebase login
   ```

2. **Verify project**:
   ```bash
   firebase use history-daily
   ```

3. **Check function logs**:
   ```bash
   firebase functions:log
   ```

4. **Try deploying one function at a time**:
   ```bash
   firebase deploy --only functions:generateQuestions
   ```

### Common Issues:

**Issue**: "Runtime Node.js 18 was decommissioned"
- ✅ **Fixed**: Updated to Node.js 20 in package.json

**Issue**: "Missing required API"
- ✅ **Fixed**: APIs are being enabled automatically

**Issue**: Deployment timeout
- **Solution**: Run deployment manually in terminal (it takes time)

## After Successful Deployment

1. ✅ Test the functions:
   - Open your Angular app: `npm start`
   - Try generating questions
   - Check browser console for function URLs

2. ✅ Verify CORS is working:
   - No more CORS errors in console
   - Functions respond with proper headers

3. ✅ Monitor usage:
   - Check Firebase Console → Functions
   - Monitor Google Cloud Console for API usage

## Function URLs

Once deployed, your functions will be available at:
- **generateQuestions**: `https://us-central1-history-daily.cloudfunctions.net/generateQuestions`
- **gradeAnswer**: `https://us-central1-history-daily.cloudfunctions.net/gradeAnswer`

The Angular service (`src/app/services/gemini.service.ts`) will automatically use these URLs.

## Next Steps

After deployment:
1. Test question generation
2. Test answer grading  
3. Monitor function logs for any errors
4. Check Google Cloud Console for Gemini API usage

