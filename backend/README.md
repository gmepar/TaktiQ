# TaktiQ backend

Use Python 3.11 or later with SQLite 3.38 or later. From the repository root, install the dependencies and start the API.

```powershell
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

The API listens on `http://localhost:8000`, with interactive documentation at `http://localhost:8000/docs`. Startup creates `backend/taktiq.db` and seeds seven days of example telemetry, alerts, and downtime for the three demo devices. The database persists across restarts. Set `TAKTIQ_DB_PATH` to use a different SQLite file.

To enable OpenAI, copy `backend/.env.example` to `backend/.env` and set `OPENAI_API_KEY`. The builder and analytics endpoints return local Georgian responses when the key is absent or the OpenAI request fails. The analytics fallback calculates results from the same SQLite records used to ground the OpenAI prompt.

Dashboard uptime and estimated loss cover the last seven days. Today's alerts use the Tbilisi calendar date. Simulating `jam` or `overheat` adds a critical alert for `cyclone-01`. Simulating `reset` restores its normal live readings and preserves its history.
