import { useStoreSettings } from "@/hooks/use-catalog";

const DEFAULT_SETTINGS = {
  storeName: "Incarnation",
  adminName: "Admin",
  adminEmail: "admin@incarnation.in",
  gstRate: 18,
  lowStockAlert: true,
};

export function useSettings() {
  const { data } = useStoreSettings();
  if (!data) return DEFAULT_SETTINGS;
  return {
    storeName: data.storeName,
    adminName: data.adminName,
    adminEmail: data.adminEmail,
    gstRate: data.gstRate,
    lowStockAlert: data.lowStockAlert > 0,
  };
}
