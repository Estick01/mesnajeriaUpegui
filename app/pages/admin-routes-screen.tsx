import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { getResponsiveLayout, theme } from "../lib/theme";
import { EmployeeRouteCard, MultiRouteMap, CurrentDiligenceDetail, LocationStat, PanelState } from "./admin-routes/components";
import { routeStatusCodes } from "./admin-routes/constants";
import { styles } from "./admin-routes/styles";
import { palette } from "./admin-routes/tokens";
import type { EmployeeRouteGroup } from "./admin-routes/types";
import {
  buildRouteEntries,
  fetchAllEmployees,
  fetchAllRouteServices,
  groupByEmployee,
  isServiceForToday,
  sortByCreatedAt,
} from "./admin-routes/utils";

export function AdminRoutesScreen() {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const compact = width < 780;
  const routesQuery = useQuery({
    queryKey: ["admin-routes-console"],
    queryFn: fetchAllRouteServices,
  });
  const employeesQuery = useQuery({
    queryKey: ["admin-routes-employees"],
    queryFn: fetchAllEmployees,
  });

  const routeRecords = useMemo(() => {
    const activeRecords = (routesQuery.data ?? []).filter((service) => routeStatusCodes.has(service.statusCode));
    const todayRecords = activeRecords.filter(isServiceForToday);
    return sortByCreatedAt(todayRecords.length ? todayRecords : activeRecords);
  }, [routesQuery.data]);
  const entries = useMemo(() => buildRouteEntries(routeRecords), [routeRecords]);
  const employeeGroups = useMemo(() => groupByEmployee(entries, employeesQuery.data ?? []), [employeesQuery.data, entries]);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [selectedEmployeeKey, setSelectedEmployeeKey] = useState<string | null>(null);
  const selectedEmployeeGroup = selectedEmployeeKey
    ? employeeGroups.find((group) => group.key === selectedEmployeeKey) ?? null
    : null;
  const visibleEntries = selectedEmployeeGroup ? selectedEmployeeGroup.routes : entries;
  const selected = visibleEntries.find((entry) => entry.record.id === selectedRecordId) ?? visibleEntries[0];
  const selectedRoute = selected?.route;
  const selectedRecord = selected?.record;
  const loadingEmployeesAndRoutes = routesQuery.isLoading || employeesQuery.isLoading;

  function selectEmployeeGroup(group: EmployeeRouteGroup) {
    setSelectedEmployeeKey(group.key);
    setSelectedRecordId(group.routes[0]?.record.id ?? null);
  }

  function selectRouteRecord(recordId: string) {
    const owner = employeeGroups.find((group) => group.routes.some((entry) => entry.record.id === recordId));
    setSelectedEmployeeKey(owner?.key ?? null);
    setSelectedRecordId(recordId);
  }

  function clearEmployeeFilter() {
    setSelectedEmployeeKey(null);
    setSelectedRecordId(null);
  }

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.content,
          {
            gap: responsive.isDesktop ? 28 : 18,
            paddingHorizontal: responsive.screenPadding,
            paddingTop: responsive.isPhone ? theme.spacing.lg : theme.spacing.xl,
            paddingBottom: responsive.isPhone ? theme.spacing.md : theme.spacing.lg,
          },
          !responsive.isDesktop && styles.contentStacked,
        ]}
      >
        <View style={[styles.employeePane, responsive.isDesktop && styles.employeePaneDesktop]}>
          <View style={styles.sectionHeaderBlock}>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>Despacho diario</Text>
              <Text style={styles.title}>Rutas en campo</Text>
              <Text style={styles.subtitle}>
                Controla empleados, vehiculos responsables y solicitudes asignadas del dia.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/(admin-tabs)/services")}
              style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
            >
              <Ionicons name="briefcase-outline" size={18} color={palette.primary} />
              <Text style={styles.secondaryActionText}>Ver diligencias</Text>
            </Pressable>
          </View>

          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelEyebrow}>Empleados</Text>
              <Text style={styles.panelTitle}>Responsables y solicitudes</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{employeeGroups.length}</Text>
            </View>
          </View>

          <ScrollView style={styles.employeeScroll} contentContainerStyle={styles.employeeList} showsVerticalScrollIndicator={false}>
            {loadingEmployeesAndRoutes ? (
              <PanelState icon="sync-outline" title="Cargando rutas" copy="Consultando empleados, vehiculos y solicitudes asignadas." />
            ) : null}

            {!loadingEmployeesAndRoutes && !entries.length ? (
              <PanelState
                icon="navigate-outline"
                title="Sin rutas activas"
                copy="Los empleados siguen visibles; sus solicitudes apareceran cuando tengan rutas programadas, asignadas o en recorrido."
              />
            ) : null}

            {employeeGroups.map((group) => (
              <EmployeeRouteCard
                key={group.key}
                group={group}
                active={group.key === selectedEmployeeKey}
                selectedRecordId={selectedRecord?.id}
                onSelectEmployee={() => selectEmployeeGroup(group)}
                onSelectRoute={selectRouteRecord}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.routePane}>
          <ScrollView style={styles.routeScroll} contentContainerStyle={styles.routeScrollContent} showsVerticalScrollIndicator={false}>
            {visibleEntries.length ? (
              <>
                <View style={styles.mapPanel}>
                  <View style={styles.panelHeader}>
                    <View>
                      <Text style={styles.panelEyebrow}>Mapa del dia</Text>
                      <Text style={styles.panelTitle}>
                        {selectedEmployeeGroup ? `Rutas de ${selectedEmployeeGroup.name}` : "Todas las rutas activas"}
                      </Text>
                    </View>
                    <View style={styles.panelHeaderActions}>
                      {selectedEmployeeGroup ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={clearEmployeeFilter}
                          style={({ pressed }) => [styles.clearFilterButton, pressed && styles.pressed]}
                        >
                          <Ionicons name="map-outline" size={15} color={palette.primary} />
                          <Text style={styles.clearFilterText}>Todas</Text>
                        </Pressable>
                      ) : null}
                      <View style={styles.countPill}>
                        <Text style={styles.countPillText}>{visibleEntries.length}</Text>
                      </View>
                    </View>
                  </View>

                  <MultiRouteMap entries={visibleEntries} selectedRecordId={selectedRecord?.id} onSelect={selectRouteRecord} compact={compact} />

                  {selectedRoute ? (
                    <View style={[styles.locationStats, compact && styles.locationStatsCompact]}>
                      <LocationStat icon="location-outline" label="Ubicacion actual" value={selectedRoute.currentLocation.address} helper={selectedRoute.currentLocation.city} />
                      <LocationStat icon="speedometer-outline" label="Velocidad" value={selectedRoute.currentLocation.speed} helper="Lectura operativa" />
                      <LocationStat icon="map-outline" label="Km restantes" value={selectedRoute.currentLocation.remainingKm} helper="Ruta estimada" />
                      <LocationStat icon="timer-outline" label="Tiempo estimado" value={selectedRoute.currentLocation.eta} helper={`Llegada ${selectedRoute.currentLocation.arrival}`} />
                      <LocationStat icon="refresh-outline" label="Ultima ubicacion" value={selectedRoute.currentLocation.lastUpdate} helper={selectedRoute.currentLocation.lastUpdateDistance} />
                    </View>
                  ) : null}
                </View>

                {selectedRoute && selectedRecord ? (
                  <CurrentDiligenceDetail entry={selected} />
                ) : null}
              </>
            ) : (
              <PanelState
                icon="map-outline"
                title={selectedEmployeeGroup ? "Empleado sin rutas" : "Mapa sin rutas"}
                copy={selectedEmployeeGroup ? "Este empleado no tiene solicitudes activas para mostrar en el mapa." : "El mapa y el detalle se activan cuando exista una ruta del dia para monitorear."}
              />
            )}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
