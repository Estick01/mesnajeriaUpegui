import { PageHeader, type Stat } from "../../components/page/page-kit";
import { BatchDateStepper } from "../packages/batch-header";
import type { BatchRecord } from "../packages/types";
import type { CollaboratorOption, DeliveryRoute } from "./types";

export function DeliveryHeader({ batchDate, onChangeDate }: { batchDate: string; onChangeDate: (batchDate: string) => void }) {
  return (
    <PageHeader
      title="Reparto"
      subtitle="Elige quién sale, arma los viajes con los paquetes listos y publícalos a los mensajeros."
      actions={<BatchDateStepper batchDate={batchDate} onChangeDate={onChangeDate} />}
    />
  );
}

export function buildDeliveryStats(batch: BatchRecord | null, routes: DeliveryRoute[], collaborators: CollaboratorOption[]): Stat[] {
  const summary = batch?.summary ?? {};
  const total = Object.values(summary).reduce((sum, value) => sum + (value ?? 0), 0);
  const pending = (summary.needs_review ?? 0) + (summary.received ?? 0);
  const drafts = routes.filter((route) => route.status === "draft").length;
  const free = collaborators.filter((option) => option.busyReason === null).length;
  return [
    { label: "Listos para ruta", value: summary.ready ?? 0, icon: "cube-outline", helper: `${total} en el lote del día` },
    { label: "Viajes", value: routes.length, icon: "git-network-outline", helper: !routes.length ? "Aún sin armar" : drafts ? `${drafts} por publicar` : "Todos publicados" },
    { label: "Mensajeros libres", value: free, icon: "people-outline", helper: `${collaborators.length - free} ocupados ahora` },
    { label: "Sin ubicar", value: pending, icon: "location-outline", tone: pending ? "warning" : "neutral", helper: pending ? "Revísalos en Paquetes" : "Todo ubicado" },
  ];
}
