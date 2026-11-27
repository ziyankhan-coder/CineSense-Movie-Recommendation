# CineSense: AI Movie Recommendation App

Netflix-style web app that recommends movies by mood and answers natural-language requests with a Gemini-powered chatbot.

**Live demo:** [link]  |  **Portfolio:** https://portfoliyo-olive.vercel.app

## Screenshots
[3-4 screenshots or one GIF]

## Features
- Content-based recommendations using cosine similarity on 5,000+ TMDB records
- AI chatbot (Google Gemini API) for natural-language movie discovery
- Google OAuth + JWT authentication, watchlist, ratings and reviews
- Trailers via YouTube Data API, posters/details via OMDb API

## Tech Stack
React, Django REST Framework, Python, Pandas, PostgreSQL/MySQL [jo use kiya], JWT

## Run locally
1. Clone the repo
2. Backend: `cd backend && pip install -r requirements.txt`, copy `.env.example` to `.env`, add your API keys, run `python manage.py runserver`
3. Frontend: `cd frontend && npm install && npm start`

## What I learned
[2-3 lines: e.g. token-refresh with Axios interceptors, deploying with CI/CD]
