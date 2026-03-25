from pydantic import BaseModel, Field


class IntelRequest(BaseModel):
    module: str
    query: str
    query_type: str | None = None
    event_type: str | None = None
    source: str | None = None
    recent_days: int | None = Field(default=7, ge=1, le=30)
    country: str | None = None


class IntelSource(BaseModel):
    name: str
    category: str
    access: str
    realtime: bool
    notes: str


class IntelEntity(BaseModel):
    id: str
    label: str
    entity_type: str
    score: float


class IntelLink(BaseModel):
    source: str
    target: str
    relation: str


class GeoPoint(BaseModel):
    name: str
    lat: float
    lon: float
    confidence: float
    source: str | None = None
    category: str | None = None
    severity: str | None = None
    url: str | None = None
    published_at: str | None = None


class PipelineStep(BaseModel):
    name: str
    status: str
    detail: str


class IntelFinding(BaseModel):
    source: str
    title: str
    url: str
    snippet: str
    published_at: str | None = None
    priority_score: float = 0.0
    priority_label: str = "low"
    severity: str | None = None


class FilterStats(BaseModel):
    total_fetched: int
    discarded_missing_date: int
    discarded_old_date: int
    discarded_source: int
    discarded_country: int
    returned: int


class AppSettings(BaseModel):
    host: str = "127.0.0.1"
    port: int = 8700
    refresh_interval_sec: int = 15
    language: str = "es"
    theme: str = "intel_blue"
    workspace_root: str = "C:\\MultiINT\\workspace"
    export_root: str = "C:\\MultiINT\\exports"
    enabled_modules: list[str] = Field(
        default_factory=lambda: [
            "imint",
            "geoint",
            "cybint",
            "socmint",
            "threat_monitoring",
        ]
    )


class IntelResponse(BaseModel):
    module: str
    status: str
    summary: str
    legal_guardrails: list[str]
    recommended_sources: list[IntelSource]
    entities: list[IntelEntity]
    links: list[IntelLink]
    geo_points: list[GeoPoint]
    pipeline_steps: list[PipelineStep]
    findings: list[IntelFinding]
    filter_stats: FilterStats
    source_status: dict[str, str] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)
