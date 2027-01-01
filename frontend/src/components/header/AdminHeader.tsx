import { Fragment } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronRight, LogOut, Settings, User } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SEGMENT_LABEL } from "@/config/navigation";
import { useSettings } from "@/hooks/use-store";
import { useLogout } from "@/hooks/use-auth";
import { initials } from "@/lib/format";

import { ParentCompanyBadge } from "./ParentCompanyBadge";
import { ThemeToggle } from "./ThemeToggle";
import { toast } from "sonner";

const LINKABLE = ["/admin/products", "/admin/exclusive-products", "/admin/orders", "/admin/customers"] as const;

function useCrumbs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const parts = pathname.split("/").filter(Boolean).slice(1); // drop "admin"
  return parts.map((p, i) => {
    const href = `/admin/${parts.slice(0, i + 1).join("/")}`;
    return {
      label: SEGMENT_LABEL[p] ?? decodeURIComponent(p),
      href,
      linkTo: LINKABLE.find((l) => l === href),
      last: i === parts.length - 1,
    };
  });
}

export function AdminHeader() {
  const crumbs = useCrumbs();
  const settings = useSettings();
  const navigate = useNavigate();
  const logoutMutation = useLogout();
  const title = crumbs.at(-1)?.label ?? "Dashboard";

  const logout = async () => {
    await logoutMutation.mutateAsync();
    toast.success("Signed out successfully.");
    void navigate({ to: "/login", search: { redirect: undefined } });
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md md:px-6">
      <SidebarTrigger className="-ml-1" aria-label="Toggle navigation menu" />
      <Separator orientation="vertical" className="h-5" />
      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
          <Link to="/admin/dashboard" className="hover:text-foreground">Admin</Link>
          {crumbs.map((c) => (
            <Fragment key={c.href}>
              <ChevronRight className="size-3" aria-hidden />
              {c.last || !c.linkTo ? (
                <span aria-current={c.last ? "page" : undefined} className={c.last ? "truncate text-foreground" : "truncate"}>{c.label}</span>
              ) : (
                <Link to={c.linkTo} className="truncate hover:text-foreground">{c.label}</Link>
              )}
            </Fragment>
          ))}
        </nav>
        <p className="truncate text-sm font-semibold leading-tight sm:mt-0.5">{title}</p>
      </div>
      <ParentCompanyBadge />
      <div className="flex flex-1 items-center justify-end gap-1.5 md:gap-2">
        {/* <div className="w-9 md:w-64">
          <GlobalSearch />
        </div> */}
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/60" aria-label="Admin profile menu">
            <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials(settings.adminName)}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <p className="text-sm font-medium">{settings.adminName}</p>
              <p className="text-xs text-muted-foreground">{settings.adminEmail}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/admin/settings"><User /> Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/admin/settings"><Settings /> Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={logout}>
              <LogOut /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
