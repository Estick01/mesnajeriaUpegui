import { apiClient } from "./api";

export type MunicipalityOption = { id: number; code: string; name: string; neighborhoodCount: number };
export type NeighborhoodOption = { id: number; municipalityId: number; name: string; kind: "barrio" | "vereda"; comuna: string | null };
export type ResolvedLocation = {
  municipality: { id: number; code: string; name: string } | null;
  neighborhood: { id: number; name: string; kind: "barrio" | "vereda"; comuna: string | null } | null;
};

export const locationsApi = {
  municipalities() {
    return apiClient.get<MunicipalityOption[]>("/locations/municipalities");
  },
  neighborhoods(municipalityId: number) {
    return apiClient.get<NeighborhoodOption[]>(`/locations/municipalities/${municipalityId}/neighborhoods`);
  },
  resolve(latitude: number, longitude: number) {
    return apiClient.get<ResolvedLocation>("/locations/resolve", { lat: latitude, lng: longitude });
  },
};
