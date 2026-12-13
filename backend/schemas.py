from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, StringConstraints, model_validator


Severity = Literal["normal", "warning", "critical"]
IssueType = Literal["jam", "overheat", "bearing_wear"]
RiskLevel = Literal["low", "medium", "high"]
GanttStatus = Literal["done", "active", "late", "planned", "shifted", "emergency"]
DecisionScenarioId = Literal["safe_stop", "smart_throttle", "ignore_risk"]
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


class DashboardTelemetry(ContractModel):
    timestamp: str
    vibration: float
    sound_db: float
    temperature: float


class DashboardDevice(ContractModel):
    id: str
    name_ka: str
    status: Severity
    vibration: float
    sound_db: float
    temperature: float
    last_seen: str
    recent_telemetry: list[DashboardTelemetry]


class DashboardAlert(ContractModel):
    id: int
    device_name_ka: str
    severity: Literal["warning", "critical"]
    message_ka: str
    timestamp: str


class DashboardResponse(ContractModel):
    kpis: DashboardKpis
    devices: list[DashboardDevice]
    recent_alerts: list[DashboardAlert]


class DeviceLogDevice(ContractModel):
    id: str
    name_ka: str
    hourly_loss_gel: float


class ReadingLimit(ContractModel):
    warning: FiniteFloat | None
    critical: FiniteFloat

    @model_validator(mode="after")
    def warning_below_critical(self):
        if self.warning is not None and self.warning >= self.critical:
            raise ValueError("warning must be below critical")
        return self


class ReadingLimits(ContractModel):
    vibration: ReadingLimit
    sound_db: ReadingLimit
    temperature: ReadingLimit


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
    limits: ReadingLimits
    entries: list[DeviceLogEntry]
    downtime: list[DeviceLogDowntime]


class DeviceHistoryPoint(ContractModel):
    time: str
    vibration: float
    sound_db: float
    temperature: float


class DeviceHistoryResponse(ContractModel):
    device: DeviceLogDevice
    start: str
    end: str
    bucket: Literal["hour", "day"]
    points: list[DeviceHistoryPoint]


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


class DecisionSimulateRequest(ContractModel):
    device_id: NonEmptyText
    issue_type: IssueType
    shift_hours_left: Annotated[int, Field(ge=1, le=24)]


class GanttTaskBlock(ContractModel):
    id: NonEmptyText
    label_ka: NonEmptyText
    start: float
    duration: float
    status: GanttStatus
    shifted: bool


class DecisionScenario(ContractModel):
    id: DecisionScenarioId
    title_ka: NonEmptyText
    recommended: bool
    risk_level: RiskLevel
    deadlines_protected: bool
    deadline_label_ka: NonEmptyText
    estimated_loss_gel: float
    savings_vs_ignore_gel: float
    summary_ka: NonEmptyText
    gantt_blocks: list[GanttTaskBlock]


class DecisionSimulateResponse(ContractModel):
    device_id: NonEmptyText
    device_name_ka: NonEmptyText
    hourly_loss_gel: float
    issue_type: IssueType
    shift_hours_left: int
    scenarios: list[DecisionScenario]
