import { useEffect } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { LogOut, Settings } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { NAV_GROUPS } from "@/config/navigation";
import { useSettings } from "@/hooks/use-store";
import { useBadges } from "@/hooks/use-operations";
import { useLogout } from "@/hooks/use-auth";
import { initials } from "@/lib/format";
import { toast } from "sonner";
import logoLight from "/incarnation-logo-light.png";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sidebar-primary font-display text-lg text-sidebar-primary-foreground">I</span>
    );
  }
  return (
    <div className="flex flex-col gap-2 px-1">
      <img src={logoLight} alt="Incarnation" width={1200} height={143} className="h-auto w-[180px]" />
      <span className="text-[10px] font-medium uppercase leading-none tracking-[0.22em] text-sidebar-muted">Admin Panel</span>
    </div>
  );
}

export function AppSidebar() {
  const { state, setOpenMobile, isMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const logoutMutation = useLogout();
  const settings = useSettings();
  const { data: badgeCounts } = useBadges();

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  const badges: Record<string, number> = {
    "/admin/order-updates": badgeCounts?.pendingOrders ?? 0,
    "/admin/reviews": badgeCounts?.pendingReviews ?? 0,
  };

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  const logout = async () => {
    await logoutMutation.mutateAsync();
    toast.success("Signed out successfully.");
    void navigate({ to: "/login", search: { redirect: undefined } });
  };

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="px-3 py-4">
        <Link to="/admin/dashboard" aria-label="Incarnation Admin home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          <BrandMark compact={collapsed} />
        </Link>
      </SidebarHeader>
      <SidebarContent className="scrollbar-thin">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.2em] text-sidebar-muted">{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.to)}
                      tooltip={item.title}
                      className="h-9 text-sidebar-foreground/80 data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground data-[active=true]:[&>svg]:text-sidebar-primary"
                    >
                      <Link to={item.to}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {!!badges[item.to] && (
                      <SidebarMenuBadge className="rounded-full bg-sidebar-primary/15 text-[10px] text-sidebar-primary">{badges[item.to]}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Settings" isActive={isActive("/admin/settings")} className="text-sidebar-foreground/80">
              <Link to="/admin/settings">
                <Settings />
                <span>Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Logout" onClick={logout} className="text-sidebar-foreground/80">
              <LogOut />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <div className="mt-1 flex items-center gap-2.5 rounded-lg p-1.5 group-data-[collapsible=icon]:p-0">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground">
                {initials(settings.adminName)}
              </span>
              <span className="flex min-w-0 flex-col leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm font-medium text-sidebar-accent-foreground">{settings.adminName}</span>
                <span className="truncate text-xs text-sidebar-muted">{settings.adminEmail}</span>
              </span>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
