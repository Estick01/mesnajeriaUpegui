import { describe, expect, it } from "vitest";
import { HttpError } from "@/server/errors/http-error";

describe("entorno de pruebas", () => {
  it("resuelve el alias @ hacia el servidor", () => {
    expect(new HttpError(404, "x").status).toBe(404);
  });
});
