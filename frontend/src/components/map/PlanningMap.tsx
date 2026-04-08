"use client";

import { divIcon, LatLngExpression, point } from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { useEffect, useMemo } from "react";

import { Customer, Depot, Route } from "../../types/planning";

type Selection = { type: "depot" } | { type: "customer"; id: string } | null;

type PlanningMapProps = {
  depot: Depot | null;
  customers: Customer[];
  routes: Route[];
  selection: Selection;
  onMapClick: (lat: number, lng: number) => void;
  onSelectDepot: () => void;
  onSelectCustomer: (customerId: string) => void;
  onDepotDrag: (lat: number, lng: number) => void;
  onCustomerDrag: (customerId: string, lat: number, lng: number) => void;
};

const routeColors = ["#0f5b78", "#d97342", "#3d7a5f", "#9d5f2e", "#6b7280", "#0b84a5"];
const defaultCenter: LatLngExpression = [35.681236, 139.767125];

function createMarkerIcon(kind: "depot" | "customer", label: string, selected: boolean) {
  return divIcon({
    className: "",
    html: `<div class="map-marker ${kind} ${selected ? "is-selected" : ""}">${label}</div>`,
    iconSize: point(28, 28),
    iconAnchor: point(14, 14)
  });
}

function FitBounds({ depot, customers }: { depot: Depot | null; customers: Customer[] }) {
  const map = useMap();

  useEffect(() => {
    const points = [
      ...(depot ? [[depot.lat, depot.lng] as [number, number]] : []),
      ...customers.map((customer) => [customer.lat, customer.lng] as [number, number])
    ];

    if (points.length === 0) {
      map.setView(defaultCenter, 11);
      return;
    }

    if (points.length === 1) {
      map.setView(points[0], 13);
      return;
    }

    map.fitBounds(points, { padding: [40, 40] });
  }, [customers, depot, map]);

  return null;
}

function MapClickHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onMapClick(event.latlng.lat, event.latlng.lng);
    }
  });

  return null;
}

export default function PlanningMap({
  depot,
  customers,
  routes,
  selection,
  onMapClick,
  onSelectDepot,
  onSelectCustomer,
  onDepotDrag,
  onCustomerDrag
}: PlanningMapProps) {
  const depotIcon = useMemo(
    () => createMarkerIcon("depot", "D", selection?.type === "depot"),
    [selection]
  );

  return (
    <MapContainer center={defaultCenter} zoom={11} scrollWheelZoom className="map-frame">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler onMapClick={onMapClick} />
      <FitBounds depot={depot} customers={customers} />

      {depot ? (
        <Marker
          position={[depot.lat, depot.lng]}
          draggable
          icon={depotIcon}
          eventHandlers={{
            click: onSelectDepot,
            dragend: (event) => {
              const marker = event.target;
              const latLng = marker.getLatLng();
              onDepotDrag(latLng.lat, latLng.lng);
            }
          }}
        >
          <Tooltip direction="top" offset={[0, -12]} permanent>
            {depot.name || "拠点"}
          </Tooltip>
        </Marker>
      ) : null}

      {customers.map((customer, index) => (
        <Marker
          key={customer.id}
          position={[customer.lat, customer.lng]}
          draggable
          icon={createMarkerIcon(
            "customer",
            String(index + 1),
            selection?.type === "customer" && selection.id === customer.id
          )}
          eventHandlers={{
            click: () => onSelectCustomer(customer.id),
            dragend: (event) => {
              const marker = event.target;
              const latLng = marker.getLatLng();
              onCustomerDrag(customer.id, latLng.lat, latLng.lng);
            }
          }}
        >
          <Tooltip direction="top" offset={[0, -12]} permanent>
            {customer.name}
          </Tooltip>
        </Marker>
      ))}

      {routes.map((route, index) => (
        <Polyline
          key={route.vehicle_id}
          positions={route.path.map((pointItem) => [pointItem.lat, pointItem.lng])}
          pathOptions={{ color: routeColors[index % routeColors.length], weight: 5, opacity: 0.78 }}
        />
      ))}
    </MapContainer>
  );
}
