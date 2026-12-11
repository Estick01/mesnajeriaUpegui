import { describe, expect, it } from "vitest";
import { canOpenOnPlatform, getRoleFamily, resolveHomeRoute } from "../../../app/lib/role-routes";

describe("role routes", () => {
  it("agrupa los roles por familia", () => {
    expect(getRoleFamily("admin_super")).toBe("admin");
    expect(getRoleFamily("mensajero")).toBe("operations");
    expect(getRoleFamily("cliente_empresa")).toBe("client");
    expect(getRoleFamily(null)).toBe("client");
  });

  it("en la web cada familia va a su panel, como antes", () => {
    expect(resolveHomeRoute("admin_operaciones", "web")).toBe("/(admin-tabs)");
    expect(resolveHomeRoute("mensajero", "web")).toBe("/(operations-tabs)");
    expect(resolveHomeRoute("cliente_empresa", "web")).toBe("/(client)/dashboard");
  });

  it("en Android el conductor entra directo a Reparto", () => {
    expect(resolveHomeRoute("mensajero", "android")).toBe("/(operations-tabs)/my-delivery");
    expect(resolveHomeRoute("supervisor_documental", "android")).toBe("/(operations-tabs)/my-delivery");
  });

  it("en Android el coordinador operativo entra directo a Bodega, a recibir paquetes", () => {
    expect(resolveHomeRoute("coordinador_operativo", "android")).toBe("/(operations-tabs)/warehouse");
    expect(resolveHomeRoute("coordinador_operativo", "web")).toBe("/(operations-tabs)");
  });

  it("en Android el administrador y el cliente ven 'Usa el panel web'", () => {
    expect(resolveHomeRoute("admin_super", "android")).toBe("/web-only");
    expect(resolveHomeRoute("cliente_empresa", "android")).toBe("/web-only");
    expect(resolveHomeRoute(undefined, "ios")).toBe("/web-only");
  });

  it("la app solo abre el panel de operaciones; la web abre todos", () => {
    expect(canOpenOnPlatform("operations", "android")).toBe(true);
    expect(canOpenOnPlatform("admin", "android")).toBe(false);
    expect(canOpenOnPlatform("client", "android")).toBe(false);
    expect(canOpenOnPlatform("admin", "web")).toBe(true);
  });
});
