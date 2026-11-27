import { Redirect } from "expo-router";
import { AdminRoutesScreen } from "../pages/admin-routes-screen";
import { useAuth } from "../lib/auth";

export default function AdminRoutesRoute() {
  const { user } = useAuth();

  if (user?.role?.code !== "admin_super") {
    return <Redirect href="/(admin-tabs)/services" />;
  }

  return <AdminRoutesScreen />;
}
