import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { getResponsiveLayout, theme } from "../lib/theme";

function getGridBasis(columns: number) {
  if (columns <= 1) return "100%";
  if (columns === 2) return "48.5%";
  return "31.5%";
}

export function AppScreen({
  title,
  subtitle,
  children,
  action,
  eyebrow = "Soluciones Upegui",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  eyebrow?: string;
}) {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.screenContent,
        {
          paddingHorizontal: responsive.screenPadding,
          paddingVertical: responsive.isPhone ? theme.spacing.lg : theme.spacing.xl,
        },
      ]}
    >
      <View style={[styles.shell, { maxWidth: responsive.contentMaxWidth, gap: responsive.sectionGap }]}>
        <View style={[styles.hero, responsive.isDesktop && styles.heroDesktop]}>
          <View style={styles.heroGlow} pointerEvents="none" />
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>{eyebrow}</Text>
            <Text style={styles.heroTitle}>{title}</Text>
            {subtitle ? <Text style={styles.heroSubtitle}>{subtitle}</Text> : null}
          </View>
          {action ? <View style={[styles.heroAction, responsive.isDesktop && styles.heroActionDesktop]}>{action}</View> : null}
        </View>

        <View style={[styles.body, { gap: responsive.sectionGap }]}>{children}</View>
      </View>
    </ScrollView>
  );
}

export function ResponsiveGrid({
  children,
  columns = { phone: 1, tablet: 2, desktop: 3 },
}: {
  children: React.ReactNode;
  columns?: { phone?: number; tablet?: number; desktop?: number };
}) {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const targetColumns = responsive.isDesktop
    ? columns.desktop ?? 3
    : responsive.isTablet
      ? columns.tablet ?? 2
      : columns.phone ?? 1;
  const basis = getGridBasis(targetColumns);

  return (
    <View style={styles.grid}>
      {Array.isArray(children)
        ? children.map((child, index) =>
            child ? (
              <View key={index} style={[styles.gridItem, { flexBasis: basis, maxWidth: basis }]}>
                {child}
              </View>
            ) : null,
          )
        : children ? <View style={[styles.gridItem, { flexBasis: basis, maxWidth: basis }]}>{children}</View> : null}
    </View>
  );
}

export function AppCard({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: "default" | "soft" | "tinted";
}) {
  return (
    <View
      style={[
        styles.card,
        tone === "soft" && styles.cardSoft,
        tone === "tinted" && styles.cardTinted,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeading({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <AppCard tone="tinted">
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </AppCard>
  );
}

export function ActionButton({
  label,
  onPress,
  variant = "primary",
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "muted";
  disabled?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "muted" && styles.buttonMuted,
        pressed && !disabled && variant === "primary" && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
    >
      <Text style={[styles.buttonText, variant === "muted" && styles.buttonMutedText]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  secureTextEntry,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.brand.component.input.placeholder}
        style={[styles.input, multiline && styles.inputMultiline]}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        autoCapitalize="none"
      />
    </View>
  );
}

export function ChipSelector<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: { label: string; value: T }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.chip,
                active && styles.chipActive,
                pressed && !active && styles.chipPressed,
              ]}
            >
              <Text style={[styles.chipText, active && styles.chipActiveText]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function MultiChipSelector<T extends string | number>({
  label,
  values,
  options,
  onChange,
}: {
  label: string;
  values: T[];
  options: { label: string; value: T }[];
  onChange: (values: T[]) => void;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map((option) => {
          const active = values.includes(option.value);
          return (
            <Pressable
              key={String(option.value)}
              onPress={() =>
                onChange(active ? values.filter((value) => value !== option.value) : [...values, option.value])
              }
              style={({ pressed }) => [
                styles.chip,
                active && styles.chipActive,
                pressed && !active && styles.chipPressed,
              ]}
            >
              <Text style={[styles.chipText, active && styles.chipActiveText]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  meta,
  onPress,
  badge,
  nested = false,
}: {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  onPress?: () => void;
  badge?: React.ReactNode;
  nested?: boolean;
}) {
  const content = (
    <View style={[styles.row, nested && styles.rowNested]}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowTitle}>{title}</Text>
        {badge}
      </View>
      {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      {meta ? <Text style={styles.rowMeta}>{meta}</Text> : null}
    </View>
  );

  if (nested) {
    if (!onPress) return content;

    return (
      <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.rowPressed]}>
        {content}
      </Pressable>
    );
  }

  if (!onPress) {
    return <AppCard>{content}</AppCard>;
  }

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.rowPressed]}>
      <AppCard>{content}</AppCard>
    </Pressable>
  );
}

function getBadgeColor(code: string) {
  if (["completed", "filed", "received"].includes(code)) return theme.colors.success;
  if (["incident", "cancelled"].includes(code)) return theme.colors.danger;
  if (["urgent", "high"].includes(code)) return theme.colors.warning;
  return theme.brand.semantic.brandPrimary;
}

export function StatusBadge({ label, toneKey }: { label: string; toneKey?: string | null }) {
  return (
    <View style={[styles.badge, { backgroundColor: getBadgeColor((toneKey ?? label).toLowerCase()) }]}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

export function LoadingState({ label, fullScreen }: { label: string; fullScreen?: boolean }) {
  return (
    <View style={fullScreen ? styles.centered : styles.card}>
      <View style={styles.loadingDot} />
      <Text style={styles.sectionTitle}>{label}</Text>
      <Text style={styles.emptyCopy}>Sincronizando informacion segura del portal.</Text>
    </View>
  );
}

export function EmptyState({ title, copy }: { title: string; copy: string }) {
  return (
    <View style={styles.card}>
      <View style={styles.emptyIcon} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.brand.semantic.canvas,
  },
  screenContent: {
    flexGrow: 1,
    paddingBottom: theme.spacing.xxxl,
  },
  shell: {
    width: "100%",
    alignSelf: "center",
  },
  hero: {
    overflow: "hidden",
    borderRadius: theme.brand.radius.xl,
    padding: theme.spacing.xxl,
    backgroundColor: theme.brand.semantic.brandPrimaryStrong,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: theme.spacing.lg,
    ...theme.brand.shadow.soft,
  },
  heroDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroGlow: {
    position: "absolute",
    top: -70,
    right: -46,
    width: 250,
    height: 250,
    borderRadius: 999,
    backgroundColor: "rgba(232,185,35,0.2)",
  },
  heroCopy: {
    flex: 1,
    gap: theme.spacing.sm,
  },
  heroEyebrow: {
    alignSelf: "flex-start",
    color: theme.brand.semantic.brandAccent,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    backgroundColor: "rgba(232,185,35,0.1)",
    borderWidth: 1,
    borderColor: "rgba(232,185,35,0.18)",
    borderRadius: theme.brand.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  heroTitle: {
    color: theme.brand.semantic.textInverse,
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "700",
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 15,
    lineHeight: 24,
    maxWidth: 760,
  },
  heroAction: {
    alignSelf: "stretch",
  },
  heroActionDesktop: {
    minWidth: 220,
    alignSelf: "center",
  },
  body: {
    width: "100%",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md,
  },
  gridItem: {
    flexGrow: 1,
  },
  card: {
    padding: theme.spacing.xl,
    backgroundColor: theme.brand.component.formCard.background,
    borderWidth: 1,
    borderColor: theme.brand.component.formCard.border,
    borderRadius: theme.brand.radius.xl,
    gap: theme.spacing.md,
    shadowColor: theme.brand.primitive.slate950,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 16 },
    shadowRadius: 34,
    elevation: 4,
  },
  cardSoft: {
    backgroundColor: theme.brand.semantic.surfaceSoft,
    shadowOpacity: 0.04,
    elevation: 2,
  },
  cardTinted: {
    backgroundColor: "rgba(232,185,35,0.12)",
    borderColor: "rgba(232,185,35,0.26)",
  },
  sectionTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: theme.brand.semantic.textPrimary,
  },
  statValue: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
    color: theme.brand.semantic.brandPrimary,
  },
  statLabel: {
    fontSize: 14,
    lineHeight: 21,
    color: theme.brand.semantic.textSecondary,
    fontWeight: "600",
  },
  button: {
    minHeight: 52,
    backgroundColor: theme.brand.component.buttonPrimary.background,
    borderRadius: theme.brand.radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
    ...theme.brand.component.buttonPrimary.shadow,
  },
  buttonMuted: {
    backgroundColor: theme.brand.semantic.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.brand.semantic.borderSubtle,
    shadowOpacity: 0.03,
    elevation: 1,
  },
  buttonPressed: {
    backgroundColor: theme.brand.component.buttonPrimary.backgroundHover,
    transform: [{ translateY: -1 }],
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: theme.brand.component.buttonPrimary.text,
 fontWeight: "600",
    fontSize: 15,
  },
  buttonMutedText: {
    color: theme.brand.semantic.textPrimary,
  },
  fieldGroup: {
    gap: theme.spacing.xs,
  },
  fieldLabel: {
    fontSize: 13,
 fontWeight: "600",
    color: theme.brand.semantic.textPrimary,
    letterSpacing: 0.2,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.brand.component.input.border,
    backgroundColor: theme.brand.semantic.surfaceSoft,
    borderRadius: theme.brand.radius.md,
    paddingHorizontal: 18,
    paddingVertical: 14,
    color: theme.brand.component.input.text,
    fontSize: 15,
    minHeight: 54,
  },
  inputMultiline: {
    minHeight: 108,
    textAlignVertical: "top",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: theme.brand.radius.pill,
    backgroundColor: theme.brand.semantic.surface,
    borderWidth: 1,
    borderColor: theme.brand.semantic.borderSubtle,
  },
  chipActive: {
    backgroundColor: theme.brand.semantic.brandPrimary,
    borderColor: theme.brand.semantic.brandPrimary,
  },
  chipPressed: {
    backgroundColor: theme.brand.semantic.surfaceSoft,
  },
  chipText: {
    color: theme.brand.semantic.textPrimary,
    fontWeight: "600",
    fontSize: 13,
  },
  chipActiveText: {
    color: theme.brand.semantic.textInverse,
  },
  row: {
    gap: theme.spacing.xs,
  },
  rowNested: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.brand.semantic.borderSubtle,
  },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
  },
  rowTitle: {
    flex: 1,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "700",
    color: theme.brand.semantic.textPrimary,
  },
  rowSubtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: theme.brand.semantic.textSecondary,
  },
  rowMeta: {
    fontSize: 13,
    lineHeight: 20,
    color: theme.brand.semantic.textMuted,
  },
  rowPressed: {
    opacity: 0.92,
  },
  badge: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.brand.radius.pill,
    alignSelf: "flex-start",
  },
  badgeText: {
    color: "#fff",
    fontSize: 12,
 fontWeight: "600",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.xl,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.background,
  },
  loadingDot: {
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: theme.brand.semantic.brandAccent,
    borderWidth: 5,
    borderColor: theme.brand.semantic.brandPrimaryStrong,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "rgba(14,122,58,0.1)",
    borderWidth: 1,
    borderColor: "rgba(14,122,58,0.14)",
  },
  emptyTitle: {
    fontSize: 18,
    lineHeight: 24,
 fontWeight: "600",
    color: theme.brand.semantic.textPrimary,
    textAlign: "center",
  },
  emptyCopy: {
    textAlign: "center",
    fontSize: 14,
    lineHeight: 22,
    color: theme.brand.semantic.textSecondary,
  },
});
