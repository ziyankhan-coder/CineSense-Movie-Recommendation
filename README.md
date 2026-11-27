# CineSense: AI Movie Recommendation App

Netflix-style web app that recommends movies by mood and answers natural-language requests with a Gemini-powered chatbot.

**Live demo:** https://cine-sence-movie-recommendation.vercel.app | **Portfolio:** https://portfoliyo-olive.vercel.app

## Features
- Content-based recommendations using cosine similarity on 5,000+ TMDB records
- AI chatbot (Google Gemini API) for natural-language movie discovery
- Google OAuth + JWT authentication, watchlist, ratings and reviews
- Trailers via YouTube Data API, posters and details via OMDb API

## Tech Stack
React, Django REST Framework, Python, Pandas, [PostgreSQL ya MySQL, jo asli hai wahi], JWT, Axios

## Run locally
1. Clone the repo
2. Backend: `cd backend && pip install -r requirements.txt`, copy `.env.example` to `.env`, add your API keys, run `python manage.py runserver`
3. Frontend: `cd frontend && npm install && npm start`

## What I learned
- Handling JWT token refresh on the frontend with Axios interceptors
- Configuring CORS between a React frontend and a Django REST backend
- Deploying through GitHub CI/CD and monitoring uptime with a cron job
