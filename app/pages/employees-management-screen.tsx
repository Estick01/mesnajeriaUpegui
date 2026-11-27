import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormModal } from "../components/form-modal";
import { Avatar, CellStack, CellText, DataTable, EmptyState, PageHeader, PageScreen, Panel, Pill, PrimaryButton, SearchInput, Segmented, StatGrid, type Column, type Tone } from "../components/page/page-kit";
import { apiClient } from "../lib/api";
import { useAuth } from "../lib/auth";
import { EmployeeEditor } from "./employees-management/components";
import { availabilityLabels, emptyForm } from "./employees-management/constants";
import type { DocumentType, EmployeeForm, EmployeeRecord, EmployeeRole } from "./employees-management/types";
import { optionalText, showMutationError } from "./employees-management/utils";

export function EmployeesManagementScreen() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);
  const canRead = hasPermission("employees.read");
  const canCreate = hasPermission("employees.create");
  const canUpdate = hasPermission("employees.update");

  const employeesQuery = useQuery({
    queryKey: ["employees-management", search],
    queryFn: () => apiClient.get<EmployeeRecord[]>("/employees", { limit: 50, offset: 0, search }),
    enabled: canRead,
  });

  const rolesQuery = useQuery({
    queryKey: ["employee-roles"],
    queryFn: () => apiClient.get<EmployeeRole[]>("/employee-roles"),
    enabled: canRead,
  });

  const documentTypesQuery = useQuery({
    queryKey: ["document-types"],
    queryFn: () => apiClient.get<DocumentType[]>("/document-types"),
    enabled: canRead,
  });

  const employees = useMemo(() => employeesQuery.data ?? [], [employeesQuery.data]);
  const selected = useMemo(
    () => employees.find((employee) => employee.id === selectedId) ?? employees[0] ?? null,
    [employees, selectedId],
  );

  const metrics = useMemo(() => {
    const available = employees.filter((employee) => employee.dispatchAvailability?.availabilityStatus === "available").length;
    const active = employees.filter((employee) => employee.employmentStatus !== "inactive" && employee.user?.isActive !== false).length;
    const confidential = employees.filter((employee) => employee.canHandleConfidentialDocs).length;
    return [
      { label: "Operadores", value: employees.length, icon: "people-outline" as const, helper: `${active} activos` },
      { label: "Disponibles", value: available, icon: "radio-outline" as const, tone: "success" as const, helper: "Listos para asignar" },
      { label: "En pausa / fuera", value: employees.length - available, icon: "pause-circle-outline" as const, tone: "warning" as const, helper: "No reciben asignaciones" },
      { label: "Custodia documental", value: confidential, icon: "shield-checkmark-outline" as const, tone: "info" as const, helper: "Manejan confidenciales" },
    ];
  }, [employees]);

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<EmployeeRecord>("/employees", payload),
    onSuccess: async (employee) => {
      await queryClient.invalidateQueries({ queryKey: ["employees-management"] });
      setSelectedId(employee.id);
      setMode("edit");
      fillFormFromEmployee(employee);
      setEditorOpen(false);
    },
    onError: showMutationError,
  });

  const updateMutation = useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: Record<string, unknown> }) =>
      apiClient.patch<EmployeeRecord>(`/employees/${employeeId}`, payload),
    onSuccess: async (employee) => {
      await queryClient.invalidateQueries({ queryKey: ["employees-management"] });
      setSelectedId(employee.id);
      fillFormFromEmployee(employee);
      setEditorOpen(false);
    },
    onError: showMutationError,
  });

  function patchForm(next: Partial<EmployeeForm>) {
    setForm((current) => ({ ...current, ...next }));
  }

  function startCreate() {
    setMode("create");
    setSelectedId(null);
    setForm({
      ...emptyForm,
      roleId: rolesQuery.data?.[0]?.id ? String(rolesQuery.data[0].id) : "",
      documentTypeId: documentTypesQuery.data?.[0]?.id ? String(documentTypesQuery.data[0].id) : "",
      documentType: documentTypesQuery.data?.[0]?.code ?? "CC",
    });
    setEditorOpen(true);
  }

  function fillFormFromEmployee(employee: EmployeeRecord) {
    const person = employee.person ?? employee.user?.person;
    const documentType = person?.documentType ?? null;

    setForm({
      ...emptyForm,
      name: person?.fullName ?? employee.user?.name ?? "",
      email: employee.user?.email ?? "",
      roleId: employee.user?.rol?.id ? String(employee.user.rol.id) : employee.user?.rolId ? String(employee.user.rolId) : "",
      documentTypeId: documentType?.id ? String(documentType.id) : person?.documentTypeId ? String(person.documentTypeId) : "",
      employeeCode: employee.employeeCode ?? "",
      documentType: documentType?.code ?? employee.documentType ?? "CC",
      documentNumber: person?.documentNumber ?? employee.documentNumber ?? "",
      phone: person?.phone ?? employee.phone ?? "",
      employmentStatus: employee.employmentStatus ?? "active",
      isActive: employee.user?.isActive !== false,
      canHandleConfidentialDocs: Boolean(employee.canHandleConfidentialDocs),
      notes: employee.notes ?? "",
      availabilityStatus: employee.dispatchAvailability?.availabilityStatus ?? "available",
      acceptingAutoAssignments: employee.dispatchAvailability?.acceptingAutoAssignments !== false,
      maxConcurrentServices: String(employee.dispatchAvailability?.maxConcurrentServices ?? 3),
      currentCityCode: employee.dispatchAvailability?.currentCityCode ?? "",
      zoneCityCodes: employee.zoneCoverage?.filter((zone) => zone.active !== false).map((zone) => zone.cityCode).join(", ") ?? "",
      dispatchNotes: employee.dispatchAvailability?.notes ?? "",
    });
  }

  function selectEmployee(employee: EmployeeRecord) {
    setSelectedId(employee.id);
    setMode("edit");
    fillFormFromEmployee(employee);
    setEditorOpen(true);
  }

  function submitEmployee() {
    const roleId = Number(form.roleId);
    const documentTypeId = Number(form.documentTypeId);
    if (!form.name.trim() || !form.employeeCode.trim() || !form.documentNumber.trim() || !roleId || !documentTypeId) {
      Alert.alert("Datos incompletos", "Nombre, codigo, tipo de documento, documento y rol son obligatorios.");
      return;
    }

    if (mode === "create") {
      if (!form.email.trim() || form.password.length < 8) {
        Alert.alert("Datos incompletos", "Correo y contrasena de minimo 8 caracteres son obligatorios para crear.");
        return;
      }

      createMutation.mutate({
        email: form.email.trim(),
        password: form.password,
        name: form.name.trim(),
        roleId,
        documentTypeId,
        employeeCode: form.employeeCode.trim(),
        documentNumber: form.documentNumber.trim(),
        phone: optionalText(form.phone),
        canHandleConfidentialDocs: form.canHandleConfidentialDocs,
        notes: optionalText(form.notes),
      });
      return;
    }

    if (!selected) return;

    updateMutation.mutate({
      employeeId: selected.id,
      payload: {
        name: form.name.trim(),
        roleId,
        documentTypeId,
        employeeCode: form.employeeCode.trim(),
        documentNumber: form.documentNumber.trim(),
        phone: optionalText(form.phone),
        canHandleConfidentialDocs: form.canHandleConfidentialDocs,
        notes: optionalText(form.notes),
        isActive: form.isActive,
        employmentStatus: form.employmentStatus,
      },
    });
  }

  const filterOptions = (["all", "available", "paused", "offline"] as const).map((value) => ({
    value,
    label: value === "all" ? "Todos" : availabilityLabels[value],
    count: value === "all" ? employees.length : employees.filter((e) => (e.dispatchAvailability?.availabilityStatus ?? "offline") === value).length,
  }));
  const visible = employees.filter((e) => availabilityFilter === "all" || (e.dispatchAvailability?.availabilityStatus ?? "offline") === availabilityFilter);

  const columns: Column<EmployeeRecord>[] = [
    { key: "name", label: "Operador", flex: 2.2, render: (e) => <CellStack leading={<Avatar label={employeeName(e)} />} title={employeeName(e)} meta={e.employeeCode} /> },
    { key: "role", label: "Rol", flex: 1.4, render: (e) => <CellText>{roleName(e)}</CellText> },
    { key: "doc", label: "Documento", flex: 1.3, render: (e) => <CellText>{documentLabel(e)}</CellText> },
    { key: "phone", label: "Telefono", flex: 1.1, render: (e) => <CellText muted={!phoneOf(e)}>{phoneOf(e) || "Sin telefono"}</CellText> },
    { key: "city", label: "Ciudad", flex: 0.9, render: (e) => <CellText muted={!e.dispatchAvailability?.currentCityCode}>{e.dispatchAvailability?.currentCityCode || "—"}</CellText> },
    { key: "status", label: "Estado", flex: 1.2, render: (e) => <AvailabilityPill employee={e} /> },
  ];

  return (
    <PageScreen>
      <PageHeader
        title="Operadores"
        subtitle="Usuarios operativos, roles, disponibilidad y cobertura por ciudad."
        actions={canCreate ? <PrimaryButton label="Nuevo operador" icon="person-add-outline" onPress={startCreate} /> : null}
      />

      <StatGrid stats={metrics} />

      <Panel
        flush
        title="Equipo"
        subtitle={`${visible.length} de ${employees.length} operadores`}
        action={<SearchInput value={search} onChange={setSearch} placeholder="Buscar por codigo o documento" />}
      >
        <View style={{ paddingHorizontal: 20, paddingBottom: 14 }}>
          <Segmented value={availabilityFilter} options={filterOptions} onChange={setAvailabilityFilter} />
        </View>
        {!canRead ? (
          <EmptyState icon="lock-closed-outline" title="Sin permiso" copy="Tu usuario no tiene acceso a la lista de operadores." />
        ) : employeesQuery.isLoading ? (
          <EmptyState icon="sync-outline" title="Cargando operadores" copy="Consultando perfiles operativos..." />
        ) : employeesQuery.isError ? (
          <EmptyState icon="cloud-offline-outline" title="No pudimos cargar la lista" copy="Revisa la conexion con el servidor e intenta de nuevo." />
        ) : (
          <DataTable
            rows={visible}
            columns={columns}
            keyOf={(e) => e.id}
            onRowPress={selectEmployee}
            renderMobile={(e) => ({
              leading: <Avatar label={employeeName(e)} />,
              title: employeeName(e),
              subtitle: `${e.employeeCode} · ${roleName(e)}`,
              trailing: <AvailabilityPill employee={e} />,
            })}
            empty={
              <EmptyState
                icon="people-outline"
                title={employees.length ? "Nadie con este filtro" : "Aun no hay operadores"}
                copy={employees.length ? "Cambia el filtro o la busqueda para ver mas operadores." : "Crea el primer operador para empezar a asignar solicitudes."}
                action={!employees.length && canCreate ? <PrimaryButton label="Nuevo operador" icon="person-add-outline" onPress={startCreate} /> : undefined}
              />
            }
          />
        )}
      </Panel>

      <FormModal
        visible={editorOpen}
        title={mode === "create" ? "Nuevo operador" : form.name || "Editar operador"}
        subtitle={mode === "create" ? "Crea el usuario operativo con su rol y documento." : "Actualiza datos base, rol y estado laboral."}
        onClose={() => setEditorOpen(false)}
      >
        <EmployeeEditor
          embedded
          mode={mode}
          form={form}
          roles={rolesQuery.data ?? []}
          documentTypes={documentTypesQuery.data ?? []}
          canSubmit={mode === "create" ? canCreate : canUpdate}
          busy={createMutation.isPending || updateMutation.isPending}
          onChange={patchForm}
          onSubmit={submitEmployee}
        />
      </FormModal>
    </PageScreen>
  );
}

type AvailabilityFilter = "all" | keyof typeof availabilityLabels;

const availabilityTone: Record<keyof typeof availabilityLabels, Tone> = { available: "success", paused: "warning", offline: "neutral" };

function AvailabilityPill({ employee }: { employee: EmployeeRecord }) {
  if (employee.employmentStatus === "inactive" || employee.user?.isActive === false) return <Pill label="Inactivo" tone="danger" dot />;
  const status = employee.dispatchAvailability?.availabilityStatus ?? "offline";
  return <Pill label={availabilityLabels[status]} tone={availabilityTone[status]} dot />;
}

function personOf(e: EmployeeRecord) {
  return e.person ?? e.user?.person;
}

function employeeName(e: EmployeeRecord) {
  return personOf(e)?.fullName ?? e.user?.name ?? e.employeeCode ?? "Sin nombre";
}

function roleName(e: EmployeeRecord) {
  return e.user?.rol?.nombre ?? e.user?.rol?.name ?? e.user?.rol?.code ?? "Sin rol";
}

function documentLabel(e: EmployeeRecord) {
  const person = personOf(e);
  return `${person?.documentType?.code ?? e.documentType ?? ""} ${person?.documentNumber ?? e.documentNumber ?? ""}`.trim();
}

function phoneOf(e: EmployeeRecord) {
  return personOf(e)?.phone ?? e.phone ?? "";
}