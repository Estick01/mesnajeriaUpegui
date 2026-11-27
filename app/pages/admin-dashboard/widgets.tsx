import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { theme } from "../../lib/theme";
import type { ProcessItem } from "../../services/dashboard-presenter";
import { getKpiTone, getStatusTone, isUnassigned, type ChartDatum, type Kpi } from "./analytics";
import { styles } from "./styles";

const s = theme.brand.semantic;
type HoverState = { pressed: boolean; hovered?: boolean };

function openService(serviceId: string) {
  router.push(`/service/${serviceId}`);
}

export function KpiCard({ item, featured }: { item: Kpi; featured?: boolean }) {
  const tone = getKpiTone(item.tone);
  const delta = item.delta;
  const good = delta ? (delta.goodWhenUp ? delta.diff > 0 : delta.diff < 0) : false;
  const bad = delta ? (delta.goodWhenUp ? delta.diff < 0 : delta.diff > 0) : false;
  return (
    <View style={[styles.kpiCard, featured && styles.kpiCardFeatured]}>
      <View style={styles.kpiTop}>
        <View style={styles.kpiHead}>
          <Text style={[styles.kpiLabel, featured && styles.kpiLabelFeatured]}>{item.label}</Text>
          <Text style={styles.kpiValue}>{item.value}</Text>
        </View>
        <View style={[styles.kpiIcon, { backgroundColor: featured ? s.surface : tone.bg }]}>
          <Ionicons name={item.icon} size={17} color={tone.fg} />
        </View>
      </View>
      <View style={styles.kpiFoot}>
        {delta ? (
          <View style={[styles.deltaBadge, good && styles.deltaGood, bad && styles.deltaBad]}>
            <Ionicons name={delta.diff > 0 ? "trending-up" : delta.diff < 0 ? "trending-down" : "remove"} size={12} color={good ? s.brandPrimary : bad ? s.danger : s.textSecondary} />
            <Text style={[styles.deltaText, good && { color: s.brandPrimary }, bad && { color: s.danger }]}>
              {delta.diff > 0 ? `+${delta.diff}` : delta.diff}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.kpiHelper, item.tone === "danger" && !delta && { color: s.danger }]} numberOfLines={2}>
          {item.helper}
        </Text>
      </View>
    </View>
  );
}

export function Card({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleBlock}>
          <Text style={styles.cardTitle}>{title}</Text>
          {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}>
      <Text style={styles.textLinkLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={14} color={s.brandPrimary} />
    </Pressable>
  );
}

/** Small segmented control (e.g. 7 dias / 30 dias / 6 meses). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { label: string; value: T }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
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
          </Pressable>
        );
      })}
    </View>
  );
}

/** Lifecycle overview: a tall segmented block plus the count per stage. */
export function StatusOverview({ data, total }: { data: ChartDatum[]; total: number }) {
  if (!data.length || total <= 0) return <InlineEmpty copy="Aún no hay solicitudes para resumir." />;
  return (
    <View style={styles.overview}>
      <View style={styles.segmentBar}>
        {data.map((item) => (
          <View key={item.label} style={[styles.segment, { flex: item.value, backgroundColor: item.color }]} />
        ))}
      </View>
      <View style={styles.statGrid}>
        {data.map((item) => (
          <View key={item.label} style={styles.statCell}>
            <View style={styles.statLabelRow}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={styles.statLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
            <Text style={styles.statValue}>{item.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Compliance score (the mockup's "Overall rating"): headline % plus one bar per health signal. */
export function ScoreCard({ score, rows }: { score: number; rows: { label: string; value: number }[] }) {
  const verdict = score >= 80 ? "Excelente" : score >= 60 ? "Bueno" : score >= 40 ? "Regular" : "Por mejorar";
  return (
    <View style={styles.scoreWrap}>
      <View style={styles.scoreHead}>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreValue}>{score}</Text>
          <Text style={styles.scoreUnit}>%</Text>
        </View>
        <View>
          <Text style={styles.scoreVerdict}>{verdict}</Text>
          <Text style={styles.scoreMeta}>Promedio de los indicadores</Text>
        </View>
      </View>
      <View style={styles.scoreRows}>
        {rows.map((row) => (
          <View key={row.label} style={styles.scoreRow}>
            <Text style={styles.scoreRowLabel} numberOfLines={1}>
              {row.label}
            </Text>
            <View style={styles.scoreTrack}>
              <View style={[styles.scoreFill, { width: `${Math.max(row.value, 2)}%` }]} />
            </View>
            <Text style={styles.scoreRowValue}>{row.value}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function StatusPill({ item }: { item: ProcessItem }) {
  const tone = getStatusTone(item.status);
  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.pillText, { color: tone.fg }]} numberOfLines={1}>
        {item.statusLabel}
      </Text>
    </View>
  );
}

/** Items needing action, drawn as task cards on a timeline (the mockup's "Tasks"). */
export function TaskList({ items, overdue, onSeeAll }: { items: ProcessItem[]; overdue: number; onSeeAll: () => void }) {
  if (!items.length && !overdue) {
    return (
      <View style={styles.allClear}>
        <View style={styles.allClearIcon}>
          <Ionicons name="checkmark" size={18} color={s.brandPrimary} />
        </View>
        <Text style={styles.allClearTitle}>Todo en orden</Text>
        <Text style={styles.allClearCopy}>No hay solicitudes en revision, vencidas ni sin responsable.</Text>
      </View>
    );
  }
  return (
    <View style={styles.timeline}>
      {overdue > 0 ? (
        <TaskRow tone="danger" meta="Vencidas" title={`${overdue} ${overdue === 1 ? "solicitud supero" : "solicitudes superaron"} la fecha comprometida`} onPress={onSeeAll} />
      ) : null}
      {items.map((item) => (
        <TaskRow
          key={item.serviceId}
          tone={isUnassigned(item) ? "warning" : "brand"}
          meta={`${item.dueLabel} · ${isUnassigned(item) ? "Sin responsable" : item.statusLabel}`}
          title={item.title}
          subtitle={item.client}
          onPress={() => openService(item.serviceId)}
        />
      ))}
    </View>
  );
}

function TaskRow({ tone, meta, title, subtitle, onPress }: { tone: "brand" | "warning" | "danger"; meta: string; title: string; subtitle?: string; onPress: () => void }) {
  const bg = tone === "danger" ? s.dangerSoft : tone === "warning" ? s.warningSoft : s.brandPrimarySubtle;
  const fg = tone === "danger" ? s.danger : tone === "warning" ? s.warning : s.brandPrimary;
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineRail}>
        <View style={[styles.timelineDot, { borderColor: fg }]} />
        <View style={styles.timelineLine} />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={(state) => [styles.taskCard, { backgroundColor: bg }, (state as HoverState).hovered && styles.taskCardHover, state.pressed && styles.pressed]}
      >
        <Text style={[styles.taskMeta, { color: fg }]} numberOfLines={1}>
          {meta}
        </Text>
        <Text style={styles.taskTitle} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.rowMeta} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

export interface ActivityItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  copy: string;
  time: string;
}

export function ActivityTimeline({ items }: { items: ActivityItem[] }) {
  if (!items.length) return <InlineEmpty copy="La actividad de campo aparecera aqui." />;
  return (
    <View style={styles.activityList}>
      {items.map((item, index) => (
        <View key={item.id} style={styles.activityRow}>
          <View style={styles.timelineRail}>
            <View style={styles.activityIcon}>
              <Ionicons name={item.icon} size={13} color={s.brandPrimary} />
            </View>
            {index < items.length - 1 ? <View style={styles.timelineLine} /> : null}
          </View>
          <View style={styles.activityCopy}>
            <Text style={styles.activityTime}>{item.time}</Text>
            <Text style={styles.activityTitle}>{item.title}</Text>
            <Text style={styles.rowMeta} numberOfLines={2}>
              {item.copy}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const columns = [
  { key: "title", label: "Solicitud", flex: 2 },
  { key: "client", label: "Cliente", flex: 1 },
  { key: "responsible", label: "Responsable", flex: 1 },
  { key: "due", label: "Vence", flex: 1.3 },
  { key: "status", label: "Estado", flex: 1.6 },
] as const;

export function RecentTable({ items, compact }: { items: ProcessItem[]; compact: boolean }) {
  if (!items.length) return <InlineEmpty copy="No hay solicitudes con este filtro." />;
  if (compact) {
    return (
      <View style={styles.rowList}>
        {items.map((item, index) => (
          <Pressable
            key={item.serviceId}
            accessibilityRole="button"
            onPress={() => openService(item.serviceId)}
            style={({ pressed }) => [styles.mobileRow, index > 0 && styles.rowDivider, pressed && styles.pressed]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.rowMeta} numberOfLines={1}>
                {item.client} · {item.dueLabel}
              </Text>
            </View>
            <StatusPill item={item} />
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <View>
      <View style={styles.tableHead}>
        {columns.map((column) => (
          <Text key={column.key} style={[styles.tableHeadText, { flex: column.flex }]}>
            {column.label}
          </Text>
        ))}
      </View>
      {items.map((item) => (
        <Pressable
          key={item.serviceId}
          accessibilityRole="button"
          onPress={() => openService(item.serviceId)}
          style={(state) => [styles.tableRow, (state as HoverState).hovered && styles.rowHover, state.pressed && styles.pressed]}
        >
          <View style={{ flex: columns[0].flex, paddingRight: 12 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.rowMeta} numberOfLines={1}>
              {item.type}
            </Text>
          </View>
          <Text style={[styles.cellText, { flex: columns[1].flex }]} numberOfLines={1}>
            {item.client}
          </Text>
          <Text style={[styles.cellText, { flex: columns[2].flex }, isUnassigned(item) && styles.cellMuted]} numberOfLines={1}>
            {isUnassigned(item) ? "Sin asignar" : item.responsible}
          </Text>
          <Text style={[styles.cellText, { flex: columns[3].flex }]} numberOfLines={1}>
            {item.dueLabel}
          </Text>
          <View style={{ flex: columns[4].flex, alignItems: "flex-start" }}>
            <StatusPill item={item} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function InlineEmpty({ copy }: { copy: string }) {
  return (
    <View style={styles.inlineEmpty}>
      <Text style={styles.inlineEmptyText}>{copy}</Text>
    </View>
  );
}
