import { describe, expect, it } from "vitest";
import { applyScannedCode } from "../../../app/features/courier/scan-confirmation";

// What the courier receives: the TN with its last 4 characters hidden.
const ONE = [{ verificationCode: "266441256582••••" }];
const TWO = [{ verificationCode: "266441256582••••" }, { verificationCode: "998877665544••••" }];

describe("scanned label → TN confirmation", () => {
  it("toma los últimos 4 del TN escaneado y los pone en la casilla de ese paquete", () => {
    expect(applyScannedCode(ONE, [], "2664412565822715")).toEqual({ kind: "added", index: 0, codes: ["2715"] });
  });

  it("ubica el paquete por el inicio visible del TN, aunque no sea el primero", () => {
    expect(applyScannedCode(TWO, [], "9988776655441234")).toEqual({ kind: "added", index: 1, codes: ["", "1234"] });
  });

  it("ignora espacios, guiones y minúsculas del lector", () => {
    expect(applyScannedCode(ONE, [], " 2664-4125-6582-27ab \n")).toMatchObject({ kind: "added", codes: ["27AB"] });
  });

  it("avisa si la etiqueta es de un paquete que no va en esta parada", () => {
    expect(applyScannedCode(TWO, [], "1111222233334444")).toEqual({ kind: "not_here" });
  });

  it("no repite un paquete ya escaneado", () => {
    expect(applyScannedCode(ONE, ["2715"], "2664412565822715")).toEqual({ kind: "duplicate", index: 0 });
  });

  it("con dos paquetes del mismo inicio visible, llena el que falta", () => {
    const twins = [{ verificationCode: "QA-DEMO-X-••••" }, { verificationCode: "QA-DEMO-X-••••" }];
    const first = applyScannedCode(twins, [], "QA-DEMO-X-0001");
    expect(first).toMatchObject({ kind: "added", index: 0 });
    const second = applyScannedCode(twins, first.kind === "added" ? first.codes : [], "QA-DEMO-X-0002");
    expect(second).toMatchObject({ kind: "added", index: 1, codes: ["0001", "0002"] });
  });

  it("con TN corto (todo oculto) acepta la lectura en la primera casilla vacía", () => {
    expect(applyScannedCode([{ verificationCode: "••••" }], [], "A7K2")).toMatchObject({ kind: "added", codes: ["A7K2"] });
  });

  it("rechaza lecturas de menos de 4 caracteres", () => {
    expect(applyScannedCode(ONE, [], "12")).toEqual({ kind: "invalid" });
  });
});
