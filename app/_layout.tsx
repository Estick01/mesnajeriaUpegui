import { Stack } from "expo-router";
// Defines the background location task at load time (Android may start the app only to deliver locations to it).
import "../native/trip-location-task";
import { AppProviders } from "./lib/auth";
import { theme } from "./lib/theme";

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.brand.semantic.brandPrimary },
          headerTintColor: theme.brand.semantic.textInverse,
          headerTitleStyle: { fontWeight: "600" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(admin-tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(operations-tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(client)" options={{ headerShown: false }} />
        <Stack.Screen name="(client-tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="service/new"
          options={{
            title: "Nueva solicitud",
            presentation: "transparentModal",
            headerShown: false,
          }}
        />
        <Stack.Screen name="web-only" options={{ headerShown: false }} />
        <Stack.Screen name="service/[id]" options={{ title: "Detalle del servicio" }} />
      </Stack>
    </AppProviders>
  );
}
