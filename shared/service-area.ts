/** Valle de Aburrá: deliveries and the warehouse must fall inside this box. Shared by server checks and app hints. */
export const SERVICE_AREA = { minLat: 6.05, maxLat: 6.45, minLng: -75.72, maxLng: -75.45 } as const;

export function isInsideServiceArea(latitude: number, longitude: number): boolean {
  return latitude >= SERVICE_AREA.minLat && latitude <= SERVICE_AREA.maxLat && longitude >= SERVICE_AREA.minLng && longitude <= SERVICE_AREA.maxLng;
}
