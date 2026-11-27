import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;

type BottomSheetProps = {
  /** Height of the area the sheet lives in (it slides inside it). */
  containerHeight: number;
  /** Visible heights in px, smallest first: e.g. [peek, half, full]. */
  snapPoints: number[];
  initialSnap?: number;
  /** Always-visible top part; dragging it moves the sheet. */
  header: ReactNode;
  children: ReactNode;
  onSnapChange?: (index: number) => void;
  /** Ask the sheet to move from outside (a button); change `key` to repeat the same index. */
  requestedSnap?: { index: number; key: number } | null;
};

/** Apple's momentum projection: where a flick would come to rest (deceleration ≈ scroll). */
function project(velocityPxPerSecond: number, deceleration = 0.998): number {
  return ((velocityPxPerSecond / 1000) * deceleration) / (1 - deceleration);
}

/** Progressive resistance past the edges instead of a hard stop. */
function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * Draggable bottom sheet with snap points, like delivery apps.
 * Tracks the finger 1:1, can be grabbed mid-animation, projects the release momentum to choose the snap point
 * and hands the finger's velocity to a near-critically damped spring. Honors reduced motion.
 */
export function BottomSheet({ containerHeight, snapPoints, initialSnap = 0, header, children, onSnapChange, requestedSnap }: BottomSheetProps) {
  const maxVisible = snapPoints[snapPoints.length - 1];
  // translateY = how far the sheet is pushed down from fully open.
  // Parents usually pass a fresh array each render; key on the values so effects only fire on a real change.
  const snapKey = snapPoints.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const offsets = useMemo(() => snapPoints.map((visible) => maxVisible - visible), [snapKey]);
  const translateY = useRef(new Animated.Value(offsets[initialSnap] ?? offsets[0])).current;
  const current = useRef(offsets[initialSnap] ?? offsets[0]);
  const startValue = useRef(0);
  const [snapIndex, setSnapIndex] = useState(initialSnap);
  const snapIndexRef = useRef(initialSnap);
  const reducedMotion = useRef(false);

  useEffect(() => {
    const id = translateY.addListener(({ value }) => {
      current.current = value;
    });
    AccessibilityInfo.isReduceMotionEnabled?.().then((value) => {
      reducedMotion.current = Boolean(value);
    });
    return () => translateY.removeListener(id);
  }, [translateY]);

  function snapTo(index: number, velocityPxPerMs = 0) {
    const target = offsets[index];
    snapIndexRef.current = index;
    setSnapIndex(index);
    onSnapChange?.(index);
    const animation = reducedMotion.current
      ? Animated.timing(translateY, { toValue: target, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: false })
      : // Drawer/sheet spring: response ≈ 0.3 s, nearly critically damped; carries the finger's velocity.
        Animated.spring(translateY, { toValue: target, velocity: velocityPxPerMs, stiffness: 420, damping: 40, mass: 1, useNativeDriver: false });
    animation.start();
  }

  useEffect(() => {
    if (requestedSnap) snapTo(Math.min(requestedSnap.index, snapPoints.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedSnap?.key]);

  // Keep the sheet on its snap point when the container is resized (rotation, browser bars).
  const firstLayout = useRef(true);
  useEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }
    translateY.setValue(offsets[snapIndexRef.current] ?? offsets[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapKey]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        // Small threshold so taps on header buttons still work.
        onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        // Take the gesture from the handle/buttons once it is clearly a vertical drag; plain taps still reach them.
        onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          // Grab mid-flight: continue from the on-screen value, not the old target.
          translateY.stopAnimation((value) => {
            startValue.current = value;
          });
        },
        onPanResponderMove: (_event, gesture) => {
          const raw = startValue.current + gesture.dy;
          const min = offsets[offsets.length - 1];
          const max = offsets[0];
          const value = raw < min ? min - rubberband(min - raw, containerHeight) : raw > max ? max + rubberband(raw - max, containerHeight) : raw;
          translateY.setValue(value);
        },
        onPanResponderRelease: (_event, gesture) => {
          const velocity = gesture.vy * 1000; // px/s
          const projected = current.current + project(velocity);
          let nearest = 0;
          offsets.forEach((offset, index) => {
            if (Math.abs(offset - projected) < Math.abs(offsets[nearest] - projected)) nearest = index;
          });
          snapTo(nearest, gesture.vy);
        },
        onPanResponderTerminate: () => snapTo(snapIndex),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [offsets, containerHeight, snapIndex],
  );

  const cycle = () => snapTo(snapIndex === snapPoints.length - 1 ? 0 : snapIndex + 1);

  return (
    <Animated.View style={[styles.sheet, { height: maxVisible, transform: [{ translateY }] }]}>
      <View {...responder.panHandlers} style={styles.dragArea}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={snapIndex === snapPoints.length - 1 ? "Bajar el panel" : "Subir el panel"}
          onPress={cycle}
          hitSlop={12}
          style={styles.handleHit}
        >
          <View style={styles.handle} />
        </Pressable>
        {header}
      </View>
      <View style={styles.body}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: s.surface,
    ...theme.brand.shadow.soft,
    shadowOffset: { width: 0, height: -6 },
    ...(Platform.OS === "web" ? ({ touchAction: "none" } as object) : {}),
  },
  dragArea: { paddingBottom: 8 },
  handleHit: { alignItems: "center", paddingTop: 8, paddingBottom: 6 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: s.borderStrong },
  body: { flex: 1, minHeight: 0 },
});
