import { Platform, StyleSheet } from "react-native";
import { palette } from "../landing/tokens";

const web = <T extends object>(value: T) => (Platform.OS === "web" ? (value as object) : {});

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.page },
  photo: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },

  // Brand
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandLogo: { width: 46, height: 46, borderRadius: 12 },
  brandLogoCompact: { width: 40, height: 40, borderRadius: 10 },
  brandName: { color: palette.white, fontSize: 17, fontWeight: "700", letterSpacing: -0.2 },
  brandTag: { color: palette.onDeepSoft, fontSize: 13, marginTop: 2 },

  // Desktop split
  desktop: { flex: 1, flexDirection: "row", backgroundColor: palette.page },
  story: { flex: 1, minWidth: 0, backgroundColor: palette.deep, overflow: "hidden", position: "relative" },
  storyInner: { flex: 1, justifyContent: "space-between", padding: 56, gap: 48 },
  storyCopy: { gap: 20, maxWidth: 620 },
  storyTitle: { color: palette.white, fontSize: 56, lineHeight: 60, fontWeight: "700", letterSpacing: -1.6, ...web({ textWrap: "balance" }) },
  storyTitleAccent: { color: palette.amber },
  storyLead: { color: palette.onDeepSoft, fontSize: 18, lineHeight: 28, maxWidth: 520 },
  points: { flexDirection: "row", borderTopWidth: 1, borderTopColor: palette.deepLine, paddingTop: 28, gap: 28 },
  pointDivider: { width: 1, alignSelf: "stretch", backgroundColor: palette.deepLine },
  point: { flex: 1, gap: 8 },
  pointTitle: { color: palette.white, fontSize: 16, fontWeight: "600" },
  pointCopy: { color: palette.onDeepSoft, fontSize: 14, lineHeight: 21 },
  formSide: { justifyContent: "center", alignItems: "center", paddingHorizontal: 48, paddingVertical: 48 },

  // Compact (phone / tablet)
  compactContent: { backgroundColor: palette.page, paddingBottom: 32 },
  compactHeader: { backgroundColor: palette.deep, overflow: "hidden", position: "relative" },
  compactHeaderInner: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 64, gap: 28 },
  compactTitle: { color: palette.white, fontSize: 30, lineHeight: 35, fontWeight: "700", letterSpacing: -0.7, maxWidth: 420 },
  compactFormWrap: { paddingHorizontal: 16, marginTop: -36, alignItems: "center" },

  // Form card
  formCard: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: palette.surface,
    borderRadius: 16,
    padding: 24,
    gap: 18,
    ...web({ boxShadow: "0 24px 48px -28px rgba(3,36,31,0.35), 0 2px 6px rgba(3,36,31,0.06)" }),
  },
  formCardDesktop: { padding: 40, gap: 20 },
  backLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 4, paddingHorizontal: 6, marginLeft: -6, borderRadius: 8 },
  backLinkHover: { backgroundColor: palette.surfaceMuted },
  backLinkText: { color: palette.textSoft, fontSize: 14, fontWeight: "500" },
  formHeader: { gap: 8 },
  formTitle: { color: palette.text, fontSize: 32, lineHeight: 36, fontWeight: "700", letterSpacing: -0.8 },
  formIntro: { color: palette.textSoft, fontSize: 15, lineHeight: 23 },

  // Fields
  fieldGroup: { gap: 8 },
  fieldLabel: { color: palette.text, fontSize: 14, fontWeight: "600" },
  inputShell: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: palette.surface,
    ...web({ transition: "border-color 160ms ease, box-shadow 160ms ease" }),
  },
  inputShellFocused: { borderColor: palette.green, ...web({ boxShadow: "0 0 0 4px rgba(14,122,58,0.14)" }) },
  inputShellInvalid: { borderColor: "#f04438" },
  inputIcon: { width: 44, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, minHeight: 50, paddingRight: 14, color: palette.text, fontSize: 16, ...web({ outlineStyle: "none" }) },
  inlineAction: { width: 48, minHeight: 50, alignItems: "center", justifyContent: "center", borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  inlineActionHover: { backgroundColor: palette.surfaceMuted },

  // Meta row
  formMetaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", rowGap: 10, columnGap: 16 },
  secureNote: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  secureNoteText: { color: palette.textSoft, fontSize: 13 },
  link: { color: palette.green, fontSize: 14, fontWeight: "600" },
  linkHover: { opacity: 0.75 },

  // Error
  errorBox: { flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: "#fef3f2", borderRadius: 12, borderWidth: 1, borderColor: "#fecdca", padding: 12 },
  errorText: { flex: 1, color: "#b42318", fontSize: 14, lineHeight: 20 },

  // Submit
  submit: { minHeight: 54, borderRadius: 12, backgroundColor: palette.green, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 4 },
  submitHover: { backgroundColor: palette.greenHover },
  submitFocus: web({ outlineStyle: "solid", outlineWidth: 2, outlineColor: palette.green, outlineOffset: 3 }),
  submitDisabled: { backgroundColor: "#a7c9b4" },
  submitPressed: { transform: [{ scale: 0.985 }] },
  submitText: { color: palette.white, fontSize: 16, fontWeight: "600" },

  // Register
  registerRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 6, borderTopWidth: 1, borderTopColor: palette.line, paddingTop: 18 },
  registerText: { color: palette.textSoft, fontSize: 14 },
});
