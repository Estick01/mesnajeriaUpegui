import { relations } from "drizzle-orm";
import { decimal, index, mysqlEnum, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { PACKAGE_STATUS_VALUES, UUID_LENGTH } from "./common";
import { packages } from "./package.schema";
import { users } from "./user.schema";

export const packageEvents = mysqlTable(
  "package_events",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    packageId: varchar("package_id", { length: UUID_LENGTH }).notNull().references(() => packages.id),
    actorUserId: varchar("actor_user_id", { length: UUID_LENGTH }).references(() => users.id),
    fromStatus: mysqlEnum("from_status", PACKAGE_STATUS_VALUES),
    toStatus: mysqlEnum("to_status", PACKAGE_STATUS_VALUES).notNull(),
    reason: varchar("reason", { length: 255 }),
    latitude: decimal("latitude", { precision: 10, scale: 7 }),
    longitude: decimal("longitude", { precision: 10, scale: 7 }),
    // Set by the app: MySQL NOW() uses the server zone while Drizzle reads timestamps as UTC.
    createdAt: timestamp("created_at").notNull().defaultNow().$defaultFn(() => new Date()),
  },
  (table) => ({
    packageCreatedIdx: index("package_events_package_created_idx").on(table.packageId, table.createdAt),
  }),
);

export const packageEventsRelations = relations(packageEvents, ({ one }) => ({
  package: one(packages, { fields: [packageEvents.packageId], references: [packages.id] }),
  actor: one(users, { fields: [packageEvents.actorUserId], references: [users.id] }),
}));

export type PackageEvent = typeof packageEvents.$inferSelect;
export type InsertPackageEvent = typeof packageEvents.$inferInsert;
