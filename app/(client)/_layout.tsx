import { Stack } from "expo-router";
import { RequireRoleFamily } from "../features/role-guard";
import { ClientShell } from "../features/client";

export default function ClientLayout() {
  return (
    <RequireRoleFamily family="client">
      <ClientShell>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="dashboard" />
          <Stack.Screen name="shipments" />
          <Stack.Screen name="shipment/[id]" />
          <Stack.Screen name="request" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="support" />
        </Stack>
      </ClientShell>
    </RequireRoleFamily>
  );
}

