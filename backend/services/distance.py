from __future__ import annotations

from math import asin, cos, radians, sin, sqrt

from domain.models import Customer, Depot, LocationPoint, ProblemDefinition

EARTH_RADIUS_KM = 6371.0


def haversine_km(origin: LocationPoint, destination: LocationPoint) -> float:
    lat1 = radians(origin.lat)
    lng1 = radians(origin.lng)
    lat2 = radians(destination.lat)
    lng2 = radians(destination.lng)

    delta_lat = lat2 - lat1
    delta_lng = lng2 - lng1

    haversine = sin(delta_lat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(delta_lng / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(haversine))


def euclidean_km(origin: LocationPoint, destination: LocationPoint) -> float:
    lat_scale = 111.32
    mean_lat = radians((origin.lat + destination.lat) / 2)
    lng_scale = 111.32 * cos(mean_lat)
    delta_lat = (destination.lat - origin.lat) * lat_scale
    delta_lng = (destination.lng - origin.lng) * lng_scale
    return sqrt(delta_lat**2 + delta_lng**2)


def calculate_distance_km(
    origin: LocationPoint, destination: LocationPoint, distance_unit: str = "haversine_km"
) -> float:
    if distance_unit == "euclidean":
        return euclidean_km(origin, destination)
    return haversine_km(origin, destination)


def build_locations(problem: ProblemDefinition) -> list[Depot | Customer]:
    if problem.depot is None:
        return []
    return [problem.depot, *problem.customers]


def build_distance_matrix(problem: ProblemDefinition) -> list[list[int]]:
    locations = build_locations(problem)
    matrix: list[list[int]] = []
    for origin in locations:
        row: list[int] = []
        origin_point = LocationPoint(lat=origin.lat, lng=origin.lng)
        for destination in locations:
            destination_point = LocationPoint(lat=destination.lat, lng=destination.lng)
            distance_km = calculate_distance_km(
                origin_point, destination_point, problem.options.distance_unit
            )
            row.append(int(round(distance_km * 1000)))
        matrix.append(row)
    return matrix
