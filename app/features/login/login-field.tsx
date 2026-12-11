import type { ReactNode } from "react";
import { Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { palette } from "../landing/tokens";
import { styles } from "./styles";

interface LoginFieldProps {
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
  invalid?: boolean;
}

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
  invalid,
}: LoginFieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputShell, focused && styles.inputShellFocused, invalid && !focused && styles.inputShellInvalid]}>
        {icon ? (
          <View style={styles.inputIcon}>
            <Ionicons name={icon} size={19} color={focused ? palette.green : palette.textSoft} />
          </View>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor="#8e8e93"
          style={styles.input}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          autoComplete={autoComplete}
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={label}
        />
        {action}
      </View>
    </View>
  );
}
