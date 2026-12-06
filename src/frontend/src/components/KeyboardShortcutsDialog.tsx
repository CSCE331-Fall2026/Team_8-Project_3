import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "./ui/button";

interface ShortcutGroup {
  heading: string;
  items: { keys: string[]; description: string }[];
}

function shortcutsForPath(pathname: string): ShortcutGroup[] {
  const globalGroup: ShortcutGroup = {
    heading: "Global Navigation",
    items: [
      { keys: ["Tab", "Shift + Tab"], description: "Move between interactive controls" },
      { keys: ["Alt + M"], description: "Jump to main content" },
      { keys: ["Alt + H"], description: "Go to your home screen" },
      { keys: ["Alt + P"], description: "Open your profile" },
      { keys: ["Alt + /"], description: "Open or close this keyboard shortcuts help" },
      { keys: ["Esc"], description: "Close dialog or cancel current edit" },
    ],
  };

  if (pathname === "/customer") {
    return [
      {
        heading: "Order Screen",
        items: [
          { keys: ["Alt + 1", "…", "Alt + 9"], description: "Select or add option 1–9 on the current step" },
          { keys: ["Alt + Shift + 1", "…", "9"], description: "Remove one of entree 1–9 (on entrees step)" },
          { keys: ["Alt + N", "Alt + →"], description: "Continue to the next step or add item to order" },
          { keys: ["Alt + B", "Alt + ←"], description: "Go back to the previous step" },
          { keys: ["Alt + O"], description: "View current order summary" },
          { keys: ["Alt + A"], description: "Add another item (from order review)" },
          { keys: ["Alt + C"], description: "Check out order (from order review)" },
          { keys: ["←", "→", "Space"], description: "Rotate or pause the 3D meal preview when focused" },
        ],
      },
      globalGroup,
    ];
  }

  if (pathname === "/cashier") {
    return [
      {
        heading: "Cashier Register",
        items: [
          { keys: ["Alt + 1", "…", "Alt + 5"], description: "Select meal size (Bowl, Plate, Bigger Plate, Single Item, Drink)" },
          { keys: ["Alt + A"], description: "Add or update the selected meal in the cart" },
          { keys: ["Alt + C"], description: "Check out the current order" },
          { keys: ["Alt + X"], description: "Clear the current order" },
          { keys: ["Esc"], description: "Cancel current meal selection or edit" },
        ],
      },
      globalGroup,
    ];
  }

  if (pathname === "/staff" || pathname === "/manager") {
    return [
      {
        heading: pathname === "/staff" ? "Kitchen Inventory" : "Manager Dashboard",
        items: [
          { keys: ["Alt + R"], description: "Refresh current data" },
        ],
      },
      globalGroup,
    ];
  }

  if (pathname === "/profile") {
    return [
      {
        heading: "Profile",
        items: [
          { keys: ["Alt + E"], description: "Start editing account details" },
          { keys: ["Esc"], description: "Cancel editing" },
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
              Keyboard Shortcuts
            </h2>
            <p
              id="shortcuts-dialog-description"
              className="mt-1 text-sm text-muted-foreground"
            >
              Navigate and operate the application without a mouse.
            </p>
          </div>
          <Button
            ref={closeButtonRef}
            variant="outline"
            size="icon-sm"
            aria-label="Close keyboard shortcuts dialog"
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
                {group.heading}
              </h3>
              <ul className="divide-y rounded-lg border border-border">
                {group.items.map((item) => (
                  <li
                    key={item.description}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                  >
                    <span>{item.description}</span>
                    <span className="flex flex-wrap items-center gap-1">
                      {item.keys.map((key) =>
                        key === "…" ? (
                          <span key={key} className="px-1 text-muted-foreground">
                            to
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
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
