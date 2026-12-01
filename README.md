# PhaseMind AI

Advanced AI for Metallurgical Engineering.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add at least one API key to `.env`.
5. Run `npm start`.
6. Open `http://localhost:3000`.

## Environment variables
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- Optional `GEMINI_MODEL` (default: `gemini-3.8-flash`)
- Optional `OPENAI_MODEL` (default: `gpt-6.2-sol`)

Never commit `.env` or expose API keys in browser code.

## Scientific limitation
The AI assistant can read a supplied question/image and explain metallurgical concepts. It does not include a verified phase-diagram database. It must not be treated as a source of experimental phase-boundary values; provide a trusted diagram or dataset for quantitative phase-fraction calculations.
