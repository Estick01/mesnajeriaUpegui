import type { MutableRefObject } from "react";

export const MEDELLIN_DEFAULT_CENTER = { lat: 6.2442, lng: -75.5812 };

export function parseCoordinate(latitude?: string | null, longitude?: string | null) {
  if (!latitude?.trim() || !longitude?.trim()) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function drawCreateRouteMap({
  googleMaps,
  map,
  originCoordinate,
  destinationCoordinate,
  originMarker,
  destinationMarker,
  routeRef,
  directionsRendererRef,
  onError,
}: {
  googleMaps: any;
  map: any;
  originCoordinate: { lat: number; lng: number } | null;
  destinationCoordinate: { lat: number; lng: number } | null;
  originMarker: any;
  destinationMarker: any;
  routeRef: MutableRefObject<any>;
  directionsRendererRef: MutableRefObject<any>;
  onError: (message: string | null) => void;
}) {
  originMarker.setMap(originCoordinate ? map : null);
  destinationMarker.setMap(destinationCoordinate ? map : null);
  if (originCoordinate) originMarker.setPosition(originCoordinate);
  if (destinationCoordinate) destinationMarker.setPosition(destinationCoordinate);

  if (routeRef.current) {
    routeRef.current.setMap(null);
    routeRef.current = null;
  }
  if (directionsRendererRef.current) {
    directionsRendererRef.current.setMap(null);
    directionsRendererRef.current = null;
  }

  const bounds = new googleMaps.LatLngBounds();
  if (originCoordinate) bounds.extend(originCoordinate);
  if (destinationCoordinate) bounds.extend(destinationCoordinate);

  if (originCoordinate && destinationCoordinate) {
    const directionsService = new googleMaps.DirectionsService();
    const directionsRenderer = new googleMaps.DirectionsRenderer({
      suppressMarkers: true,
      preserveViewport: true,
      polylineOptions: {
        strokeColor: "#0e7a3a",
        strokeOpacity: 0.94,
        strokeWeight: 5,
      },
    });
    directionsRenderer.setMap(map);
    directionsRendererRef.current = directionsRenderer;
    directionsService.route(
      { origin: originCoordinate, destination: destinationCoordinate, travelMode: googleMaps.TravelMode.DRIVING },
      (result: any, status: string) => {
        if (status === "OK" && result) {
          directionsRenderer.setDirections(result);
          map.fitBounds(bounds, 54);
          onError(null);
          return;
        }

        routeRef.current = new googleMaps.Polyline({
          path: [originCoordinate, destinationCoordinate],
          geodesic: true,
          strokeColor: "#0e7a3a",
          strokeOpacity: 0.94,
          strokeWeight: 5,
          map,
        });
        map.fitBounds(bounds, 54);
        onError(null);
      },
    );
    return;
  }

  const center = originCoordinate ?? destinationCoordinate;
  if (center) {
    map.panTo(center);
    map.setZoom(15);
    return;
  }

  map.panTo(MEDELLIN_DEFAULT_CENTER);
  map.setZoom(12);
}
