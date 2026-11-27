import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Image, Linking, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useAuth } from "../../lib/auth";
import { loadGoogleMapsApi, readCoordinate } from "../../lib/google-maps";
import { brandLogo } from "../landing/assets";
import { ServiceCreateModal } from "../service-create";
import type { ShipmentRecord, ShipmentStatusTone } from "./types";
import {
  formatDateTime,
  formatEta,
  getDriverInitials,
  getDriverName,
  getProgressStep,
  getShipmentHeadline,
  getShipmentStatusLabel,
  getShipmentTone,
  getVehiclePlateLabel,
  getVehicleTypeLabel,
  getShipmentRouteParts,
} from "./utils";
import { clientColors, clientStyles } from "./styles";

const whatsappUrl = "https://wa.me/573001234567?text=Hola%20Soluciones%20Upegui%2C%20necesito%20ayuda%20con%20mi%20solicitud";
const DEFAULT_ORIGIN = { lat: 6.2059, lng: -75.5742 };
const DEFAULT_DESTINATION = { lat: 6.2521, lng: -75.5504 };

const menuItems = [
  { label: "Inicio", icon: "grid-outline" as const, href: "/(client)/dashboard" },
  { label: "Mis solicitudes", icon: "cube-outline" as const, href: "/(client)/shipments" },
  { label: "Nueva solicitud", icon: "add-circle-outline" as const, opensCreateModal: true },
  { label: "Facturacion", icon: "card-outline" as const, disabled: true },
  { label: "Notificaciones", icon: "notifications-outline" as const, disabled: true },
  { label: "Ayuda", icon: "help-circle-outline" as const, href: "/(client)/support" },
  { label: "Perfil", icon: "person-outline" as const, href: "/(client)/profile" },
];

function iconColor(active: boolean, disabled?: boolean) {
  if (disabled) return clientColors.subtle;
  return active ? clientColors.green : "#6e6e73";
}

function isActivePath(pathname: string, href?: string) {
  if (!href) return false;
  const route = href.replace("/(client)", "");
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function FadeInView({ children }: { children: ReactNode }) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [opacity]);

  return <Animated.View style={{ flex: 1, opacity }}>{children}</Animated.View>;
}

export function ClientShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const desktop = width >= 980;
  const name = user?.name ?? "Cliente";
  const initials = getDriverInitials(name);
  const isRequestPage = pathname === "/request";
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const menu = menuItems.map((item) => {
    const active = isActivePath(pathname, item.href);
    const content = (
      <>
        <Ionicons name={item.icon} size={19} color={iconColor(active, item.disabled)} />
        <Text style={[clientStyles.menuLabel, active && clientStyles.menuLabelActive]} numberOfLines={1}>
          {item.label}
        </Text>
      </>
    );

    return (
      <Pressable
        key={item.label}
        disabled={item.disabled}
        onPress={() => {
          if (item.opensCreateModal) {
            setCreateModalOpen(true);
            return;
          }
          if (item.href) router.push(item.href as never);
        }}
        style={({ pressed }) => [
          desktop ? clientStyles.menuItem : clientStyles.mobileMenuItem,
          active && (desktop ? clientStyles.menuItemActive : clientStyles.mobileMenuItemActive),
          item.disabled && clientStyles.menuItemDisabled,
          pressed && !item.disabled && { opacity: 0.75 },
        ]}
      >
        {content}
      </Pressable>
    );
  });

  if (isRequestPage) {
    return (
      <View style={clientStyles.requestStandaloneShell}>
        <FadeInView>{children}</FadeInView>
      </View>
    );
  }

  return (
    <View style={[clientStyles.shell, desktop && clientStyles.shellWeb]}>
      {desktop ? (
        <View style={clientStyles.sidebar}>
          <View>
            <View style={clientStyles.sidebarBrand}>
              <Image source={brandLogo} style={clientStyles.brandLogo} resizeMode="contain" />
              <View>
                <Text style={clientStyles.brandTitle}>Soluciones Upegui</Text>
                <Text style={clientStyles.brandSubtitle}>Seguimiento de solicitudes</Text>
              </View>
            </View>
            <View style={clientStyles.menuStack}>{menu}</View>
          </View>

          <View style={clientStyles.sidebarFooter}>
            <View style={clientStyles.userMiniCard}>
              <View style={clientStyles.avatar}>
                <Text style={clientStyles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={clientStyles.userName} numberOfLines={1}>{name}</Text>
                <Text style={clientStyles.userRole}>Cliente</Text>
              </View>
            </View>
            <Pressable onPress={logout} style={({ pressed }) => [clientStyles.logoutButton, pressed && { opacity: 0.75 }]}>
              <Ionicons name="log-out-outline" size={18} color={clientColors.text} />
              <Text style={clientStyles.logoutText}>Cerrar sesion</Text>
            </Pressable>
            <View style={clientStyles.helpCard}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="logo-whatsapp" size={18} color={clientColors.muted} />
                <View>
                  <Text style={clientStyles.helpTitle}>Necesitas ayuda?</Text>
                  <Text style={clientStyles.helpCopy}>Escribenos por WhatsApp</Text>
                </View>
              </View>
              <Pressable
                onPress={() => Linking.openURL(whatsappUrl)}
                style={({ pressed }) => [clientStyles.helpButton, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="logo-whatsapp" size={17} color={clientColors.green} />
                <Text style={clientStyles.helpButtonText}>Abrir WhatsApp</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={clientStyles.mobileNav}>
          <View style={clientStyles.mobileNavHeader}>
            <View style={clientStyles.sidebarBrand}>
              <Image source={brandLogo} style={clientStyles.brandLogo} resizeMode="contain" />
              <View>
                <Text style={clientStyles.brandTitle}>Soluciones Upegui</Text>
                <Text style={clientStyles.brandSubtitle}>Portal cliente</Text>
              </View>
            </View>
            <Pressable onPress={() => router.push("/(client)/profile" as never)} style={clientStyles.avatar}>
              <Text style={clientStyles.avatarText}>{initials}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={clientStyles.mobileMenuScroll}>
            {menu}
          </ScrollView>
        </View>
      )}

      <View style={clientStyles.content}>
        <FadeInView>{children}</FadeInView>
      </View>
      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </View>
  );
}

export function ClientPage({
  title,
  subtitle,
  greeting,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  greeting?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const { user } = useAuth();
  const initials = getDriverInitials(user?.name ?? "Cliente");

  return (
    <ScrollView style={clientStyles.scroll} contentContainerStyle={[clientStyles.page, desktop && clientStyles.pageDesktop]}>
      <View style={clientStyles.headerUtilityRow}>
        <Pressable style={clientStyles.headerIconButton}>
          <Ionicons name="notifications-outline" size={22} color={clientColors.text} />
          <View style={clientStyles.notificationDot} />
        </Pressable>
        <Pressable onPress={() => router.push("/(client)/profile" as never)} style={clientStyles.headerProfileButton}>
          <Text style={[clientStyles.avatarText, { color: clientColors.text }]}>{initials}</Text>
        </Pressable>
      </View>

      <View style={clientStyles.topbar}>
        <View style={clientStyles.headerCopyBlock}>
          {greeting ? <Text style={clientStyles.greeting}>{greeting}</Text> : null}
          <Text style={clientStyles.pageTitle}>{title}</Text>
          {subtitle ? <Text style={clientStyles.pageSubtitle}>{subtitle}</Text> : null}
        </View>
        {action ? <View style={desktop ? clientStyles.headerActionInline : clientStyles.headerActionMobile}>{action}</View> : null}
      </View>
      {children}
    </ScrollView>
  );
}

export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [clientStyles.primaryButton, pressed && !disabled && { opacity: 0.86 }, disabled && { opacity: 0.55 }]}
    >
      {icon ? <Ionicons name={icon} size={18} color={clientColors.surface} /> : null}
      <Text style={clientStyles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [clientStyles.secondaryButton, pressed && { opacity: 0.75 }]}>
      {icon ? <Ionicons name={icon} size={18} color={clientColors.text} /> : null}
      <Text style={clientStyles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function StatusBadge({ statusCode, label }: { statusCode?: string | null; label?: string }) {
  const tone = getShipmentTone(statusCode);
  const palette: Record<ShipmentStatusTone, { bg: string; fg: string }> = {
    active: { bg: clientColors.greenSoft, fg: clientColors.greenDark },
    success: { bg: clientColors.successSoft, fg: clientColors.success },
    warning: { bg: clientColors.warningSoft, fg: clientColors.warning },
    danger: { bg: clientColors.dangerSoft, fg: clientColors.danger },
    neutral: { bg: "#f5f5f7", fg: "#6e6e73" },
  };

  return (
    <View style={[clientStyles.statusBadge, { backgroundColor: palette[tone].bg }]}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: palette[tone].fg }} />
      <Text style={[clientStyles.badgeText, { color: palette[tone].fg }]}>{label ?? getShipmentStatusLabel({ statusCode: statusCode ?? "created", serviceType: null })}</Text>
    </View>
  );
}

export function ProgressTracker({ shipment, compact = false }: { shipment?: ShipmentRecord | null; compact?: boolean }) {
  const current = getProgressStep(shipment?.statusCode);
  const steps = [
    { label: "Recogido", icon: "checkmark-outline" as const, meta: current >= 1 ? "04:11 p. m." : "Pendiente", step: 1 },
    { label: "En ruta", icon: "bicycle-outline" as const, meta: current >= 2 ? "Actual" : "Pendiente", step: 2 },
    { label: "Entregado", icon: "mail-open-outline" as const, meta: current >= 3 ? "Completado" : "Pendiente", step: 3 },
  ];
  const fill = current >= 3 ? "100%" : current >= 2 ? "66%" : current >= 1 ? "33%" : "0%";

  return (
    <View style={{ position: "relative", paddingTop: 2 }}>
      <View style={clientStyles.progressLine}>
        <View style={[clientStyles.progressLineFill, { width: fill }]} />
      </View>
      <View style={clientStyles.progressRow}>
        {steps.map((step) => {
          const active = current >= step.step;
          return (
            <View key={step.label} style={clientStyles.progressItem}>
              <View style={[clientStyles.progressDot, active && clientStyles.progressDotActive]}>
                <Ionicons name={step.icon} size={compact ? 14 : 17} color={active ? clientColors.surface : clientColors.subtle} />
              </View>
              <Text style={[clientStyles.progressLabel, active && { color: clientColors.greenDark }]}>{step.label}</Text>
              {!compact ? <Text style={clientStyles.progressMeta}>{step.meta}</Text> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function RealtimeProgressTracker({ shipment }: { shipment?: ShipmentRecord | null }) {
  const statusCode = shipment?.statusCode;
  const current =
    statusCode === "created"
      ? 0
      : statusCode === "scheduled" || statusCode === "assigned"
        ? 1
        : statusCode === "picked_up"
          ? 2
          : statusCode === "in_transit" || statusCode === "at_destination"
            ? 3
            : ["completed", "received", "filed", "delivered"].includes(statusCode ?? "")
              ? 4
              : 0;
  const steps = [
    { label: "Solicitud\nrecibida", icon: "checkmark-outline" as const, meta: current >= 0 ? "Confirmado" : "Pendiente" },
    { label: "Asignado a\nconductor", icon: "person-outline" as const, meta: current >= 1 ? "Actual" : "Pendiente" },
    { label: "Recogido", icon: "refresh-outline" as const, meta: current >= 2 ? "Confirmado" : "Pendiente" },
    { label: "En ruta", icon: "bicycle-outline" as const, meta: current >= 3 ? "Actual" : "Pendiente" },
    { label: "Entregado", icon: "cube-outline" as const, meta: "Pendiente" },
  ];
  const fillWidth = current >= 4 ? "100%" : current === 3 ? "74%" : current === 2 ? "52%" : current === 1 ? "28%" : "8%";

  return (
    <View style={clientStyles.realtimeWrap}>
      <View style={clientStyles.realtimeLine}>
        <View style={[clientStyles.realtimeLineFill, { width: fillWidth }]} />
      </View>
      <View style={clientStyles.realtimeRow}>
        {steps.map((step, index) => {
          const active = index <= current;
          const currentStep = index === current && current < 4;
          return (
            <View key={step.label} style={clientStyles.realtimeItem}>
              <View style={[clientStyles.realtimeDot, active && clientStyles.realtimeDotActive, currentStep && clientStyles.realtimeDotCurrent]}>
                <Ionicons name={step.icon} size={18} color={currentStep ? clientColors.surface : active ? clientColors.green : clientColors.subtle} />
              </View>
              <Text style={[clientStyles.realtimeLabel, currentStep && { color: clientColors.green }]}>{step.label}</Text>
              <Text style={clientStyles.progressMeta}>{step.meta}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function DriverCard({ shipment }: { shipment?: ShipmentRecord | null }) {
  const driverName = getDriverName(shipment);
  const vehicleType = getVehicleTypeLabel(shipment);
  const vehicleIcon: keyof typeof Ionicons.glyphMap =
    vehicleType.toLowerCase().includes("moto")
      ? "bicycle-outline"
      : vehicleType.toLowerCase().includes("carro")
        ? "car-outline"
        : vehicleType.toLowerCase().includes("camion")
          ? "bus-outline"
          : "car-sport-outline";

  return (
    <View style={clientStyles.driverInline}>
      <View style={clientStyles.driverAvatar}>
        <Text style={[clientStyles.avatarText, { color: clientColors.text }]}>{getDriverInitials(driverName)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={clientStyles.driverName}>{driverName}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="star" size={14} color="#c76a00" />
          <Text style={[clientStyles.mutedText, { fontWeight: "500" }]}>4.9</Text>
        </View>
        <Text style={clientStyles.mutedText}>Conductor asignado</Text>
      </View>
      <View style={clientStyles.vehiclePill}>
        <Ionicons name={vehicleIcon} size={24} color={clientColors.text} />
        <View>
          <Text style={clientStyles.vehicleTypeText}>{vehicleType}</Text>
          <Text style={clientStyles.vehiclePlateText}>{getVehiclePlateLabel(shipment)}</Text>
        </View>
      </View>
    </View>
  );
}

function resolveRouteCoordinates(shipment?: ShipmentRecord | null) {
  const origin = readCoordinate(shipment?.pickupLatitude, shipment?.pickupLongitude) ?? DEFAULT_ORIGIN;
  const destination = readCoordinate(shipment?.destinationLatitude, shipment?.destinationLongitude) ?? DEFAULT_DESTINATION;
  return { origin, destination, path: [origin, destination] };
}

function GoogleRouteMap({
  shipment,
  height,
  badgeLabel = "En ruta",
  badgeCopy = "A 12 min del destino",
  hideBadge,
}: {
  shipment?: ShipmentRecord | null;
  height: number;
  badgeLabel?: string;
  badgeCopy?: string;
  hideBadge?: boolean;
}) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);
  const route = useMemo(() => resolveRouteCoordinates(shipment), [shipment]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    let cancelled = false;

    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled || !mapRef.current) return;

        const map = new google.maps.Map(mapRef.current, {
          center: route.origin,
          zoom: 13,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: "cooperative",
        });

        const bounds = new google.maps.LatLngBounds();
        route.path.forEach((point) => bounds.extend(point));
        map.fitBounds(bounds, 68);

        const directionsRenderer = new google.maps.DirectionsRenderer({
          map,
          suppressMarkers: true,
          preserveViewport: false,
          polylineOptions: {
            strokeColor: "#0e7a3a",
            strokeOpacity: 1,
            strokeWeight: 6,
          },
        });
        const directionsService = new google.maps.DirectionsService();

        directionsService.route(
          {
            origin: route.origin,
            destination: route.destination,
            travelMode: google.maps.TravelMode.DRIVING,
            provideRouteAlternatives: false,
          },
          (result: any, status: string) => {
            if (cancelled) return;
            if (status === google.maps.DirectionsStatus.OK && result) {
              directionsRenderer.setDirections(result);
              return;
            }

            new google.maps.Polyline({
              path: route.path,
              geodesic: true,
              strokeColor: "#0e7a3a",
              strokeOpacity: 1,
              strokeWeight: 6,
              map,
            });
          },
        );

        new google.maps.Marker({
          position: route.origin,
          map,
          title: "Origen",
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: "#ffffff",
            fillOpacity: 1,
            strokeColor: "#0e7a3a",
            strokeWeight: 4,
          },
        });

        new google.maps.Marker({
          position: route.destination,
          map,
          title: "Destino",
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: "#c5221f",
            fillOpacity: 1,
            strokeColor: "#c5221f",
            strokeWeight: 3,
          },
        });
      })
      .catch(() => setFailed(true));

    return () => {
      cancelled = true;
    };
  }, [route]);

  if (Platform.OS !== "web" || failed) {
    return <FallbackRouteMap shipment={shipment} height={height} />;
  }

  return (
    <View style={[clientStyles.map, { minHeight: height }]}>
      {createElement("div", {
        ref: mapRef,
        style: {
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
        },
      })}
      {!hideBadge ? (
        <View style={clientStyles.etaBadge}>
          <Text style={clientStyles.etaBadgeTitle}>{badgeLabel}</Text>
          <Text style={clientStyles.etaBadgeCopy}>{badgeCopy}</Text>
        </View>
      ) : null}
    </View>
  );
}

function FallbackRouteMap({
  shipment,
  height,
  badgeLabel = "En ruta",
  badgeCopy = "A 12 min del destino",
  hideBadge,
}: {
  shipment?: ShipmentRecord | null;
  height: number;
  badgeLabel?: string;
  badgeCopy?: string;
  hideBadge?: boolean;
}) {
  return (
    <View style={[clientStyles.map, { minHeight: height }]}>
      {[18, 36, 54, 72, 90].map((left) => (
        <View key={`v-${left}`} style={[clientStyles.mapGridLine, { left: `${left}%`, top: 0, bottom: 0, width: 1 }]} />
      ))}
      {[20, 40, 60, 80].map((top) => (
        <View key={`h-${top}`} style={[clientStyles.mapGridLine, { top: `${top}%`, left: 0, right: 0, height: 1 }]} />
      ))}
      <Text style={[clientStyles.mapLabel, { left: "38%", top: "38%" }]}>Medellin</Text>
      <Text style={[clientStyles.mapLabel, { left: "24%", bottom: "18%", fontSize: 13, fontWeight: "700" }]}>Origen</Text>
      <Text style={[clientStyles.mapLabel, { right: "22%", top: "14%", fontSize: 13, fontWeight: "700" }]}>Destino</Text>
      <View style={[clientStyles.routeLine, { left: "44%", top: "70%", height: 88, transform: [{ rotate: "18deg" }] }]} />
      <View style={[clientStyles.routeLine, { left: "50%", top: "48%", height: 104, transform: [{ rotate: "-24deg" }] }]} />
      <View style={[clientStyles.routeLine, { left: "58%", top: "25%", height: 112, transform: [{ rotate: "15deg" }] }]} />
      <View style={[clientStyles.marker, { left: "40%", bottom: "20%" }]} />
      <View style={[clientStyles.marker, clientStyles.markerDestination, { right: "28%", top: "14%" }]} />
      {!hideBadge ? (
        <View style={clientStyles.etaBadge}>
          <Text style={clientStyles.etaBadgeTitle}>{badgeLabel}</Text>
          <Text style={clientStyles.etaBadgeCopy}>{badgeCopy}</Text>
        </View>
      ) : null}
      <View style={{ position: "absolute", left: 20, bottom: 20, right: 20 }}>
        <Text style={[clientStyles.mutedText, { color: "rgba(29,29,31,0.78)" }]} numberOfLines={1}>
          {`${shipment?.pickupAddress ?? "Origen por confirmar"} -> ${shipment?.destinationAddress ?? "Destino por confirmar"}`}
        </Text>
      </View>
    </View>
  );
}

export function MapViewComponent({
  shipment,
  height = 430,
  badgeLabel,
  badgeCopy,
  hideBadge,
}: {
  shipment?: ShipmentRecord | null;
  height?: number;
  badgeLabel?: string;
  badgeCopy?: string;
  hideBadge?: boolean;
}) {
  return <GoogleRouteMap shipment={shipment} height={height} badgeLabel={badgeLabel} badgeCopy={badgeCopy} hideBadge={hideBadge} />;
}

export function ShipmentCard({ shipment }: { shipment: ShipmentRecord }) {
  const delivered = ["completed", "received", "filed", "delivered"].includes(shipment.statusCode);

  return (
    <Pressable
      onPress={() => router.push(`/(client)/shipment/${shipment.id}` as never)}
      style={({ pressed }) => [clientStyles.historyRow, pressed && { opacity: 0.78 }]}
    >
      <View style={[clientStyles.historyIcon, delivered ? clientStyles.historyIconSuccess : clientStyles.historyIconWarning]}>
        <Ionicons name={delivered ? "checkmark" : "git-branch-outline"} size={20} color={delivered ? clientColors.green : clientColors.warning} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={clientStyles.shipmentNumber}>{shipment.serviceNumber}</Text>
        <Text style={clientStyles.shipmentAddress} numberOfLines={1}>{formatDateTime(shipment.dueAt ?? shipment.scheduledFor)}</Text>
      </View>
      <View style={clientStyles.historyStatusGroup}>
        <StatusBadge statusCode={shipment.statusCode} />
        <Ionicons name="chevron-forward" size={18} color={clientColors.subtle} />
      </View>
    </Pressable>
  );
}

export function ShipmentListCard({ shipment, compact = false, mobile = false }: { shipment: ShipmentRecord; compact?: boolean; mobile?: boolean }) {
  const delivered = ["completed", "received", "filed", "delivered"].includes(shipment.statusCode);
  const cancelled = ["cancelled", "rejected"].includes(shipment.statusCode);
  const route = getShipmentRouteParts(shipment);
  const iconStyle = cancelled
    ? clientStyles.shipmentListIconDanger
    : delivered
      ? clientStyles.shipmentListIconSuccess
      : clientStyles.shipmentListIconWarning;
  const iconName: keyof typeof Ionicons.glyphMap = cancelled ? "cube" : delivered ? "bicycle" : "git-branch-outline";

  if (mobile) {
    return (
      <Pressable
        onPress={() => router.push(`/(client)/shipment/${shipment.id}` as never)}
        style={({ pressed }) => [clientStyles.shipmentsMobileCard, pressed && { opacity: 0.82 }]}
      >
        <View style={[clientStyles.shipmentListIcon, clientStyles.shipmentListIconCompact, iconStyle]}>
          <Ionicons name={iconName} size={19} color={cancelled ? clientColors.danger : delivered ? clientColors.green : clientColors.warning} />
        </View>
        <View style={clientStyles.shipmentsMobileBody}>
          <View style={clientStyles.shipmentsMobileTop}>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={clientStyles.shipmentListId} numberOfLines={1}>ID: {shipment.serviceNumber}</Text>
              <View style={clientStyles.shipmentRouteTitleRow}>
                <Text style={clientStyles.shipmentListTitleCompact} numberOfLines={1}>{route.origin}</Text>
                <Ionicons name="arrow-forward" size={14} color={clientColors.text} />
                <Text style={clientStyles.shipmentListTitleCompact} numberOfLines={1}>{route.destination}</Text>
              </View>
            </View>
            <StatusBadge statusCode={shipment.statusCode} />
          </View>
          <View style={clientStyles.shipmentsMobileMeta}>
            <Ionicons name="calendar-outline" size={14} color={clientColors.muted} />
            <Text style={clientStyles.shipmentAddress} numberOfLines={1}>{formatDateTime(shipment.dueAt ?? shipment.scheduledFor)}</Text>
          </View>
          <View style={clientStyles.shipmentsMobileFooter}>
            {!cancelled ? (
              <Text style={clientStyles.shipmentAddress} numberOfLines={1}>
                {getDriverName(shipment)} · {getVehicleTypeLabel(shipment)} · {getVehiclePlateLabel(shipment)} · 4.9
              </Text>
            ) : (
              <Text style={clientStyles.shipmentAddress} numberOfLines={1}>Cancelado</Text>
            )}
            <Ionicons name="chevron-forward" size={18} color={clientColors.muted} />
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => router.push(`/(client)/shipment/${shipment.id}` as never)}
      style={({ pressed }) => [
        clientStyles.shipmentsPageCard,
        compact && clientStyles.shipmentsPageCardCompact,
        pressed && { opacity: 0.82 },
      ]}
    >
      <View style={clientStyles.shipmentsPageMain}>
        <View style={[clientStyles.shipmentListIcon, compact && clientStyles.shipmentListIconCompact, iconStyle]}>
          <Ionicons name={iconName} size={compact ? 19 : 23} color={cancelled ? clientColors.danger : delivered ? clientColors.green : clientColors.warning} />
        </View>
        <View style={clientStyles.shipmentsPageCopy}>
          <Text style={clientStyles.shipmentListId}>ID: {shipment.serviceNumber}</Text>
          <View style={clientStyles.shipmentRouteTitleRow}>
            <Text style={[clientStyles.shipmentListTitle, compact && clientStyles.shipmentListTitleCompact]}>{route.origin}</Text>
            <Ionicons name="arrow-forward" size={compact ? 15 : 18} color={clientColors.text} />
            <Text style={[clientStyles.shipmentListTitle, compact && clientStyles.shipmentListTitleCompact]}>{route.destination}</Text>
          </View>
          <View style={clientStyles.shipmentListMetaRow}>
            <Ionicons name="calendar-outline" size={15} color={clientColors.muted} />
            <Text style={clientStyles.shipmentAddress}>{formatDateTime(shipment.dueAt ?? shipment.scheduledFor)}</Text>
          </View>
          <View style={clientStyles.shipmentTagRow}>
            <Text style={clientStyles.shipmentTag}>{shipment.serviceType?.name ?? "Entrega documental"}</Text>
            <Text style={clientStyles.shipmentTag}>{shipment.totalWeightKg ? `${shipment.totalWeightKg} kg` : "5 kg"}</Text>
          </View>
        </View>
      </View>

      <View style={[clientStyles.shipmentsPageStatus, compact && clientStyles.shipmentsPageStatusCompact]}>
        <StatusBadge statusCode={shipment.statusCode} />
        <View style={{ gap: 5 }}>
          <Text style={clientStyles.shipmentStatusHint}>
            {delivered ? "Entregado el" : cancelled ? "Cancelado el" : shipment.statusCode === "assigned" ? "Asignado a conductor" : "Llegada estimada"}
          </Text>
          <Text style={clientStyles.shipmentStatusTime}>
            {shipment.statusCode === "assigned" ? "11:19 a. m." : delivered ? "05:03 p. m." : "05:22 p. m."}
          </Text>
        </View>
        {!cancelled ? (
          <View style={clientStyles.shipmentDriverRow}>
            <View style={clientStyles.shipmentDriverAvatar}>
              <Text style={[clientStyles.avatarText, { color: clientColors.text }]}>{getDriverInitials(getDriverName(shipment))}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={clientStyles.shipmentDriverName}>{getDriverName(shipment)}</Text>
              <Text style={clientStyles.shipmentAddress}>{getVehicleTypeLabel(shipment)} - {getVehiclePlateLabel(shipment)}</Text>
            </View>
            <Ionicons name="star" size={15} color="#c76a00" />
            <Text style={clientStyles.shipmentAddress}>4.9</Text>
          </View>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={22} color={clientColors.muted} />
    </Pressable>
  );
}

export function ActionCard({
  title,
  copy,
  icon,
  onPress,
}: {
  title: string;
  copy: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [clientStyles.actionRow, pressed && { opacity: 0.75 }]}>
      <View style={clientStyles.actionIcon}>
        <Ionicons name={icon} size={24} color={clientColors.green} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={clientStyles.driverName}>{title}</Text>
        <Text style={clientStyles.mutedText}>{copy}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={clientColors.subtle} /> : null}
    </Pressable>
  );
}

export function SectionCard({
  title,
  action,
  children,
  fill,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  fill?: boolean;
}) {
  return (
    <View style={[clientStyles.cardPlain, clientStyles.panelPadding, fill && clientStyles.fillCard]}>
      {title || action ? (
        <View style={clientStyles.sectionHeader}>
          {title ? <Text style={clientStyles.sectionTitle}>{title}</Text> : <View />}
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function QuickFact({ label, value, icon }: { label: string; value?: string | number | null; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={clientStyles.fact}>
      {icon ? (
        <View style={clientStyles.factIconColumn}>
          <Ionicons name={icon} size={18} color={clientColors.muted} />
        </View>
      ) : null}
      <View style={clientStyles.factTextColumn}>
        <Text style={clientStyles.factLabel}>{label}</Text>
        <Text style={clientStyles.factValue}>{value || "Por confirmar"}</Text>
      </View>
    </View>
  );
}

export function SkeletonBlock({ lines = 4 }: { lines?: number }) {
  return (
    <View style={[clientStyles.cardPlain, clientStyles.panelPadding, { gap: 14 }]}>
      {Array.from({ length: lines }).map((_, index) => (
        <View
          key={index}
          style={[
            clientStyles.skeleton,
            { width: index % 3 === 0 ? "64%" : index % 3 === 1 ? "92%" : "78%", height: index === 0 ? 22 : 16 },
          ]}
        />
      ))}
    </View>
  );
}

export function EmptyState({ title, copy, action }: { title: string; copy: string; action?: ReactNode }) {
  return (
    <View style={clientStyles.empty}>
      <Ionicons name="cube-outline" size={28} color={clientColors.green} />
      <Text style={clientStyles.emptyTitle}>{title}</Text>
      <Text style={clientStyles.emptyCopy}>{copy}</Text>
      {action}
    </View>
  );
}

export function ActiveShipmentPanel({ shipment }: { shipment: ShipmentRecord }) {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;

  return (
    <View style={[clientStyles.card, clientStyles.activeGrid, desktop && clientStyles.activeGridDesktop]}>
      <View style={[clientStyles.activeSummary, desktop && clientStyles.activeSummaryDesktop]}>
        <StatusBadge statusCode={shipment.statusCode} />
        <View style={{ gap: 8 }}>
          <Text style={clientStyles.stateTitle}>{getShipmentHeadline(shipment)}</Text>
          <Text style={clientStyles.mutedText}>{shipment.title}</Text>
        </View>
        <View style={clientStyles.divider} />
        <View style={{ gap: 7 }}>
          <Text style={clientStyles.mutedText}>Hora estimada de llegada</Text>
          <Text style={clientStyles.etaValue}>{formatEta(shipment.dueAt)}</Text>
          <Text style={clientStyles.mutedText}>{formatDateTime(shipment.dueAt)}</Text>
        </View>
        <ProgressTracker shipment={shipment} />
        <DriverCard shipment={shipment} />
      </View>
      <View style={clientStyles.activeMap}>
        <MapViewComponent shipment={shipment} />
      </View>
    </View>
  );
}
