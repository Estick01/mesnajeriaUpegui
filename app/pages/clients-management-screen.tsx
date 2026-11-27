import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormModal } from "../components/form-modal";
import { Avatar, CellStack, CellText, DataTable, EmptyState, PageHeader, PageScreen, Panel, Pill, PrimaryButton, SearchInput, Segmented, StatGrid, type Column, type Tone } from "../components/page/page-kit";
import { apiClient } from "../lib/api";
import { useAuth } from "../lib/auth";
import { theme } from "../lib/theme";
import { ClientEditor } from "./clients-management/components";
import { accountStatusLabels, emptyClients, emptyForm } from "./clients-management/constants";
import type { ClientCompany, ClientForm, ClientStatusFilter } from "./clients-management/types";
import { formatClientDate, optionalText, resolveStatus, showMutationError, toCount } from "./clients-management/utils";

export function ClientsManagementScreen() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<ClientForm>(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);
  const [page, setPage] = useState(1);
  const canRead = hasPermission("clients.read") || hasPermission("clients.read_scope");
  const canCreate = hasPermission("clients.create");
  const canUpdate = hasPermission("clients.update");

  const clientsQuery = useQuery({
    queryKey: ["clients-management", search],
    queryFn: () => apiClient.get<ClientCompany[]>("/client-companies", { limit: 50, offset: 0, search }),
    enabled: canRead,
  });

  const clients = clientsQuery.data ?? emptyClients;
  const filteredClients = useMemo(
    () => clients.filter((client) => statusFilter === "all" || resolveStatus(client) === statusFilter),
    [clients, statusFilter],
  );
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredClients.length / pageSize));
  const pagedClients = filteredClients.slice((page - 1) * pageSize, page * pageSize);
  const selected = useMemo(
    () => filteredClients.find((client) => client.id === selectedId) ?? filteredClients[0] ?? clients.find((client) => client.id === selectedId) ?? null,
    [clients, filteredClients, selectedId],
  );

  const statusFilters = useMemo(
    () => [
      { label: "Todos", value: "all" as const, count: clients.length },
      { label: "Activos", value: "active" as const, count: clients.filter((client) => resolveStatus(client) === "active").length },
      { label: "Pendientes", value: "pending_verification" as const, count: clients.filter((client) => resolveStatus(client) === "pending_verification").length },
      { label: "Suspendidos", value: "suspended" as const, count: clients.filter((client) => resolveStatus(client) === "suspended").length },
      { label: "Inactivos", value: "inactive" as const, count: clients.filter((client) => resolveStatus(client) === "inactive").length },
    ],
    [clients],
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<ClientCompany>("/client-companies", payload),
    onSuccess: async (client) => {
      await queryClient.invalidateQueries({ queryKey: ["clients-management"] });
      setStatusFilter("all");
      setSelectedId(client.id);
      setMode("edit");
      fillFormFromClient(client);
      setEditorOpen(false);
    },
    onError: showMutationError,
  });

  const updateMutation = useMutation({
    mutationFn: ({ clientId, payload }: { clientId: string; payload: Record<string, unknown> }) =>
      apiClient.patch<ClientCompany>(`/client-companies/${clientId}`, payload),
    onSuccess: async (client) => {
      await queryClient.invalidateQueries({ queryKey: ["clients-management"] });
      setSelectedId(client.id);
      fillFormFromClient(client);
      setEditorOpen(false);
    },
    onError: showMutationError,
  });

  function patchForm(next: Partial<ClientForm>) {
    setForm((current) => ({ ...current, ...next }));
  }

  function startCreate() {
    setMode("create");
    setSelectedId(null);
    setForm(emptyForm);
    setEditorOpen(true);
  }

  function fillFormFromClient(client: ClientCompany) {
    setForm({
      legalName: client.legalName ?? "",
      tradeName: client.tradeName ?? "",
      taxId: client.taxId ?? "",
      contactName: client.contactName ?? "",
      contactEmail: client.contactEmail ?? "",
      contactPhone: client.contactPhone ?? "",
      departmentCode: client.departmentCode ?? "",
      cityCode: client.cityCode ?? "",
      address: client.address ?? "",
      notes: client.notes ?? "",
      isActive: client.isActive !== false,
    });
  }

  function selectClient(client: ClientCompany) {
    setSelectedId(client.id);
    setMode("edit");
    fillFormFromClient(client);
    setEditorOpen(true);
  }

  function submitClient() {
    if (!form.legalName.trim() || !form.taxId.trim()) {
      Alert.alert("Datos incompletos", "Razon social y NIT son obligatorios.");
      return;
    }

    const payload = {
      legalName: form.legalName.trim(),
      tradeName: optionalText(form.tradeName),
      taxId: form.taxId.trim(),
      contactName: optionalText(form.contactName),
      contactEmail: optionalText(form.contactEmail),
      contactPhone: optionalText(form.contactPhone),
      departmentCode: optionalText(form.departmentCode)?.toUpperCase(),
      cityCode: optionalText(form.cityCode)?.toUpperCase(),
      address: optionalText(form.address),
      notes: optionalText(form.notes),
      ...(mode === "edit" ? { isActive: form.isActive } : {}),
    };

    if (mode === "create") {
      createMutation.mutate(payload);
      return;
    }

    if (!selected) return;
    updateMutation.mutate({ clientId: selected.id, payload });
  }

  const activeServices = clients.reduce((sum, client) => sum + toCount(client.servicesSummary?.activeServices), 0);
  const stats = [
    { label: "Clientes", value: clients.length, icon: "business-outline" as const, helper: `${statusFilters[1].count} activos` },
    { label: "Pendientes", value: statusFilters[2].count, icon: "hourglass-outline" as const, tone: "warning" as const, helper: "Esperan verificacion" },
    { label: "Servicios activos", value: activeServices, icon: "briefcase-outline" as const, tone: "success" as const, helper: "En todas las cuentas" },
    { label: "Suspendidos / inactivos", value: statusFilters[3].count + statusFilters[4].count, icon: "pause-circle-outline" as const, tone: "danger" as const, helper: "Sin operacion" },
  ];

  const columns: Column<ClientCompany>[] = [
    { key: "company", label: "Empresa", flex: 2.2, render: (c) => <CellStack leading={<Avatar label={clientName(c)} tone={statusTone[resolveStatus(c)]} />} title={clientName(c)} meta={`NIT ${c.taxId}`} /> },
    { key: "contact", label: "Contacto", flex: 1.8, render: (c) => <CellStack title={c.contactName || "Sin contacto"} meta={c.contactEmail || c.contactPhone || undefined} /> },
    { key: "city", label: "Ciudad", flex: 0.9, render: (c) => <CellText muted={!c.cityCode}>{[c.cityCode, c.departmentCode].filter(Boolean).join(", ") || "—"}</CellText> },
    { key: "services", label: "Servicios activos", flex: 1, align: "right", render: (c) => <CellText strong>{toCount(c.servicesSummary?.activeServices)}</CellText> },
    { key: "activity", label: "Ultima actividad", flex: 1.2, render: (c) => <CellText muted>{formatClientDate(c.servicesSummary?.lastActivityAt ?? c.updatedAt ?? c.createdAt)}</CellText> },
    { key: "status", label: "Estado", flex: 1, render: (c) => <Pill label={accountStatusLabels[resolveStatus(c)] ?? "Activo"} tone={statusTone[resolveStatus(c)]} dot /> },
  ];

  return (
    <PageScreen>
      <PageHeader
        title="Clientes"
        subtitle="Empresas cliente, contactos responsables y estado operativo de cada cuenta."
        actions={canCreate ? <PrimaryButton label="Nuevo cliente" icon="add" onPress={startCreate} /> : null}
      />

      <StatGrid stats={stats} />

      <Panel
        flush
        title="Cartera de clientes"
        subtitle={`${filteredClients.length} de ${clients.length} empresas`}
        action={<SearchInput value={search} onChange={setSearch} placeholder="Buscar por razon social, NIT o contacto" />}
      >
        <View style={{ paddingHorizontal: 20, paddingBottom: 14 }}>
          <Segmented value={statusFilter} options={statusFilters} onChange={setStatusFilter} />
        </View>
        {!canRead ? (
          <EmptyState icon="lock-closed-outline" title="Sin permiso" copy="Tu usuario no tiene acceso a la cartera de clientes." />
        ) : clientsQuery.isLoading ? (
          <EmptyState icon="sync-outline" title="Cargando clientes" copy="Consultando empresas registradas..." />
        ) : clientsQuery.isError ? (
          <EmptyState icon="cloud-offline-outline" title="No pudimos cargar la cartera" copy="Revisa la conexion con el servidor e intenta de nuevo." />
        ) : (
          <DataTable
            rows={pagedClients}
            columns={columns}
            keyOf={(c) => c.id}
            onRowPress={selectClient}
            renderMobile={(c) => ({
              leading: <Avatar label={clientName(c)} tone={statusTone[resolveStatus(c)]} />,
              title: clientName(c),
              subtitle: `NIT ${c.taxId} · ${toCount(c.servicesSummary?.activeServices)} activos`,
              trailing: <Pill label={accountStatusLabels[resolveStatus(c)] ?? "Activo"} tone={statusTone[resolveStatus(c)]} />,
            })}
            empty={
              <EmptyState
                icon="business-outline"
                title={clients.length ? "Sin resultados con este filtro" : "Aun no hay clientes"}
                copy={clients.length ? "Cambia el estado o ajusta la busqueda para ver mas empresas." : "Crea la primera empresa cliente para gestionar sus solicitudes."}
                action={!clients.length && canCreate ? <PrimaryButton label="Nuevo cliente" icon="add" onPress={startCreate} /> : undefined}
              />
            }
          />
        )}
        {filteredClients.length > pageSize ? (
          <View style={pagerStyles.bar}>
            <Text style={pagerStyles.summary}>
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredClients.length)} de {filteredClients.length}
            </Text>
            <View style={pagerStyles.controls}>
              <PagerButton icon="chevron-back" disabled={page === 1} onPress={() => setPage((p) => Math.max(1, p - 1))} />
              <Text style={pagerStyles.page}>
                {page} / {totalPages}
              </Text>
              <PagerButton icon="chevron-forward" disabled={page === totalPages} onPress={() => setPage((p) => Math.min(totalPages, p + 1))} />
            </View>
          </View>
        ) : null}
      </Panel>

      <FormModal
        visible={editorOpen}
        title={mode === "create" ? "Nuevo cliente" : selected?.tradeName || selected?.legalName || "Editar cliente"}
        subtitle={mode === "create" ? "Registra los datos minimos para habilitar la cuenta." : "Actualiza contacto, ubicacion y estado operativo."}
        onClose={() => setEditorOpen(false)}
        maxWidth={720}
      >
        <ClientEditor
          embedded
          mode={mode}
          form={form}
          selected={mode === "edit" ? selected : null}
          canSubmit={mode === "create" ? canCreate : canUpdate}
          busy={createMutation.isPending || updateMutation.isPending}
          onChange={patchForm}
          onSubmit={submitClient}
        />
      </FormModal>
    </PageScreen>
  );
}

const statusTone: Record<string, Tone> = {
  active: "success",
  pending_verification: "warning",
  suspended: "danger",
  rejected: "danger",
  inactive: "neutral",
};

function clientName(c: ClientCompany) {
  return c.tradeName || c.legalName;
}

function PagerButton({ icon, disabled, onPress }: { icon: "chevron-back" | "chevron-forward"; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [pagerStyles.button, disabled && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={16} color={theme.brand.semantic.textPrimary} />
    </Pressable>
  );
}

const pagerStyles = {
  bar: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, paddingHorizontal: 20, paddingVertical: 12 },
  summary: { fontSize: 13, color: theme.brand.semantic.textMuted },
  controls: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
  page: { fontSize: 13, fontWeight: "600" as const, color: theme.brand.semantic.textPrimary },
  button: { width: 32, height: 32, borderRadius: 8, alignItems: "center" as const, justifyContent: "center" as const, borderWidth: 1, borderColor: theme.brand.semantic.borderSubtle },
};