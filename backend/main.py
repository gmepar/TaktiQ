from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .analytics import chat, simulate_decisions
from .builder import generate
from .database import (
    get_dashboard,
    get_device_history,
    get_device_log,
    init_db,
    record_telemetry,
    set_device_limits,
)
from .schemas import (
    AnalyticsRequest,
    AnalyticsResponse,
    BuilderRequest,
    BuilderResponse,
    DashboardResponse,
    DecisionSimulateRequest,
    DecisionSimulateResponse,
    DeviceHistoryResponse,
    DeviceLogResponse,
    ReadingLimits,
    TelemetryRequest,
    TelemetryResponse,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_dotenv(Path(__file__).with_name(".env"))
    init_db()
    yield


app = FastAPI(title="TaktiQ", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def invalid_request(_: Request, error: RequestValidationError) -> JSONResponse:
    # A rejected sensor value can still be nonfinite and unsafe to echo as JSON.
    details = [
        {"type": issue["type"], "loc": issue["loc"], "msg": issue["msg"]}
        for issue in error.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})


@app.post("/api/telemetry", response_model=TelemetryResponse)
def telemetry(payload: TelemetryRequest):
    return record_telemetry(
        payload.device_id, payload.vibration, payload.sound_db, payload.temperature
    )


@app.get("/api/dashboard", response_model=DashboardResponse)
def dashboard():
    return get_dashboard()


@app.get("/api/devices/{device_id}/log", response_model=DeviceLogResponse)
def device_log(device_id: str, date: date | None = None):
    log = get_device_log(device_id, date.isoformat() if date else None)
    if log is None:
        raise HTTPException(status_code=404, detail="device not found")
    return log


@app.put("/api/devices/{device_id}/limits", response_model=ReadingLimits)
def device_limits(device_id: str, payload: ReadingLimits):
    limits = set_device_limits(
        device_id, {key: (limit.warning, limit.critical) for key, limit in payload}
    )
    if limits is None:
        raise HTTPException(status_code=404, detail="device not found")
    return limits


@app.get("/api/devices/{device_id}/history", response_model=DeviceHistoryResponse)
def device_history(device_id: str, start: date | None = None, end: date | None = None):
    if start and end and start > end:
        raise HTTPException(status_code=422, detail="start is after end")
    history = get_device_history(
        device_id, start.isoformat() if start else None, end.isoformat() if end else None
    )
    if history is None:
        raise HTTPException(status_code=404, detail="device not found")
    return history


@app.post("/api/builder/generate", response_model=BuilderResponse)
def hardware_builder(payload: BuilderRequest):
    return generate(payload.prompt_ka)


@app.post("/api/analytics/chat", response_model=AnalyticsResponse)
def analytics_chat(payload: AnalyticsRequest):
    return chat(payload.question_ka)


@app.post("/api/decisions/simulate", response_model=DecisionSimulateResponse)
def decisions_simulate(payload: DecisionSimulateRequest):
    return simulate_decisions(
        payload.device_id, payload.issue_type, payload.shift_hours_left
    )
