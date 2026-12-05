// The order screen as it was before the customer redesign (commit 7ca6dd75), kept for the
// cashier. Customer.tsx uses the redesigned OrderScreen.tsx; this file is not that file's
// ancestor any more, so changes to one do not reach the other.
import { useState, useEffect, useRef } from "react";
import { AlertCircle, ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/toast";
import { apiFetch } from "../lib/api";
import { isEditableTarget } from "../lib/shortcuts";
import type { DevRole } from "../lib/firebase";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "../components/ui/card";

const ADD_BUTTONS = [
    "Bowl",
    "Plate",
    "Bigger Plate",
    "Single Item",
    "Drink/App",
];

const PRICES: Record<string, number> = {
    Bowl: 8.99,
    Plate: 10.99,
    "Bigger Plate": 12.99,
    "Single Item": 4.99,
    "Drink/App": 2.99,
};

const CAPACITY: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
};

const COMBO_IDS: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
    "Single Item": 4,
    Appetizer: 9,
    Drink: 5,
};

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
    price: number;
    quantity: number;
    items: string[];
};

function MenuOptionButton({
    item,
    isSelected,
    disabled,
    onClick,
}: {
    item: MenuItem;
    isSelected: boolean;
    disabled: boolean;
    onClick: () => void;
}) {
    return (
        <Button
            type="button"
            variant="outline"
            aria-pressed={isSelected}
            disabled={disabled}
            onClick={onClick}
            className={`min-h-11 justify-start gap-3 text-left text-base ${
                isSelected
                    ? "border-2 border-primary bg-primary/10 font-semibold text-foreground"
                    : "border-input text-foreground"
            }`}
        >
            <span
                aria-hidden="true"
                className={`flex size-5 shrink-0 items-center justify-center rounded-[4px] border-2 ${
                    isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background"
                }`}
            >
                {isSelected && <Check className="size-3.5" aria-hidden="true" />}
            </span>
            <span className="min-w-0 flex-1 truncate">{item.menuItemName}</span>
            {item.premiumCharge > 0 && (
                <span className="shrink-0 text-sm text-muted-foreground">
                    +${item.premiumCharge.toFixed(2)}
                </span>
            )}
        </Button>
    );
}

// https://team-8-project-3.onrender.com/menu
// LIST OF MENU ITEMS CAN BE FOUND HERE

function CashierOrderScreen({ role }: { role: DevRole }) {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const total = cart.reduce(
        (sum, line) => sum + line.price * line.quantity,
        0,
    );
    const [selected, setSelected] = useState<string[]>([]);
    const [menu, setMenu] = useState<MenuItem[]>([]);
    const [menuError, setMenuError] = useState<string | null>(null);
    const [announcement, setAnnouncement] = useState("");
    const menuHeadingRef = useRef<HTMLHeadingElement>(null);

    const entrees = menu.filter((m) => m.menuItemType === "ENTREE");
    const sides = menu.filter((m) => m.menuItemType === "SIDE");
    const appetizers = menu.filter((m) => m.menuItemType === "APPETIZER");
    const drink = menu.filter((m) => m.menuItemType === "DRINK");
    const [mode, setMode] = useState<string | null>(null);
    const selectedSideCount = sides.filter((s) =>
        selected.includes(s.menuItemName),
    ).length;
    const sidesFull = selectedSideCount >= 1;
    const selectedEntreeCount = entrees.filter((e) =>
        selected.includes(e.menuItemName),
    ).length;

    const entreeLimit = mode === null ? 0 : (CAPACITY[mode] ?? Infinity);
    const entreesFull = selectedEntreeCount >= entreeLimit;

    useEffect(() => {
        apiFetch("/menu", {}, { auth: false })
            .then((response) => {
                if (!response.ok)
                    throw new Error(`HTTP error: ${response.status}`);
                return response.json();
            })
            .then((data: MenuItem[]) => {
                setMenu(data);
                setMenuError(null);
            })
            .catch((error) => {
                console.error("Failed to fetch menu:", error);
                setMenuError("Failed to load menu items.");
            });
    }, []);

    const toggleEntree = (name: string) =>
        setSelected((prev) =>
            prev.includes(name)
                ? prev.filter((n) => n !== name)
                : [...prev, name],
        );

    const handleClear = () => {
        setCart([]);
        setSelected([]);
        setMode(null);
        setEditingId(null);
        setAnnouncement("Order cleared.");
    };

    const handleBack = () => {
        setMode(null);
        setSelected([]);
        setEditingId(null);
        setAnnouncement("Returned to meal size selection.");
    };

    const selectMode = (label: string) => {
        if (editingId && label !== mode) {
            setEditingId(null);
            setSelected([]);
        }
        setMode(label);
        setAnnouncement(`${label} selected. Choose items from the menu.`);
        menuHeadingRef.current?.focus();
    };

    const removeFromCart = (id: string) => {
        const line = cart.find((item) => item.id === id);
        if (!line) return;
        if (!window.confirm(`Remove ${line.name} from the cart?`)) return;
        setCart((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) {
            setEditingId(null);
            setMode(null);
            setSelected([]);
        }
        setAnnouncement(`Removed ${line.name} from cart.`);
    };

    const setQuantity = (id: string, change: number) => {
        const line = cart.find((item) => item.id === id);
        if (!line) return;
        if (line.quantity + change <= 0) {
            removeFromCart(id);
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

    const startEdit = (item: CartItem) => {
        setEditingId(item.id);
        setMode(item.name);
        setSelected(item.items);
        setAnnouncement(`Editing ${item.name}.`);
        menuHeadingRef.current?.focus();
    };

    const addToCart = async () => {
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
            setEditingId(null);
            setAnnouncement(`Updated ${mode} in cart.`);
        } else {
            const item: CartItem = {
                id: crypto.randomUUID(),
                name: mode,
                price,
                quantity: 1,
                items: selected,
            };
            setCart((prev) => [...prev, item]);
            setAnnouncement(`Added ${mode} to cart.`);
        }
        setMode(null);
        setSelected([]);
    };

    const handleCheckout = async () => {
        if (cart.length === 0) return;
        try {
            const res = await apiFetch(
                "/orders",
                {
                    method: "POST",
                    body: JSON.stringify({
                        paymentMethod: "credit_card",
                        lines: cart
                            .filter((line) => line.quantity > 0)
                            .map((line) => ({
                                comboId: COMBO_IDS[line.name],
                                quantity: line.quantity,
                                menuItemIds: line.items.map(
                                    (name) =>
                                        menu.find(
                                            (m) => m.menuItemName === name,
                                        )!.menuItemId,
                                ),
                            })),
                    }),
                },
                { role },
            );

            if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
            await res.json();
            toast.add({
                title: "Order Placed!",
                type: "success",
            });
            setAnnouncement("Order placed successfully.");
            setCart([]);
        } catch (e) {
            console.error("Request failed:", e);
            toast.add({
                title: e instanceof Error ? e.message : "Checkout failed",
                type: "error",
            });
        }
    };

    // Cashier register keyboard shortcuts (Alt+key modifiers per WCAG 2.1.4)
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && mode !== null && !isEditableTarget(event.target)) {
                event.preventDefault();
                handleBack();
                return;
            }

            if (!event.altKey || event.ctrlKey || event.metaKey) return;

            const key = event.key.toLowerCase();

            if (key >= "1" && key <= "5") {
                const index = Number(key) - 1;
                if (index < ADD_BUTTONS.length) {
                    event.preventDefault();
                    selectMode(ADD_BUTTONS[index]);
                }
                return;
            }

            if (key === "a" && mode !== null) {
                event.preventDefault();
                void addToCart();
            } else if (key === "c" && mode === null && cart.length > 0) {
                event.preventDefault();
                void handleCheckout();
            } else if (key === "x" && (cart.length > 0 || mode !== null)) {
                event.preventDefault();
                handleClear();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    });

    const entreeHeadingSuffix =
        mode !== null && mode !== "Drink/App" && Number.isFinite(entreeLimit)
            ? ` (${selectedEntreeCount} of ${entreeLimit} selected)`
            : "";

    const sideHeadingSuffix =
        mode !== null && mode !== "Drink/App"
            ? ` (${selectedSideCount} of 1 selected)`
            : "";

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="theme-panda flex h-full w-full flex-col gap-4 bg-background p-4 md:flex-row"
        >
            <h1 className="sr-only">Cashier Register</h1>
            <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                {announcement}
            </div>

            {/* Cart: bottom third on mobile, left column on desktop */}
            <section
                aria-labelledby="cashier-cart-heading"
                className="order-last flex h-1/3 min-h-0 shrink-0 flex-col gap-2 md:order-first md:h-auto md:flex-1 md:gap-3"
            >
                <h2 id="cashier-cart-heading" className="text-xl font-bold text-foreground">
                    Cart
                </h2>

                <Card className="min-h-0 flex-1 overflow-y-auto">
                    {cart.length === 0 ? (
                        <p className="p-4 text-base text-muted-foreground">
                            Cart is empty
                        </p>
                    ) : (
                        <ul className="divide-y divide-border">
                            {cart.map((item) => {
                                const isEditingItem = editingId === item.id;
                                return (
                                    <li
                                        key={item.id}
                                        className={`flex flex-wrap items-center justify-between gap-2 p-3 ${
                                            isEditingItem
                                                ? "border-l-4 border-l-primary bg-muted"
                                                : ""
                                        }`}
                                    >
                                        <div className="flex min-w-0 flex-col">
                                            <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                                                <span>{item.name}</span>
                                                {isEditingItem && (
                                                    <span className="rounded-full bg-primary px-2 py-0.5 text-sm font-semibold text-primary-foreground">
                                                        Editing
                                                    </span>
                                                )}
                                            </h3>
                                            {item.items.length > 0 && (
                                                <span className="text-sm text-muted-foreground">
                                                    {item.items.join(", ")}
                                                </span>
                                            )}
                                            <span className="text-sm font-medium text-muted-foreground">
                                                ${item.price.toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                aria-label={`Edit ${item.name}`}
                                                onClick={() => startEdit(item)}
                                            >
                                                Edit
                                            </Button>
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                aria-label={`Remove ${item.name} from cart`}
                                                onClick={() => removeFromCart(item.id)}
                                            >
                                                Remove
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="icon-sm"
                                                aria-label={`Decrease quantity of ${item.name}`}
                                                onClick={() => setQuantity(item.id, -1)}
                                            >
                                                <Minus aria-hidden="true" />
                                            </Button>
                                            <span
                                                className="w-7 text-center text-base font-medium"
                                                aria-label={`Quantity: ${item.quantity}`}
                                            >
                                                {item.quantity}
                                            </span>
                                            <Button
                                                variant="outline"
                                                size="icon-sm"
                                                aria-label={`Increase quantity of ${item.name}`}
                                                onClick={() => setQuantity(item.id, 1)}
                                            >
                                                <Plus aria-hidden="true" />
                                            </Button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Card>

                <div className="flex items-center justify-between text-lg font-bold text-foreground">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                </div>

                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        size="lg"
                        className="flex-1"
                        disabled={cart.length === 0 && mode === null}
                        onClick={handleClear}
                    >
                        Clear
                    </Button>
                    <Button
                        size="lg"
                        className="flex-1"
                        disabled={mode === null && cart.length === 0}
                        onClick={mode === null ? handleCheckout : addToCart}
                    >
                        {mode === null
                            ? "Check Out"
                            : editingId
                              ? "Update"
                              : "Add"}
                    </Button>
                </div>
            </section>

            {/* Top two-thirds on mobile; on desktop this wrapper disappears (md:contents)
            so the add buttons and menu become columns 2 and 3 */}
            <div className="flex min-h-0 flex-[2] flex-col gap-2 md:contents">
                {/* Add buttons: hidden on mobile once one is chosen */}
                <section
                    aria-labelledby="cashier-sizes-heading"
                    className={`min-h-0 flex-1 flex-col gap-2 ${
                        mode !== null ? "hidden md:flex" : "flex"
                    }`}
                >
                    <h2 id="cashier-sizes-heading" className="text-xl font-bold text-foreground">
                        Meal Sizes
                    </h2>
                    <div className="flex min-h-0 flex-1 flex-col gap-2">
                        {ADD_BUTTONS.map((label, index) => {
                            const isSelected = mode === label;
                            return (
                                <Button
                                    key={label}
                                    variant={isSelected ? "default" : "secondary"}
                                    aria-pressed={isSelected}
                                    className="flex-1 justify-between px-4 text-base font-semibold"
                                    onClick={() => selectMode(label)}
                                >
                                    <span className="flex items-center gap-2">
                                        {isSelected && (
                                            <Check className="size-5 shrink-0" aria-hidden="true" />
                                        )}
                                        <span>Add {label}</span>
                                        {isSelected && (
                                            <span className="rounded-full bg-black/20 px-2 py-0.5 text-sm font-medium">
                                                Selected
                                            </span>
                                        )}
                                    </span>
                                    <span className="flex items-center gap-2">
                                        <kbd
                                            aria-hidden="true"
                                            className={`hidden rounded border px-1.5 py-0.5 font-mono text-sm sm:inline-block ${
                                                isSelected
                                                    ? "border-primary-foreground/60 bg-black/20 text-primary-foreground"
                                                    : "border-border bg-background text-muted-foreground"
                                            }`}
                                        >
                                            Alt+{index + 1}
                                        </kbd>
                                        <span>${PRICES[label].toFixed(2)}</span>
                                    </span>
                                </Button>
                            );
                        })}
                    </div>
                </section>

                {/* Menu: hidden on mobile until an add button is chosen */}
                <section
                    aria-labelledby="cashier-menu-heading"
                    className={`min-h-0 flex-1 flex-col gap-2 ${
                        mode === null ? "hidden md:flex" : "flex"
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <h2
                            id="cashier-menu-heading"
                            ref={menuHeadingRef}
                            tabIndex={-1}
                            className="text-xl font-bold text-foreground focus:outline-none"
                        >
                            {mode ? `Menu — ${mode}` : "Menu"}
                        </h2>
                        <Button
                            variant="outline"
                            size="sm"
                            className="md:hidden"
                            onClick={handleBack}
                        >
                            <ArrowLeft aria-hidden="true" />
                            Back
                        </Button>
                    </div>

                    {menuError && (
                        <div
                            role="alert"
                            aria-live="assertive"
                            className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
                        >
                            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                            <span>Error: {menuError}</span>
                        </div>
                    )}

                    {mode === null && (
                        <p className="text-sm text-muted-foreground">
                            Select a meal size to enable menu items.
                        </p>
                    )}

                    <Card className="min-h-0 flex-1 overflow-y-auto">
                        <CardHeader>
                            <CardTitle as="h3">Entrees{entreeHeadingSuffix}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {entrees.map((item) => {
                                const isSelected = selected.includes(item.menuItemName);
                                return (
                                    <MenuOptionButton
                                        key={item.menuItemId}
                                        item={item}
                                        isSelected={isSelected}
                                        disabled={
                                            mode === null ||
                                            mode === "Drink/App" ||
                                            (entreesFull && !isSelected)
                                        }
                                        onClick={() => toggleEntree(item.menuItemName)}
                                    />
                                );
                            })}
                        </CardContent>

                        <CardHeader>
                            <CardTitle as="h3">Sides{sideHeadingSuffix}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {sides.map((item) => {
                                const isSelected = selected.includes(item.menuItemName);
                                return (
                                    <MenuOptionButton
                                        key={item.menuItemId}
                                        item={item}
                                        isSelected={isSelected}
                                        disabled={
                                            mode === null ||
                                            mode === "Drink/App" ||
                                            (sidesFull && !isSelected)
                                        }
                                        onClick={() => toggleEntree(item.menuItemName)}
                                    />
                                );
                            })}
                        </CardContent>

                        <CardHeader>
                            <CardTitle as="h3">Appetizers</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {appetizers.map((item) => {
                                const isSelected = selected.includes(item.menuItemName);
                                return (
                                    <MenuOptionButton
                                        key={item.menuItemId}
                                        item={item}
                                        isSelected={isSelected}
                                        disabled={mode !== "Drink/App"}
                                        onClick={() => toggleEntree(item.menuItemName)}
                                    />
                                );
                            })}
                        </CardContent>

                        <CardHeader>
                            <CardTitle as="h3">Drinks</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {drink.map((item) => {
                                const isSelected = selected.includes(item.menuItemName);
                                return (
                                    <MenuOptionButton
                                        key={item.menuItemId}
                                        item={item}
                                        isSelected={isSelected}
                                        disabled={mode !== "Drink/App"}
                                        onClick={() => toggleEntree(item.menuItemName)}
                                    />
                                );
                            })}
                        </CardContent>
                    </Card>
                </section>
            </div>
        </main>
    );
}

export default CashierOrderScreen;
