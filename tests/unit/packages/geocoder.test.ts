import { afterEach, describe, expect, it, vi } from "vitest";
import { GoogleGeocoder, classifyGoogleResult } from "@/server/services/packages/geocoder";

const medellin = { lat: 6.2442, lng: -75.5812 };

function result(locationType: string, location = medellin, partialMatch?: boolean) {
  return { geometry: { location_type: locationType, location }, ...(partialMatch === undefined ? {} : { partial_match: partialMatch }) };
}

describe("classifyGoogleResult", () => {
  it.each([
    ["ROOFTOP", "exact"],
    ["RANGE_INTERPOLATED", "interpolated"],
    ["GEOMETRIC_CENTER", "low"],
    ["APPROXIMATE", "low"],
  ])("%s → %s", (locationType, quality) => {
    expect(classifyGoogleResult(result(locationType))).toBe(quality);
  });

  it("una coincidencia parcial es baja aunque sea exacta", () => {
    expect(classifyGoogleResult(result("ROOFTOP", medellin, true))).toBe("low");
  });

  it("un punto fuera del Valle de Aburrá queda fuera del área", () => {
    expect(classifyGoogleResult(result("ROOFTOP", { lat: 4.7, lng: -74.07 }))).toBe("outside_area");
  });
});

describe("GoogleGeocoder", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sin llave no llama a Google", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect(await new GoogleGeocoder("").geocode("Calle 10 # 43-20", null)).toEqual({ error: "no_api_key" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("restringe la búsqueda a Colombia y usa Medellín por defecto", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: "OK", results: [{ ...result("RANGE_INTERPOLATED"), formatted_address: "Cl. 10 #43-20, Medellín" }] }) });
    vi.stubGlobal("fetch", fetchSpy);
    const geocoded = await new GoogleGeocoder("key").geocode("Calle 10 # 43-20", null);
    const url = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(url.searchParams.get("address")).toBe("Calle 10 # 43-20, Medellín, Antioquia");
    expect(url.searchParams.get("components")).toBe("country:CO");
    expect(geocoded).toMatchObject({ quality: "interpolated", latitude: medellin.lat, formattedAddress: "Cl. 10 #43-20, Medellín" });
  });

  it("ZERO_RESULTS es no encontrado y un error HTTP es error del proveedor", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: "ZERO_RESULTS", results: [] }) }));
    expect(await new GoogleGeocoder("key").geocode("x", "Bello")).toEqual({ error: "not_found" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    expect(await new GoogleGeocoder("key").geocode("x", "Bello")).toEqual({ error: "provider_error" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: "OVER_QUERY_LIMIT" }) }));
    expect(await new GoogleGeocoder("key").geocode("x", "Bello")).toEqual({ error: "provider_error" });
  });
});
