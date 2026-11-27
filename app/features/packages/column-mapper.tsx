import { Pressable, Text, View } from "react-native";
import { PACKAGE_FIELD_LABELS, REQUIRED_PACKAGE_FIELDS, type ColumnMapping, type PackageField } from "../../../shared/packages.types";
import { styles } from "./styles";

type ColumnMapperProps = {
  headers: string[];
  mapping: ColumnMapping;
  onChange: (mapping: ColumnMapping) => void;
};

type HoverState = { pressed: boolean; hovered?: boolean };

const FIELDS = Object.keys(PACKAGE_FIELD_LABELS) as PackageField[];

export function missingRequiredFields(mapping: ColumnMapping): PackageField[] {
  return REQUIRED_PACKAGE_FIELDS.filter((field) => !mapping[field]);
}

export function ColumnMapper({ headers, mapping, onChange }: ColumnMapperProps) {
  function select(field: PackageField, header: string) {
    const next = Object.fromEntries(Object.entries(mapping).filter(([, value]) => value !== header)) as ColumnMapping;
    onChange({ ...next, [field]: mapping[field] === header ? undefined : header });
  }

  return (
    <View style={styles.mappingGrid}>
      {FIELDS.map((field) => {
        const required = REQUIRED_PACKAGE_FIELDS.includes(field);
        return (
          <View key={field} style={styles.mappingRow}>
            <Text style={styles.mappingField}>
              {PACKAGE_FIELD_LABELS[field]}
              {required ? <Text style={styles.required}> *</Text> : null}
            </Text>
            <View style={styles.chips}>
              {headers.map((header) => {
                const active = mapping[field] === header;
                return (
                  <Pressable
                    key={header}
                    style={(state) => [styles.chip, (state as HoverState).hovered && !active && styles.chipHover, active && styles.chipActive]}
                    onPress={() => select(field, header)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${PACKAGE_FIELD_LABELS[field]}: columna ${header}`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{header}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}
