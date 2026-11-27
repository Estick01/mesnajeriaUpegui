import { describe, expect, it } from "vitest";
import { resolveNativeApiBaseUrl } from "../../../app/lib/api-base-url";

describe("native API base URL", () => {
  it("usa la URL configurada cuando es un servidor real", () => {
    expect(resolveNativeApiBaseUrl("https://api.upegui.co/api", "192.168.1.20:8081")).toBe("https://api.upegui.co/api");
  });

  it("cambia localhost por la IP del computador que sirve Metro", () => {
    expect(resolveNativeApiBaseUrl("http://localhost:5000/api", "192.168.1.20:8081")).toBe("http://192.168.1.20:5000/api");
    expect(resolveNativeApiBaseUrl("http://127.0.0.1:5000/api", "192.168.1.20:8081")).toBe("http://192.168.1.20:5000/api");
  });

  it("sin URL configurada usa el computador de Metro en el puerto 5000", () => {
    expect(resolveNativeApiBaseUrl(undefined, "10.0.0.5:8081")).toBe("http://10.0.0.5:5000/api");
  });

  it("sin Metro (APK instalado) deja la URL configurada tal cual", () => {
    expect(resolveNativeApiBaseUrl("http://localhost:5000/api", undefined)).toBe("http://localhost:5000/api");
    expect(resolveNativeApiBaseUrl(undefined, undefined)).toBe("http://localhost:5000/api");
  });
});
