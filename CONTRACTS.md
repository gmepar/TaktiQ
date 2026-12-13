# TaktiQ — Frozen API Contract & Architecture

## Overview
TaktiQ is an industrial IoT & AI analytics platform for Georgian SMEs and factories.
- `backend/`: Python FastAPI + SQLite (Port 8000, CORS allow all `*`)
- `frontend/`: React + Vite + Tailwind CSS (Port 5173, UI strictly in Georgian)
- `hardware/`: ESP32 Arduino sketch + Python mock sensor script

## API Base URL
`http://localhost:8000` (configurable via `VITE_API_URL`)

## Endpoints

### 1. POST /api/telemetry
Receives sensor data from ESP32 or simulator.
Request JSON:
{
  "device_id": "cyclone-01",
  "vibration": 4.2,
  "sound_db": 78.5,
  "temperature": 64.0
}
Response JSON:
{
  "status": "ok",
  "alert": true,
  "severity": "normal" | "warning" | "critical",
  "message_ka": "გაფრთხილება: ციკლონზე დაფიქსირდა ანომალიური ვიბრაცია!"
}

### 2. GET /api/dashboard
Returns current live state for the Monitoring tab.
Response JSON:
{
  "kpis": {
    "active_devices": 3,
    "uptime_percent": 94.2,
    "alerts_today": 4,
    "estimated_loss_gel": 2450
  },
  "devices": [
    {
      "id": "cyclone-01",
      "name_ka": "ციკლონი #1 (ცემენტის ხაზი)",
      "status": "normal" | "warning" | "critical",
      "vibration": 2.1,
      "sound_db": 65.0,
      "temperature": 55.0,
      "last_seen": "2026-12-12T20:15:00",
      "recent_telemetry": [
        { "timestamp": "20:10", "vibration": 2.1, "sound_db": 65.0, "temperature": 55.0 }
      ]
    }
  ],
  "recent_alerts": [
    { "id": 1, "device_name_ka": "ციკლონი #1", "severity": "critical", "message_ka": "...", "timestamp": "20:14" }
  ]
}

### 3. POST /api/builder/generate
Generates custom hardware specification from Georgian text description.
Request JSON:
{ "prompt_ka": "მინდა ციკლონზე გარედან დასამაგრებელი სენსორი..." }
Response JSON:
{
  "device_name_ka": "TaktiQ CycloneGuard v1",
  "summary_ka": "...",
  "sensors": [
    { "name": "MPU6050", "purpose_ka": "ვიბრაციის მონიტორინგი", "price_gel": 18 }
  ],
  "mcu": "ESP32-WROOM",
  "enclosure": {
    "material": "PETG (მტვერგამძლე IP65)",
    "dimensions_mm": "85x55x35",
    "formwright_url": "http://localhost:5400/?device=მინდა+ციკლონზე..."
  },
  "trigger_rules_ka": ["ვიბრაცია > 6.5g -> მყისიერი განგაში"],
  "estimated_total_gel": 165,
  "delivery_hours": 48
}

### 4. POST /api/analytics/chat
Georgian AI analyst answering questions grounded in SQLite logs + cost parameters.
Request JSON:
{ "question_ka": "სად გვაქვს ყველაზე მეტი დანაკარგი?" }
Response JSON:
{
  "answer_ka": "...",
  "highlights": ["დანაკარგი: 2,450 ლარი", "მთავარი მიზეზი: ციკლონის გადატვირთვა"],
  "recommendation_ka": "..."
}

### 6. GET /api/devices/{device_id}/log?date=YYYY-MM-DD
One device's readings for one day, newest first (Devices page). `date` is optional: without it the latest day with readings is returned. Unknown device → 404, malformed date → 422.
Response JSON:
{
  "device": { "id": "cyclone-01", "name_ka": "ციკლონი #1 (ცემენტის ხაზი)", "hourly_loss_gel": 640 },
  "date": "2026-12-13",
  "days": ["2026-12-13", "2026-12-12"],
  "limits": {
    "vibration": { "warning": 4.5, "critical": 6.5 },
    "sound_db": { "warning": null, "critical": 85 },
    "temperature": { "warning": 70, "critical": 80 }
  },
  "entries": [
    { "time": "14:05:00", "vibration": 6.8, "sound_db": 87.1, "temperature": 71.2,
      "severity": "critical", "message_ka": "კრიტიკული განგაში მოწყობილობაზე „...“ — ..." }
  ],
  "downtime": [
    { "started_at": "2026-12-10T08:40:00", "ended_at": "2026-12-10T11:10:00", "reason_ka": "..." }
  ]
}
`message_ka` is null for normal readings. `limits` are this device's alert thresholds (see 8): a reading above `warning` or `critical` gets that severity. `hourly_loss_gel` is what an hour of downtime costs.

### 8. PUT /api/devices/{device_id}/limits
Sets one device's alert limits (the Devices page "ლიმიტები" editor). All three readings are required; `warning` may be null (no warning level) and must be below `critical`. New readings from this device are classified with these limits; readings already stored keep their severity. Devices without saved limits use the defaults (4.5/6.5 g, —/85 dB, 70/80 °C). Unknown device → 404, missing reading, non-number or warning ≥ critical → 422.
Request JSON (response is the saved limits, same shape):
{
  "vibration": { "warning": 4.5, "critical": 6.5 },
  "sound_db": { "warning": null, "critical": 85 },
  "temperature": { "warning": 70, "critical": 80 }
}

### 7. GET /api/devices/{device_id}/history?start=YYYY-MM-DD&end=YYYY-MM-DD
Average readings over a date range, oldest first (the Devices page chart). `start` and `end` are inclusive and optional: a missing one means the first or last day with readings, so no parameters returns all data. Ranges of up to 14 days are averaged per hour (`time` is `YYYY-MM-DDTHH`), longer ones per day (`time` is `YYYY-MM-DD`). Unknown device → 404, malformed date or start after end → 422.
Response JSON:
{
  "device": { "id": "cyclone-01", "name_ka": "ციკლონი #1 (ცემენტის ხაზი)", "hourly_loss_gel": 640 },
  "start": "2026-12-07",
  "end": "2026-12-13",
  "bucket": "hour",
  "points": [ { "time": "2026-12-07T14", "vibration": 2.41, "sound_db": 71.3, "temperature": 58.2 } ]
}
