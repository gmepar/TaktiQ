from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, FiniteFloat, StringConstraints


Severity = Literal["normal", "warning", "critical"]
AnomalyType = Literal["jam", "overheat", "reset"]
NonEmptyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class TelemetryRequest(ContractModel):
    device_id: NonEmptyText
    vibration: FiniteFloat
    sound_db: FiniteFloat
    temperature: FiniteFloat


class TelemetryResponse(ContractModel):
    status: Literal["ok"]
    alert: bool
    severity: Severity
    message_ka: str


class DashboardKpis(ContractModel):
    active_devices: int
    uptime_percent: float
    alerts_today: int
    estimated_loss_gel: float


class DashboardDevice(ContractModel):
    id: str
    name_ka: str
    status: Severity
    vibration: float
    sound_db: float
    temperature: float
    last_seen: str


class DashboardTelemetry(ContractModel):
    timestamp: str
    vibration: float
    sound_db: float
    temperature: float


class DashboardAlert(ContractModel):
    id: int
    device_name_ka: str
    severity: Literal["warning", "critical"]
    message_ka: str
    timestamp: str


class DashboardResponse(ContractModel):
    kpis: DashboardKpis
    devices: list[DashboardDevice]
    recent_telemetry: list[DashboardTelemetry]
    recent_alerts: list[DashboardAlert]


class DeviceLogDevice(ContractModel):
    id: str
    name_ka: str


class DeviceLogEntry(ContractModel):
    time: str
    vibration: float
    sound_db: float
    temperature: float
    severity: Severity
    message_ka: str | None


class DeviceLogDowntime(ContractModel):
    started_at: str
    ended_at: str
    reason_ka: str


class DeviceLogResponse(ContractModel):
    device: DeviceLogDevice
    date: str
    days: list[str]
    entries: list[DeviceLogEntry]
    downtime: list[DeviceLogDowntime]


class BuilderRequest(ContractModel):
    prompt_ka: NonEmptyText


class Sensor(ContractModel):
    name: NonEmptyText
    purpose_ka: NonEmptyText
    price_gel: int


class Enclosure(ContractModel):
    material: NonEmptyText
    dimensions_mm: NonEmptyText
    formwright_url: NonEmptyText


class BuilderResponse(ContractModel):
    device_name_ka: NonEmptyText
    summary_ka: NonEmptyText
    sensors: list[Sensor]
    mcu: NonEmptyText
    enclosure: Enclosure
    trigger_rules_ka: list[NonEmptyText]
    estimated_total_gel: int
    delivery_hours: int


class AnalyticsRequest(ContractModel):
    question_ka: NonEmptyText


class AnalyticsResponse(ContractModel):
    answer_ka: NonEmptyText
    highlights: list[NonEmptyText]
    recommendation_ka: NonEmptyText


class SimulationRequest(ContractModel):
    device_id: Literal["cyclone-01"]
    type: AnomalyType


class SimulationResponse(ContractModel):
    status: Literal["simulated"]
    alert: Literal[True]
