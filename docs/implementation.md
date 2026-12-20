# CineSense 2.0 implementation plan

Baseline: GitHub main at `0516a99`. The local feature branch carries all V2 work.

| Area | Existing architecture and findings | Implementation and acceptance |
| --- | --- | --- |
| Runtime | Vite/React Router SPA with Home, Mood Search, Login, Profile and a floating chat. Django REST uses SQLite, the default Django user, profiles, watchlists and reviews. README startup and database details are outdated. | Verify the baseline on both ports. Preserve legacy routes and migrate the existing tables in place. Add SQLite and PostgreSQL setup. |
| Security | Google sign-in trusts decoded claims. Configuration includes embedded credentials, wildcard hosts/CORS and debug mode. JWT refresh is unwired. Public reviews expose Google usernames, which may be email addresses. | Verify Google credentials and bind to a provider subject. Rotate sessions and support revocation. Validate mutations, constrain user-owned objects, throttle entry points and return generic errors. Update examples and document external key rotation. |
| Catalog | First rows are presented as trending; cards request individual OMDb metadata; trailers use search fallbacks. | Add one catalog with stable TMDB IDs, cached TMDB enrichment, an offline snapshot, provenance labels and provider-verified trailer selection. Retain the CSVs and legacy trained artifacts. |
| Recommendation | An import-time pickle loads an all-pairs dense matrix. The original CountVectorizer joins rows by title. Mood search mutates global data and AI fallbacks fabricate records. | Keep the baseline script for evaluation. Join by ID, build sparse weighted TF-IDF, calculate cosine per request, rank with transparent preference and activity signals, and measure both using the same query set. |
| Product | Existing layout blocks startup on category requests and uses the trailer modal for primary navigation. | Build the editorial homepage, accessible navigation and cards, shareable discovery, movie details, collections and dedicated Concierge. Keep a quick trailer preview and compact chat. Verify five viewport widths. |
| Personalization | Existing profile is watchlist-only. | Add Cinema DNA, guest local saves, verified activity, ratings, reviews, history and user-owned collections. Provide explicit consent for personalized chat. |
| Quality and local review | Backend test module is empty. | Exercise auth, data isolation, catalog, ML, model validation, outages and browser flows. Generate OpenAPI and report measured results and provider limitations. Package a locally applicable Git patch for VS Code. |

Visual references: A24 film-first framing, MUBI editorial collections, Letterboxd's diary actions, Apple TV's wide media layouts, Cuberto's entrance timing, and the typography and spacing of Ministry and Muradov. CineSense uses its own midnight, ivory, violet and gold palette and original layouts.
