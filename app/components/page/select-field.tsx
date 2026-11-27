import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
type HoverState = { pressed: boolean; hovered?: boolean };

export type SelectOption<T extends string | number> = { value: T; label: string; meta?: string };

type SelectFieldProps<T extends string | number> = {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T | null) => void;
  placeholder: string;
  /** Shown instead of the control when there is nothing to choose from. */
  emptyHint?: string;
  required?: boolean;
  disabled?: boolean;
  /** Lets the user clear the choice. */
  clearable?: boolean;
  /** Adds a search box once the list is longer than this. */
  searchAbove?: number;
};

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Dropdown that opens inline (it pushes content down instead of floating), so it is never clipped by a scroll view.
 * Long lists get a search box; matching ignores accents.
 */
export function SelectField<T extends string | number>({ label, value, options, onChange, placeholder, emptyHint, required, disabled, clearable, searchAbove = 8 }: SelectFieldProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((option) => option.value === value) ?? null;
  const searchable = options.length > searchAbove;
  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return q ? options.filter((option) => normalize(`${option.label} ${option.meta ?? ""}`).includes(q)) : options;
  }, [options, query]);
  const empty = options.length === 0;

  const choose = (next: T | null) => {
    onChange(next);
    setOpen(false);
    setQuery("");
  };

  return (
    <View style={styles.group}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {empty && emptyHint ? (
        <View style={[styles.control, styles.controlDisabled]}>
          <Text style={styles.placeholder} numberOfLines={2}>
            {emptyHint}
          </Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
          accessibilityState={{ expanded: open, disabled: disabled || empty }}
          disabled={disabled || empty}
          onPress={() => setOpen((value) => !value)}
          style={(state) => [styles.control, (state as HoverState).hovered && !disabled && styles.controlHover, open && styles.controlOpen, (disabled || empty) && styles.controlDisabled]}
        >
          <View style={styles.valueCopy}>
            <Text style={selected ? styles.value : styles.placeholder} numberOfLines={1}>
              {selected?.label ?? placeholder}
            </Text>
            {selected?.meta ? (
              <Text style={styles.meta} numberOfLines={1}>
                {selected.meta}
              </Text>
            ) : null}
          </View>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={s.textSecondary} />
        </Pressable>
      )}

      {open ? (
        <View style={styles.menu}>
          {searchable ? (
            <View style={styles.search}>
              <Ionicons name="search" size={15} color={s.textMuted} />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder={`Buscar ${label.toLowerCase()}`}
                placeholderTextColor={s.textMuted}
                style={styles.searchInput}
                accessibilityLabel={`Buscar ${label.toLowerCase()}`}
              />
            </View>
          ) : null}
          <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {clearable && value !== null ? (
              <Pressable accessibilityRole="button" onPress={() => choose(null)} style={(state) => [styles.option, (state as HoverState).hovered && styles.optionHover]}>
                <Text style={styles.clearText}>Sin {label.toLowerCase()}</Text>
              </Pressable>
            ) : null}
            {visible.map((option) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={String(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => choose(option.value)}
                  style={(state) => [styles.option, (state as HoverState).hovered && styles.optionHover, active && styles.optionActive]}
                >
                  <View style={styles.valueCopy}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]} numberOfLines={1}>
                      {option.label}
                    </Text>
                    {option.meta ? (
                      <Text style={styles.meta} numberOfLines={1}>
                        {option.meta}
                      </Text>
                    ) : null}
                  </View>
                  {active ? <Ionicons name="checkmark" size={16} color={s.brandPrimary} /> : null}
                </Pressable>
              );
            })}
            {visible.length === 0 ? <Text style={styles.noMatch}>Nada coincide con «{query}».</Text> : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const webTransition = Platform.OS === "web" ? ({ transitionProperty: "background-color, border-color", transitionDuration: "120ms" } as object) : {};
const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};

const styles = StyleSheet.create({
  group: { gap: 6 },
  label: { fontSize: 13, fontWeight: "500", color: s.textSecondary },
  required: { color: s.danger },
  control: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, ...webTransition },
  controlHover: { borderColor: s.textMuted },
  controlOpen: { borderColor: s.brandPrimary },
  controlDisabled: { backgroundColor: s.surfaceMuted, borderColor: s.borderSubtle },
  valueCopy: { flex: 1, minWidth: 0, gap: 1 },
  value: { fontSize: 14, color: s.textPrimary },
  placeholder: { fontSize: 14, color: s.textMuted },
  meta: { fontSize: 12, color: s.textMuted },
  menu: { borderRadius: 10, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface, overflow: "hidden" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, height: 40, borderBottomWidth: 1, borderBottomColor: s.borderSubtle, backgroundColor: s.surfaceMuted },
  searchInput: { flex: 1, height: 38, fontSize: 14, color: s.textPrimary, ...noOutline },
  list: { maxHeight: 260 },
  option: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, ...webTransition },
  optionHover: { backgroundColor: s.surfaceMuted },
  optionActive: { backgroundColor: s.brandPrimarySubtle },
  optionText: { fontSize: 14, color: s.textPrimary },
  optionTextActive: { color: s.brandPrimary, fontWeight: "600" },
  clearText: { fontSize: 14, color: s.textSecondary },
  noMatch: { padding: 12, fontSize: 13, color: s.textMuted },
});
