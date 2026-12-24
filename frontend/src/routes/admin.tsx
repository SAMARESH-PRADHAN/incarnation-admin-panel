import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminLayout, AdminPending } from "@/components/layout/AdminLayout";
import { fetchAuthMe } from "@/hooks/use-auth";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    try {
      await fetchAuthMe();
    } catch {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  pendingComponent: AdminPending,
  component: AdminLayout,
});
