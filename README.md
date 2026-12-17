<div align="center">

# TaktiQ

**Any old machine. Smart. For about 75 ₾.**

TaktiQ gives old factory machines a voice. A small sensor on a pump, fan, gearbox or cyclone sends vibration and temperature to a live dashboard.
The dashboard shows run state, warnings and **losses in lari (₾)**, and an AI analyst answers questions about the plant in Georgian.

[**▶ Live demo**](https://taktiq-nu.vercel.app) · [How it works](#how-it-works) · [Devices](#the-devices) · [Run it yourself](#run-it-yourself) · [API](#api)

![FastAPI](https://img.shields.io/badge/FastAPI-009688) ![React 19](https://img.shields.io/badge/React-19-61DAFB) ![ESP32](https://img.shields.io/badge/ESP32-MPU6050-E7352C) ![Postgres](https://img.shields.io/badge/Postgres-Neon-336791) ![UI: Georgian](https://img.shields.io/badge/UI-ქართული-blue)

*Built for the Hack the Future Factory hackathon (GITA, Kutaisi Technopark), 2026.*

</div>

---

## The problem

Most machines in Georgian plants (cement, meat, food, bottling) are old. They have no digital output, so nobody knows when a bearing is wearing out, how long a pump really ran, or how much an hour of downtime cost.
Logs are on paper, and failures arrive as a surprise: a cyclone jams, the line stops, product is lost, and people climb inside to clean it.

The usual fixes are expensive. Big solutions start at tens of thousands of euros, and imported sensors are generic and speak no Georgian.

## The solution

1. **Attach a sensor** to the machine: a magnet on the bearing housing, or a clamp on a motor wire in the electrical cabinet. No drilling, no PLC, no replacing the machine.
2. **Watch it live.** The device sends a few numbers every few seconds. The dashboard turns them into status, run hours, alerts and estimated loss in ₾.
3. **Ask the analyst.** "Where are we losing the most money?" is answered from the plant's own data, in Georgian.
4. **Test a decision** before you make it: the decision simulator estimates what stopping, servicing or changing a machine would do.

## What's in the app

Everything the user sees is in Georgian. The code is a FastAPI backend, a React dashboard and ESP32 firmware.

| Area | What it does |
|---|---|
| **Live dashboard** | Active devices, uptime %, alerts today, estimated loss in ₾, a card per machine with its latest readings and a short trend |
| **Devices** | History per device and editable alert limits (warning and critical) for vibration, sound and temperature |
| **Alerts** | Every reading is classified `normal`, `warning` or `critical` against the device's limits, with a Georgian message |
| **AI analyst** | Chat over the plant's telemetry, alerts and downtime. Answers are grounded in the database |
| **Role views** | Separate views for the plant engineer, maintenance, reliability and simulation |
| **Plant map, forecast, finance** | Where machines sit, what is likely to fail next, and what it costs |
| **Hardware studio** | Describe a device in Georgian and get a parts list, case and price. It links to the open-source [Formwright](https://github.com/Romanok2805/formwright) engine for a full design |
| **Anomaly simulator** | One click makes the demo cyclone jam or overheat, so the story works even without live hardware |

The AI parts use OpenAI (`gpt-4o-mini`). Without a key, the builder and the analyst fall back to local Georgian answers calculated from the same database, so the app still runs.

## The devices

TaktiQ is moving from one-off, AI-designed boards to **a few standard devices made in bulk**, all on one shared core (same CPU, firmware, cloud and case family). Standard hardware scales; one-off boards don't (certification, stock, repair).

| Device | Mounts on | Measures | Tells you |
|---|---|---|---|
| **TaktiQ Motor** | Magnet on the bearing housing of a pump, fan, compressor, conveyor, gearbox. A thermoprobe port covers ovens and tanks | Vibration (RMS, peak, FFT), temperature, rotation | Bearing wear, imbalance, a loose mount, early signs of a jam |
| **TaktiQ Power** | Electrical cabinet, on a clamp around a motor wire. 3–6 channels | Current, voltage, energy in ₾ | Running or stopped, run hours, stops, overload, a dry-running pump, a broken belt |
| **TaktiQ Hub** | A wall socket, one per workshop | Collects every sensor over LoRa and BLE and sends it to the cloud over Wi-Fi, Ethernet or LTE | Works without factory Wi-Fi and buffers data when the link drops |

> The landing page marks these device specifications as a **concept: targets, not measured results.** Planned next: Thermo (process temperature), Air (CO₂, dust, humidity) and Bridge (reads gauges and signals a machine already has).

### What exists today

The working prototype is an **ESP32 DevKit V1 with an MPU6050** soldered on, with a 3D-printable case.

- `hardware/mpu_sensor/`: firmware that samples at 500 Hz, computes vibration RMS and peak, reads temperature, calibrates the gyro on boot, and power-cycles the sensor if it stops answering. Serves a local `GET /api` and pushes readings to the TaktiQ backend. Includes `enclosure.scad` for the case.
- `hardware/motor-enclosure/`: STL files for the Motor case (base, shell, light pipe), generated by `generate-stl.mjs`.
- `hardware/esp32_taktiq.ino`: simulated telemetry sketch used before the real board was ready.

The MPU6050 is fine for imbalance and looseness but too noisy for early bearing damage, so the Motor device needs a better accelerometer. Nothing here has been tested in a plant yet.

## How it works

```mermaid
flowchart LR
  M[Old machine] --> S[ESP32 + sensor<br/>vibration · temperature]
  S -->|POST /api/telemetry| B[FastAPI backend]
  B --> D[(Postgres)]
  D --> A[Alerts + limits<br/>normal · warning · critical]
  D --> L[Uptime + loss in ₾]
  A --> F[React dashboard<br/>Georgian UI]
  L --> F
  D --> AI[AI analyst<br/>grounded in the data]
  AI --> F
```

1. The device posts `{device_id, vibration, sound_db, temperature}` to `/api/telemetry`.
2. The backend classifies the reading against that device's limits and records an alert in Georgian when it crosses one.
3. Uptime and estimated loss are computed over the last 7 days from the stored readings and each device's cost of one hour of downtime. Today's alerts use the Tbilisi calendar day.
4. The dashboard and the analyst read the same records, so a number on screen and an answer in the chat agree.

## Tech

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite, Tailwind 4, Recharts, Lucide icons. Manrope and Noto Sans Georgian fonts |
| Backend | Python, FastAPI, Pydantic, psycopg |
| Database | Postgres on Neon (`DATABASE_URL`) |
| AI | OpenAI `gpt-4o-mini` for the analyst and the builder, with local fallbacks |
| Hardware | ESP32 (Arduino core), MPU6050, OpenSCAD and STL cases |
| Hosting | Vercel: the landing page at `/`, the dashboard at `/app/`, the API through `api/index.py` |

## Run it yourself

You need Python 3.11+, Node 20+ and a Postgres `DATABASE_URL` (a free Neon database works).

```bash
git clone https://github.com/gmepar/TaktiQ.git
cd TaktiQ

# backend (port 8000, docs at /docs)
python -m pip install -r requirements.txt
echo "DATABASE_URL=postgresql://..." > backend/.env
echo "OPENAI_API_KEY=sk-..." >> backend/.env   # optional: without it the AI answers come from local fallbacks
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

```bash
# frontend (port 5173)
cd frontend
npm install
npm run dev
```

On first start the backend seeds seven days of example telemetry, alerts and downtime for three demo devices, including a cyclone, so the dashboard has something to show.

**Real hardware:** open `hardware/mpu_sensor/mpu_sensor.ino` in the Arduino IDE (board: ESP32 Dev Module), set your Wi-Fi and the TaktiQ host, and flash. At an event, a phone hotspot works as the network.

## API

The contract is frozen in [`CONTRACTS.md`](CONTRACTS.md). Interactive docs are at `/docs` when the backend runs.

| Endpoint | Purpose |
|---|---|
| `POST /api/telemetry` | A device sends a reading. Returns the severity and a Georgian message |
| `GET /api/dashboard` | KPIs, every device with its latest values and trend, recent alerts |
| `GET /api/devices/{id}/log` | Dated log for one device |
| `GET /api/devices/{id}/history` | Readings over time |
| `PUT /api/devices/{id}/limits` | Set a device's warning and critical limits |
| `POST /api/builder/generate` | Georgian description in, a device spec out: sensors, case, rules, price |
| `POST /api/analytics/chat` | Ask the AI analyst a question about the plant |
| `POST /api/decisions/simulate` | Estimate what a decision would change |

```bash
curl -X POST http://localhost:8000/api/telemetry \
  -H "Content-Type: application/json" \
  -d '{"device_id":"cyclone-01","vibration":4.2,"sound_db":78.5,"temperature":64.0}'
```

## Honest limits

- **It is a prototype.** There is no pilot factory yet, and the sensor has not run in a cement plant. Dust, heat and washdown need real cases and probes chosen per site.
- **Prediction is not proven.** Alerts are threshold-based. Measuring how well they match a plant's real stop log is the goal of a first pilot.
- **Device specs are targets,** not measurements.
- **Out of scope for now:** explosion-proof (ATEX) zones, product-quality sensors (Brix, pH, moisture), user accounts and roles, payments, ERP links.

## Roadmap

1. Run a pilot on one real machine and compare the alerts with the plant's stop log.
2. Move from the ESP32 DevKit to a core board with industrial probe ports, then build **Motor** and **Power** first.
3. Add **Thermo**, then **Air** and **Bridge**.
4. An AI configurator that picks the right devices for a described machine, plus saved reports and shift entries so "why was output low?" can be answered from real data.

## Credits

Built by the TaktiQ team in Georgia. The device-design studio links to the open-source [Formwright](https://github.com/Romanok2805/formwright) engine (PolyForm Noncommercial), which was built with Meta's Muse Spark model.
