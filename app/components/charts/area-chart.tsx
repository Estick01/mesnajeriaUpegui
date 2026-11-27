import { useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { theme } from "../../lib/theme";
import { niceMax, smoothPath } from "./chart-utils";

const s = theme.brand.semantic;

export interface AreaPoint {
  label: string;
  value: number;
}

interface AreaChartProps {
  data: AreaPoint[];
  height?: number;
  color?: string;
  valueSuffix?: string;
  tooltipTitle?: string;
  /** Shown over the empty plot when every value is 0. */
  emptyCopy?: string;
}

const PAD = { top: 16, right: 12, bottom: 28, left: 36 };

/** Smooth area chart with gridlines and a hover/tap tooltip per point. */
export function AreaChart({ data, height = 220, color = s.brandPrimary, valueSuffix = "", tooltipTitle = "Total", emptyCopy }: AreaChartProps) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const innerW = Math.max(width - PAD.left - PAD.right, 1);
  const innerH = height - PAD.top - PAD.bottom;

  const points = useMemo(
    () =>
      data.map((d, i) => ({
        x: PAD.left + (data.length > 1 ? (i / (data.length - 1)) * innerW : innerW / 2),
        y: PAD.top + innerH - (d.value / max) * innerH,
      })),
    [data, innerW, innerH, max],
  );

  const line = smoothPath(points);
  const area = points.length ? `${line} L ${points[points.length - 1].x} ${PAD.top + innerH} L ${points[0].x} ${PAD.top + innerH} Z` : "";
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));
  const activePoint = active !== null ? points[active] : null;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(Math.floor(innerW / 64), 1)));

  return (
    <View style={{ height }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.22} />
                <Stop offset="1" stopColor={color} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {ticks.map((tick) => {
              const y = PAD.top + innerH - (tick / max) * innerH;
              return <Line key={tick} x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} stroke={s.borderSubtle} strokeWidth={1} />;
            })}
            <Path d={area} fill="url(#areaFill)" />
            <Path d={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
            {activePoint ? (
              <>
                <Line x1={activePoint.x} x2={activePoint.x} y1={PAD.top} y2={PAD.top + innerH} stroke={color} strokeDasharray="4 4" strokeWidth={1} />
                <Circle cx={activePoint.x} cy={activePoint.y} r={6} fill={s.surface} stroke={color} strokeWidth={2.5} />
              </>
            ) : null}
          </Svg>

          {ticks.map((tick) => (
            <Text key={tick} style={[styles.yLabel, { top: PAD.top + innerH - (tick / max) * innerH - 7 }]}>
              {formatCompact(tick)}
            </Text>
          ))}
          {data.map((d, i) =>
            i % labelEvery === 0 || i === data.length - 1 ? (
              <Text key={d.label + i} numberOfLines={1} style={[styles.xLabel, { left: points[i].x - 32, top: PAD.top + innerH + 8 }]}>
                {d.label}
              </Text>
            ) : null,
          )}

          {/* Hit areas: one column per point. */}
          {points.map((p, i) => {
            const half = data.length > 1 ? innerW / (data.length - 1) / 2 : innerW / 2;
            return (
              <Pressable
                key={i}
                accessibilityLabel={`${data[i].label}: ${data[i].value}${valueSuffix}`}
                onHoverIn={() => setActive(i)}
                onHoverOut={() => setActive((cur) => (cur === i ? null : cur))}
                onPress={() => setActive(i)}
                style={[styles.hit, { left: p.x - half, width: half * 2, top: PAD.top, height: innerH }]}
              />
            );
          })}

          {emptyCopy && data.every((d) => d.value === 0) ? (
            <View pointerEvents="none" style={[styles.empty, { top: PAD.top, height: innerH, left: PAD.left, right: PAD.right }]}>
              <Text style={styles.emptyText}>{emptyCopy}</Text>
            </View>
          ) : null}

          {activePoint && active !== null ? (
            <View pointerEvents="none" style={[styles.tooltip, { left: Math.min(Math.max(activePoint.x - 56, 0), width - 112), top: Math.max(activePoint.y - 62, 0) }]}>
              <Text style={styles.tooltipTitle}>
                {tooltipTitle} · {data[active].label}
              </Text>
              <Text style={styles.tooltipValue}>
                {data[active].value}
                {valueSuffix}
              </Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function formatCompact(n: number) {
  return n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n);
}

const styles = StyleSheet.create({
  yLabel: {
    position: "absolute",
    left: 0,
    width: PAD.left - 8,
    textAlign: "right",
    fontSize: 11,
    color: s.textMuted,
    fontVariant: ["tabular-nums"],
  },
  xLabel: {
    position: "absolute",
    width: 64,
    textAlign: "center",
    fontSize: 11,
    color: s.textMuted,
  },
  hit: {
    position: "absolute",
  },
  empty: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 13,
    color: s.textMuted,
    backgroundColor: s.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tooltip: {
    position: "absolute",
    width: 112,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: s.textPrimary,
    ...theme.brand.shadow.soft,
  },
  tooltipTitle: {
    fontSize: 10,
    color: "rgba(255,255,255,0.7)",
  },
  tooltipValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#ffffff",
    fontVariant: ["tabular-nums"],
  },
});
