import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Text, View } from "react-native";
import type { ImportPreview as PreviewData, ImportResult, PackageInputRow } from "../../../shared/packages.types";
import { EmptyState, NoticeBanner, PageHeader, PageScreen, Panel, SecondaryButton, Segmented, StatGrid, type Notice } from "../../components/page/page-kit";
import type { LatLng } from "../../lib/address-search";
import { useAuth } from "../../lib/auth";
import { packagesApi, type PackageEdit } from "./api";
import { BatchDateStepper, batchStats, todayIso } from "./batch-header";
import { ImportPanel } from "./import-panel";
import { ImportPreview } from "./import-preview";
import { IntakePanel } from "./intake-panel";
import { ManualPackageForm } from "./manual-package-form";
import { ReviewQueue } from "./review-queue";
import { styles } from "./styles";
import type { GeocodeSummary, PackagesView } from "./types";

function describeResult(result: ImportResult, geocode: GeocodeSummary | null): Notice {
  const parts = [result.created === 1 ? "1 paquete nuevo" : `${result.created} paquetes nuevos`];
  if (result.retried) parts.push(`${result.retried} reintentos`);
  if (result.alreadyInBatch) parts.push(`${result.alreadyInBatch} ya estaban`);
  if (result.rejected.length) parts.push(`${result.rejected.length} filas con error no se cargaron`);
  const located = geocode ? ` Ubicados: ${geocode.ready}. Por revisar: ${geocode.needsReview}.${geocode.pending ? ` Sin ubicar: ${geocode.pending} (el motivo aparece en «Por revisar»).` : ""}` : "";
  const warn = result.rejected.length > 0 || (geocode?.needsReview ?? 0) > 0 || (geocode?.pending ?? 0) > 0;
  return { tone: warn ? "warn" : "ok", text: `${parts.join(", ")}.${located}` };
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Algo falló. Intenta de nuevo.";
}

export function PackagesScreen() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [batchDate, setBatchDate] = useState(todayIso());
  const [view, setView] = useState<PackagesView>("load");
  /** Guide scanned at intake that was not in the file: opens "Agregar a mano" with it. */
  const [manualCode, setManualCode] = useState<string | undefined>(undefined);
  const [pending, setPending] = useState<{ rows: PackageInputRow[]; preview: PreviewData } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const canImport = hasPermission("packages.import");
  const canManage = hasPermission("packages.manage");

  const batchQuery = useQuery({ queryKey: ["package-batch", batchDate], queryFn: () => packagesApi.findBatch(batchDate), enabled: canImport });
  const batch = batchQuery.data ?? null;
  const closed = batch?.status === "closed";

  async function ensureBatchId(): Promise<string> {
    if (batch) return batch.id;
    const created = await packagesApi.openBatch(batchDate);
    queryClient.setQueryData(["package-batch", batchDate], { ...created, summary: {} });
    return created.id;
  }

  const reviewQuery = useQuery({
    queryKey: ["package-review", batch?.id],
    queryFn: async () => {
      const [needsReview, received] = await Promise.all([packagesApi.list(batch!.id, "needs_review"), packagesApi.list(batch!.id, "received")]);
      return [...needsReview, ...received];
    },
    enabled: Boolean(batch?.id),
  });

  async function refresh() {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["package-batch", batchDate] }), queryClient.invalidateQueries({ queryKey: ["package-review"] })]);
  }

  /** Commit then geocode; a geocoding failure still keeps the packages and tells the user how to retry. */
  async function commitAndLocate(rows: PackageInputRow[]): Promise<Notice> {
    const batchId = await ensureBatchId();
    const result = await packagesApi.commit(batchId, rows);
    try {
      return describeResult(result, await packagesApi.geocodeAll(batchId));
    } catch (error) {
      const base = describeResult(result, null);
      return { tone: "warn", text: `${base.text} No se pudieron ubicar las direcciones (${errorText(error)}); usa «Volver a ubicar» en «Por revisar».` };
    }
  }

  const previewMutation = useMutation({
    mutationFn: async (rows: PackageInputRow[]) => packagesApi.preview(await ensureBatchId(), rows),
    onSuccess: (preview, rows) => {
      setPending({ rows, preview });
      setNotice(null);
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  const commitMutation = useMutation({
    mutationFn: commitAndLocate,
    onSuccess: async (result) => {
      setPending(null);
      setNotice(result);
      await refresh();
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  const manualMutation = useMutation({
    mutationFn: async ({ row, point }: { row: PackageInputRow; point: LatLng | null }): Promise<Notice> => {
      const batchId = await ensureBatchId();
      const preview = await packagesApi.preview(batchId, [row]);
      const issues = preview.rows[0]?.issues ?? [];
      if (issues.length) throw new Error(issues.map((issue) => issue.message).join(" · "));
      if (preview.alreadyInBatch.length) throw new Error(`El código ${row.verificationCode} ya está en el lote de este día.`);
      if (!point) return commitAndLocate([row]);
      // The door was marked on the map: use it as the delivery point instead of asking Google for the address.
      await packagesApi.commit(batchId, [row]);
      const created = await packagesApi.findByCode(batchId, String(row.verificationCode));
      if (!created) return { tone: "warn", text: `Se agregó ${row.verificationCode}, pero no pudimos guardar el punto del mapa. Ubícalo en «Por revisar».` };
      await packagesApi.update(created.id, point);
      return { tone: "ok", text: `Se agregó ${row.verificationCode} con la ubicación marcada en el mapa; ya está listo para las rutas.` };
    },
  });

  async function addManual(row: PackageInputRow, point: LatLng | null): Promise<boolean> {
    setManualError(null);
    try {
      setNotice(await manualMutation.mutateAsync({ row, point }));
      await refresh();
      return true;
    } catch (error) {
      setManualError(errorText(error));
      return false;
    }
  }

  const geocodeMutation = useMutation({
    mutationFn: () => packagesApi.geocode(batch!.id, true),
    onSuccess: async (summary) => {
      setNotice({ tone: summary.pending ? "warn" : "ok", text: `Ubicados: ${summary.ready}. Por revisar: ${summary.needsReview}. Sin ubicar: ${summary.pending}.` });
      await refresh();
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ packageId, edit }: { packageId: string; edit: PackageEdit }) => packagesApi.update(packageId, edit),
    onSuccess: refresh,
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  if (!canImport) {
    return (
      <PageScreen>
        <Panel>
          <EmptyState icon="lock-closed-outline" title="No tienes permiso para cargar paquetes" copy="Pide a un administrador el permiso «Cargar paquetes»." />
        </Panel>
      </PageScreen>
    );
  }

  const reviewCount = (batch?.summary?.needs_review ?? 0) + (batch?.summary?.received ?? 0);
  const unlocated = batch?.summary?.received ?? 0;
  const changeDate = (date: string) => {
    setBatchDate(date);
    setPending(null);
    setNotice(null);
    setManualError(null);
  };

  return (
    <PageScreen>
      <PageHeader
        title="Paquetes"
        subtitle="Carga el cargamento del día, agrega envíos sueltos y deja cada dirección ubicada antes de armar las rutas."
        actions={<BatchDateStepper batchDate={batchDate} onChangeDate={changeDate} />}
      />
      <StatGrid stats={batchStats(batch)} />

      {batchQuery.error ? <NoticeBanner notice={{ tone: "error", text: errorText(batchQuery.error) }} /> : null}
      {closed ? <NoticeBanner notice={{ tone: "warn", text: "Este lote ya se cerró: puedes consultarlo pero no cargar más paquetes." }} /> : null}
      {notice ? <NoticeBanner notice={notice} /> : null}

      <View>
        <Segmented<PackagesView>
          value={view}
          onChange={setView}
          options={[
            { label: "Cargar archivo", value: "load" },
            { label: "Recibir en bodega", value: "intake" },
            { label: "Agregar a mano", value: "manual" },
            { label: "Por revisar", value: "review", count: reviewCount },
          ]}
        />
      </View>

      {batchQuery.isLoading ? (
        <Panel>
          <EmptyState icon="time-outline" title="Cargando el lote" copy="Consultando los paquetes de este día…" />
        </Panel>
      ) : null}

      {!batchQuery.isLoading && view === "load" ? (
        pending ? (
          <ImportPreview rows={pending.rows} preview={pending.preview} busy={commitMutation.isPending} onConfirm={() => commitMutation.mutate(pending.rows)} onCancel={() => setPending(null)} />
        ) : (
          <ImportPanel ensureBatchId={ensureBatchId} disabled={closed || previewMutation.isPending} onRows={(rows) => previewMutation.mutate(rows)} />
        )
      ) : null}

      {!batchQuery.isLoading && view === "intake" ? (
        batch ? (
          <IntakePanel
            batchId={batch.id}
            closed={closed}
            onAddManually={(code) => {
              setManualCode(code);
              setView("manual");
            }}
          />
        ) : (
          <Panel>
            <EmptyState icon="scan-outline" title="Todavía no hay paquetes este día" copy="Carga primero el archivo de XCargo; luego escanea cada etiqueta al recibir el cargamento para saber qué llegó." />
          </Panel>
        )
      ) : null}

      {!batchQuery.isLoading && view === "manual" ? (
        <ManualPackageForm key={manualCode ?? "manual"} initialCode={manualCode} disabled={closed} saving={manualMutation.isPending} error={manualError} onSubmit={addManual} />
      ) : null}

      {!batchQuery.isLoading && view === "review" && !batch ? (
        <Panel>
          <EmptyState icon="cube-outline" title="Todavía no hay paquetes este día" copy="Cuando cargues el cargamento, aquí aparecerán las direcciones que haya que corregir." />
        </Panel>
      ) : null}

      {batch && view === "review" ? (
        <View style={styles.stack}>
          {unlocated > 0 ? (
            <View style={styles.buttonRow}>
              <SecondaryButton
                label={geocodeMutation.isPending ? "Ubicando…" : unlocated === 1 ? "Volver a ubicar 1 pendiente" : `Volver a ubicar ${unlocated} pendientes`}
                icon="refresh"
                disabled={geocodeMutation.isPending}
                onPress={() => geocodeMutation.mutate()}
              />
            </View>
          ) : null}
          {canManage ? (
            <ReviewQueue
              packages={reviewQuery.data ?? []}
              loading={reviewQuery.isLoading}
              savingId={updateMutation.isPending ? updateMutation.variables?.packageId ?? null : null}
              onSave={(packageId, edit) => updateMutation.mutate({ packageId, edit })}
            />
          ) : (
            <Text style={styles.hint}>Necesitas el permiso «Gestionar paquetes» para corregir direcciones.</Text>
          )}
        </View>
      ) : null}
    </PageScreen>
  );
}
