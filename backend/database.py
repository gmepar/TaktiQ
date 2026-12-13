import os
import random
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from datetime import datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo


TBILISI = ZoneInfo("Asia/Tbilisi")
REPORT_PERIOD = timedelta(days=7)
CYCLONE_ID = "cyclone-01"

# Devices that register themselves on first contact: their dashboard name.
LIVE_DEVICE_NAMES = {"esp32-mpu6050": "ESP32 + MPU6050 (ცოცხალი სენსორი)"}

DEVICES = (
    (CYCLONE_ID, "ციკლონი #1 (ცემენტის ხაზი)", 640),
    ("reducer-02", "რედუქტორი #2 (წისქვილი)", 420),
    ("packaging-03", "შესაფუთი ხაზი #3 (კვების წარმოება)", 290),
    ("extruder-04", "კაბელის ექსტრუდერი #4 (იზოლაციის ხაზი)", 510),
    ("compressor-05", "ჰაერის კომპრესორი #5 (ცენტრალური სისტემა)", 380),
    ("kiln-fan-06", "ღუმელის ვენტილატორი #6 (ID Fan)", 720),
)
BASELINES = {
    CYCLONE_ID: (2.4, 71.0, 58.0),
    "reducer-02": (2.8, 73.0, 61.0),
    "packaging-03": (1.6, 65.0, 49.0),
    "extruder-04": (2.6, 74.0, 68.0),
    "compressor-05": (2.1, 76.5, 62.0),
    "kiln-fan-06": (3.1, 79.0, 64.0),
}
SCHEMA = (
    """
    CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY NOT NULL,
        name_ka TEXT NOT NULL,
        hourly_loss_gel REAL NOT NULL CHECK (hourly_loss_gel >= 0)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS telemetry (
        id INTEGER PRIMARY KEY,
        device_id TEXT NOT NULL REFERENCES devices(id),
        timestamp TEXT NOT NULL,
        vibration REAL NOT NULL,
        sound_db REAL NOT NULL,
        temperature REAL NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('normal', 'warning', 'critical'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS alerts (
        id INTEGER PRIMARY KEY,
        device_id TEXT NOT NULL REFERENCES devices(id),
        timestamp TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('warning', 'critical')),
        message_ka TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS downtime_events (
        id INTEGER PRIMARY KEY,
        device_id TEXT NOT NULL REFERENCES devices(id),
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL CHECK (ended_at > started_at),
        reason_ka TEXT NOT NULL
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS telemetry_by_device_time
    ON telemetry(device_id, timestamp DESC, id DESC)
    """,
    "CREATE INDEX IF NOT EXISTS alerts_by_time ON alerts(timestamp DESC, id DESC)",
    "CREATE INDEX IF NOT EXISTS downtime_by_start ON downtime_events(started_at)",
)


def now_local() -> datetime:
    return datetime.now(TBILISI).replace(tzinfo=None, microsecond=0)


def stamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds")


def _database_path() -> Path:
    configured_path = os.getenv("TAKTIQ_DB_PATH")
    if configured_path:
        return Path(configured_path).expanduser()
    return Path(__file__).resolve().with_name("taktiq.db")


@contextmanager
def database(*, write: bool = False) -> Iterator[sqlite3.Connection]:
    with closing(sqlite3.connect(_database_path(), timeout=10, isolation_level=None)) as connection:
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield connection


def _save_reading(
    connection: sqlite3.Connection,
    device_id: str,
    name_ka: str,
    timestamp: str,
    vibration: float,
    sound_db: float,
    temperature: float,
) -> dict:
    metrics = (
        ("ვიბრაცია", vibration, "g", 4.5, 6.5),
        ("ხმაურის დონე", sound_db, "dB", None, 85),
        ("ტემპერატურა", temperature, "°C", 70, 80),
    )
    critical = [
        f"{label} {value:g} {unit}"
        for label, value, unit, _, limit in metrics
        if value > limit
    ]
    warnings = [
        f"{label} {value:g} {unit}"
        for label, value, unit, limit, _ in metrics
        if limit is not None and value > limit
    ]
    if critical:
        severity = "critical"
        message = f"კრიტიკული განგაში მოწყობილობაზე „{name_ka}“ — {', '.join(critical)}."
    elif warnings:
        severity = "warning"
        message = f"გაფრთხილება მოწყობილობაზე „{name_ka}“ — {', '.join(warnings)}."
    else:
        severity = "normal"
        message = f"{name_ka} — სენსორების მაჩვენებლები ნორმაშია."

    connection.execute(
        """
        INSERT INTO telemetry (device_id, timestamp, vibration, sound_db, temperature, severity)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (device_id, timestamp, vibration, sound_db, temperature, severity),
    )
    if severity != "normal":
        connection.execute(
            """
            INSERT INTO alerts (device_id, timestamp, severity, message_ka)
            VALUES (?, ?, ?, ?)
            """,
            (device_id, timestamp, severity, message),
        )
    return {"status": "ok", "alert": severity != "normal", "severity": severity, "message_ka": message}


def record_telemetry(
    device_id: str, vibration: float, sound_db: float, temperature: float
) -> dict:
    with database(write=True) as connection:
        connection.execute(
            """
            INSERT INTO devices (id, name_ka, hourly_loss_gel)
            VALUES (?, ?, 0)
            ON CONFLICT (id) DO NOTHING
            """,
            (device_id, LIVE_DEVICE_NAMES.get(device_id, device_id)),
        )
        device = connection.execute(
            "SELECT name_ka FROM devices WHERE id = ?", (device_id,)
        ).fetchone()
        return _save_reading(
            connection, device_id, device["name_ka"], stamp(now_local()),
            vibration, sound_db, temperature,
        )


def simulate_anomaly(device_id: str, anomaly_type: str) -> None:
    baseline = BASELINES.get(device_id, BASELINES[CYCLONE_ID])
    readings = {
        "jam": (9.4, 93.2, 76.5),
        "overheat": (3.6, 79.0, 94.5),
        "reset": baseline,
    }
    record_telemetry(device_id, *readings[anomaly_type])


def _seed_devices(
    connection: sqlite3.Connection, now: datetime, target_devices: tuple[tuple[str, str, int], ...]
) -> None:
    if not target_devices:
        return
    connection.executemany(
        "INSERT OR IGNORE INTO devices (id, name_ka, hourly_loss_gel) VALUES (?, ?, ?)",
        target_devices,
    )
    target_ids = {device_id for device_id, _, _ in target_devices}
    outages = {device_id: [] for device_id in target_ids}
    all_anomaly_readings = {
        CYCLONE_ID: {
            now - timedelta(minutes=40): (5.3, 80.2, 69.5),
            now - timedelta(minutes=35): (6.8, 87.1, 71.2),
        },
        "reducer-02": {now - timedelta(minutes=25): (4.3, 78.1, 72.4)},
        "packaging-03": {now - timedelta(minutes=15): (4.9, 74.0, 54.5)},
        "extruder-04": {now - timedelta(minutes=20): (4.7, 79.5, 72.1)},
        "compressor-05": {now - timedelta(minutes=30): (4.6, 80.4, 67.5)},
        "kiln-fan-06": {now - timedelta(minutes=10): (5.2, 82.8, 71.4)},
    }
    anomaly_readings = {
        device_id: dict(all_anomaly_readings.get(device_id, {}))
        for device_id in target_ids
    }
    all_incidents = (
        (CYCLONE_ID, 6, "08:40", 150, "მტვრის დაგროვებით გამოწვეული გაჭედვა",
         (5.1, 82.0, 68.0), (8.8, 89.0, 74.0)),
        ("packaging-03", 5, "11:15", 70, "ლენტის გაჭედვა დაზიანებულ მიმმართველთან",
         (4.7, 76.0, 53.0), (6.9, 82.0, 58.0)),
        ("reducer-02", 4, "16:05", 125, "ზეთის დაბალი დონით გამოწვეული გადახურება",
         (4.0, 78.0, 74.0), (4.2, 81.0, 85.5)),
        ("extruder-04", 4, "11:30", 95, "იზოლაციის მასის გადახურება ექსტრუზიის თავაკზე",
         (3.8, 78.0, 74.5), (4.4, 81.2, 84.6)),
        (CYCLONE_ID, 3, "14:20", 210, "ცემენტის მტვრის გამტანი არხის გადატვირთვა",
         (5.6, 83.0, 72.0), (9.5, 91.0, 78.0)),
        ("packaging-03", 2, "10:00", 65, "დალუქვის ლილვის საკისრის გადახურება",
         (3.9, 74.0, 73.0), (4.2, 76.0, 82.8)),
        ("compressor-05", 2, "15:40", 80, "ჰაერის ფილტრის დაბინძურება და წნევის ვარდნა",
         (4.6, 81.0, 68.5), (7.1, 87.8, 74.0)),
        ("reducer-02", 1, "13:20", 145, "საკისრის ცვეთა და მომატებული ვიბრაცია",
         (5.2, 80.0, 72.0), (7.6, 86.4, 77.0)),
        ("kiln-fan-06", 1, "09:15", 130, "ID ვენტილატორის საკისრის ცვეთა და მაღალი ვიბრაცია",
         (5.4, 83.2, 71.5), (8.3, 89.6, 76.8)),
    )
    for device_id, days_ago, clock_time, minutes, reason, warning, critical in all_incidents:
        if device_id not in target_ids:
            continue
        incident_date = (now - timedelta(days=days_ago)).date()
        started_at = datetime.combine(incident_date, time.fromisoformat(clock_time))
        ended_at = started_at + timedelta(minutes=minutes)
        outages[device_id].append((started_at, ended_at))
        connection.execute(
            """
            INSERT INTO downtime_events (device_id, started_at, ended_at, reason_ka)
            VALUES (?, ?, ?, ?)
            """,
            (device_id, stamp(started_at), stamp(ended_at), reason),
        )
        anomaly_readings[device_id][started_at - timedelta(minutes=12)] = warning
        anomaly_readings[device_id][started_at] = critical

    # Hourly history plus five-minute readings over the last hour for the live chart.
    first_sample = now - REPORT_PERIOD
    sample_times = {
        first_sample + timedelta(hours=hour) for hour in range(REPORT_PERIOD.days * 24)
    }
    sample_times.update(now - timedelta(minutes=minutes) for minutes in range(55, -1, -5))
    noise = random.Random(42)
    for device_id, name_ka, _ in target_devices:
        anomalies = anomaly_readings[device_id]
        vibration, sound_db, temperature = BASELINES[device_id]
        for sample_time in sorted(sample_times | anomalies.keys()):
            if sample_time in anomalies:
                readings = anomalies[sample_time]
            elif any(start <= sample_time < end for start, end in outages[device_id]):
                readings = (
                    round(noise.uniform(0.1, 0.3), 2),
                    round(noise.uniform(45, 52), 1),
                    round(noise.uniform(37, 49), 1),
                )
            else:
                shift_load = 1 if 7 <= sample_time.hour < 20 else -1
                readings = (
                    round(vibration + 0.3 * shift_load + noise.uniform(-0.35, 0.35), 2),
                    round(sound_db + 2 * shift_load + noise.uniform(-2.5, 2.5), 1),
                    round(temperature + 2 * shift_load + noise.uniform(-2.5, 2.5), 1),
                )
            _save_reading(connection, device_id, name_ka, stamp(sample_time), *readings)


def init_db() -> None:
    _database_path().parent.mkdir(parents=True, exist_ok=True)
    with database(write=True) as connection:
        for statement in SCHEMA:
            connection.execute(statement)
        existing_with_telemetry = {
            row[0]
            for row in connection.execute(
                """
                SELECT d.id FROM devices AS d
                WHERE EXISTS (SELECT 1 FROM telemetry AS t WHERE t.device_id = d.id)
                """
            )
        }
        for device_id, name_ka, hourly_loss_gel in DEVICES:
            connection.execute(
                """
                UPDATE devices SET name_ka = ?, hourly_loss_gel = ?
                WHERE id = ? AND hourly_loss_gel = 0
                """,
                (name_ka, hourly_loss_gel, device_id),
            )
        missing = tuple(
            device for device in DEVICES if device[0] not in existing_with_telemetry
        )
        if missing:
            _seed_devices(connection, now_local(), missing)


def get_device_log(device_id: str, day: str | None = None) -> dict | None:
    """One device's readings for one day (latest day with data by default), newest first."""
    with database() as connection:
        device = connection.execute(
            "SELECT id, name_ka FROM devices WHERE id = ?", (device_id,)
        ).fetchone()
        if device is None:
            return None
        days = [
            row[0]
            for row in connection.execute(
                """
                SELECT DISTINCT SUBSTR(timestamp, 1, 10) FROM telemetry
                WHERE device_id = ? ORDER BY 1 DESC
                """,
                (device_id,),
            )
        ]
        day = day or (days[0] if days else stamp(now_local())[:10])
        next_day = (datetime.fromisoformat(day) + timedelta(days=1)).date().isoformat()
        # Alerts are written with the same timestamp as the reading that raised them.
        entries = connection.execute(
            """
            SELECT SUBSTR(t.timestamp, 12, 8) AS time, t.vibration, t.sound_db,
                   t.temperature, t.severity,
                   (SELECT a.message_ka FROM alerts AS a
                    WHERE a.device_id = t.device_id AND a.timestamp = t.timestamp
                    ORDER BY a.id DESC LIMIT 1) AS message_ka
            FROM telemetry AS t
            WHERE t.device_id = ? AND t.timestamp >= ? AND t.timestamp < ?
            ORDER BY t.timestamp DESC, t.id DESC
            """,
            (device_id, day, next_day),
        ).fetchall()
        downtime = connection.execute(
            """
            SELECT started_at, ended_at, reason_ka FROM downtime_events
            WHERE device_id = ? AND started_at < ? AND ended_at > ?
            ORDER BY started_at
            """,
            (device_id, next_day, day),
        ).fetchall()
    return {
        "device": dict(device),
        "date": day,
        "days": days,
        "entries": [dict(entry) for entry in entries],
        "downtime": [dict(event) for event in downtime],
    }


def get_dashboard() -> dict:
    now = now_local()
    window_start = stamp(now - REPORT_PERIOD)
    window_end = stamp(now)
    midnight = stamp(now.replace(hour=0, minute=0, second=0))
    active_since = stamp(now - timedelta(hours=1))

    with database() as connection:
        devices = connection.execute(
            """
            SELECT d.id, d.name_ka, t.severity AS status, t.vibration, t.sound_db,
                   t.temperature, t.timestamp AS last_seen
            FROM devices AS d
            JOIN telemetry AS t ON t.id = (
                SELECT id FROM telemetry WHERE device_id = d.id
                ORDER BY timestamp DESC, id DESC LIMIT 1
            )
            ORDER BY d.rowid
            """
        ).fetchall()
        totals = connection.execute(
            """
            WITH outages AS (
                SELECT e.device_id,
                       UNIXEPOCH(MIN(e.ended_at, :window_end))
                       - UNIXEPOCH(MAX(e.started_at, :window_start)) AS outage_seconds
                FROM downtime_events AS e
                WHERE e.started_at < :window_end AND e.ended_at > :window_start
            )
            SELECT COUNT(DISTINCT d.id) AS monitored_count,
                   COALESCE(SUM(outages.outage_seconds), 0) AS downtime_seconds,
                   COALESCE(SUM(outages.outage_seconds * d.hourly_loss_gel / 3600.0), 0) AS loss_gel
            FROM devices AS d
            LEFT JOIN outages ON outages.device_id = d.id
            WHERE d.hourly_loss_gel > 0
            """,
            {"window_start": window_start, "window_end": window_end},
        ).fetchone()
        alerts_today = connection.execute(
            "SELECT COUNT(*) FROM alerts WHERE timestamp BETWEEN ? AND ?",
            (midnight, window_end),
        ).fetchone()[0]
        telemetry = connection.execute(
            """
            SELECT SUBSTR(timestamp, 12, 5) AS timestamp, vibration, sound_db, temperature
            FROM telemetry WHERE device_id = ?
            ORDER BY telemetry.timestamp DESC, id DESC LIMIT 24
            """,
            (CYCLONE_ID,),
        ).fetchall()
        alerts = connection.execute(
            """
            SELECT a.id, d.name_ka AS device_name_ka, a.severity, a.message_ka,
                   SUBSTR(a.timestamp, 12, 5) AS timestamp
            FROM alerts AS a
            JOIN devices AS d ON d.id = a.device_id
            ORDER BY a.timestamp DESC, a.id DESC LIMIT 10
            """
        ).fetchall()

    tracked_seconds = totals["monitored_count"] * REPORT_PERIOD.total_seconds()
    uptime = 100.0
    if tracked_seconds:
        uptime -= 100.0 * totals["downtime_seconds"] / tracked_seconds
    return {
        "kpis": {
            "active_devices": sum(device["last_seen"] >= active_since for device in devices),
            "uptime_percent": round(uptime, 1),
            "alerts_today": alerts_today,
            "estimated_loss_gel": round(totals["loss_gel"], 2),
        },
        "devices": [dict(device) for device in devices],
        "recent_telemetry": [dict(reading) for reading in reversed(telemetry)],
        "recent_alerts": [dict(alert) for alert in alerts],
    }
