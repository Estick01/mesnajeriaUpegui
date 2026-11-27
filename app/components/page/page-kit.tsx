import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { theme } from "../../lib/theme";
import { pageStyles as styles } from "./page-styles";

const s = theme.brand.semantic;
type IconName = keyof typeof Ionicons.glyphMap;
type HoverState = { pressed: boolean; hovered?: boolean };

export type Tone = "brand" | "success" | "warning" | "danger" | "info" | "neutral";

export function toneColors(tone: Tone) {
  switch (tone) {
    case "success":
    case "brand":
      return { fg: s.brandPrimary, bg: s.brandPrimarySoft };
    case "warning":
      return { fg: s.warning, bg: s.warningSoft };
    case "danger":
      return { fg: s.danger, bg: s.dangerSoft };
    case "info":
      return { fg: s.info, bg: s.infoSoft };
    default:
      return { fg: s.textSecondary, bg: s.canvas };
  }
}

export function useCompact() {
  const { width } = useWindowDimensions();
  return width < 760;
}

/** Scrollable page body with the app's responsive gutters and max width. */
export function PageScreen({ children }: { children: ReactNode }) {
  const compact = useCompact();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, compact && styles.contentCompact]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const compact = useCompact();
  return (
    <View style={[styles.header, compact && styles.headerCompact]}>
      <View style={styles.headerCopy}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actions ? <View style={styles.headerActions}>{actions}</View> : null}
    </View>
  );
}

export function PrimaryButton({ label, icon, onPress, disabled }: { label: string; icon?: IconName; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, disabled && styles.disabled, pressed && !disabled && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={17} color={s.textInverse} /> : null}
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, icon, onPress, tone = "neutral", disabled }: { label: string; icon?: IconName; onPress: () => void; tone?: "neutral" | "danger"; disabled?: boolean }) {
  const color = tone === "danger" ? s.danger : s.textPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, disabled && styles.disabled, pressed && !disabled && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <Text style={[styles.secondaryButtonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export interface Stat {
  label: string;
  value: string | number;
  icon: IconName;
  helper?: string;
  tone?: Tone;
}

/** KPI row; the first stat is featured in brand tint, like the dashboard. */
export function StatGrid({ stats }: { stats: Stat[] }) {
  const compact = useCompact();
  return (
    <View style={styles.statGrid}>
      {stats.map((stat, index) => {
        const tone = toneColors(stat.tone ?? "neutral");
        const featured = index === 0;
        return (
          <View key={stat.label} style={[styles.statCell, compact && styles.statCellCompact]}>
            <View style={[styles.statCard, featured && styles.statCardFeatured]}>
              <View style={styles.statTop}>
                <Text style={[styles.statLabel, featured && styles.statLabelFeatured]}>{stat.label}</Text>
                <View style={[styles.statIcon, { backgroundColor: featured ? s.surface : tone.bg }]}>
                  <Ionicons name={stat.icon} size={16} color={featured ? s.brandPrimary : tone.fg} />
                </View>
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              {stat.helper ? (
                <Text style={styles.statHelper} numberOfLines={1}>
                  {stat.helper}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function Panel({ title, subtitle, action, children, flush }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <View style={[styles.panel, flush && styles.panelFlush]}>
      {title || action ? (
        <View style={[styles.panelHeader, flush && styles.panelHeaderFlush]}>
          <View style={styles.panelTitleBlock}>
            {title ? <Text style={styles.panelTitle}>{title}</Text> : null}
            {subtitle ? <Text style={styles.panelSubtitle}>{subtitle}</Text> : null}
          </View>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={16} color={s.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={s.textMuted}
        autoCapitalize="none"
        style={styles.searchInput}
        accessibilityLabel={placeholder}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Limpiar busqueda" onPress={() => onChange("")} hitSlop={8}>
          <Ionicons name="close-circle" size={16} color={s.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { label: string; value: T; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmented}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.value)}
            style={[styles.segmentedItem, active && styles.segmentedItemActive]}
          >
            <Text style={[styles.segmentedText, active && styles.segmentedTextActive]}>{opt.label}</Text>
            {opt.count !== undefined ? <Text style={[styles.segmentedCount, active && styles.segmentedCountActive]}>{opt.count}</Text> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Avatar({ label, tone = "brand", size = 36 }: { label: string; tone?: Tone; size?: number }) {
  const colors = toneColors(tone);
  const initials = label
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.bg }]}>
      <Text style={[styles.avatarText, { color: colors.fg, fontSize: size * 0.36 }]}>{initials || "?"}</Text>
    </View>
  );
}

export function Pill({ label, tone = "neutral", dot }: { label: string; tone?: Tone; dot?: boolean }) {
  const colors = toneColors(tone);
  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      {dot ? <View style={[styles.pillDot, { backgroundColor: colors.fg }]} /> : null}
      <Text style={[styles.pillText, { color: colors.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export interface Column<T> {
  key: string;
  label: string;
  flex?: number;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  keyOf: (row: T) => string;
  onRowPress?: (row: T) => void;
  /** Phone layout: one tappable row per item. */
  renderMobile: (row: T) => { leading?: ReactNode; title: string; subtitle?: string; trailing?: ReactNode };
  empty?: ReactNode;
}

/** Table on desktop, list on phone. Rows highlight on hover and open on press. */
export function DataTable<T>({ rows, columns, keyOf, onRowPress, renderMobile, empty }: DataTableProps<T>) {
  const compact = useCompact();
  if (!rows.length) return <>{empty ?? null}</>;
  if (compact) {
    return (
      <View>
        {rows.map((row, index) => {
          const m = renderMobile(row);
          return (
            <Pressable
              key={keyOf(row)}
              accessibilityRole="button"
              disabled={!onRowPress}
              onPress={() => onRowPress?.(row)}
              style={({ pressed }) => [styles.mobileRow, index > 0 && styles.rowDivider, pressed && styles.pressed]}
            >
              {m.leading}
              <View style={styles.mobileCopy}>
                <Text style={styles.cellTitle} numberOfLines={1}>
                  {m.title}
                </Text>
                {m.subtitle ? (
                  <Text style={styles.cellMeta} numberOfLines={1}>
                    {m.subtitle}
                  </Text>
                ) : null}
              </View>
              {m.trailing}
              {onRowPress ? <Ionicons name="chevron-forward" size={16} color={s.textMuted} /> : null}
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View>
      <View style={styles.tableHead}>
        {columns.map((col) => (
          <Text key={col.key} style={[styles.tableHeadText, { flex: col.flex ?? 1 }, col.align === "right" && styles.alignRight]} numberOfLines={1}>
            {col.label}
          </Text>
        ))}
        {onRowPress ? <View style={styles.chevronCell} /> : null}
      </View>
      {rows.map((row) => (
        <Pressable
          key={keyOf(row)}
          accessibilityRole="button"
          disabled={!onRowPress}
          onPress={() => onRowPress?.(row)}
          style={(state) => [styles.tableRow, (state as HoverState).hovered && styles.rowHover, state.pressed && styles.pressed]}
        >
          {columns.map((col) => (
            <View key={col.key} style={[styles.cell, { flex: col.flex ?? 1 }, col.align === "right" && styles.cellRight]}>
              {col.render(row)}
            </View>
          ))}
          {onRowPress ? (
            <View style={styles.chevronCell}>
              <Ionicons name="chevron-forward" size={16} color={s.textMuted} />
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

export function CellText({ children, muted, strong }: { children: ReactNode; muted?: boolean; strong?: boolean }) {
  return (
    <Text style={[styles.cellText, muted && styles.cellMuted, strong && styles.cellStrong]} numberOfLines={1}>
      {children}
    </Text>
  );
}

export function CellStack({ title, meta, leading }: { title: string; meta?: string; leading?: ReactNode }) {
  return (
    <View style={styles.cellStack}>
      {leading}
      <View style={styles.cellStackCopy}>
        <Text style={styles.cellTitle} numberOfLines={1}>
          {title}
        </Text>
        {meta ? (
          <Text style={styles.cellMeta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export type NoticeTone = "ok" | "warn" | "error";
export type Notice = { tone: NoticeTone; text: string };

const NOTICE_TONE: Record<NoticeTone, Tone> = { ok: "success", warn: "warning", error: "danger" };
const NOTICE_ICON: Record<NoticeTone, IconName> = { ok: "checkmark-circle", warn: "alert-circle", error: "close-circle" };

/** Result banner after an action (import, plan, publish). Announced politely to screen readers. */
export function NoticeBanner({ notice }: { notice: Notice }) {
  const colors = toneColors(NOTICE_TONE[notice.tone]);
  return (
    <View style={[styles.notice, { backgroundColor: colors.bg }]} accessibilityLiveRegion="polite">
      <Ionicons name={NOTICE_ICON[notice.tone]} size={18} color={colors.fg} />
      <Text style={[styles.noticeText, { color: colors.fg }]}>{notice.text}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, copy, action }: { icon: IconName; title: string; copy: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={20} color={s.textSecondary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
      {action}
    </View>
  );
}
