import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "./ui/button";

// heading and description are keys under shortcuts.groups / shortcuts.items; key cap labels stay in English
interface ShortcutGroup {
  heading: string;
  items: { keys: string[]; description: string }[];
}

function shortcutsForPath(pathname: string): ShortcutGroup[] {
  const globalGroup: ShortcutGroup = {
    heading: "global",
    items: [
      { keys: ["Tab", "Shift + Tab"], description: "moveBetween" },
      { keys: ["Alt + M"], description: "jumpToMain" },
      { keys: ["Alt + H"], description: "goHome" },
      { keys: ["Alt + P"], description: "openProfile" },
      { keys: ["Alt + /"], description: "toggleHelp" },
      { keys: ["Esc"], description: "closeOrCancel" },
    ],
  };

  if (pathname === "/customer") {
    return [
      {
        heading: "order",
        items: [
          { keys: ["Alt + 1", "…", "Alt + 9"], description: "selectOption" },
          { keys: ["Alt + Shift + 1", "…", "9"], description: "removeEntree" },
          { keys: ["Alt + N", "Alt + →"], description: "next" },
          { keys: ["Alt + B", "Alt + ←"], description: "back" },
          { keys: ["Alt + O"], description: "viewOrder" },
          { keys: ["Alt + A"], description: "addAnother" },
          { keys: ["Alt + C"], description: "checkOutReview" },
          { keys: ["←", "→", "Space"], description: "rotatePreview" },
        ],
      },
      globalGroup,
    ];
  }

  if (pathname === "/cashier") {
    return [
      {
        heading: "cashier",
        items: [
          { keys: ["Alt + 1", "…", "Alt + 5"], description: "selectSize" },
          { keys: ["Alt + A"], description: "addToCart" },
          { keys: ["Alt + C"], description: "checkOut" },
          { keys: ["Alt + X"], description: "clearOrder" },
          { keys: ["Esc"], description: "cancelSelection" },
        ],
      },
      globalGroup,
    ];
  }

  if (pathname === "/staff" || pathname === "/manager") {
    return [
      {
        heading: pathname === "/staff" ? "kitchen" : "manager",
        items: [
          { keys: ["Alt + R"], description: "refresh" },
        ],
      },
      globalGroup,
    ];
  }

  if (pathname === "/profile") {
    return [
      {
        heading: "profile",
        items: [
          { keys: ["Alt + E"], description: "startEditing" },
          { keys: ["Esc"], description: "cancelEditing" },
        ],
      },
      globalGroup,
    ];
  }

  return [globalGroup];
}

export function KeyboardShortcutsDialog({
  open,
  onClose,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
}) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const groups = shortcutsForPath(pathname);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-dialog-title"
        aria-describedby="shortcuts-dialog-description"
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border-2 border-border bg-background p-6 text-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="shortcuts-dialog-title" className="text-xl font-semibold">
              {t("shortcuts.title")}
            </h2>
            <p
              id="shortcuts-dialog-description"
              className="mt-1 text-sm text-muted-foreground"
            >
              {t("shortcuts.description")}
            </p>
          </div>
          <Button
            ref={closeButtonRef}
            variant="outline"
            size="icon-sm"
            aria-label={t("shortcuts.close")}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-5 grid gap-5">
          {groups.map((group) => (
            <section key={group.heading} aria-labelledby={`shortcut-group-${group.heading}`}>
              <h3
                id={`shortcut-group-${group.heading}`}
                className="mb-2 text-base font-semibold text-foreground"
              >
                {t(`shortcuts.groups.${group.heading}`)}
              </h3>
              <ul className="divide-y rounded-lg border border-border">
                {group.items.map((item) => (
                  <li
                    key={item.description}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                  >
                    <span>{t(`shortcuts.items.${item.description}`)}</span>
                    <span className="flex flex-wrap items-center gap-1">
                      {item.keys.map((key) =>
                        key === "…" ? (
                          <span key={key} className="px-1 text-muted-foreground">
                            {t("shortcuts.to")}
                          </span>
                        ) : (
                          <kbd
                            key={key}
                            className="rounded border border-input bg-muted px-2 py-0.5 font-mono text-sm font-medium text-foreground"
                          >
                            {key}
                          </kbd>
                        ),
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="default" onClick={onClose}>
            {t("shortcuts.done")}
          </Button>
        </div>
      </div>
    </div>
  );
}
