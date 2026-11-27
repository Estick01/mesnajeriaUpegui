import type { ReactNode } from "react";
import { Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../lib/theme";
import { styles } from "./styles";

export function LoginField({
  label,
  value,
  placeholder,
  focused,
  onFocus,
  onBlur,
  onChangeText,
  secureTextEntry,
  keyboardType,
  autoComplete,
  autoCapitalize = "none",
  action,
  onSubmitEditing,
  icon,
  scale = 1,
}: {
  label: string;
  value: string;
  placeholder: string;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address";
  autoComplete?: "email" | "password";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  action?: ReactNode;
  onSubmitEditing?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  scale?: number;
}) {
  const compact = scale < 0.98;

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, compact && { fontSize: 15 * scale }]}>{label}</Text>
      <View style={[styles.inputShell, compact && { minHeight: 54 * scale, borderRadius: 10 * scale }, focused && styles.inputShellFocused]}>
        {icon ? (
          <View style={[styles.inputIcon, compact && { width: 48 * scale, minHeight: 54 * scale }]}>
            <Ionicons name={icon} size={20 * scale} color={focused ? theme.brand.semantic.brandPrimary : theme.brand.semantic.textMuted} />
          </View>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor={theme.brand.component.input.placeholder}
          style={[styles.input, compact && { minHeight: 54 * scale, fontSize: 15 * scale }]}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          autoComplete={autoComplete}
          onSubmitEditing={onSubmitEditing}
        />
        {action}
      </View>
    </View>
  );
}
