# TaktiQ — AI Handoff Context

## Architecture & Run Commands
- Frozen API contract: ALWAYS read CONTRACTS.md first.
- Backend (FastAPI + Neon Postgres in backend/). Needs DATABASE_URL in backend/.env: `npx vercel env pull backend/.env`.
  python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
- Frontend (React + Vite + Tailwind in frontend/, unified Georgian AI workspace):
  cd frontend
  npm run dev
- Hardware: hardware/esp32_taktiq.ino (simulated only; physical board testing pending).
- Demo board: hardware/mpu_sensor/ (ESP32 + soldered MPU6050) pushes to /api/telemetry; see its README.
- Device designer: Formwright runs locally (API 8400, web 5400); the studio links to it with ?device=<prompt>. Set FORMWRIGHT_URL to move it.

- Live: https://taktiq-nu.vercel.app (Vercel project taktiq; frontend + /api via api/index.py, see vercel.json).
  Live layout: / is the landing page (copied from public/landing at build), /app/ is the dashboard.
  Landing links into the app as /app/#dashboard...; the app's logo links back to / (to /landing/index.html in dev).
  Deploy the local folder: `npx vercel deploy --prod`. ESP32: set TAKTIQ_HOST to that URL.

## Rules for Next AI
- Keep all visible UI labels, alerts, and replies in clean, natural Georgian.
- Do not break CONTRACTS.md schemas or working backend routes unless explicitly asked.
- After UI edits, verify 
pm run build succeeds inside rontend/.
