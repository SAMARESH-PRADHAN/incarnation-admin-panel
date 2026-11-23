import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminLayout, AdminPending } from "@/components/layout/AdminLayout";
import { AuthService } from "@/services/auth";
import { seedDemoData } from "@/data/seed";

// Admin data lives in the browser, so the whole admin area renders on the client only.
export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: ({ location }) => {
    if (!AuthService.isAuthenticated()) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    seedDemoData();
  },
  pendingComponent: AdminPending,
  component: AdminLayout,
});
