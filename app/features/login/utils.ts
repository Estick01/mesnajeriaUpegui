import { ApiError } from "../../lib/api";

export function resolveError(error: unknown) {
  return error instanceof ApiError ? error.message : "No fue posible iniciar sesion.";
}