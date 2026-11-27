/** Minúsculas, sin tildes, solo letras y números separados por un espacio: sirve para comparar textos escritos distinto. */
export function buildTextKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
