import { lazy, Suspense, useState, useEffect, useMemo, type FormEvent, type ReactNode } from "react";
import { Check, ChevronLeft, Minus, Plus } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/toast";
import type { PreviewMeal } from "../components/MealPreview";
import { apiFetch } from "../lib/api";
import { itemColor } from "../lib/foodColors";
import type { DevRole } from "../lib/firebase";

const MealPreview = lazy(() => import("../components/MealPreview"));

const SIZES: { label: string; detail: string }[] = [
    { label: "Bowl", detail: "1 side, 1 entree" },
    { label: "Plate", detail: "1 side, 2 entrees" },
    { label: "Bigger Plate", detail: "1 side, 3 entrees" },
    { label: "Single Item", detail: "One entree, side or appetizer" },
    { label: "Drink/App", detail: "Drinks and appetizers" },
];

const PRICES: Record<string, number> = {
    Bowl: 8.99,
    Plate: 10.99,
    "Bigger Plate": 12.99,
    "Single Item": 4.99,
    "Drink/App": 2.99,
};

const COMBO_IDS: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
    "Single Item": 4,
    Appetizer: 9,
    Drink: 5,
};

const CAPACITY: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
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
    premiumRewardCost: number;
    isActive: boolean;
    menuItemType: string;
};

type CartItem = {
    id: string; // unique per line
    name: string;
    price: number;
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
const controlClass = "h-10 px-3 text-sm";

const inputClass =
    "h-12 min-w-0 flex-1 rounded-lg border bg-muted/40 px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function Chip({
    item,
    selected,
    disabled,
    onClick,
}: {
    item: MenuItem;
    selected: boolean;
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={onClick}
            className={`flex min-h-14 w-full touch-manipulation items-center gap-3 rounded-xl border px-4 py-3 text-left text-base transition-colors active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${
                selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-muted/50 text-foreground hover:bg-muted"
            }`}
        >
            <span
                className="size-3.5 shrink-0 rounded-full ring-2 ring-white/70"
                style={{ backgroundColor: itemColor(item.menuItemName, item.menuItemType) }}
            />
            <span className="min-w-0 flex-1 leading-snug">
                {item.menuItemName}
                {item.premiumCharge > 0 && (
                    <span
                        className={`block text-sm ${selected ? "text-primary-foreground/80" : "text-muted-foreground"}`}
                    >
                        +${item.premiumCharge.toFixed(2)}
                    </span>
                )}
            </span>
            {selected && <Check className="size-5 shrink-0" aria-hidden />}
        </button>
    );
}

function ChipGroup({ label, children }: { label?: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-2.5">
            {label && <p className="text-sm font-medium text-muted-foreground">{label}</p>}
            <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">{children}</div>
        </div>
    );
}

function OrderScreen({ role }: { role: DevRole }) {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draftId, setDraftId] = useState(() => crypto.randomUUID());
    const [step, setStep] = useState<Step>("size");
    // Where Back on the review step returns to when the order was opened mid-build
    const [returnStep, setReturnStep] = useState<Step | null>(null);
    const [rewardCosts, setRewardCosts] = useState<Record<number, number>>({});
    const [account, setAccount] = useState<RewardsAccount | null>(null);
    const [lookupQuery, setLookupQuery] = useState("");
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [lookingUp, setLookingUp] = useState(false);
    const [selected, setSelected] = useState<string[]>([]);
    const [menu, setMenu] = useState<MenuItem[]>([]);
    const [mode, setMode] = useState<string | null>(null);
    const activeMenu = menu.filter((m) => m.isActive !== false);
    const entrees = activeMenu.filter((m) => m.menuItemType === "ENTREE");
    const sides = activeMenu.filter((m) => m.menuItemType === "SIDE");
    const appetizers = activeMenu.filter((m) => m.menuItemType === "APPETIZER");
    const drinks = activeMenu.filter((m) => m.menuItemType === "DRINK");
    const findItem = (name: string) => menu.find((m) => m.menuItemName === name);
    const selectedSideCount = sides.filter((s) => selected.includes(s.menuItemName)).length;
    const selectedEntreeCount = entrees.filter((e) => selected.includes(e.menuItemName)).length;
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
            .then((data: { comboId: number; rewardsCost: number }[]) => {
                const costs: Record<number, number> = {};
                for (const combo of data) costs[combo.comboId] = combo.rewardsCost ?? 0;
                setRewardCosts(costs);
            })
            .catch((error) => console.error("Failed to fetch combos:", error));
    }, []);

    useEffect(() => {
        if (role !== "customer") return;
        apiFetch("/users/me", {}, { role })
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                return response.json();
            })
            .then((me: RewardsAccount) => setAccount(me))
            .catch((error) => console.error("Failed to fetch rewards:", error));
    }, [role]);

    const previewMeals = useMemo<PreviewMeal[]>(() => {
        const typeOf = (name: string) =>
            menu.find((m) => m.menuItemName === name)?.menuItemType ?? "ENTREE";
        if (step === "review") {
            return cart.map((line) => ({
                key: line.id,
                size: line.name,
                items: line.items.map((name) => ({ name, type: typeOf(name) })),
            }));
        }
        if (mode === null) return [];
        return [
            {
                key: editingId ?? draftId,
                size: mode,
                items: selected.map((name) => ({ name, type: typeOf(name) })),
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
        if (cart.length > 0 && !window.confirm("Clear every item from the order?")) return;
        setCart([]);
        resetDraft();
        setStep("size");
    };

    const chooseSize = (label: string) => {
        if (label !== mode) setSelected([]);
        setMode(label);
    };

    const toggleSide = (name: string) =>
        setSelected((prev) => {
            if (prev.includes(name)) return prev.filter((n) => n !== name);
            const sideNames = sides.map((s) => s.menuItemName);
            return [...prev.filter((n) => !sideNames.includes(n)), name];
        });

    const toggleEntree = (name: string) =>
        setSelected((prev) => {
            if (prev.includes(name)) return prev.filter((n) => n !== name);
            return selectedEntreeCount >= entreeLimit ? prev : [...prev, name];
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
        if (!window.confirm(`Remove ${line.name} from the cart?`)) return;
        setCart((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) resetDraft();
    };

    const linePoints = (line: CartItem, quantity = line.quantity) => {
        const comboId = COMBO_IDS[line.name];
        const base =
            comboId != null && comboId in rewardCosts
                ? rewardCosts[comboId]
                : Math.round(line.price * 90);
        const premium = line.items.reduce(
            (sum, name) => sum + (findItem(name)?.premiumRewardCost ?? 0),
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
            line.paidWithRewards ? sum : sum + line.price * line.quantity,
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
            toast.add({ title: "Not enough rewards points", type: "error" });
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
        if (!line || COMBO_IDS[line.name] == null) return;
        if (!line.paidWithRewards) {
            if (role === "cashier" && !account) {
                toast.add({
                    title: "Look up a customer before using points",
                    type: "error",
                });
                return;
            }
            if (account && pointsNeeded + linePoints(line) > pointsBalance) {
                toast.add({ title: "Not enough rewards points", type: "error" });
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
                throw new Error((await res.text()) || "Customer not found");
            }
            setAccount(await res.json());
        } catch (e) {
            setAccount(null);
            setLookupError(e instanceof Error ? e.message : "Customer not found");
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

        const unitCount =
            mode === "Drink/App" ? Math.max(1, selected.length) : 1;
        const price = PRICES[mode] * unitCount;

        if (editingId) {
            setCart((prev) =>
                prev.map((line) =>
                    line.id === editingId
                        ? { ...line, name: mode, price, items: selected }
                        : line,
                ),
            );
        } else {
            const item: CartItem = {
                id: draftId,
                name: mode,
                price,
                quantity: 1,
                items: selected,
                paidWithRewards: false,
            };
            setCart((prev) => [...prev, item]);
            setDraftId(crypto.randomUUID());
        }
        resetDraft();
        setStep("review");
    };

    // Drink/App lines bundle several items, but each drink or appetizer is its own combo
    const orderLines = (line: CartItem) => {
        const items = line.items.map((name) => findItem(name)!);
        if (line.name !== "Drink/App") {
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
            comboId: item.menuItemType === "DRINK" ? COMBO_IDS.Drink : COMBO_IDS.Appetizer,
            quantity: line.quantity,
            menuItemIds: [item.menuItemId],
            paidWithRewards: false,
        }));
    };

    const handleCheckout = async () => {
        if (cart.length === 0) return;
        if (pointsNeeded > 0 && role === "cashier" && !account) {
            toast.add({
                title: "Look up a customer before using points",
                type: "error",
            });
            return;
        }
        if (account && pointsNeeded > pointsBalance) {
            toast.add({ title: "Not enough rewards points", type: "error" });
            return;
        }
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

            if (!res.ok) throw new Error((await res.text()) || "Checkout failed");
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
                title: "Order Placed!",
                type: "success",
            });
            setCart([]);
            resetDraft();
            setStep("size");
        } catch (e) {
            console.error("Request failed:", e);
            toast.add({
                title: e instanceof Error ? e.message : "Checkout failed",
                type: "error",
            });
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

    const copy: Record<Step, { title: string; subtitle: string }> = {
        size: {
            title: editingId ? "Change your meal" : "What are you having?",
            subtitle: "Choose a size to start building.",
        },
        side: {
            title: "Pick your side",
            subtitle: `Choose one side for your ${mode?.toLowerCase() ?? "meal"}.`,
        },
        entrees: {
            title: entreeLimit > 1 ? "Pick your entrees" : "Pick your entree",
            subtitle: `${selectedEntreeCount} of ${entreeLimit} selected.`,
        },
        items: {
            title: mode === "Single Item" ? "Pick an item" : "Drinks & appetizers",
            subtitle:
                mode === "Single Item"
                    ? "Choose one entree, side or appetizer."
                    : "Select everything you'd like to add.",
        },
        review: {
            title: "Review your order",
            subtitle:
                role === "cashier"
                    ? "Look up a customer to earn or spend their points."
                    : "Pay by card, or use your rewards points on any meal.",
        },
    };

    const renderReview = () => (
        <div className="flex flex-col gap-4">
            {cart.length === 0 ? (
                <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
                    Your order is empty.
                </p>
            ) : (
                <ul className="flex flex-col divide-y rounded-xl border">
                    {cart.map((item) => (
                        <li key={item.id} className="flex flex-col gap-2 p-3">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="font-medium">{item.name}</p>
                                    {item.items.length > 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            {item.items.join(", ")}
                                        </p>
                                    )}
                                </div>
                                <span className="shrink-0 text-sm font-medium">
                                    {item.paidWithRewards
                                        ? `${linePoints(item).toLocaleString()} pts`
                                        : `$${(item.price * item.quantity).toFixed(2)}`}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <div className="mr-auto flex items-center gap-1.5">
                                    <Button
                                        variant="outline"
                                        size="icon-lg"
                                        className="size-10"
                                        aria-label="Decrease quantity"
                                        onClick={() => setQuantity(item.id, -1)}
                                    >
                                        <Minus />
                                    </Button>
                                    <span className="w-8 text-center text-base font-medium">
                                        {item.quantity}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="icon-lg"
                                        className="size-10"
                                        aria-label="Increase quantity"
                                        onClick={() => setQuantity(item.id, 1)}
                                    >
                                        <Plus />
                                    </Button>
                                </div>
                                {COMBO_IDS[item.name] != null && (
                                    <Button
                                        variant={item.paidWithRewards ? "default" : "outline"}
                                        className={controlClass}
                                        onClick={() => toggleRewards(item.id)}
                                    >
                                        {item.paidWithRewards ? "Using points" : "Use points"}
                                    </Button>
                                )}
                                <Button variant="ghost" className={controlClass} onClick={() => startEdit(item)}>
                                    Edit
                                </Button>
                                <Button
                                    variant="ghost"
                                    className={`${controlClass} text-destructive hover:text-destructive`}
                                    onClick={() => removeFromCart(item.id)}
                                >
                                    Remove
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {role === "customer" && account && (
                <p className="text-sm text-muted-foreground">
                    Rewards balance: {pointsBalance.toLocaleString()} pts
                </p>
            )}

            {role === "cashier" && (
                <form className="flex flex-col gap-2" onSubmit={handleLookup}>
                    <label className="text-xs font-medium text-muted-foreground" htmlFor="customer-lookup">
                        Rewards customer
                    </label>
                    <div className="flex gap-2">
                        <input
                            id="customer-lookup"
                            className={inputClass}
                            placeholder="Email, phone, or customer ID"
                            value={lookupQuery}
                            onChange={(event) => setLookupQuery(event.target.value)}
                        />
                        <Button type="submit" variant="outline" className={actionClass} disabled={lookingUp}>
                            {lookingUp ? "Finding" : "Find"}
                        </Button>
                    </div>
                    {lookupError && <p className="text-sm text-destructive">{lookupError}</p>}
                    {account && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                            <span>
                                {account.firstName} {account.lastName} ·{" "}
                                {pointsBalance.toLocaleString()} pts
                            </span>
                            <Button type="button" variant="ghost" className={controlClass} onClick={clearCustomer}>
                                Clear
                            </Button>
                        </div>
                    )}
                </form>
            )}

            {cart.length > 0 && (
                <div className="flex flex-col gap-1 border-t pt-3">
                    <div className="flex items-center justify-between text-lg font-semibold">
                        <span>Total</span>
                        <span>${cashTotal.toFixed(2)}</span>
                    </div>
                    {pointsNeeded > 0 && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>Rewards</span>
                            <span>{pointsNeeded.toLocaleString()} pts</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );

    const renderBody = () => {
        switch (step) {
            case "size":
                return (
                    <div className="flex flex-col gap-2">
                        {SIZES.map(({ label, detail }) => (
                            <button
                                key={label}
                                type="button"
                                aria-pressed={mode === label}
                                onClick={() => chooseSize(label)}
                                className={`flex min-h-16 items-center justify-between gap-3 rounded-xl border px-5 py-3.5 text-left transition-colors ${
                                    mode === label
                                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                                        : "border-border hover:bg-muted/50"
                                }`}
                            >
                                <span>
                                    <span className="block text-base font-medium">{label}</span>
                                    <span className="block text-sm text-muted-foreground">{detail}</span>
                                </span>
                                <span className="text-base text-muted-foreground">
                                    ${PRICES[label].toFixed(2)}
                                </span>
                            </button>
                        ))}
                    </div>
                );
            case "side":
                return (
                    <ChipGroup>
                        {sides.map((item) => (
                            <Chip
                                key={item.menuItemId}
                                item={item}
                                selected={selected.includes(item.menuItemName)}
                                onClick={() => toggleSide(item.menuItemName)}
                            />
                        ))}
                    </ChipGroup>
                );
            case "entrees":
                return (
                    <ChipGroup>
                        {entrees.map((item) => {
                            const isSelected = selected.includes(item.menuItemName);
                            return (
                                <Chip
                                    key={item.menuItemId}
                                    item={item}
                                    selected={isSelected}
                                    disabled={!isSelected && selectedEntreeCount >= entreeLimit}
                                    onClick={() => toggleEntree(item.menuItemName)}
                                />
                            );
                        })}
                    </ChipGroup>
                );
            case "items": {
                const groups =
                    mode === "Single Item"
                        ? [
                              { label: "Entrees", items: entrees },
                              { label: "Sides", items: sides },
                              { label: "Appetizers", items: appetizers },
                          ]
                        : [
                              { label: "Drinks", items: drinks },
                              { label: "Appetizers", items: appetizers },
                          ];
                const toggle = mode === "Single Item" ? toggleSingle : toggleMulti;
                return (
                    <div className="flex flex-col gap-5">
                        {groups
                            .filter((group) => group.items.length > 0)
                            .map((group) => (
                                <ChipGroup key={group.label} label={group.label}>
                                    {group.items.map((item) => (
                                        <Chip
                                            key={item.menuItemId}
                                            item={item}
                                            selected={selected.includes(item.menuItemName)}
                                            onClick={() => toggle(item.menuItemName)}
                                        />
                                    ))}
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
                ? `Your order · ${itemCount} item${itemCount === 1 ? "" : "s"}`
                : null
            : mode;
    const previewDetail =
        step === "review"
            ? cart.length > 0
                ? `$${cashTotal.toFixed(2)}${pointsNeeded > 0 ? ` + ${pointsNeeded.toLocaleString()} pts` : ""}`
                : null
            : selected.length > 0
              ? selected.join(", ")
              : mode
                ? "Add items to fill it up."
                : null;

    return (
        <div className="theme-panda flex h-full w-full flex-col md:flex-row">
            <section className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background md:w-1/2 md:flex-none md:border-r">
                <div className="flex h-16 shrink-0 items-center justify-between px-3 text-base">
                    {canGoBack ? (
                        <button
                            type="button"
                            onClick={goBack}
                            className="inline-flex h-11 items-center gap-1 rounded-lg px-3 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <ChevronLeft className="size-5" />
                            Back
                        </button>
                    ) : (
                        <span />
                    )}
                    {step !== "review" && cart.length > 0 && (
                        <button
                            type="button"
                            onClick={openReview}
                            className="inline-flex h-11 items-center rounded-lg px-3 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            View order ({itemCount})
                        </button>
                    )}
                    {step === "review" && cart.length > 0 && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="inline-flex h-11 items-center rounded-lg px-3 text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                            Clear order
                        </button>
                    )}
                </div>

                <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 md:justify-center md:pb-10">
                    <div className="flex gap-1.5" aria-hidden>
                        {steps.map((s, i) => (
                            <span
                                key={s}
                                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                                    i <= stepIndex ? "bg-primary" : "bg-border"
                                }`}
                            />
                        ))}
                    </div>

                    <h1 className="mt-6 text-2xl font-semibold tracking-tight">
                        {copy[step].title}
                    </h1>
                    <p className="mt-1 text-base text-muted-foreground">{copy[step].subtitle}</p>

                    <div className="mt-6 min-h-40 flex-1 md:flex-none">{renderBody()}</div>

                    <div className="sticky bottom-0 -mx-6 mt-8 flex gap-2 border-t bg-background/95 px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
                        {canGoBack && (step !== "review" || returnStep) && (
                            <Button variant="outline" className={actionClass} onClick={goBack}>
                                <ChevronLeft className="size-5" />
                                Back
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
                                        Add item
                                    </Button>
                                )}
                                <Button
                                    className={`${actionClass} flex-1`}
                                    disabled={cart.length === 0}
                                    onClick={handleCheckout}
                                >
                                    Check out
                                </Button>
                            </>
                        ) : (
                            <>
                                {editingId && (
                                    <Button
                                        variant="ghost"
                                        className={actionClass}
                                        onClick={() => {
                                            resetDraft();
                                            setStep("review");
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                )}
                                <Button
                                    className={`${actionClass} flex-1`}
                                    disabled={!canContinue}
                                    onClick={goNext}
                                >
                                    {isLastBuildStep
                                        ? editingId
                                            ? "Update item"
                                            : "Add to order"
                                        : "Continue"}
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </section>

            <section className="relative order-first h-52 shrink-0 overflow-hidden border-b bg-[#f5f5f5] md:order-none md:h-auto md:flex-1 md:border-b-0">
                <Suspense fallback={null}>
                    <MealPreview meals={previewMeals} />
                </Suspense>
                <div className="pointer-events-none absolute inset-x-0 top-0 p-4 md:p-6">
                    {previewTitle ? (
                        <>
                            <p className="text-xs font-medium text-primary">
                                {step === "review" ? "Ready to check out" : "Building"}
                            </p>
                            <p className="mt-1 text-lg font-medium">{previewTitle}</p>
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
                            <p className="text-xs font-medium text-primary">Your meal</p>
                            <p className="mt-1 text-lg font-medium">
                                Pick a size to start building.
                            </p>
                        </div>
                    </div>
                )}
                <p className="pointer-events-none absolute bottom-4 right-6 hidden text-xs text-muted-foreground md:block">
                    Drag to rotate
                </p>
            </section>
        </div>
    );
}

export default OrderScreen;
