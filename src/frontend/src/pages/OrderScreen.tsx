import {
    lazy,
    Suspense,
    useState,
    useEffect,
    useMemo,
    useRef,
    type FormEvent,
    type ReactNode,
} from "react";
import { AlertCircle, Check, ChevronLeft, Minus, Plus } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/toast";
import { useTranslation } from "react-i18next";
import type { PreviewMeal } from "../components/MealPreview";
import { apiFetch } from "../lib/api";
import { itemColor } from "../lib/foodColors";
import { useMenuText } from "../lib/useMenuText";
import i18n from "../lib/i18n";
import { isEditableTarget } from "../lib/shortcuts";
import type { DevRole } from "../lib/firebase";

const MealPreview = lazy(() => import("../components/MealPreview"));

// Meal sizes are also the keys for prices and combo ids, so they stay in English; useMenuText translates them for display
const SIZES = ["Bowl", "Plate", "Bigger Plate", "Single Item", "Drink"];

// Fallback prices, used only until /combos loads (server prices win)
const PRICES: Record<string, number> = {
    Bowl: 8.99,
    Plate: 10.99,
    "Bigger Plate": 12.99,
    "Single Item": 4.99,
    Drink: 2.5,
};

const COMBO_IDS: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
    "Single Item": 4,
    Drink: 5,
};

const canUsePoints = (name: string) => COMBO_IDS[name] != null;

const CAPACITY: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
};

// Pull a readable message out of a failed response (plain text or JSON)
const errorMessage = async (res: Response, fallback: string) => {
    const text = await res.text().catch(() => "");
    try {
        const body = JSON.parse(text);
        const message = body?.message ?? body?.error ?? body?.detail;
        if (typeof message === "string" && message) return message;
    } catch {
        // not JSON, use the text as-is
    }
    return text || fallback;
};

type Step = "size" | "side" | "entrees" | "items" | "review";

const stepsFor = (mode: string | null): Step[] =>
    mode && !CAPACITY[mode]
        ? ["size", "items", "review"]
        : ["size", "side", "entrees", "review"];

type MenuItem = {
    menuItemId: number;
    menuItemName: string;
    premiumCharge: number;
    isActive: boolean;
    menuItemType: string;
};

type CartItem = {
    id: string; // unique per line
    name: string;
    quantity: number;
    items: string[];
    paidWithRewards: boolean;
};

type RewardsAccount = {
    userId: number;
    firstName: string;
    lastName: string;
    rewardsPoints: number | null;
};

// Touch-friendly sizes for kiosk and register use
const actionClass = "h-12 px-5 text-base";
const controlClass = "min-h-10 px-3 text-sm";

const inputClass =
    "h-12 min-w-0 flex-1 rounded-lg border border-input bg-background px-4 text-base text-foreground placeholder:text-muted-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const premiumPoints = (item: MenuItem) => Math.round(item.premiumCharge * 10);

// "Orange Chicken, Orange Chicken, Broccoli" -> "2× Orange Chicken, Broccoli"
const summarize = (names: string[], itemName: (name: string) => string) => {
    const counts = new Map<string, number>();
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
    return [...counts]
        .map(([name, count]) => (count > 1 ? `${count}× ${itemName(name)}` : itemName(name)))
        .join(", ");
};

function Chip({
    item,
    selected,
    disabled,
    shortcutNumber,
    onClick,
}: {
    item: MenuItem;
    selected: boolean;
    disabled?: boolean;
    shortcutNumber?: number;
    onClick: () => void;
}) {
    const { t } = useTranslation();
    const { price, points, itemName } = useMenuText();
    return (
        <button
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={onClick}
            className={`flex min-h-14 w-full touch-manipulation items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-base transition-colors active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selected
                    ? "border-primary bg-primary font-semibold text-primary-foreground"
                    : "border-input bg-muted/50 text-foreground hover:bg-muted"
            }`}
        >
            <span
                aria-hidden="true"
                className="size-3.5 shrink-0 rounded-full ring-2 ring-foreground/25"
                style={{ backgroundColor: itemColor(item.menuItemName, item.menuItemType) }}
            />
            <span className="min-w-0 flex-1 leading-snug">
                {itemName(item.menuItemName)}
                {item.premiumCharge > 0 && (
                    <span
                        className={`block text-sm font-normal ${selected ? "text-primary-foreground" : "text-muted-foreground"}`}
                    >
                        {t("order.premiumLine", { price: price(item.premiumCharge), points: points(premiumPoints(item)) })}
                    </span>
                )}
            </span>
            {shortcutNumber !== undefined && (
                <kbd
                    aria-hidden="true"
                    className={`hidden shrink-0 rounded border px-1.5 py-0.5 font-mono text-sm sm:inline-block ${
                        selected
                            ? "border-primary-foreground/60 bg-black/20 text-primary-foreground"
                            : "border-border bg-background text-muted-foreground"
                    }`}
                >
                    Alt+{shortcutNumber}
                </kbd>
            )}
            {selected && <Check className="size-5 shrink-0" aria-hidden="true" />}
        </button>
    );
}

function CountChip({
    item,
    count,
    canAdd,
    shortcutNumber,
    onAdd,
    onRemove,
}: {
    item: MenuItem;
    count: number;
    canAdd: boolean;
    shortcutNumber?: number;
    onAdd: () => void;
    onRemove: () => void;
}) {
    const { t } = useTranslation();
    const { price, points, itemName } = useMenuText();
    const selected = count > 0;
    return (
        <div
            className={`flex min-h-14 w-full items-center rounded-xl border-2 transition-colors ${
                selected
                    ? "border-primary bg-primary font-semibold text-primary-foreground"
                    : "border-input bg-muted/50 text-foreground hover:bg-muted"
            } ${!selected && !canAdd ? "opacity-45" : ""}`}
        >
            <button
                type="button"
                disabled={!canAdd}
                onClick={onAdd}
                aria-label={
                    selected
                        ? t("order.addAnother", { name: itemName(item.menuItemName), count })
                        : t("order.add", { name: itemName(item.menuItemName) })
                }
                className="flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-xl px-4 py-3 text-left text-base active:scale-[0.98] disabled:pointer-events-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
                <span
                    aria-hidden="true"
                    className="size-3.5 shrink-0 rounded-full ring-2 ring-foreground/25"
                    style={{ backgroundColor: itemColor(item.menuItemName, item.menuItemType) }}
                />
                <span className="min-w-0 flex-1 leading-snug">
                    {itemName(item.menuItemName)}
                    {item.premiumCharge > 0 && (
                        <span
                            className={`block text-sm font-normal ${selected ? "text-primary-foreground" : "text-muted-foreground"}`}
                        >
                            {t("order.premiumLine", { price: price(item.premiumCharge), points: points(premiumPoints(item)) })}
                        </span>
                    )}
                </span>
                {shortcutNumber !== undefined && !selected && (
                    <kbd
                        aria-hidden="true"
                        className="hidden shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-sm text-muted-foreground sm:inline-block"
                    >
                        Alt+{shortcutNumber}
                    </kbd>
                )}
                {selected && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-sm font-semibold">
                        <Check className="size-4" aria-hidden="true" />
                        ×{count}
                    </span>
                )}
            </button>
            {selected && (
                <button
                    type="button"
                    onClick={onRemove}
                    aria-label={t("order.removeOne", { name: itemName(item.menuItemName) })}
                    className="mr-2 flex size-10 shrink-0 touch-manipulation items-center justify-center rounded-lg border border-primary-foreground/70 bg-black/20 text-primary-foreground hover:bg-black/35 active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                    <Minus className="size-5" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

function ChipGroup({
    groupKey,
    label,
    children,
}: {
    groupKey?: string;
    label?: string;
    children: ReactNode;
}) {
    const headingId = groupKey ? `chip-group-${groupKey}` : undefined;

    if (label) {
        return (
            <section aria-labelledby={headingId} className="flex flex-col gap-2.5">
                <h2 id={headingId} className="text-base font-semibold text-foreground">
                    {label}
                </h2>
                <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">{children}</div>
            </section>
        );
    }

    return (
        <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">{children}</div>
        </div>
    );
}

function OrderScreen({ role }: { role: DevRole }) {
    const { t } = useTranslation();
    const { price, points, itemName, sizeName, sizeDetail } = useMenuText();
    const [cart, setCart] = useState<CartItem[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draftId, setDraftId] = useState(() => crypto.randomUUID());
    const [step, setStep] = useState<Step>("size");
    // Where Back on the review step returns to when the order was opened mid-build
    const [returnStep, setReturnStep] = useState<Step | null>(null);
    const [comboPrices, setComboPrices] = useState<Record<number, number>>({});
    const [account, setAccount] = useState<RewardsAccount | null>(null);
    const [accountLoading, setAccountLoading] = useState(role === "customer");
    const [accountError, setAccountError] = useState<string | null>(null);
    const [lookupQuery, setLookupQuery] = useState("");
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [lookingUp, setLookingUp] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selected, setSelected] = useState<string[]>([]);
    const [menu, setMenu] = useState<MenuItem[]>([]);
    const [mode, setMode] = useState<string | null>(null);
    const [announcement, setAnnouncement] = useState("");
    const stepHeadingRef = useRef<HTMLHeadingElement>(null);
    const hasMountedRef = useRef(false);

    const activeMenu = menu.filter((m) => m.isActive !== false);
    const entrees = activeMenu.filter((m) => m.menuItemType === "ENTREE");
    const sides = activeMenu.filter((m) => m.menuItemType === "SIDE");
    const appetizers = activeMenu.filter((m) => m.menuItemType === "APPETIZER");
    const drinks = activeMenu.filter((m) => m.menuItemType === "DRINK");
    const findItem = (name: string) => menu.find((m) => m.menuItemName === name);

    // Server price for a combo; falls back to the hardcoded price until /combos loads.
    const comboPrice = (comboId: number, fallback: number) => {
        const price = comboPrices[comboId];
        return price != null && price > 0 ? price : fallback;
    };

    // Base price before premiums. Drinks are priced per drink (each is its own
    // combo 5 line on the server).
    const basePrice = (sizeName: string, itemNames: string[]) => {
        if (sizeName === "Drink") {
            return (
                itemNames.length *
                comboPrice(COMBO_IDS.Drink, PRICES.Drink)
            );
        }
        return comboPrice(COMBO_IDS[sizeName], PRICES[sizeName]);
    };

    // Price shown on the size picker
    const sizePrice = (label: string) =>
        comboPrice(COMBO_IDS[label], PRICES[label]);

    const premiumTotal = (itemNames: string[]) =>
        itemNames.reduce((sum, name) => sum + (findItem(name)?.premiumCharge ?? 0), 0);

    // Price of one unit of a cart line, premiums included
    const unitPrice = (line: CartItem) =>
        basePrice(line.name, line.items) + premiumTotal(line.items);

    const selectedSideCount = sides.filter((s) => selected.includes(s.menuItemName)).length;
    const entreeNames = new Set(entrees.map((e) => e.menuItemName));
    const selectedEntreeCount = selected.filter((n) => entreeNames.has(n)).length;
    const countOf = (name: string) => selected.filter((n) => n === name).length;
    const entreeLimit = mode === null ? 0 : (CAPACITY[mode] ?? 0);

    useEffect(() => {
        apiFetch("/menu", {}, { auth: false })
            .then((response) => {
                if (!response.ok)
                    throw new Error(`HTTP error: ${response.status}`);
                return response.json();
            })
            .then((data: MenuItem[]) => setMenu(data))
            .catch((error) => console.error("Failed to fetch menu:", error));
    }, []);

    useEffect(() => {
        apiFetch("/combos", {}, { auth: false })
            .then((response) => {
                if (!response.ok)
                    throw new Error(`HTTP error: ${response.status}`);
                return response.json();
            })
            .then((data: { comboId: number; comboPrice: number }[]) => {
                const prices: Record<number, number> = {};
                for (const combo of data) {
                    if (combo.comboPrice != null) prices[combo.comboId] = Number(combo.comboPrice);
                }
                setComboPrices(prices);
            })
            .catch((error) => console.error("Failed to fetch combos:", error));
    }, []);

    useEffect(() => {
        if (role !== "customer") return;
        let isCurrent = true;
        apiFetch("/users/me", {}, { role })
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                return response.json();
            })
            .then((me: RewardsAccount) => {
                if (
                    !me ||
                    (me.rewardsPoints !== null && !Number.isFinite(me.rewardsPoints))
                ) {
                    throw new Error("Rewards balance response was invalid");
                }
                if (isCurrent) {
                    setAccount({ ...me, rewardsPoints: me.rewardsPoints ?? 0 });
                }
            })
            .catch((error) => {
                console.error("Failed to fetch rewards:", error);
                if (isCurrent) {
                    setAccount(null);
                    setAccountError(
                        // i18n.t instead of t, so changing language does not refetch the balance
                        error instanceof Error ? error.message : i18n.t("order.toast.rewardsLoadFailed"),
                    );
                }
            })
            .finally(() => {
                if (isCurrent) setAccountLoading(false);
            });
        return () => {
            isCurrent = false;
        };
    }, [role]);

    // Move focus to the step heading whenever the step changes so keyboard/SR users stay oriented
    useEffect(() => {
        if (!hasMountedRef.current) {
            hasMountedRef.current = true;
            return;
        }
        stepHeadingRef.current?.focus();
    }, [step]);

    const previewMeals = useMemo<PreviewMeal[]>(() => {
        const typeOf = (name: string) =>
            menu.find((m) => m.menuItemName === name)?.menuItemType ?? "ENTREE";
        if (step === "review") {
            return cart.map((line) => ({
                key: line.id,
                size: line.name,
                items: line.items.map((name) => ({ name, type: typeOf(name) })),
                pourDrinks: false,
            }));
        }
        if (mode === null) return [];
        return [
            {
                key: editingId ?? draftId,
                size: mode,
                items: selected.map((name) => ({ name, type: typeOf(name) })),
                pourDrinks: step === "items" && mode === "Drink",
            },
        ];
    }, [step, cart, mode, selected, editingId, draftId, menu]);

    const resetDraft = () => {
        setMode(null);
        setSelected([]);
        setEditingId(null);
        setReturnStep(null);
    };

    const handleClear = () => {
        if (cart.length > 0 && !window.confirm(t("order.confirm.clearAll"))) return;
        setCart([]);
        resetDraft();
        setStep("size");
        setAnnouncement(t("order.announce.cleared"));
    };

    const chooseSize = (label: string) => {
        if (label !== mode) setSelected([]);
        setMode(label);
        setAnnouncement(t("order.announce.sizeSelected", { size: sizeName(label) }));
    };

    const toggleSide = (name: string) =>
        setSelected((prev) => {
            if (prev.includes(name)) return prev.filter((n) => n !== name);
            const sideNames = sides.map((s) => s.menuItemName);
            return [...prev.filter((n) => !sideNames.includes(n)), name];
        });

    const addEntree = (name: string) =>
        setSelected((prev) => {
            const count = prev.filter((n) => entreeNames.has(n)).length;
            return count >= entreeLimit ? prev : [...prev, name];
        });

    const removeEntree = (name: string) =>
        setSelected((prev) => {
            const index = prev.lastIndexOf(name);
            return index === -1 ? prev : prev.filter((_, i) => i !== index);
        });

    const toggleSingle = (name: string) =>
        setSelected((prev) => (prev.includes(name) ? [] : [name]));

    const toggleMulti = (name: string) =>
        setSelected((prev) =>
            prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
        );

    const removeFromCart = (id: string) => {
        const line = cart.find((item) => item.id === id);
        if (!line) return;
        if (!window.confirm(t("order.confirm.removeLine", { name: sizeName(line.name) }))) return;
        setCart((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) resetDraft();
        setAnnouncement(t("order.announce.removedLine", { name: sizeName(line.name) }));
    };

    const linePoints = (line: CartItem, quantity = line.quantity) => {
        const basePerCombo = Math.round(sizePrice(line.name) * 10);
        const base = basePerCombo * (line.name === "Drink" ? line.items.length : 1);
        const premium = line.items.reduce(
            (sum, name) => {
                const item = findItem(name);
                return sum + (item ? premiumPoints(item) : 0);
            },
            0,
        );
        return (base + premium) * quantity;
    };

    const pointsBalance = account?.rewardsPoints ?? 0;
    const pointsNeeded = cart.reduce(
        (sum, line) => (line.paidWithRewards ? sum + linePoints(line) : sum),
        0,
    );
    const cashTotal = cart.reduce(
        (sum, line) =>
            line.paidWithRewards ? sum : sum + unitPrice(line) * line.quantity,
        0,
    );
    const premiumCashTotal = cart.reduce(
        (sum, line) =>
            line.paidWithRewards
                ? sum
                : sum + premiumTotal(line.items) * line.quantity,
        0,
    );
    const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);

    const setQuantity = (id: string, change: number) => {
        const line = cart.find((item) => item.id === id);
        if (!line) return;
        if (line.quantity + change <= 0) {
            removeFromCart(id);
            return;
        }
        if (
            change > 0 &&
            line.paidWithRewards &&
            account &&
            pointsNeeded + linePoints(line, change) > pointsBalance
        ) {
            toast.add({ title: t("order.toast.notEnoughPoints"), type: "error" });
            return;
        }
        setCart((prev) =>
            prev.map((item) =>
                item.id === id
                    ? { ...item, quantity: item.quantity + change }
                    : item,
            ),
        );
    };

    const toggleRewards = (id: string) => {
        const line = cart.find((item) => item.id === id);
        if (!line || !canUsePoints(line.name)) return;
        if (!line.paidWithRewards) {
            if (!account) {
                toast.add({
                    title:
                        role === "cashier"
                            ? t("order.toast.lookUpCustomerFirst")
                            : t("order.toast.balanceNotReady"),
                    type: "error",
                });
                return;
            }
            if (account && pointsNeeded + linePoints(line) > pointsBalance) {
                toast.add({ title: t("order.toast.notEnoughPoints"), type: "error" });
                return;
            }
        }
        setCart((prev) =>
            prev.map((item) =>
                item.id === id
                    ? { ...item, paidWithRewards: !item.paidWithRewards }
                    : item,
            ),
        );
    };

    const handleLookup = async (event: FormEvent) => {
        event.preventDefault();
        const query = lookupQuery.trim();
        if (!query) return;
        setLookingUp(true);
        setLookupError(null);
        try {
            const res = await apiFetch(
                `/users/lookup?q=${encodeURIComponent(query)}`,
                {},
                { role },
            );
            if (!res.ok) {
                throw new Error((await res.text()) || t("order.toast.customerNotFound"));
            }
            const found: RewardsAccount = await res.json();
            setAccount(found);
            setAnnouncement(
                t("order.announce.foundCustomer", {
                    name: `${found.firstName} ${found.lastName}`,
                    points: points(found.rewardsPoints ?? 0),
                }),
            );
        } catch (e) {
            setAccount(null);
            setLookupError(e instanceof Error ? e.message : t("order.toast.customerNotFound"));
        } finally {
            setLookingUp(false);
        }
    };

    const clearCustomer = () => {
        setAccount(null);
        setLookupError(null);
        setCart((prev) =>
            prev.map((line) => ({ ...line, paidWithRewards: false })),
        );
        setAnnouncement(t("order.announce.clearedLookup"));
    };

    const startEdit = (item: CartItem) => {
        setEditingId(item.id);
        setMode(item.name);
        setSelected(item.items);
        setReturnStep(null);
        setStep(CAPACITY[item.name] ? "side" : "items");
    };

    const addToCart = () => {
        if (mode === null) return;

        if (editingId) {
            setCart((prev) =>
                prev.map((line) =>
                    line.id === editingId
                        ? { ...line, name: mode, items: selected }
                        : line,
                ),
            );
            setAnnouncement(t("order.announce.updated", { size: sizeName(mode) }));
        } else {
            const item: CartItem = {
                id: draftId,
                name: mode,
                quantity: 1,
                items: selected,
                paidWithRewards: false,
            };
            setCart((prev) => [...prev, item]);
            setDraftId(crypto.randomUUID());
            setAnnouncement(t("order.announce.added", { size: sizeName(mode) }));
        }
        resetDraft();
        setStep("review");
    };

    // Drink lines bundle several drinks, but each drink is its own combo
    const orderLines = (line: CartItem) => {
        const items = line.items.map((name) => findItem(name)!);
        if (line.name !== "Drink") {
            return [
                {
                    comboId: COMBO_IDS[line.name],
                    quantity: line.quantity,
                    menuItemIds: items.map((item) => item.menuItemId),
                    paidWithRewards: line.paidWithRewards,
                },
            ];
        }
        return items.map((item) => ({
            comboId: COMBO_IDS.Drink,
            quantity: line.quantity,
            menuItemIds: [item.menuItemId],
            paidWithRewards: line.paidWithRewards,
        }));
    };

    const handleCheckout = async () => {
        if (cart.length === 0 || submitting) return;
        if (pointsNeeded > 0 && !account) {
            toast.add({
                title:
                    role === "cashier"
                        ? t("order.toast.lookUpCustomerFirst")
                        : t("order.toast.balanceNotReady"),
                type: "error",
            });
            return;
        }
        if (account && pointsNeeded > pointsBalance) {
            toast.add({ title: t("order.toast.notEnoughPoints"), type: "error" });
            return;
        }
        setSubmitting(true);
        try {
            const res = await apiFetch(
                "/orders",
                {
                    method: "POST",
                    body: JSON.stringify({
                        paymentMethod: "credit_card",
                        ...(role === "cashier" && account
                            ? { customerId: account.userId }
                            : {}),
                        lines: cart
                            .filter((line) => line.quantity > 0)
                            .flatMap(orderLines),
                    }),
                },
                { role },
            );

            if (!res.ok)
                throw new Error(
                    await errorMessage(res, t("order.toast.checkoutFailedStatus", { status: res.status })),
                );
            const placed = await res.json();
            if (account) {
                setAccount({
                    ...account,
                    rewardsPoints:
                        (account.rewardsPoints ?? 0) +
                        (placed.rewardsEarned ?? 0) -
                        (placed.rewardsSpent ?? 0),
                });
            }
            toast.add({
                title: t("order.toast.orderPlaced"),
                type: "success",
            });
            setAnnouncement(t("order.announce.placed"));
            setCart([]);
            resetDraft();
            setStep("size");
        } catch (e) {
            console.error("Request failed:", e);
            toast.add({
                title: e instanceof Error ? e.message : t("order.toast.checkoutFailed"),
                type: "error",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const steps = stepsFor(mode);
    const stepIndex = Math.max(0, steps.indexOf(step));
    const isLastBuildStep = steps[stepIndex + 1] === "review";

    const canContinue =
        step === "size"
            ? mode !== null
            : step === "side"
              ? selectedSideCount === 1
              : step === "entrees"
                ? selectedEntreeCount === entreeLimit
                : step === "items"
                  ? mode === "Single Item"
                      ? selected.length === 1
                      : selected.length > 0
                  : false;

    const goNext = () => {
        if (!canContinue) return;
        if (isLastBuildStep) {
            addToCart();
            return;
        }
        setStep(steps[stepIndex + 1]);
    };

    const openReview = () => {
        setReturnStep(step);
        setStep("review");
    };

    const goBack = () => {
        if (step === "review") {
            setStep(returnStep ?? "size");
            setReturnStep(null);
            return;
        }
        if (step === "size") {
            resetDraft();
            setStep("review");
            return;
        }
        setStep(steps[stepIndex - 1]);
    };

    const canGoBack = step !== "size" || cart.length > 0;

    // Flat ordered list of current step options for Alt+1..Alt+9 shortcuts
    const itemGroups =
        step !== "items"
            ? []
            : (mode === "Single Item"
                  ? [
                        { key: "entrees", items: entrees },
                        { key: "sides", items: sides },
                        { key: "appetizers", items: appetizers },
                    ]
                  : [{ key: "drinks", items: drinks }]
              ).filter((group) => group.items.length > 0);

    // Order screen keyboard shortcuts (Alt+key modifiers per WCAG 2.1.4)
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && editingId && !isEditableTarget(event.target)) {
                event.preventDefault();
                resetDraft();
                setStep("review");
                return;
            }

            if (!event.altKey || event.ctrlKey || event.metaKey) return;

            const key = event.key.toLowerCase();
            // Support digit keys even when Shift is held (via event.code Digit1..Digit9)
            const digitMatch = /^Digit([1-9])$/.exec(event.code);
            const digit = digitMatch ? Number(digitMatch[1]) : key >= "1" && key <= "9" ? Number(key) : null;

            // Alt+1 .. Alt+9 selects or adds options; Alt+Shift+1..9 decrements entrees
            if (digit !== null) {
                const index = digit - 1;
                if (step === "size" && index < SIZES.length) {
                    event.preventDefault();
                    chooseSize(SIZES[index]);
                } else if (step === "side" && index < sides.length) {
                    event.preventDefault();
                    toggleSide(sides[index].menuItemName);
                } else if (step === "entrees" && index < entrees.length) {
                    event.preventDefault();
                    const entreeName = entrees[index].menuItemName;
                    if (event.shiftKey) {
                        removeEntree(entreeName);
                        setAnnouncement(t("order.announce.removedOne", { name: itemName(entreeName) }));
                    } else {
                        addEntree(entreeName);
                        setAnnouncement(t("order.announce.addedOne", { name: itemName(entreeName) }));
                    }
                } else if (step === "items") {
                    const flatItems = itemGroups.flatMap((g) => g.items);
                    if (index < flatItems.length) {
                        event.preventDefault();
                        const toggle =
                            mode === "Single Item" ? toggleSingle : toggleMulti;
                        toggle(flatItems[index].menuItemName);
                    }
                }
                return;
            }

            if ((key === "n" || event.key === "ArrowRight") && step !== "review" && canContinue) {
                event.preventDefault();
                goNext();
            } else if ((key === "b" || event.key === "ArrowLeft") && canGoBack) {
                event.preventDefault();
                goBack();
            } else if (key === "o" && step !== "review" && cart.length > 0) {
                event.preventDefault();
                openReview();
            } else if (key === "c" && step === "review" && cart.length > 0) {
                event.preventDefault();
                void handleCheckout();
            } else if (key === "a" && step === "review" && !returnStep) {
                event.preventDefault();
                resetDraft();
                setStep("size");
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    });

    const copy: Record<Step, { title: string; subtitle: string }> = {
        size: {
            title: editingId ? t("order.titles.changeMeal") : t("order.titles.whatHaving"),
            subtitle: t("order.titles.chooseSize"),
        },
        side: {
            title: t("order.titles.pickSide"),
            subtitle: t("order.titles.pickSideSubtitle", {
                meal: mode ? sizeName(mode).toLowerCase() : t("order.titles.meal"),
            }),
        },
        entrees: {
            title: entreeLimit > 1 ? t("order.titles.pickEntrees") : t("order.titles.pickEntree"),
            subtitle:
                entreeLimit > 1
                    ? t("order.titles.entreesSelectedDouble", { selected: selectedEntreeCount, limit: entreeLimit })
                    : t("order.titles.entreesSelected", { selected: selectedEntreeCount, limit: entreeLimit }),
        },
        items: {
            title: mode === "Single Item" ? t("order.titles.pickItem") : t("order.titles.pickDrinks"),
            subtitle:
                mode === "Single Item"
                    ? t("order.titles.pickItemSubtitle")
                    : t("order.titles.pickDrinksSubtitle"),
        },
        review: {
            title: t("order.titles.review"),
            subtitle:
                role === "cashier"
                    ? t("order.titles.reviewCashier")
                    : t("order.titles.reviewCustomer"),
        },
    };

    const renderReview = () => (
        <div className="flex flex-col gap-4">
            <h2 className="sr-only">{t("order.orderItems")}</h2>
            {cart.length === 0 ? (
                <p className="rounded-xl border border-border bg-muted/50 p-4 text-base text-muted-foreground">
                    {t("order.empty")}
                </p>
            ) : (
                <ul className="flex flex-col divide-y rounded-xl border border-border">
                    {cart.map((item) => (
                        <li key={item.id} className="flex flex-col gap-2 p-3">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <h3 className="text-base font-semibold text-foreground">
                                        {sizeName(item.name)}
                                    </h3>
                                    {item.items.length > 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            {summarize(item.items, itemName)}
                                        </p>
                                    )}
                                    {!item.paidWithRewards && premiumTotal(item.items) > 0 && (
                                        <p className="text-sm font-medium text-primary">
                                            {t("order.premiumAmount", { price: price(premiumTotal(item.items) * item.quantity) })}
                                        </p>
                                    )}
                                    {!item.paidWithRewards && canUsePoints(item.name) && (
                                        <p className="text-sm text-muted-foreground">
                                            {t("order.pointsToRedeem", { points: points(linePoints(item)) })}
                                        </p>
                                    )}
                                </div>
                                <span className="shrink-0 text-base font-semibold">
                                    {item.paidWithRewards
                                        ? t("order.pointsShort", { points: points(linePoints(item)) })
                                        : price(unitPrice(item) * item.quantity)}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <div className="mr-auto flex items-center gap-1.5">
                                    <Button
                                        variant="outline"
                                        size="icon-lg"
                                        className="size-10"
                                        aria-label={t("order.decreaseQuantity", { name: sizeName(item.name) })}
                                        onClick={() => setQuantity(item.id, -1)}
                                    >
                                        <Minus aria-hidden="true" />
                                    </Button>
                                    <span
                                        className="w-8 text-center text-base font-medium"
                                        aria-label={t("order.quantity", { count: item.quantity })}
                                    >
                                        {item.quantity}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="icon-lg"
                                        className="size-10"
                                        aria-label={t("order.increaseQuantity", { name: sizeName(item.name) })}
                                        onClick={() => setQuantity(item.id, 1)}
                                    >
                                        <Plus aria-hidden="true" />
                                    </Button>
                                </div>
                                {canUsePoints(item.name) && (
                                    <Button
                                        variant={item.paidWithRewards ? "default" : "outline"}
                                        className={controlClass}
                                        aria-pressed={item.paidWithRewards}
                                        aria-label={
                                            item.paidWithRewards
                                                ? t("order.stopUsingPointsFor", { name: sizeName(item.name) })
                                                : t("order.usePointsFor", { name: sizeName(item.name) })
                                        }
                                        onClick={() => toggleRewards(item.id)}
                                    >
                                        {item.paidWithRewards && (
                                            <Check aria-hidden="true" />
                                        )}
                                        {item.paidWithRewards
                                            ? t("order.usingPoints")
                                            : t("order.usePoints", { points: points(linePoints(item)) })}
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    className={controlClass}
                                    aria-label={t("order.editItem", { name: sizeName(item.name) })}
                                    onClick={() => startEdit(item)}
                                >
                                    {t("order.edit")}
                                </Button>
                                <Button
                                    variant="destructive"
                                    className={controlClass}
                                    aria-label={t("order.removeFromOrder", { name: sizeName(item.name) })}
                                    onClick={() => removeFromCart(item.id)}
                                >
                                    {t("order.remove")}
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {role === "cashier" && (
                <form className="flex flex-col gap-2" onSubmit={handleLookup}>
                    <label
                        className="text-sm font-medium text-foreground"
                        htmlFor="customer-lookup"
                    >
                        {t("order.rewardsCustomer")}
                    </label>
                    <div className="flex gap-2">
                        <input
                            id="customer-lookup"
                            className={inputClass}
                            placeholder={t("order.lookupPlaceholder")}
                            value={lookupQuery}
                            aria-invalid={Boolean(lookupError)}
                            aria-describedby={lookupError ? "customer-lookup-error" : undefined}
                            onChange={(event) => setLookupQuery(event.target.value)}
                        />
                        <Button type="submit" variant="outline" className={actionClass} disabled={lookingUp}>
                            {lookingUp ? t("order.finding") : t("order.find")}
                        </Button>
                    </div>
                    {lookupError && (
                        <p
                            id="customer-lookup-error"
                            role="alert"
                            className="flex items-center gap-1.5 text-sm font-medium text-destructive"
                        >
                            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                            <span>{t("errors.prefix", { message: lookupError })}</span>
                        </p>
                    )}
                    {account && (
                        <div
                            role="status"
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm"
                        >
                            <span>
                                {t("order.customerPoints", {
                                    name: `${account.firstName} ${account.lastName}`,
                                    points: points(pointsBalance),
                                })}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                className={controlClass}
                                onClick={clearCustomer}
                            >
                                {t("order.clear")}
                            </Button>
                        </div>
                    )}
                </form>
            )}

            {cart.length > 0 && (
                <div className="flex flex-col gap-1 border-t border-border pt-3">
                    <div className="flex items-center justify-between text-lg font-semibold">
                        <span>{t("order.total")}</span>
                        <span>{price(cashTotal)}</span>
                    </div>
                    {premiumCashTotal > 0 && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>{t("order.includesPremium")}</span>
                            <span>{price(premiumCashTotal)}</span>
                        </div>
                    )}
                    {pointsNeeded > 0 && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>{t("order.rewards")}</span>
                            <span>{t("order.pointsShort", { points: points(pointsNeeded) })}</span>
                        </div>
                    )}
                    {cashTotal > 0 && (role === "customer" || account) && (
                        <p className="text-sm text-muted-foreground">
                            {t("order.earnPoints", { points: points(Math.ceil(cashTotal)) })}
                        </p>
                    )}
                </div>
            )}
        </div>
    );

    const renderBody = () => {
        switch (step) {
            case "size":
                return (
                    <div className="flex flex-col gap-2.5" role="group" aria-label={t("order.mealSizes")}>
                        {SIZES.map((label, index) => {
                            const isSelected = mode === label;
                            return (
                                <button
                                    key={label}
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() => chooseSize(label)}
                                    className={`flex min-h-16 items-center justify-between gap-3 rounded-xl border-2 px-5 py-3.5 text-left transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                                        isSelected
                                            ? "border-primary bg-primary/10 text-foreground"
                                            : "border-input bg-background hover:bg-muted/60"
                                    }`}
                                >
                                    <span>
                                        <span className="flex items-center gap-2 text-base font-semibold">
                                            {sizeName(label)}
                                            {isSelected && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold text-primary-foreground">
                                                    <Check className="size-3.5" aria-hidden="true" />
                                                    {t("order.selected")}
                                                </span>
                                            )}
                                        </span>
                                        <span className="block text-sm text-muted-foreground">
                                            {sizeDetail(label)}
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-3">
                                        <kbd
                                            aria-hidden="true"
                                            className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-sm text-muted-foreground sm:inline-block"
                                        >
                                            Alt+{index + 1}
                                        </kbd>
                                        <span className="text-base font-semibold text-foreground">
                                            <span className="block text-right">
                                                {price(sizePrice(label))}
                                            </span>
                                            <span className="block text-right text-sm font-normal text-muted-foreground">
                                                {t("order.pointsShort", { points: points(Math.round(sizePrice(label) * 10)) })}
                                            </span>
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                );
            case "side":
                return (
                    <ChipGroup>
                        {sides.map((item, index) => (
                            <Chip
                                key={item.menuItemId}
                                item={item}
                                selected={selected.includes(item.menuItemName)}
                                shortcutNumber={index < 9 ? index + 1 : undefined}
                                onClick={() => toggleSide(item.menuItemName)}
                            />
                        ))}
                    </ChipGroup>
                );
            case "entrees":
                return (
                    <ChipGroup>
                        {entrees.map((item, index) => (
                            <CountChip
                                key={item.menuItemId}
                                item={item}
                                count={countOf(item.menuItemName)}
                                canAdd={selectedEntreeCount < entreeLimit}
                                shortcutNumber={index < 9 ? index + 1 : undefined}
                                onAdd={() => addEntree(item.menuItemName)}
                                onRemove={() => removeEntree(item.menuItemName)}
                            />
                        ))}
                    </ChipGroup>
                );
            case "items": {
                const toggle = mode === "Single Item" ? toggleSingle : toggleMulti;
                let runningIndex = 0;
                return (
                    <div className="flex flex-col gap-5">
                        {itemGroups.map((group) => (
                            <ChipGroup key={group.key} groupKey={group.key} label={t(`order.groups.${group.key}`)}>
                                {group.items.map((item) => {
                                    runningIndex += 1;
                                    const shortcutNum =
                                        runningIndex <= 9 ? runningIndex : undefined;
                                    return (
                                        <Chip
                                            key={item.menuItemId}
                                            item={item}
                                            selected={selected.includes(item.menuItemName)}
                                            shortcutNumber={shortcutNum}
                                            onClick={() => toggle(item.menuItemName)}
                                        />
                                    );
                                })}
                            </ChipGroup>
                        ))}
                    </div>
                );
            }
            case "review":
                return renderReview();
        }
    };

    const previewTitle =
        step === "review"
            ? cart.length > 0
                ? t("order.yourOrderCount", { count: itemCount })
                : null
            : mode && sizeName(mode);
    const previewDetail =
        step === "review"
            ? cart.length > 0
                ? pointsNeeded > 0
                    ? t("order.totalWithPoints", { price: price(cashTotal), points: points(pointsNeeded) })
                    : price(cashTotal)
                : null
            : selected.length > 0
              ? summarize(selected, itemName)
              : mode
                ? t("order.addItemsToFill")
                : null;

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="theme-panda flex h-full w-full flex-col md:flex-row"
        >
            <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                {announcement}
            </div>

            <section
                aria-labelledby="order-step-heading"
                className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background md:w-1/2 md:flex-none md:border-r md:border-border"
            >
                <div className="flex h-16 shrink-0 items-center justify-between px-3 text-base">
                    {canGoBack ? (
                        <button
                            type="button"
                            onClick={goBack}
                            className="inline-flex h-11 items-center gap-1 rounded-lg border border-transparent px-3 font-medium text-foreground hover:border-border hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                            <ChevronLeft className="size-5" aria-hidden="true" />
                            {t("order.back")}
                        </button>
                    ) : (
                        <span />
                    )}
                    {step !== "review" && cart.length > 0 && (
                        <button
                            type="button"
                            onClick={openReview}
                            className="inline-flex h-11 items-center rounded-lg border border-input px-3 font-medium text-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                            {t("order.viewOrder", { count: itemCount })}
                        </button>
                    )}
                    {step === "review" && cart.length > 0 && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="inline-flex h-11 items-center rounded-lg border border-destructive/40 px-3 font-medium text-destructive hover:bg-destructive/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                            {t("order.clearOrder")}
                        </button>
                    )}
                </div>

                {role === "customer" && (
                    <div className="mx-auto w-full max-w-lg px-6 pb-2">
                        {accountLoading ? (
                            <p
                                role="status"
                                aria-live="polite"
                                className="text-sm text-muted-foreground"
                            >
                                {t("order.loadingRewards")}
                            </p>
                        ) : accountError ? (
                            <p
                                role="alert"
                                aria-live="assertive"
                                className="flex items-center gap-1.5 text-sm font-medium text-destructive"
                            >
                                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                                <span>
                                    {t("errors.prefix", {
                                        message: t("order.rewardsUnavailable", { error: accountError }),
                                    })}
                                </span>
                            </p>
                        ) : account ? (
                            <p
                                role="status"
                                aria-live="polite"
                                className="text-sm font-medium text-muted-foreground"
                            >
                                {t("order.pointsAvailable", { points: points(pointsBalance) })}
                            </p>
                        ) : null}
                    </div>
                )}

                <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 md:justify-center md:pb-10">
                    <div className="flex flex-col gap-1.5">
                        <p className="text-sm font-medium text-muted-foreground">
                            {t("order.stepOf", { current: stepIndex + 1, total: steps.length, label: t(`steps.${step}`) })}
                        </p>
                        <div
                            role="progressbar"
                            aria-label={t("order.orderProgress")}
                            aria-valuemin={1}
                            aria-valuemax={steps.length}
                            aria-valuenow={stepIndex + 1}
                            aria-valuetext={t("order.stepOf", { current: stepIndex + 1, total: steps.length, label: t(`steps.${step}`) })}
                            className="flex gap-1.5"
                        >
                            {steps.map((s, i) => (
                                <span
                                    key={s}
                                    className={`h-2 flex-1 rounded-full border transition-colors duration-300 ${
                                        i <= stepIndex
                                            ? "border-primary bg-primary"
                                            : "border-input bg-muted"
                                    }`}
                                />
                            ))}
                        </div>
                    </div>

                    <h1
                        id="order-step-heading"
                        ref={stepHeadingRef}
                        tabIndex={-1}
                        className="mt-5 text-2xl font-bold tracking-tight text-foreground focus:outline-none"
                    >
                        {copy[step].title}
                    </h1>
                    <p className="mt-1 text-base text-muted-foreground">{copy[step].subtitle}</p>

                    <div className="mt-6 min-h-40 flex-1 md:flex-none">{renderBody()}</div>

                    <div className="sticky bottom-0 -mx-6 mt-8 flex gap-2 border-t border-border bg-background/95 px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
                        {canGoBack && (step !== "review" || returnStep) && (
                            <Button variant="outline" className={actionClass} onClick={goBack}>
                                <ChevronLeft className="size-5" aria-hidden="true" />
                                {t("order.back")}
                            </Button>
                        )}
                        {step === "review" ? (
                            <>
                                {!returnStep && (
                                    <Button
                                        variant="outline"
                                        className={actionClass}
                                        onClick={() => {
                                            resetDraft();
                                            setStep("size");
                                        }}
                                    >
                                        {t("order.addItem")}
                                    </Button>
                                )}
                                <Button
                                    className={`${actionClass} flex-1`}
                                    disabled={cart.length === 0 || submitting}
                                    onClick={handleCheckout}
                                >
                                    {submitting ? t("order.placingOrder") : t("order.checkOut")}
                                </Button>
                            </>
                        ) : (
                            <>
                                {editingId && (
                                    <Button
                                        variant="outline"
                                        className={actionClass}
                                        onClick={() => {
                                            resetDraft();
                                            setStep("review");
                                        }}
                                    >
                                        {t("order.cancel")}
                                    </Button>
                                )}
                                <Button
                                    className={`${actionClass} flex-1`}
                                    disabled={!canContinue}
                                    onClick={goNext}
                                >
                                    {isLastBuildStep
                                        ? editingId
                                            ? t("order.updateItem")
                                            : t("order.addToOrder")
                                        : t("order.continue")}
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </section>

            <section
                aria-labelledby="meal-preview-heading"
                className="relative order-first h-56 shrink-0 overflow-hidden border-b border-border bg-[#f5f5f5] md:order-none md:h-auto md:flex-1 md:border-b-0"
            >
                <h2 id="meal-preview-heading" className="sr-only">
                    {t("order.previewHeading")}
                </h2>
                <Suspense
                    fallback={
                        <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                            {t("order.loadingPreview")}
                        </p>
                    }
                >
                    <MealPreview meals={previewMeals} />
                </Suspense>
                <div className="pointer-events-none absolute inset-x-0 top-0 p-4 md:p-6">
                    {previewTitle ? (
                        <>
                            <p className="text-sm font-semibold text-primary">
                                {step === "review" ? t("order.readyToCheckOut") : t("order.building")}
                            </p>
                            <p className="mt-1 text-lg font-semibold text-foreground">
                                {previewTitle}
                            </p>
                            {previewDetail && (
                                <p className="mt-0.5 hidden max-w-md text-sm text-muted-foreground md:block">
                                    {previewDetail}
                                </p>
                            )}
                        </>
                    ) : null}
                </div>
                {previewMeals.length === 0 && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
                        <div>
                            <p className="text-sm font-semibold text-primary">{t("order.yourMeal")}</p>
                            <p className="mt-1 text-lg font-semibold text-foreground">
                                {t("order.pickSizeToStart")}
                            </p>
                        </div>
                    </div>
                )}
            </section>
        </main>
    );
}

export default OrderScreen;