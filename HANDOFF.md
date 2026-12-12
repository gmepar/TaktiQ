# TaktiQ — AI Handoff Context

## Architecture & Run Commands
- Frozen API contract: ALWAYS read CONTRACTS.md first.
- Backend (FastAPI + SQLite in backend/, verified on all 5 endpoints):
  python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
- Frontend (React + Vite + Tailwind in frontend/, unified Georgian AI workspace):
  cd frontend
  npm run dev
- Hardware: hardware/esp32_taktiq.ino (simulated only; physical board testing pending).

## Rules for Next AI
- Keep all visible UI labels, alerts, and replies in clean, natural Georgian.
- Do not break CONTRACTS.md schemas or working backend routes unless explicitly asked.
- After UI edits, verify 
pm run build succeeds inside rontend/.
