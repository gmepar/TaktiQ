import os
import random
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

import psycopg
from psycopg.rows import dict_row


TBILISI = ZoneInfo("Asia/Tbilisi")
REPORT_PERIOD = timedelta(days=7)
CYCLONE_ID = "cyclone-01"

# Default alert limits per reading: (warning, critical); a reading above a limit raises that
# severity. A device's own limits (device_limits) replace these per reading.
LIMITS = {
    "vibration": (4.5, 6.5),
    "sound_db": (None, 85.0),
    "temperature": (70.0, 80.0),
}

# Physical sensors installed on a machine: readings sent under the sensor's id are that machine's.
SENSOR_MACHINES = {"esp32-mpu6050": "reducer-02"}

DEVICES = (
    (CYCLONE_ID, "ციკლონი #1 (ცემენტის ხაზი)", 640),
    ("reducer-02", "ძრავ-რედუქტორი (წისქვილი)", 420),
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
        position BIGINT GENERATED ALWAYS AS IDENTITY,
        name_ka TEXT NOT NULL,
        hourly_loss_gel DOUBLE PRECISION NOT NULL CHECK (hourly_loss_gel >= 0)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS telemetry (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        device_id TEXT NOT NULL REFERENCES devices(id),
        timestamp TEXT NOT NULL,
        vibration DOUBLE PRECISION NOT NULL,
        sound_db DOUBLE PRECISION NOT NULL,
        temperature DOUBLE PRECISION NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('normal', 'warning', 'critical'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS alerts (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        device_id TEXT NOT NULL REFERENCES devices(id),
        timestamp TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('warning', 'critical')),
        message_ka TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS downtime_events (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        device_id TEXT NOT NULL REFERENCES devices(id),
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL CHECK (ended_at > started_at),
        reason_ka TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS device_limits (
        device_id TEXT NOT NULL REFERENCES devices(id),
        reading TEXT NOT NULL CHECK (reading IN ('vibration', 'sound_db', 'temperature')),
        warning DOUBLE PRECISION CHECK (warning < critical),
        critical DOUBLE PRECISION NOT NULL,
        PRIMARY KEY (device_id, reading)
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


def _database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        raise RuntimeError("DATABASE_URL is not set (put it in backend/.env for local runs)")
    return url


@contextmanager
def database() -> Iterator[psycopg.Connection]:
    """One transaction: committed when the block ends, rolled back if it raises."""
    # prepare_threshold=None: Neon's pooled endpoint (PgBouncer) shares server sessions.
    with psycopg.connect(
        _database_url(), row_factory=dict_row, prepare_threshold=None, connect_timeout=10
    ) as connection:
        yield connection


def _device_limits(connection: psycopg.Connection, device_id: str) -> dict:
    """The device's (warning, critical) per reading: its own where set, the defaults elsewhere."""
    limits = dict(LIMITS)
    for row in connection.execute(
        "SELECT reading, warning, critical FROM device_limits WHERE device_id = %s", (device_id,)
    ):
        limits[row["reading"]] = (row["warning"], row["critical"])
    return limits


def _limits_json(limits: dict) -> dict:
    return {key: {"warning": warning, "critical": critical} for key, (warning, critical) in limits.items()}


def set_device_limits(device_id: str, limits: dict) -> dict | None:
    """Saves every reading's (warning, critical) for one device; None if the device is unknown."""
    with database() as connection:
        if not connection.execute("SELECT 1 FROM devices WHERE id = %s", (device_id,)).fetchone():
            return None
        with connection.cursor() as cursor:
            cursor.executemany(
                """
                INSERT INTO device_limits (device_id, reading, warning, critical)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (device_id, reading)
                DO UPDATE SET warning = EXCLUDED.warning, critical = EXCLUDED.critical
                """,
                [(device_id, key, *limits[key]) for key in LIMITS],
            )
        return _limits_json(_device_limits(connection, device_id))


def _classify(
    name_ka: str, vibration: float, sound_db: float, temperature: float, limits: dict = LIMITS
) -> tuple[str, str]:
    metrics = (
        ("ვიბრაცია", vibration, "g", *limits["vibration"]),
        ("ხმაურის დონე", sound_db, "dB", *limits["sound_db"]),
        ("ტემპერატურა", temperature, "°C", *limits["temperature"]),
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
    return severity, message


INSERT_TELEMETRY = """
    INSERT INTO telemetry (device_id, timestamp, vibration, sound_db, temperature, severity)
    VALUES (%s, %s, %s, %s, %s, %s)
"""
INSERT_ALERT = """
    INSERT INTO alerts (device_id, timestamp, severity, message_ka)
    VALUES (%s, %s, %s, %s)
"""


def record_telemetry(
    device_id: str, vibration: float, sound_db: float, temperature: float
) -> dict:
    device_id = SENSOR_MACHINES.get(device_id, device_id)
    with database() as connection:
        connection.execute(
            """
            INSERT INTO devices (id, name_ka, hourly_loss_gel)
            VALUES (%s, %s, 0)
            ON CONFLICT (id) DO NOTHING
            """,
            (device_id, device_id),
        )
        device = connection.execute(
            "SELECT name_ka FROM devices WHERE id = %s", (device_id,)
        ).fetchone()
        timestamp = stamp(now_local())
        severity, message = _classify(
            device["name_ka"], vibration, sound_db, temperature, _device_limits(connection, device_id)
        )
        connection.execute(
            INSERT_TELEMETRY, (device_id, timestamp, vibration, sound_db, temperature, severity)
        )
        if severity != "normal":
            connection.execute(INSERT_ALERT, (device_id, timestamp, severity, message))
    return {"status": "ok", "alert": severity != "normal", "severity": severity, "message_ka": message}


def _seed_devices(
    connection: psycopg.Connection, now: datetime, target_devices: tuple[tuple[str, str, int], ...]
) -> None:
    if not target_devices:
        return
    with connection.cursor() as cursor:
        cursor.executemany(
            """
            INSERT INTO devices (id, name_ka, hourly_loss_gel) VALUES (%s, %s, %s)
            ON CONFLICT (id) DO NOTHING
            """,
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
            VALUES (%s, %s, %s, %s)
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
    telemetry_rows, alert_rows = [], []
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
            timestamp = stamp(sample_time)
            severity, message = _classify(name_ka, *readings)
            telemetry_rows.append((device_id, timestamp, *readings, severity))
            if severity != "normal":
                alert_rows.append((device_id, timestamp, severity, message))
    with connection.cursor() as cursor:
        cursor.executemany(INSERT_TELEMETRY, telemetry_rows)
        cursor.executemany(INSERT_ALERT, alert_rows)


def init_db() -> None:
    with database() as connection:
        # Serverless cold starts can run this concurrently: one instance seeds, the rest wait.
        connection.execute("SELECT pg_advisory_xact_lock(4217)")
        for statement in SCHEMA:
            connection.execute(statement)
        existing_with_telemetry = {
            row["id"]
            for row in connection.execute(
                """
                SELECT d.id FROM devices AS d
                WHERE EXISTS (SELECT 1 FROM telemetry AS t WHERE t.device_id = d.id)
                """
            )
        }
        for device_id, name_ka, hourly_loss_gel in DEVICES:
            # Names are owned here: a renamed device also renames itself in its stored alert texts.
            connection.execute(
                """
                UPDATE alerts SET message_ka = replace(message_ka, '„' || d.name_ka || '“', '„' || %s || '“')
                FROM devices AS d
                WHERE alerts.device_id = d.id AND d.id = %s AND d.name_ka <> %s
                """,
                (name_ka, device_id, name_ka),
            )
            connection.execute(
                "UPDATE devices SET name_ka = %s WHERE id = %s AND name_ka <> %s",
                (name_ka, device_id, name_ka),
            )
            connection.execute(
                """
                UPDATE devices SET name_ka = %s, hourly_loss_gel = %s
                WHERE id = %s AND hourly_loss_gel = 0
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
            "SELECT id, name_ka, hourly_loss_gel FROM devices WHERE id = %s", (device_id,)
        ).fetchone()
        if device is None:
            return None
        days = [
            row["day"]
            for row in connection.execute(
                """
                SELECT DISTINCT SUBSTR(timestamp, 1, 10) AS day FROM telemetry
                WHERE device_id = %s ORDER BY 1 DESC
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
            WHERE t.device_id = %s AND t.timestamp >= %s AND t.timestamp < %s
            ORDER BY t.timestamp DESC, t.id DESC
            """,
            (device_id, day, next_day),
        ).fetchall()
        downtime = connection.execute(
            """
            SELECT started_at, ended_at, reason_ka FROM downtime_events
            WHERE device_id = %s AND started_at < %s AND ended_at > %s
            ORDER BY started_at
            """,
            (device_id, next_day, day),
        ).fetchall()
        limits = _device_limits(connection, device_id)
    return {
        "device": dict(device),
        "date": day,
        "days": days,
        "limits": _limits_json(limits),
        "entries": [dict(entry) for entry in entries],
        "downtime": [dict(event) for event in downtime],
    }


HOURLY_UP_TO_DAYS = 14


def get_device_history(device_id: str, start: str | None = None, end: str | None = None) -> dict | None:
    """Average readings per hour (ranges up to two weeks) or per day, oldest first.

    start and end are inclusive dates; either one left out means the first or last day with data.
    """
    with database() as connection:
        device = connection.execute(
            "SELECT id, name_ka, hourly_loss_gel FROM devices WHERE id = %s", (device_id,)
        ).fetchone()
        if device is None:
            return None
        bounds = connection.execute(
            """
            SELECT MIN(SUBSTR(timestamp, 1, 10)) AS first, MAX(SUBSTR(timestamp, 1, 10)) AS last
            FROM telemetry WHERE device_id = %s
            """,
            (device_id,),
        ).fetchone()
        first, last = bounds["first"], bounds["last"]
        today = stamp(now_local())[:10]
        start = start or first or today
        end = end or last or today
        span = (datetime.fromisoformat(end) - datetime.fromisoformat(start)).days + 1
        bucket = "hour" if span <= HOURLY_UP_TO_DAYS else "day"
        width = 13 if bucket == "hour" else 10
        next_day = (datetime.fromisoformat(end) + timedelta(days=1)).date().isoformat()
        points = connection.execute(
            f"""
            SELECT SUBSTR(timestamp, 1, {width}) AS time,
                   ROUND(AVG(vibration)::numeric, 2)::float8 AS vibration,
                   ROUND(AVG(sound_db)::numeric, 1)::float8 AS sound_db,
                   ROUND(AVG(temperature)::numeric, 1)::float8 AS temperature
            FROM telemetry
            WHERE device_id = %s AND timestamp >= %s AND timestamp < %s
            GROUP BY 1 ORDER BY 1
            """,
            (device_id, start, next_day),
        ).fetchall()
    return {
        "device": dict(device),
        "start": start,
        "end": end,
        "bucket": bucket,
        "points": [dict(point) for point in points],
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
            ORDER BY d.position
            """
        ).fetchall()
        totals = connection.execute(
            """
            WITH outages AS (
                SELECT e.device_id,
                       EXTRACT(EPOCH FROM
                           LEAST(e.ended_at, %(window_end)s)::timestamp
                           - GREATEST(e.started_at, %(window_start)s)::timestamp
                       )::float8 AS outage_seconds
                FROM downtime_events AS e
                WHERE e.started_at < %(window_end)s AND e.ended_at > %(window_start)s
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
            "SELECT COUNT(*) AS count FROM alerts WHERE timestamp BETWEEN %s AND %s",
            (midnight, window_end),
        ).fetchone()["count"]
        # each device's latest 24 readings, oldest first (index telemetry_by_device_time per device)
        telemetry = connection.execute(
            """
            SELECT d.id AS device_id, SUBSTR(t.timestamp, 12, 5) AS timestamp,
                   t.vibration, t.sound_db, t.temperature
            FROM devices AS d
            CROSS JOIN LATERAL (
                SELECT id, timestamp, vibration, sound_db, temperature FROM telemetry
                WHERE device_id = d.id
                ORDER BY telemetry.timestamp DESC, id DESC LIMIT 24
            ) AS t
            ORDER BY d.id, t.timestamp, t.id
            """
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

    readings: dict[str, list[dict]] = {}
    for reading in telemetry:
        device_id = reading.pop("device_id")
        readings.setdefault(device_id, []).append(reading)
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
        "devices": [
            {**device, "recent_telemetry": readings.get(device["id"], [])} for device in devices
        ],
        "recent_alerts": [dict(alert) for alert in alerts],
    }
