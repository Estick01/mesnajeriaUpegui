import type { IncomingMessage, Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { authStorage } from "../storage/auth.storage.js";
import { verifyAccessToken } from "../services/auth.service.js";
import { canJoinRoom, type RoomViewer, type ServiceAccessCheck } from "./room-access.js";

interface ClientConnection {
  ws: WebSocket;
  userId: string;
  viewer: RoomViewer;
  rooms: Set<string>;
  alive: boolean;
}

type IncomingEvent =
  | { type: "ping" }
  | { type: "join"; room: string }
  | { type: "leave"; room: string };

const clients = new Map<string, ClientConnection[]>();

function getTokenFromRequest(req: IncomingMessage) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  try {
    const parsedUrl = new URL(req.url ?? "", "ws://localhost");
    return parsedUrl.searchParams.get("token");
  } catch {
    return null;
  }
}

async function authenticateSocket(req: IncomingMessage) {
  const token = getTokenFromRequest(req);
  if (!token) return null;

  const payload = verifyAccessToken(token);
  if (!payload) return null;

  const validSession = await authStorage.isSessionValid(payload.sessionId);
  if (!validSession) return null;

  return payload;
}

function registerConnection(connection: ClientConnection) {
  const list = clients.get(connection.userId) ?? [];
  list.push(connection);
  clients.set(connection.userId, list);
}

function unregisterConnection(userId: string, ws: WebSocket) {
  const list = clients.get(userId) ?? [];
  const next = list.filter((connection) => connection.ws !== ws);

  if (!next.length) {
    clients.delete(userId);
    return;
  }

  clients.set(userId, next);
}

function sendMessage(connection: ClientConnection, payload: unknown) {
  if (connection.ws.readyState !== WebSocket.OPEN) return;
  connection.ws.send(JSON.stringify(payload));
}

/** No service room is open until the server wires the real scope check (deny by default). */
const denyServiceAccess: ServiceAccessCheck = async () => false;

export function setupOperationsWebSocketServer(server: Server, options: { canAccessService?: ServiceAccessCheck } = {}) {
  const canAccessService = options.canAccessService ?? denyServiceAccess;
  const wss = new WebSocketServer({ server, path: "/ws/operations" });

  wss.on("connection", async (ws, req) => {
    const payload = await authenticateSocket(req);
    if (!payload) {
      ws.close(4001, "Unauthorized");
      return;
    }

    const permissions = await authStorage.getPermissionsByRoleId(payload.roleId);
    const connection: ClientConnection = {
      ws,
      userId: payload.id,
      viewer: { userId: payload.id, employeeId: payload.employeeId ?? null, permissions },
      rooms: new Set(),
      alive: true,
    };

    registerConnection(connection);

    ws.on("pong", () => {
      connection.alive = true;
    });

    ws.on("message", async (buffer) => {
      let event: IncomingEvent | null = null;

      try {
        event = JSON.parse(buffer.toString()) as IncomingEvent;
      } catch {
        sendMessage(connection, { type: "error", data: { message: "Formato invalido" } });
        return;
      }

      if (!event || typeof event !== "object" || !("type" in event)) {
        sendMessage(connection, { type: "error", data: { message: "Evento invalido" } });
        return;
      }

      if (event.type === "ping") {
        sendMessage(connection, { type: "pong" });
        return;
      }

      if (event.type === "join") {
        const room = typeof event.room === "string" ? event.room : "";
        if (!(await canJoinRoom(room, connection.viewer, canAccessService).catch(() => false))) {
          sendMessage(connection, { type: "error", data: { message: "No tienes acceso a esta sala", room } });
          return;
        }
        connection.rooms.add(room);
        sendMessage(connection, { type: "joined", data: { room: event.room } });
        return;
      }

      if (event.type === "leave") {
        connection.rooms.delete(event.room);
        sendMessage(connection, { type: "left", data: { room: event.room } });
      }
    });

    ws.on("close", () => {
      unregisterConnection(connection.userId, ws);
    });

    ws.on("error", () => {
      unregisterConnection(connection.userId, ws);
    });
  });

  const heartbeat = setInterval(() => {
    for (const [, sockets] of clients) {
      sockets.forEach((connection) => {
        if (!connection.alive) {
          connection.ws.terminate();
          unregisterConnection(connection.userId, connection.ws);
          return;
        }

        connection.alive = false;
        connection.ws.ping();
      });
    }
  }, 30000);

  wss.on("close", () => clearInterval(heartbeat));
  return wss;
}

export function publishRoomEvent(room: string, payload: unknown) {
  for (const [, sockets] of clients) {
    sockets.forEach((connection) => {
      if (connection.rooms.has(room)) {
        sendMessage(connection, payload);
      }
    });
  }
}

export function publishServiceEvent(serviceId: string, event: unknown) {
  publishRoomEvent(`service:${serviceId}`, event);
  publishRoomEvent("dashboard:operations", {
    type: "dashboard.refresh",
    data: { serviceId, at: new Date().toISOString() },
  });
}

