import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { theme } from "../../lib/theme";
import { arcPath } from "./chart-utils";

const s = theme.brand.semantic;

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutDatum[];
  size?: number;
  centerLabel?: string;
  /** Stack legend under the ring instead of beside it. */
  stacked?: boolean;
}

const GAP = 0.025;

/**
 * Donut with a legend; hovering or tapping a legend row highlights its slice and shows its value in the center.
 * Slices themselves are not pressable: react-native-svg on web forwards responder props to the DOM and logs errors.
 */
export function DonutChart({ data, size = 180, centerLabel = "Total", stacked = false }: DonutChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const r = size / 2;
  const thickness = size * 0.2;
  let cursor = 0;
  const slices = data.map((d) => {
    const sweep = total > 0 ? (d.value / total) * Math.PI * 2 : 0;
    const slice = { start: cursor + (data.length > 1 ? GAP : 0), end: cursor + sweep - (data.length > 1 ? GAP : 0) };
    cursor += sweep;
    return slice;
  });
  const focus = active !== null ? data[active] : null;

  return (
    <View style={[styles.wrap, stacked && styles.wrapStacked]}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          {slices.map((sl, i) =>
            sl.end > sl.start ? (
              <Path
                key={data[i].label}
                d={arcPath(r, r, active === i ? r : r - 4, r - thickness, sl.start, sl.end)}
                fill={data[i].color}
                opacity={active === null || active === i ? 1 : 0.35}
              />
            ) : null,
          )}
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.centerValue}>{focus ? focus.value : total}</Text>
          <Text style={styles.centerLabel} numberOfLines={1}>
            {focus ? focus.label : centerLabel}
          </Text>
        </View>
      </View>

      <View style={styles.legend}>
        {data.map((d, i) => (
          <Pressable
            key={d.label}
            onHoverIn={() => setActive(i)}
            onHoverOut={() => setActive((cur) => (cur === i ? null : cur))}
            onPress={() => setActive((cur) => (cur === i ? null : i))}
            style={[styles.legendRow, active === i && styles.legendRowActive]}
          >
            <View style={[styles.dot, { backgroundColor: d.color }]} />
            <Text style={styles.legendPct}>{total ? Math.round((d.value / total) * 100) : 0}%</Text>
            <Text style={styles.legendLabel} numberOfLines={1}>
              {d.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
  },
  wrapStacked: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  centerValue: {
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.6,
    color: s.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  centerLabel: {
    fontSize: 11,
    color: s.textMuted,
  },
  legend: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  legendRowActive: {
    backgroundColor: s.canvas,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendPct: {
    width: 38,
    fontSize: 13,
    fontWeight: "600",
    color: s.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  legendLabel: {
    flex: 1,
    fontSize: 13,
    color: s.textSecondary,
  },
});
