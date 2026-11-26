"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { MoreHorizontal } from "lucide-react";

export interface RowMenuAction {
  label: string;
  href?: string;
  onSelect?: () => void;
  danger?: boolean;
  icon?: React.ReactNode;
}

interface RowActionMenuProps {
  label: string;
  actions: RowMenuAction[];
}

export function RowActionMenu({ label, actions }: RowActionMenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const focusgroupRef = useRef<HTMLDivElement>(null);
  const triggerId = useId();
  const menuId = useId();

  useEffect(() => {
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    const group = focusgroupRef.current;
    if (!trigger || !popover || !group) return;

    const closePopover = () => {
      try {
        popover.hidePopover();
      } catch {
        // Ignore if already hidden
      }
    };

    const onToggle = (event: Event) => {
      const te = event as ToggleEvent;
      trigger.setAttribute(
        "aria-expanded",
        te.newState === "open" ? "true" : "false"
      );

      if (
        te.newState === "open" &&
        !CSS.supports("position-area", "block-end")
      ) {
        const trRect = trigger.getBoundingClientRect();
        const popRect = popover.getBoundingClientRect();
        const left = Math.min(
          Math.max(8, trRect.right - popRect.width),
          window.innerWidth - popRect.width - 8
        );
        const top =
          trRect.bottom + popRect.height + 8 > window.innerHeight
            ? Math.max(8, trRect.top - popRect.height - 6)
            : trRect.bottom + 6;
        popover.style.left = `${Math.round(left)}px`;
        popover.style.top = `${Math.round(top)}px`;
      }
    };

    popover.addEventListener("toggle", onToggle);

    // Focusgroup fallback for browsers without native focusgroup
    const hasNativeFocusgroup = "focusGroup" in HTMLElement.prototype;
    let removeKeyHandler: (() => void) | undefined;

    if (!hasNativeFocusgroup) {
      group.setAttribute("role", "menu");
      group.querySelectorAll("button, a").forEach((item) => {
        item.setAttribute("role", "menuitem");
      });

      const onKeyDown = (event: KeyboardEvent) => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          return;
        }
        const items = Array.from(
          group.querySelectorAll<HTMLElement>("button, a")
        );
        if (items.length === 0) return;
        const current = items.indexOf(document.activeElement as HTMLElement);
        const nextIdx =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : current < 0
                ? 0
                : (current +
                    (event.key === "ArrowUp" ? -1 : 1) +
                    items.length) %
                  items.length;
        event.preventDefault();
        items[nextIdx].focus({ preventScroll: true });
      };

      group.addEventListener("keydown", onKeyDown);
      removeKeyHandler = () => group.removeEventListener("keydown", onKeyDown);
    }

    const onTriggerKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        try {
          popover.showPopover({ source: trigger } as ShowPopoverOptions);
        } catch {
          // Ignore
        }
        const first = group.querySelector<HTMLElement>("button, a");
        first?.focus({ preventScroll: true });
      }
    };
    trigger.addEventListener("keydown", onTriggerKeyDown);

    const onClickItem = (event: Event) => {
      const target = event.target as HTMLElement;
      if (target.closest("button, a")) {
        closePopover();
      }
    };
    group.addEventListener("click", onClickItem);

    return () => {
      popover.removeEventListener("toggle", onToggle);
      trigger.removeEventListener("keydown", onTriggerKeyDown);
      group.removeEventListener("click", onClickItem);
      removeKeyHandler?.();
    };
  }, []);

  return (
    <div className="inline-block">
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded="false"
        popoverTarget={menuId}
        popoverTargetAction="toggle"
        className="inline-flex size-8 items-center justify-center rounded-md border border-transparent text-[#5c6066] hover:border-black/10 hover:bg-black/[0.04] hover:text-[#121417]"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </button>

      <div
        ref={popoverRef}
        id={menuId}
        popover="auto"
        className="row-menu-popover"
      >
        <div
          ref={focusgroupRef}
          {...({ focusgroup: "menu nomemory" } as Record<string, string>)}
          aria-labelledby={triggerId}
          className="row-menu-list"
        >
          {actions.map((action, idx) =>
            action.href ? (
              <Link key={idx} href={action.href} className="row-menu-item">
                {action.icon}
                <span>{action.label}</span>
              </Link>
            ) : (
              <button
                key={idx}
                type="button"
                onClick={action.onSelect}
                className={`row-menu-item ${
                  action.danger ? "row-menu-item--danger" : ""
                }`}
              >
                {action.icon}
                <span>{action.label}</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
