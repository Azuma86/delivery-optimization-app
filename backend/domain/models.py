from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class AppBaseModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class LocationPoint(AppBaseModel):
    lat: float
    lng: float


class Depot(AppBaseModel):
    id: str = "depot-1"
    name: str = "拠点"
    lat: float
    lng: float


class Customer(AppBaseModel):
    id: str
    name: str
    lat: float
    lng: float
    demand: int
    note: str | None = None


class Vehicle(AppBaseModel):
    id: str
    name: str
    capacity: int


class SolveOptions(AppBaseModel):
    solver: str = "ortools"
    matrix_provider: str = "osrm"
    optimization_target: Literal["distance", "duration"] = "duration"
    time_limit_seconds: int = 10
    allow_unassigned_customers: bool = True
    drop_penalty: int = 1_000_000_000
    osrm_profile: str = "driving"


class ProblemDefinition(AppBaseModel):
    depot: Depot | None = None
    customers: list[Customer] = Field(default_factory=list)
    vehicles: list[Vehicle] = Field(default_factory=list)
    options: SolveOptions = Field(default_factory=SolveOptions)


class RouteStop(AppBaseModel):
    type: Literal["depot", "customer"]
    id: str
    name: str
    lat: float
    lng: float
    demand: int | None = None
    note: str | None = None


class Route(AppBaseModel):
    vehicle_id: str
    vehicle_name: str
    distance: float
    duration_seconds: int
    load: int
    capacity: int
    utilization_rate: float
    stops: list[RouteStop] = Field(default_factory=list)
    path: list[LocationPoint] = Field(default_factory=list)


class SolveSummary(AppBaseModel):
    total_distance: float = 0.0
    total_duration_seconds: int = 0
    used_vehicles: int = 0
    total_deliveries: int = 0
    total_load: int = 0


class SolveResponse(AppBaseModel):
    status: Literal["success", "warning", "error"]
    summary: SolveSummary = Field(default_factory=SolveSummary)
    routes: list[Route] = Field(default_factory=list)
    unassigned_customers: list[Customer] = Field(default_factory=list)
    violations: list[str] = Field(default_factory=list)
    elapsed_ms: int = 0


class ValidationResult(AppBaseModel):
    valid: bool
    errors: list[str] = Field(default_factory=list)
