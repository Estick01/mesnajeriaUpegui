import { useEffect, useMemo, useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { Panel, Pill, PrimaryButton } from "../../components/page/page-kit";
import { apiClient, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { theme } from "../../lib/theme";
import { settingsStyles as styles } from "./settings-styles";

function getErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "No fue posible completar la accion.";
}

/** Profile, password and permission sections shared by every account screen. */
export function AccountManagementPanel() {
  return (
    <View style={{ gap: 16 }}>
      <ProfileSection />
      <PasswordSection />
      <AccessSection />
    </View>
  );
}

function ProfileSection() {
  const { user, refreshSession } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(user?.name ?? "");
  }, [user?.name]);

  const dirty = name.trim() !== (user?.name ?? "").trim();
  const tooShort = name.trim().length < 2;

  async function save() {
    if (tooShort) return;
    try {
      setBusy(true);
      await apiClient.updateMe({ name: name.trim() });
      await refreshSession();
      Alert.alert("Perfil actualizado", "Tu nombre visible se guardo correctamente.");
    } catch (error) {
      Alert.alert("No se pudo guardar", getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Perfil" subtitle="Asi te ven los demas usuarios dentro de la plataforma.">
      <View style={styles.formGrid}>
        <Field label="Nombre visible" value={name} onChangeText={setName} placeholder="Tu nombre" hint={tooShort && dirty ? "Escribe al menos 2 caracteres." : undefined} error={tooShort && dirty} />
        <Field label="Correo" value={user?.email ?? ""} readOnly />
        <Field label="Rol" value={user?.role?.name ?? user?.role?.code ?? "Sin rol"} readOnly />
      </View>
      <View style={styles.formFooter}>
        <PrimaryButton label={busy ? "Guardando..." : "Guardar cambios"} onPress={save} disabled={!dirty || tooShort || busy} />
      </View>
    </Panel>
  );
}

function PasswordSection() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const tooShort = next.length > 0 && next.length < 8;
  const mismatch = confirm.length > 0 && confirm !== next;
  const ready = current.length > 0 && next.length >= 8 && confirm === next;

  async function submit() {
    if (!ready) return;
    try {
      setBusy(true);
      await apiClient.changePassword({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      Alert.alert("Contrasena actualizada", "Usa la nueva contrasena la proxima vez que inicies sesion.");
    } catch (error) {
      Alert.alert("No se pudo actualizar", getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Seguridad" subtitle="Cambia tu contrasena. Te pediremos la actual para confirmar que eres tu.">
      <View style={styles.formGrid}>
        <Field label="Contrasena actual" value={current} onChangeText={setCurrent} secure full />
        <Field label="Nueva contrasena" value={next} onChangeText={setNext} secure hint="Minimo 8 caracteres." error={tooShort} />
        <Field label="Confirmar nueva contrasena" value={confirm} onChangeText={setConfirm} secure hint={mismatch ? "No coincide con la nueva contrasena." : undefined} error={mismatch} />
      </View>
      <View style={styles.formFooter}>
        <PrimaryButton label={busy ? "Actualizando..." : "Actualizar contrasena"} onPress={submit} disabled={!ready || busy} />
      </View>
    </Panel>
  );
}

const moduleLabels: Record<string, string> = {
  employees: "Operadores",
  clients: "Clientes",
  services: "Solicitudes",
  vehicles: "Vehiculos",
  destination_entities: "Entidades destino",
  service_types: "Tipos de servicio",
  evidence: "Evidencias",
  evidences: "Evidencias",
  dashboard: "Dashboard",
  pricing: "Precios",
  catalogs: "Catalogos",
  packages: "Paquetes",
  routes: "Rutas",
  users: "Usuarios",
  roles: "Roles",
  reports: "Reportes",
  assignments: "Asignaciones",
};

const actionLabels: Record<string, string> = {
  read: "Ver",
  read_scope: "Ver propios",
  create: "Crear",
  update: "Editar",
  delete: "Eliminar",
  manage: "Gestionar",
  assign: "Asignar",
  export: "Exportar",
  approve: "Aprobar",
};

function prettify(value: string) {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function AccessSection() {
  const { permissions } = useAuth();
  const modules = useMemo(() => {
    const map = new Map<string, string[]>();
    permissions.forEach((permission) => {
      const [module, action = "access"] = permission.split(".");
      map.set(module, [...(map.get(module) ?? []), actionLabels[action] ?? prettify(action)]);
    });
    return Array.from(map.entries())
      .map(([module, actions]) => ({ module: moduleLabels[module] ?? prettify(module), actions }))
      .sort((a, b) => a.module.localeCompare(b.module));
  }, [permissions]);

  return (
    <Panel title="Accesos" subtitle={`${permissions.length} permisos en ${modules.length} modulos. Los define el administrador de tu empresa.`}>
      {modules.length ? (
        <View>
          {modules.map((item, index) => (
            <View key={item.module} style={[styles.moduleRow, index > 0 && styles.moduleDivider]}>
              <Text style={styles.moduleName} numberOfLines={1}>
                {item.module}
              </Text>
              <View style={styles.moduleActions}>
                {item.actions.map((action) => (
                  <Pill key={action} label={action} tone="neutral" />
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.hint}>Esta cuenta no tiene permisos asignados.</Text>
      )}
    </Panel>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  placeholder?: string;
  secure?: boolean;
  readOnly?: boolean;
  full?: boolean;
  hint?: string;
  error?: boolean;
}

function Field({ label, value, onChangeText, placeholder, secure, readOnly, full, hint, error }: FieldProps) {
  return (
    <View style={[styles.field, full && styles.fieldFull]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.brand.semantic.textMuted}
        secureTextEntry={secure}
        editable={!readOnly}
        autoCapitalize="none"
        style={[styles.input, readOnly && styles.inputReadOnly, error && { borderColor: theme.brand.semantic.danger }]}
      />
      {hint ? <Text style={[styles.hint, error && styles.hintError]}>{hint}</Text> : null}
    </View>
  );
}
