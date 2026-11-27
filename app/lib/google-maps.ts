let googleMapsApiPromise: Promise<any> | null = null;

export function getGoogleMapsApiKey() {
  return process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";
}

export function loadGoogleMapsApi(options: { places?: boolean; callbackPrefix?: string } = {}) {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return Promise.reject(new Error("missing_google_maps_api_key"));
  }

  const globalWindow = globalThis as any;
  const hasRequiredLibraries = options.places ? globalWindow.google?.maps?.places : globalWindow.google?.maps;
  if (hasRequiredLibraries) {
    return Promise.resolve(globalWindow.google);
  }

  if (googleMapsApiPromise) {
    return googleMapsApiPromise;
  }

  googleMapsApiPromise = new Promise((resolve, reject) => {
    const callbackName = `${options.callbackPrefix ?? "__googleMapsInit"}_${Date.now()}`;
    globalWindow[callbackName] = () => {
      resolve(globalWindow.google);
      delete globalWindow[callbackName];
    };

    const libraries = options.places ? "&libraries=places" : "";
    const script = document.createElement("script");
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}` +
      `${libraries}&loading=async&callback=${callbackName}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      reject(new Error("google_maps_load_failed"));
      delete globalWindow[callbackName];
      googleMapsApiPromise = null;
    };

    document.head.appendChild(script);
  });

  return googleMapsApiPromise;
}

export function readCoordinate(latitude?: string | number | null, longitude?: string | number | null) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function geocodeAddress(geocoder: any, address: string) {
  return new Promise<any[]>((resolve, reject) => {
    geocoder.geocode({ address }, (results: any, status: string) => {
      if (status === "OK" && results?.length) {
        resolve(results);
        return;
      }

      reject(new Error(status || "geocode_failed"));
    });
  });
}

export function geocodeAddressToCoordinate(geocoder: any, address: string) {
  return new Promise<{ lat: number; lng: number } | null>((resolve) => {
    geocoder.geocode({ address }, (results: any, status: string) => {
      if (status === "OK" && results?.[0]?.geometry?.location) {
        const location = results[0].geometry.location;
        resolve({ lat: location.lat(), lng: location.lng() });
        return;
      }

      resolve(null);
    });
  });
}

export function reverseGeocodeLocation(geocoder: any, location: { lat: number; lng: number }) {
  return new Promise<any[]>((resolve, reject) => {
    geocoder.geocode({ location }, (results: any, status: string) => {
      if (status === "OK" && results?.length) {
        resolve(results);
        return;
      }

      reject(new Error(status || "reverse_geocode_failed"));
    });
  });
}

export function buildGoogleMapsUrl(latitude?: string | number | null, longitude?: string | number | null) {
  const coordinate = readCoordinate(latitude, longitude);
  if (!coordinate) return null;
  return `https://www.google.com/maps/search/?api=1&query=${coordinate.lat.toFixed(6)},${coordinate.lng.toFixed(6)}`;
}

function pickComponent(components: any[] | undefined, type: string) {
  return components?.find((component) => Array.isArray(component.types) && component.types.includes(type)) ?? null;
}

export function formatColombianStreetAddress(place: {
  address_components?: any[];
  formatted_address?: string | null;
}) {
  const components = place.address_components ?? [];
  const route = pickComponent(components, "route");
  const streetNumber = pickComponent(components, "street_number");
  const sublocality = pickComponent(components, "sublocality_level_1") ?? pickComponent(components, "sublocality");
  const locality = pickComponent(components, "locality");
  const adminArea = pickComponent(components, "administrative_area_level_1");

  const street = [route?.long_name, streetNumber?.long_name].filter(Boolean).join(" ").trim();
  const city = locality?.long_name ?? sublocality?.long_name ?? "";
  const region = adminArea?.long_name ?? "";

  if (street && city && region) {
    return `${street}, ${city}, ${region}`;
  }

  if (street && city) {
    return `${street}, ${city}`;
  }

  if (street) {
    return street;
  }

  return place.formatted_address ?? "";
}
