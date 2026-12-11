import { StyleSheet } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;

export const styles = StyleSheet.create({
  header: { gap: 2, marginBottom: 14 },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.4, color: s.textPrimary },
  counter: { fontSize: 15, color: s.textSecondary, fontVariant: ["tabular-nums"] },
  loading: { marginTop: 40 },
  stack: { gap: 14 },
  hint: { fontSize: 13, lineHeight: 19, color: s.textMuted },
  error: { fontSize: 14, lineHeight: 20, color: s.danger },
  form: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  formTitle: { fontSize: 20, fontWeight: "700", color: s.textPrimary },
  formCopy: { fontSize: 14, lineHeight: 20, color: s.textSecondary },
  field: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: s.textPrimary },
  input: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 16, color: s.textPrimary },
  inputMissing: { borderColor: s.warning, backgroundColor: s.warningSoft },
  actions: { gap: 10, marginTop: 4 },
});
