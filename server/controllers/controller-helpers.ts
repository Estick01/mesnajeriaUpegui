import { HttpError } from "../errors/http-error.js";

export function getRequiredParam(value: string | string[] | undefined, label = "id") {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `Parametro ${label} invalido`);
  }

  return value;
}
