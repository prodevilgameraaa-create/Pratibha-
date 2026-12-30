# PRATIBHA (प्रतिभा)

**Don't just learn a skill. Build something you can sell.**

PRATIBHA is a personal skill-to-income operating system built for students and beginners in India. It guides learners through the journey **DISCOVER → BUILD → PROVE → OPPORTUNITY** across two complete 14-day practical paths: **Canva Poster Design** and **Content Writing**.

## Core Architecture

- **Frontend (`src/`)**: React, TypeScript, Vite, Tailwind CSS, React Router, and Three.js (`HeroPrismScene` & interactive `SkillConstellationCanvas` with 2D SVG fallback).
- **Backend (`server.ts`, `server/`)**: Express server exposing `POST /api/ai` for Skill DNA recommendations and multimodal/text AI Proof Checker evaluations powered by Google Gemini (`@google/genai`). Includes sliding-window rate limiting, MIME/size validation, and strict JSON schema validation.
- **Persistence (`src/services/`)**: Typed storage layer using `localStorage` for structured user state, drafts, earnings, focus sessions, and achievements, paired with `IndexedDB` for uploaded poster images.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (keep secrets out of Git):
   Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to your Gemini API key.
3. Start development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Run unit tests:
   ```bash
   npx --yes tsx --test src/lib/missionRules.test.ts
   ```

## Production Build & Deployment

```bash
npm run build
NODE_ENV=production npm start
```

Set `GEMINI_API_KEY` in your hosting environment's secret manager. Never expose API keys in frontend bundles.
