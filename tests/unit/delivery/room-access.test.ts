import { describe, expect, it, vi } from "vitest";
import { canJoinRoom } from "@/server/websocket/room-access";

const courier = { userId: "u1", employeeId: "e1", permissions: ["delivery_routes.view_own", "services.view_own"] };
const admin = { userId: "u2", employeeId: null, permissions: ["dashboard.view", "delivery_routes.plan", "services.view_all"] };
const client = { userId: "u3", employeeId: null, permissions: ["services.view_client_scope"] };
const allow = vi.fn(async () => true);
const deny = vi.fn(async () => false);

describe("acceso a salas de tiempo real", () => {
  it("el tablero de operaciones solo con permiso de dashboard", async () => {
    expect(await canJoinRoom("dashboard:operations", admin, allow)).toBe(true);
    expect(await canJoinRoom("dashboard:operations", client, allow)).toBe(false);
    expect(await canJoinRoom("dashboard:operations", courier, allow)).toBe(false);
  });

  it("la sala de un colaborador solo para él o para quien arma rutas", async () => {
    expect(await canJoinRoom("employee:e1", courier, allow)).toBe(true);
    expect(await canJoinRoom("employee:e2", courier, allow)).toBe(false);
    expect(await canJoinRoom("employee:e2", admin, allow)).toBe(true);
    expect(await canJoinRoom("employee:e1", client, allow)).toBe(false);
  });

  it("la sala de un servicio usa el mismo alcance que la API", async () => {
    expect(await canJoinRoom("service:s1", client, allow)).toBe(true);
    expect(await canJoinRoom("service:s1", client, deny)).toBe(false);
  });

  it("rechaza salas desconocidas o mal formadas", async () => {
    expect(await canJoinRoom("otra:cosa", admin, allow)).toBe(false);
    expect(await canJoinRoom("employee:", admin, allow)).toBe(false);
    expect(await canJoinRoom("", admin, allow)).toBe(false);
  });
});
