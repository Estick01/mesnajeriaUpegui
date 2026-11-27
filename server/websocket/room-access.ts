export type RoomViewer = { userId: string; employeeId: string | null | undefined; permissions: readonly string[] };

/** Checks the same scope as the REST API for one service (assigned employee, client company or view_all). */
export type ServiceAccessCheck = (viewer: RoomViewer, serviceId: string) => Promise<boolean>;

const ROOM_PATTERN = /^(dashboard|employee|service):([A-Za-z0-9_-]+)$/;

/**
 * Who may listen to a real-time room. Events carry ids and progress of couriers and services,
 * so a room is only open to the people who could read the same data through the API.
 */
export async function canJoinRoom(room: string, viewer: RoomViewer, canAccessService: ServiceAccessCheck): Promise<boolean> {
  const match = ROOM_PATTERN.exec(room);
  if (!match) return false;
  const [, kind, id] = match;
  if (kind === "dashboard") return viewer.permissions.includes("dashboard.view");
  if (kind === "employee") return viewer.employeeId === id || viewer.permissions.includes("delivery_routes.plan");
  return canAccessService(viewer, id);
}
