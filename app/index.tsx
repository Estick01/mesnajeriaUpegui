import { Redirect } from "expo-router";
import { Platform } from "react-native";
import { LoadingState } from "./components/ui";
import { LandingScreen } from "./features/landing";
import { resolveHomeRoute, useAuth } from "./lib/auth";

/** The app has no public landing: it goes straight to sign-in or to the courier's delivery screen. */
function NativeEntry() {
  const { status, user } = useAuth();
  if (status === "loading") return <LoadingState label="Abriendo..." fullScreen />;
  if (status === "anonymous" || !user) return <Redirect href="/(auth)/login" />;
  return <Redirect href={resolveHomeRoute(user.role?.code, Platform.OS)} />;
}

export default function IndexScreen() {
  return Platform.OS === "web" ? <LandingScreen /> : <NativeEntry />;
}
