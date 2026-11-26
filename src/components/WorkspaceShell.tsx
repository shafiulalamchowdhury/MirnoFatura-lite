"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import {
  Building2,
  Check,
  ChevronsUpDown,
  FileText,
  HardDrive,
  Home,
  Layers,
  Menu,
  Plus,
  Users,
  X,
} from "lucide-react";
import type { ProfileRow } from "@/lib/db/schema";

interface WorkspaceShellProps {
  profiles: ProfileRow[];
  activeProfileId: string;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/profiles", label: "Profiles", icon: Building2 },
  { href: "/settings", label: "Backups", icon: HardDrive },
] as const;

function SidebarNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Primary" className="space-y-0.5">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const isCurrent =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="sidebar-nav-link"
            aria-current={isCurrent ? "page" : undefined}
            onClick={onNavigate}
          >
            <Icon className="size-4 shrink-0 stroke-[1.75]" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function WorkspaceShell({
  profiles,
  activeProfileId,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const switcherTriggerRef = useRef<HTMLButtonElement>(null);
  const switcherPopoverRef = useRef<HTMLDivElement>(null);
  const switcherId = useId();

  const isStudioRoute =
    pathname === "/invoices/new" || /^\/invoices\/[^/]+\/edit$/.test(pathname);

  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      import("@oddbird/popover-polyfill").catch(() => {});
    }
  }, []);

  useEffect(() => {
    const popoverEl = switcherPopoverRef.current;
    const triggerEl = switcherTriggerRef.current;
    if (!popoverEl || !triggerEl) return;

    const onToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      triggerEl.setAttribute(
        "aria-expanded",
        toggleEvent.newState === "open" ? "true" : "false"
      );

      if (
        toggleEvent.newState === "open" &&
        !CSS.supports("position-area", "block-end")
      ) {
        const rect = triggerEl.getBoundingClientRect();
        popoverEl.style.top = `${Math.round(rect.bottom + 6)}px`;
        popoverEl.style.left = `${Math.max(8, Math.round(rect.left))}px`;
      }
    };

    popoverEl.addEventListener("toggle", onToggle);
    return () => popoverEl.removeEventListener("toggle", onToggle);
  }, []);

  const activeProfile =
    activeProfileId !== "all"
      ? profiles.find((p) => p.id === activeProfileId) ?? null
      : null;

  const selectWorkspaceProfile = (nextId: string) => {
    document.cookie = `mirnofatura_profile=${encodeURIComponent(nextId)}; path=/; max-age=31536000; SameSite=Lax`;
    try {
      switcherPopoverRef.current?.hidePopover();
    } catch {
      // Ignore if already closed
    }
    router.refresh();
  };

  const openMobileDrawer = () => {
    const dialog = drawerRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeMobileDrawer = () => {
    const dialog = drawerRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  };

  if (isStudioRoute) {
    return <div className="min-h-dvh bg-[#f7f6f2]">{children}</div>;
  }

  const newInvoiceHref = activeProfile
    ? `/invoices/new?profileId=${activeProfile.id}`
    : "/invoices/new";

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      {/* Desktop Persistent Sidebar */}
      <aside className="app-sidebar hidden border-r border-black/[0.08] bg-[#f0eee9] lg:flex lg:flex-col lg:justify-between lg:px-3.5 lg:py-4">
        <div className="space-y-4">
          {/* Brand Wordmark */}
          <div className="flex items-center justify-between px-1.5">
            <Link
              href="/"
              className="flex items-baseline gap-1.5 text-[#121417] no-underline"
            >
              <span className="text-[15px] font-bold tracking-[-0.02em]">
                MirnoFatura
              </span>
              <span className="rounded bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#5c6066]">
                LITE
              </span>
            </Link>
          </div>

          {/* Active Business Profile Switcher */}
          {profiles.length > 0 && (
            <div>
              <button
                ref={switcherTriggerRef}
                type="button"
                popoverTarget={switcherId}
                aria-expanded="false"
                aria-controls={switcherId}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-black/[0.09] bg-white px-2.5 py-2 text-left text-xs transition hover:border-black/20"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {activeProfile?.logo_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/assets/${activeProfile.logo_path}`}
                      alt=""
                      className="size-5 shrink-0 rounded object-contain"
                    />
                  ) : (
                    <span className="flex size-5 shrink-0 items-center justify-center rounded bg-[#14171a] text-[10px] font-bold text-white">
                      {activeProfile ? (
                        activeProfile.name_en.slice(0, 1).toUpperCase()
                      ) : (
                        <Layers className="size-3" aria-hidden="true" />
                      )}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-[#121417]">
                      {activeProfile ? activeProfile.name_en : "All Profiles"}
                    </span>
                    <span className="block truncate text-[10px] text-[#64686e]">
                      {activeProfile
                        ? `${activeProfile.currency} • ${activeProfile.invoice_prefix}`
                        : `${profiles.length} ${profiles.length === 1 ? "business" : "businesses"}`}
                    </span>
                  </span>
                </span>
                <ChevronsUpDown
                  className="size-3.5 shrink-0 text-[#64686e]"
                  aria-hidden="true"
                />
              </button>

              <div
                id={switcherId}
                ref={switcherPopoverRef}
                popover="auto"
                className="profile-switcher-popover"
              >
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#878b92]">
                  Workspace Profile
                </div>
                <button
                  type="button"
                  onClick={() => selectWorkspaceProfile("all")}
                  className="row-menu-item justify-between"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Layers className="size-3.5 text-[#5c6066]" aria-hidden="true" />
                    <span className="truncate">All Profiles</span>
                  </span>
                  {activeProfileId === "all" && (
                    <Check className="size-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
                <hr className="my-1 border-black/[0.07]" />
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectWorkspaceProfile(p.id)}
                    className="row-menu-item justify-between"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex size-4 shrink-0 items-center justify-center rounded bg-black/[0.08] text-[9px] font-bold text-[#121417]">
                        {p.name_en.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate">{p.name_en}</span>
                    </span>
                    {activeProfileId === p.id && (
                      <Check className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary Action */}
          <Link
            href={newInvoiceHref}
            className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#14171a] px-3 py-2 text-[13px] font-semibold text-white no-underline transition hover:bg-[#262b30]"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>New Invoice</span>
          </Link>

          <div className="border-t border-black/[0.07] pt-3">
            <SidebarNavLinks pathname={pathname} />
          </div>
        </div>

        <div className="px-2 pt-4 text-[11px] text-[#878b92]">
          Stored privately on this PC
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-col">
        {/* Mobile Top Bar (< lg) */}
        <header className="mobile-topbar sticky top-0 z-30 flex items-center justify-between border-b border-black/[0.08] bg-[#f7f6f2]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={openMobileDrawer}
              aria-label="Open navigation menu"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-black/10 bg-white text-[#121417]"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>
            <Link
              href="/"
              className="flex items-baseline gap-1.5 text-[#121417] no-underline"
            >
              <span className="text-sm font-bold tracking-[-0.02em]">
                MirnoFatura
              </span>
              <span className="rounded bg-black/[0.06] px-1 py-0.5 text-[9px] font-semibold text-[#5c6066]">
                LITE
              </span>
            </Link>
          </div>
          <Link
            href={newInvoiceHref}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#14171a] px-3 py-1.5 text-xs font-semibold text-white no-underline"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>New</span>
          </Link>
        </header>

        {/* Mobile Native <dialog> Navigation Drawer */}
        <dialog
          ref={drawerRef}
          className="nav-drawer"
          aria-label="Navigation menu"
          onClick={(e) => {
            if (e.target === drawerRef.current) closeMobileDrawer();
          }}
        >
          <div className="flex h-full w-72 max-w-[82dvw] flex-col justify-between border-r border-black/10 bg-[#f0eee9] p-4 shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold tracking-[-0.02em] text-[#121417]">
                  MirnoFatura{" "}
                  <span className="font-normal text-[#5c6066]">(Lite)</span>
                </span>
                <button
                  type="button"
                  autoFocus
                  onClick={closeMobileDrawer}
                  aria-label="Close navigation menu"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-[#5c6066] hover:bg-black/5"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
              {profiles.length > 0 && (
                <div className="space-y-1">
                  <label
                    htmlFor="mobile-profile-switch"
                    className="block text-[10px] font-semibold uppercase tracking-wider text-[#878b92]"
                  >
                    Active Profile
                  </label>
                  <select
                    id="mobile-profile-switch"
                    value={activeProfileId}
                    onChange={(e) => {
                      selectWorkspaceProfile(e.target.value);
                      closeMobileDrawer();
                    }}
                    className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs font-medium text-[#121417]"
                  >
                    <option value="all">All Profiles</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <SidebarNavLinks
                pathname={pathname}
                onNavigate={closeMobileDrawer}
              />
            </div>
            <p className="text-[11px] text-[#878b92]">
              Stored privately on this PC
            </p>
          </div>
        </dialog>

        <main className="workspace-content mx-auto w-full max-w-5xl flex-1 px-5 py-7 sm:px-8 sm:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
