<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/44fb877a-0bda-42f6-9dec-a0b3cbf7c3a5

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

# trdingveiw

MongoDB Atlas connection is configured via `MONGODB_URI` and `MONGODB_DB_NAME` in `.env` (see `.env.example`). Health status is available at `/api/health`.
