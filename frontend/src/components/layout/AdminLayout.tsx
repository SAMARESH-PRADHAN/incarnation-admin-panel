import { Outlet } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/sidebar/AppSidebar";
import { AdminHeader } from "@/components/header/AdminHeader";

export function AdminLayout() {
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
