import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "../../lib/theme";
import { niceMax } from "./chart-utils";

const s = theme.brand.semantic;

export interface BarSeries {
  key: string;
  label: string;
  color: string;
}

export interface BarDatum {
  label: string;
  values: Record<string, number>;
}

interface StackedBarChartProps {
  data: BarDatum[];
  series: BarSeries[];
  height?: number;
  /** Shown over the empty plot when every bar is 0. */
  emptyCopy?: string;
}

/** Stacked vertical bars; first series sits at the bottom. Bars grow in on mount and when data changes. */
export function StackedBarChart({ data, series, height = 220, emptyCopy }: StackedBarChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const grow = useRef(new Animated.Value(0)).current;
  const totals = data.map((d) => series.reduce((sum, ser) => sum + (d.values[ser.key] ?? 0), 0));
  const max = niceMax(Math.max(...totals, 0));
  const plotH = height - 26;
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  const dataKey = totals.join(",");

  useEffect(() => {
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 600, easing: Easing.out(Easing.exp), useNativeDriver: false }).start();
  }, [dataKey, grow]);

  return (
    <View>
      <View style={styles.legend}>
        {series.map((ser) => (
          <View key={ser.key} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: ser.color }]} />
            <Text style={styles.legendText}>{ser.label}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.plot, { height }]}>
        {ticks.map((tick) => (
          <View key={tick} style={[styles.gridRow, { bottom: 26 + (tick / max) * plotH }]}>
            <Text style={styles.yLabel}>{tick}</Text>
            <View style={styles.gridLine} />
          </View>
        ))}
        {emptyCopy && totals.every((t) => t === 0) ? (
          <View pointerEvents="none" style={[styles.empty, { height: plotH }]}>
            <Text style={styles.emptyText}>{emptyCopy}</Text>
          </View>
        ) : null}
        <View style={[styles.bars, { height: plotH }]}>
          {data.map((d, i) => (
            <Pressable
              key={d.label}
              accessibilityLabel={`${d.label}: ${series.map((ser) => `${ser.label} ${d.values[ser.key] ?? 0}`).join(", ")}`}
              onHoverIn={() => setActive(i)}
              onHoverOut={() => setActive((cur) => (cur === i ? null : cur))}
              onPress={() => setActive(i)}
              style={styles.barSlot}
            >
              {active === i ? (
                <View style={styles.tip} pointerEvents="none">
                  <Text style={styles.tipText}>{totals[i]}</Text>
                </View>
              ) : null}
              <Animated.View
                style={[
                  styles.barStack,
                  { height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, (totals[i] / max) * plotH] }) },
                  active !== null && active !== i && styles.dimmed,
                ]}
              >
                {[...series].reverse().map((ser, idx) => {
                  const v = d.values[ser.key] ?? 0;
                  if (!v) return null;
                  return <View key={ser.key} style={[styles.segment, { flex: v, backgroundColor: ser.color }, idx === 0 && styles.segmentTop]} />;
                })}
              </Animated.View>
              <Text style={styles.xLabel} numberOfLines={1}>
                {d.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: s.textSecondary,
  },
  plot: {
    position: "relative",
  },
  gridRow: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  yLabel: {
    width: 22,
    textAlign: "right",
    fontSize: 11,
    color: s.textMuted,
    fontVariant: ["tabular-nums"],
  },
  gridLine: {
    flex: 1,
    height: 1,
    backgroundColor: s.borderSubtle,
  },
  bars: {
    position: "absolute",
    left: 30,
    right: 0,
    bottom: 26,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  barSlot: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  barStack: {
    width: "56%",
    maxWidth: 36,
    gap: 3,
    overflow: "hidden",
  },
  segment: {
    borderRadius: 4,
    minHeight: 4,
  },
  segmentTop: {
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  empty: {
    position: "absolute",
    left: 30,
    right: 0,
    bottom: 26,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  emptyText: {
    fontSize: 13,
    color: s.textMuted,
    backgroundColor: s.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dimmed: {
    opacity: 0.45,
  },
  xLabel: {
    position: "absolute",
    bottom: -22,
    fontSize: 11,
    color: s.textMuted,
  },
  tip: {
    marginBottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: s.textPrimary,
  },
  tipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#ffffff",
    fontVariant: ["tabular-nums"],
  },
});
