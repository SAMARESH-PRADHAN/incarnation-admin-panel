import { Outlet } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/sidebar/AppSidebar";
import { AdminHeader } from "@/components/header/AdminHeader";
import { useIsMutating } from "@tanstack/react-query";

export function AdminLayout() {
  const isMutating = useIsMutating();
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset className="min-w-0 bg-background">
          <AdminHeader />
          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-24 pt-6 md:px-6 lg:px-8 lg:pt-8">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
      {isMutating > 0 && (
  <div className="fixed inset-0 z-50 grid place-items-center bg-background/75 backdrop-blur-sm">
    <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-8 py-6 shadow-lg">
      <div className="relative grid size-16 place-items-center">
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
        <span className="grid size-11 place-items-center rounded-full bg-primary text-[11px] font-black tracking-widest text-primary-foreground">
          INC
        </span>
      </div>
      <p className="text-sm font-semibold text-foreground">Saving changes…</p>
    </div>
  </div>
)}
    </SidebarProvider>
  );
}

export function AdminPending() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <span className="grid size-10 animate-pulse place-items-center rounded-lg bg-primary font-display text-xl text-primary-foreground">I</span>
        <p className="eyebrow">Loading Incarnation Admin</p>
      </div>
    </div>
  );
}
