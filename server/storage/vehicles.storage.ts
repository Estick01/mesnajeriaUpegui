import { and, desc, eq, like, or } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db.js";
import { vehicleAssignments, vehicles } from "@/shared/schema/index";

type VehicleFilters = {
  limit: number;
  offset: number;
  search?: string;
  type?: typeof vehicles.$inferSelect.type;
  status?: typeof vehicles.$inferSelect.status;
};

export const vehiclesStorage = {
  list(input: VehicleFilters) {
    const filters = [];

    if (input.search) {
      filters.push(
        or(
          like(vehicles.plate, `%${input.search}%`),
          like(vehicles.brand, `%${input.search}%`),
          like(vehicles.model, `%${input.search}%`),
          like(vehicles.line, `%${input.search}%`),
        )!,
      );
    }

    if (input.type) filters.push(eq(vehicles.type, input.type));
    if (input.status) filters.push(eq(vehicles.status, input.status));

    return db.query.vehicles.findMany({
      where: filters.length ? and(...filters) : undefined,
      limit: input.limit,
      offset: input.offset,
      orderBy: [desc(vehicles.createdAt)],
      with: {
        assignedEmployee: {
          with: {
            user: true,
            person: true,
          },
        },
      },
    });
  },

  getById(id: string) {
    return db.query.vehicles.findFirst({
      where: eq(vehicles.id, id),
      with: {
        assignedEmployee: {
          with: {
            user: true,
            person: true,
          },
        },
      },
    });
  },

  getByPlate(plate: string) {
    return db.query.vehicles.findFirst({
      where: eq(vehicles.plate, plate),
    });
  },

  async create(input: Omit<typeof vehicles.$inferInsert, "id">) {
    const id = randomUUID();

    await db.insert(vehicles).values({
      id,
      ...input,
    });

    return this.getById(id);
  },

  async update(id: string, input: Partial<typeof vehicles.$inferInsert>) {
    await db.update(vehicles).set(input).where(eq(vehicles.id, id));
    return this.getById(id);
  },

  getActiveAssignment(vehicleId: string) {
    return db.query.vehicleAssignments.findFirst({
      where: and(eq(vehicleAssignments.vehicleId, vehicleId), eq(vehicleAssignments.status, "active")),
      with: {
        employee: {
          with: {
            user: true,
            person: true,
          },
        },
        assignedBy: true,
      },
    });
  },

  async assign(input: {
    vehicleId: string;
    employeeId: string;
    assignedByUserId?: string;
    notes?: string | null;
  }) {
    const assignmentId = randomUUID();

    await db.transaction(async (tx) => {
      await tx
        .update(vehicleAssignments)
        .set({
          status: "released",
          releasedAt: new Date(),
          releaseNotes: "Liberado por nueva asignacion.",
        })
        .where(and(eq(vehicleAssignments.vehicleId, input.vehicleId), eq(vehicleAssignments.status, "active")));

      await tx.insert(vehicleAssignments).values({
        id: assignmentId,
        vehicleId: input.vehicleId,
        employeeId: input.employeeId,
        assignedByUserId: input.assignedByUserId,
        notes: input.notes,
      });

      await tx
        .update(vehicles)
        .set({
          assignedEmployeeId: input.employeeId,
          status: "assigned",
        })
        .where(eq(vehicles.id, input.vehicleId));
    });

    return this.getById(input.vehicleId);
  },

  async release(input: {
    vehicleId: string;
    releasedByUserId?: string;
    notes?: string | null;
  }) {
    await db.transaction(async (tx) => {
      await tx
        .update(vehicleAssignments)
        .set({
          status: "released",
          releasedAt: new Date(),
          releasedByUserId: input.releasedByUserId,
          releaseNotes: input.notes,
        })
        .where(and(eq(vehicleAssignments.vehicleId, input.vehicleId), eq(vehicleAssignments.status, "active")));

      await tx
        .update(vehicles)
        .set({
          assignedEmployeeId: null,
          status: "available",
        })
        .where(eq(vehicles.id, input.vehicleId));
    });

    return this.getById(input.vehicleId);
  },
};
