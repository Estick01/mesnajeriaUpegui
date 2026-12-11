import { customType } from "drizzle-orm/mysql-core";

/**
 * JSON column that works on MySQL and MariaDB.
 * MariaDB stores JSON as LONGTEXT, so mysql2 hands the value back as a string;
 * drizzle's built-in json() does not parse it. This one parses strings and passes objects through.
 * The SQL type stays `json`, so migrations and drizzle-kit snapshots do not change.
 */
export function json<TData = unknown>(name: string) {
  return customType<{ data: TData; driverData: string }>({
    dataType() {
      return "json";
    },
    toDriver(value: TData): string {
      return JSON.stringify(value);
    },
    fromDriver(value: unknown): TData {
      return (typeof value === "string" ? JSON.parse(value) : value) as TData;
    },
  })(name);
}
