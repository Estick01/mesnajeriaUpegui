import { describe, expect, it } from "vitest";
import { parseXcargoLabel } from "../../../shared/xcargo-label";

/** Text as ML Kit returns it for a flat XCargo label (fictional recipient). */
const CLEAN_LABEL = [
  "Admitido por: BEYOND BORDER\nINTERNATIONAL COURIER S.A.S",
  "Operado por: XCARGO SAS",
  "AFULL INC\n16192 COASTAL HIGHWAY, LEWES.\nDELAWARE, 11958 USA",
  "MARIA FERNANDA LOPEZ GOMEZ .",
  "Destino: - Calle 10 Sur #43A-25 Barrio El Poblado, Medellin,\nAntioquia, C.P. 050021, Colombia / Tel: 3001234567",
  "Origen: 16192 Coastal Highway, Lewes, Delaware, 11958 USA",
  "Notas:",
  "1. Intento",
  "EAD: 2026-11-06",
  "FACTURA",
  "PESO: 877 g",
  "VALOR: 51.08 USD",
  "https://x-cargo.co/",
  "PO: C26110502943483",
  "TN: 2664412565800001",
  "Antioquia-Medellin",
  "ST: 7",
];

describe("parseXcargoLabel", () => {
  it("reads every field of a clean label", () => {
    const label = parseXcargoLabel(CLEAN_LABEL);
    expect(label).toEqual({
      trackingNumber: "2664412565800001",
      recipientName: "MARIA FERNANDA LOPEZ GOMEZ",
      phone: "3001234567",
      address: "Calle 10 Sur #43A-25",
      neighborhood: "El Poblado",
      municipality: "Medellin",
      weightKg: 0.877,
      missing: [],
    });
  });

  it("prefers the barcode reading over the printed TN", () => {
    expect(parseXcargoLabel(CLEAN_LABEL, "2664412565899999").trackingNumber).toBe("2664412565899999");
  });

  it("keeps the whole street when the label has no barrio, and takes the municipality from the route line", () => {
    const lines = CLEAN_LABEL.map((line) => line.replace("Calle 10 Sur #43A-25 Barrio El Poblado, Medellin,", "Carrera 50 # 124 Sur 74, Caldas,")).map((line) =>
      line === "Antioquia-Medellin" ? "Antioquia-Caldas" : line,
    );
    const label = parseXcargoLabel(lines);
    expect(label.address).toBe("Carrera 50 # 124 Sur 74");
    expect(label.neighborhood).toBeNull();
    expect(label.municipality).toBe("Caldas");
  });

  it("falls back to the destination municipality when the route line was not read", () => {
    const label = parseXcargoLabel(CLEAN_LABEL.filter((line) => line !== "Antioquia-Medellin"));
    expect(label.municipality).toBe("Medellin");
  });

  it("tolerates OCR noise: spaced phone with country code, merged lines, odd separators", () => {
    const label = parseXcargoLabel([
      "JUAN PEREZ\nDestino - Cra 45 # 12-30 Barrio Centro, Itagui, Antioquia, C.P. 055410, Colombia / Tel : +57 310 555 1234",
      "PESO: 1,5 kg",
      "TN 2664412565800002",
    ]);
    expect(label.recipientName).toBe("JUAN PEREZ");
    expect(label.phone).toBe("3105551234");
    expect(label.address).toBe("Cra 45 # 12-30");
    expect(label.neighborhood).toBe("Centro");
    expect(label.municipality).toBe("Itagui");
    expect(label.weightKg).toBe(1.5);
    expect(label.trackingNumber).toBe("2664412565800002");
  });

  it("lists what it could not read instead of guessing", () => {
    const label = parseXcargoLabel(["algo borroso", "sin datos"]);
    expect(label.trackingNumber).toBeNull();
    expect(label.recipientName).toBeNull();
    expect(label.missing).toEqual(["trackingNumber", "recipientName", "phone", "address"]);
  });

  it("does not take a company line as the recipient", () => {
    const label = parseXcargoLabel(["Operado por: XCARGO SAS", "Destino: - Calle 1 # 2-3, Bello, Antioquia / Tel: 3001112233"]);
    expect(label.recipientName).toBeNull();
  });
});
