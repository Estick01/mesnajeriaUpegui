import { describe, expect, it } from "vitest";
import { boundingBox, findContaining, pointInPolygons } from "@/shared/point-in-polygon";

// A 1x1 square at the origin with a 0.4x0.4 hole in the middle, [lng, lat] order.
const square = [
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0],
  ],
  [
    [0.3, 0.3],
    [0.7, 0.3],
    [0.7, 0.7],
    [0.3, 0.7],
    [0.3, 0.3],
  ],
];
const farIsland = [
  [
    [5, 5],
    [6, 5],
    [6, 6],
    [5, 6],
    [5, 5],
  ],
];

describe("punto dentro de polígono", () => {
  it("detecta puntos dentro y fuera del contorno", () => {
    expect(pointInPolygons({ latitude: 0.1, longitude: 0.1 }, [square])).toBe(true);
    expect(pointInPolygons({ latitude: 1.5, longitude: 0.5 }, [square])).toBe(false);
  });

  it("un punto en el hueco no cuenta como dentro", () => {
    expect(pointInPolygons({ latitude: 0.5, longitude: 0.5 }, [square])).toBe(false);
  });

  it("acepta multipolígonos: basta con estar en cualquiera de sus partes", () => {
    expect(pointInPolygons({ latitude: 5.5, longitude: 5.5 }, [square, farIsland])).toBe(true);
  });

  it("calcula la caja que encierra todos los polígonos", () => {
    expect(boundingBox([square, farIsland])).toEqual({ minLat: 0, maxLat: 6, minLng: 0, maxLng: 6 });
  });

  it("elige el área que contiene el punto, o ninguna", () => {
    const areas = [
      { id: "a", polygons: [square] },
      { id: "b", polygons: [farIsland] },
    ];
    expect(findContaining({ latitude: 5.2, longitude: 5.9 }, areas)?.id).toBe("b");
    expect(findContaining({ latitude: 3, longitude: 3 }, areas)).toBeNull();
  });
});
