import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import type { StoredAuthUser } from "../../lib/storage";
import { theme } from "../../lib/theme";
import {
  getActiveSidebarKey,
  getSidebarSections,
  resolveSidebarHref,
  type SidebarContentSection,
  type SidebarNavItem,
  type SidebarRole,
  type SidebarSectionConfig,
} from "../../services/sidebar-navigation";

const expandedWidth = 256;
const collapsedWidth = 76;
const brandLogo = require("../../assets/landing/logo.png");
const s = theme.brand.semantic;

const palette = {
  surface: s.surface,
  hover: s.canvas,
  activeSoft: s.brandPrimarySoft,
  border: s.borderSubtle,
  text: s.textPrimary,
  muted: s.textSecondary,
  faint: s.textMuted,
  primary: s.brandPrimary,
  danger: s.danger,
  tooltip: s.textPrimary,
} as const;

type HoverPressState = { pressed: boolean; hovered?: boolean };

interface AppSidebarProps {
  user: StoredAuthUser | null;
  role: SidebarRole;
  onLogout: () => void;
  initialCollapsed?: boolean;
}

export function AppSidebar({ user, role, onLogout, initialCollapsed = false }: AppSidebarProps) {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const widthAnim = useRef(new Animated.Value(initialCollapsed ? collapsedWidth : expandedWidth)).current;
  const activeSection = normalizeSidebarSection(params.section);
  const activeKey = getActiveSidebarKey(pathname, activeSection);
  const sections = useMemo(() => getSidebarSections(role, user?.role?.code), [role, user?.role?.code]);

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: collapsed ? collapsedWidth : expandedWidth,
      duration: 220,
      easing: Easing.out(Easing.exp),
      useNativeDriver: false,
    }).start();
  }, [collapsed, widthAnim]);

  return (
    <Animated.View style={[styles.sidebar, { width: widthAnim }]}>
      <View style={[styles.brandRow, collapsed && styles.brandRowCollapsed]}>
        <View style={styles.logoMark}>
          <Image source={brandLogo} style={styles.logoImage} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
        {!collapsed ? (
          <View style={styles.brandCopy}>
            <Text style={styles.brandTitle} numberOfLines={1}>
              Soluciones Upegui
            </Text>
            <Text style={styles.brandSubtitle} numberOfLines={1}>
              {getRoleLabel(role)}
            </Text>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={collapsed ? "Expandir menu lateral" : "Colapsar menu lateral"}
          onPress={() => setCollapsed((value) => !value)}
          style={(state) => {
            const { pressed, hovered } = state as HoverPressState;
            return [styles.collapseButton, hovered && { backgroundColor: palette.hover }, pressed && styles.pressed];
          }}
        >
          <Ionicons name={collapsed ? "chevron-forward" : "chevron-back"} size={16} color={palette.muted} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.navScroll} showsVerticalScrollIndicator={false}>
        {sections.map((section) => (
          <SidebarSection key={section.title} section={section} role={role} activeKey={activeKey} collapsed={collapsed} />
        ))}
      </ScrollView>

      <UserProfileBlock user={user} role={role} collapsed={collapsed} onLogout={onLogout} />
    </Animated.View>
  );
}

function normalizeSidebarSection(value: unknown): SidebarContentSection | undefined {
  const normalized = Array.isArray(value) ? value[0] : value;
  return normalized === "diligencias" || normalized === "routes" ? normalized : undefined;
}

interface SidebarSectionProps {
  section: SidebarSectionConfig;
  role: SidebarRole;
  activeKey: string;
  collapsed: boolean;
}

export function SidebarSection({ section, role, activeKey, collapsed }: SidebarSectionProps) {
  return (
    <View style={styles.section}>
      {!collapsed ? <Text style={styles.sectionTitle}>{section.title}</Text> : <View style={styles.sectionDivider} />}
      <View style={styles.sectionItems}>
        {section.items.map((item) => (
          <SidebarItem key={item.key} item={item} role={role} active={item.key === activeKey} collapsed={collapsed} />
        ))}
      </View>
    </View>
  );
}

interface SidebarItemProps {
  item: SidebarNavItem;
  role: SidebarRole;
  active: boolean;
  collapsed: boolean;
}

export function SidebarItem({ item, role, active, collapsed }: SidebarItemProps) {
  const [hovered, setHovered] = useState(false);
  const href = resolveSidebarHref(item, role);
  const disabled = Boolean(item.disabled);
  const showHover = hovered && !active && !disabled;
  const tint = active && !disabled ? palette.primary : showHover ? palette.text : palette.muted;

  return (
    <View style={styles.itemWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: active, disabled }}
        disabled={disabled}
        onPress={() => router.push(href)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => [
          styles.item,
          collapsed && styles.itemCollapsed,
          active && { backgroundColor: palette.activeSoft },
          showHover && { backgroundColor: palette.hover },
          disabled && styles.itemDisabled,
          pressed && !disabled && styles.pressed,
        ]}
      >
        <Ionicons name={item.icon} size={19} color={tint} />
        {!collapsed ? (
          <>
            <Text numberOfLines={1} style={[styles.itemLabel, { color: tint }, active && styles.itemLabelActive]}>
              {item.label}
            </Text>
            {item.badge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.badge}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </Pressable>

      {collapsed && hovered ? (
        <View style={styles.tooltip} pointerEvents="none">
          <Text style={styles.tooltipText}>{item.label}</Text>
        </View>
      ) : null}
    </View>
  );
}

interface UserProfileBlockProps {
  user: StoredAuthUser | null;
  role: SidebarRole;
  collapsed: boolean;
  onLogout: () => void;
}

export function UserProfileBlock({ user, role, collapsed, onLogout }: UserProfileBlockProps) {
  const label = user?.name ?? user?.email ?? "Usuario";
  const roleLabel = getRoleLabel(role, user?.role?.name);

  return (
    <View style={[styles.userBlock, collapsed && styles.userBlockCollapsed]}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(label)}</Text>
      </View>
      {!collapsed ? (
        <View style={styles.userCopy}>
          <Text style={styles.userName} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.userRole} numberOfLines={1}>
            {roleLabel}
          </Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesion"
        onPress={onLogout}
        style={(state) => {
          const { pressed, hovered } = state as HoverPressState;
          return [styles.logoutButton, hovered && { backgroundColor: s.dangerSoft }, pressed && styles.pressed];
        }}
      >
        <Ionicons name="log-out-outline" size={18} color={palette.danger} />
      </Pressable>
    </View>
  );
}

function getInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getRoleLabel(role: SidebarRole, roleName?: string | null) {
  if (roleName) return roleName;
  if (role === "admin") return "Administrador";
  if (role === "operations") return "Operaciones";
  return "Cliente";
}

const styles = StyleSheet.create({
  sidebar: {
    alignSelf: "stretch",
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 12,
    gap: 12,
    overflow: "visible",
    backgroundColor: palette.surface,
    borderRightWidth: 1,
    borderRightColor: palette.border,
    zIndex: 5,
  },
  brandRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 6,
    paddingBottom: 6,
  },
  brandRowCollapsed: {
    flexDirection: "column",
    paddingHorizontal: 0,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: s.brandPrimarySubtle,
  },
  logoImage: {
    width: 28,
    height: 28,
  },
  brandCopy: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
    color: palette.text,
  },
  brandSubtitle: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: "500",
    color: palette.faint,
  },
  collapseButton: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  navScroll: {
    gap: 18,
    paddingBottom: 12,
  },
  section: {
    gap: 4,
  },
  sectionTitle: {
    paddingHorizontal: 12,
    paddingBottom: 4,
    fontSize: 12,
    fontWeight: "500",
    color: palette.faint,
  },
  sectionDivider: {
    height: 1,
    marginHorizontal: 14,
    marginBottom: 6,
    backgroundColor: palette.border,
  },
  sectionItems: {
    gap: 2,
  },
  itemWrap: {
    position: "relative",
    justifyContent: "center",
  },
  item: {
    minHeight: 40,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
  },
  itemCollapsed: {
    justifyContent: "center",
    paddingHorizontal: 0,
  },
  itemDisabled: {
    opacity: 0.4,
  },
  itemLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: -0.1,
  },
  itemLabelActive: {
    fontWeight: "600",
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    backgroundColor: palette.danger,
  },
  badgeText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "600",
  },
  tooltip: {
    position: "absolute",
    left: 60,
    top: 4,
    minHeight: 32,
    borderRadius: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
    zIndex: 20,
    backgroundColor: palette.tooltip,
    ...theme.brand.shadow.soft,
  },
  tooltipText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "500",
  },
  userBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: s.canvas,
  },
  userBlockCollapsed: {
    flexDirection: "column",
    paddingVertical: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.primary,
  },
  avatarText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
  },
  userCopy: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.text,
  },
  userRole: {
    marginTop: 1,
    fontSize: 12,
    color: palette.faint,
  },
  logoutButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
