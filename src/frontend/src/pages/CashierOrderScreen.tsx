// The order screen as it was before the customer redesign (commit 7ca6dd75), kept for the
// cashier. Customer.tsx uses the redesigned OrderScreen.tsx; this file is not that file's
// ancestor any more, so a change to one does not reach the other.
import { useState, useEffect } from "react";
import { Button } from "../components/ui/button";
import { Checkbox } from "../components/ui/checkbox";
import { toast } from "../components/ui/toast";
import { apiFetch } from "../lib/api";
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
    "Drink",
];

// Fallback prices, used only until /combos loads (server prices win)
const PRICES: Record<string, number> = {
    Bowl: 8.99,
    Plate: 10.99,
    "Bigger Plate": 12.99,
    "Single Item": 4.99,
    Drink: 2.5,
};

// Combo IDs as they exist in the DB (checked against /combos on load)
const COMBO_IDS: Record<string, number> = {
    Bowl: 1,
    Plate: 2,
    "Bigger Plate": 3,
    "Single Item": 4,
    Drink: 5,
};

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
};

// https://team-8-project-3.onrender.com/menu
// LIST OF MENU ITEMS CAN BE FOUND HERE

function CashierOrderScreen({ role }: { role: DevRole }) {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [selected, setSelected] = useState<string[]>([]);
    const [menu, setMenu] = useState<MenuItem[]>([]);
    const [comboPrices, setComboPrices] = useState<Record<number, number>>({});
    const entrees = menu.filter((m) => m.menuItemType === "ENTREE");
    const sides = menu.filter((m) => m.menuItemType === "SIDE");
    const appetizers = menu.filter((m) => m.menuItemType === "APPETIZER");
    const drink = menu.filter((m) => m.menuItemType === "DRINK");
    const [mode, setMode] = useState<string | null>(null);

    const findItem = (name: string) => menu.find((m) => m.menuItemName === name);

    // Server price for a combo; falls back to the hardcoded price until /combos loads
    // (or if the combo has no price, e.g. A la carte is 0 in the DB)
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

    const premiumTotal = (itemNames: string[]) =>
        itemNames.reduce(
            (sum, name) => sum + (findItem(name)?.premiumCharge ?? 0),
            0,
        );

    // Price of one unit of a cart line, premiums included
    const unitPrice = (line: CartItem) =>
        basePrice(line.name, line.items) + premiumTotal(line.items);

    const total = cart.reduce(
        (sum, line) => sum + unitPrice(line) * line.quantity,
        0,
    );
    const premiumCashTotal = cart.reduce(
        (sum, line) => sum + premiumTotal(line.items) * line.quantity,
        0,
    );

    const selectedSideCount = sides.filter((s) =>
        selected.includes(s.menuItemName),
    ).length;
    // Single Item replaces its one pick instead of filling up
    const sidesFull = mode !== "Single Item" && selectedSideCount >= 1;
    const selectedEntreeCount = entrees.filter((e) =>
        selected.includes(e.menuItemName),
    ).length;

    const entreeLimit = mode === null ? 0 : (CAPACITY[mode] ?? Infinity);
    const entreesFull = selectedEntreeCount >= entreeLimit;
    // Item types that can't be added to the current product are hidden entirely
    const showMainItems = mode !== null && mode !== "Drink";
    const showAppetizers = mode === "Single Item";
    const showDrinks = mode === "Drink";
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
            .then((data: { comboId: number; price: number }[]) => {
                const prices: Record<number, number> = {};
                for (const combo of data) {
                    if (combo.price != null)
                        prices[combo.comboId] = Number(combo.price);
                }
                setComboPrices(prices);

                // Flag any hardcoded combo ID that the DB doesn't have
                const missing = Object.entries(COMBO_IDS).filter(
                    ([, id]) => !data.some((combo) => combo.comboId === id),
                );
                if (missing.length > 0) {
                    console.error(
                        "Combo IDs not found in /combos:",
                        missing.map(([name, id]) => `${name} (${id})`).join(", "),
                    );
                }
            })
            .catch((error) => console.error("Failed to fetch combos:", error));
    }, []);

    console.log(entrees);

    // Usage (inside an async function or top-level module):

    // Single Item holds exactly one item; picking another replaces it
    const toggleEntree = (name: string) =>
        setSelected((prev) => {
            if (prev.includes(name)) return prev.filter((n) => n !== name);
            return mode === "Single Item" ? [name] : [...prev, name];
        });

    const handleClear = () => {
        setCart([]);
        setSelected([]);
        setMode(null);
        setEditingId(null);
    };

    const handleBack = () => {
        setMode(null);
        setSelected([]);
        setEditingId(null);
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
    };

    const addToCart = async () => {
        if (mode === null) return;

        if (editingId) {
            setCart((prev) =>
                prev.map((line) =>
                    line.id === editingId
                        ? { ...line, name: mode, items: selected }
                        : line,
                ),
            );
            setEditingId(null);
        } else {
            const item: CartItem = {
                id: crypto.randomUUID(),
                name: mode,
                quantity: 1,
                items: selected,
            };
            setCart((prev) => [...prev, item]);
        }
        setMode(null);
        setSelected([]);
    };

    /*

    BOWL(1, "Bowl", 1, 1, 0, 0),
    PLATE(2, "Plate", 1, 2, 0, 0),
    BIGGER_PLATE(3, "Bigger Plate", 1, 3, 0, 0),
    A_LA_CARTE(4, "A La Carte", 0, 0, 0, 0),
    DRINK(5, "Drink", 0, 0, 1, 0),
    BOWL_COMBO(6, "Bowl Combo", 1, 1, 1, 0),
    PLATE_COMBO(7, "Plate Combo", 1, 2, 1, 0),
    BIGGER_PLATE_COMBO(8, "Bigger Plate Combo", 1, 3, 1, 0),
    APPETIZER(9, "Appetizer", 0, 0, 0, 1);

    */

    // Drink lines bundle several drinks, but each drink is its own combo
    const orderLines = (line: CartItem) => {
        const items = line.items.map((name) => findItem(name)!);
        if (line.name !== "Drink") {
            return [
                {
                    comboId: COMBO_IDS[line.name],
                    quantity: line.quantity,
                    menuItemIds: items.map((item) => item.menuItemId),
                },
            ];
        }
        return items.map((item) => ({
            comboId: COMBO_IDS.Drink,
            quantity: line.quantity,
            menuItemIds: [item.menuItemId],
        }));
    };

    const handleCheckout = async () => {
        if (cart.length === 0 || submitting) return;
        setSubmitting(true);
        try {
            //const token = await getToken();
            const res = await apiFetch(
                "/orders",
                {
                    method: "POST",
                    body: JSON.stringify({
                        paymentMethod: "credit_card",
                        lines: cart
                            .filter((line) => line.quantity > 0)
                            .flatMap(orderLines),
                    }),
                },
                { role },
            );

            if (!res.ok)
                throw new Error(
                    await errorMessage(res, `Checkout failed (${res.status})`),
                );
            console.log("Order placed:", await res.json());
            toast.add({
                title: "Order Placed!",
                type: "success",
            });
            setCart([]);
        } catch (e) {
            console.error("Request failed:", e);
            toast.add({
                title: e instanceof Error ? e.message : "Checkout failed",
                type: "error",
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex h-full w-full flex-col gap-4 p-4 md:flex-row">
            {/* Cart: bottom third on mobile, left column on desktop */}
            <div className="order-last flex h-1/3 min-h-0 shrink-0 flex-col gap-2 md:order-first md:h-auto md:flex-1 md:gap-3">
                <h2 className="text-xl font-semibold">Cart</h2>

                <Card className="min-h-0 flex-1 overflow-y-auto">
                    {cart.length === 0 ? (
                        <p className="p-4 text-sm text-muted-foreground">
                            Cart is empty
                        </p>
                    ) : (
                        cart.map((item) => (
                            <div
                                key={item.id}
                                className={`flex items-center justify-between gap-2 border-b p-3 last:border-b-0 ${
                                    editingId === item.id ? "bg-muted" : ""
                                }`}
                            >
                                <div className="flex flex-col">
                                    <span className="font-medium">
                                        {item.name}
                                    </span>
                                    {item.items.length > 0 && (
                                        <span className="text-sm text-muted-foreground">
                                            {item.items.join(", ")}
                                        </span>
                                    )}
                                    {premiumTotal(item.items) > 0 && (
                                        <span className="text-sm font-medium text-primary">
                                            +${premiumTotal(item.items).toFixed(2)} premium
                                        </span>
                                    )}
                                    <span className="text-sm text-muted-foreground">
                                        ${unitPrice(item).toFixed(2)}
                                    </span>
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => startEdit(item)}
                                    >
                                        Edit
                                    </Button>
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => removeFromCart(item.id)}
                                    >
                                        Remove
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setQuantity(item.id, -1)}
                                    >
                                        -
                                    </Button>
                                    <span className="w-6 text-center">
                                        {item.quantity}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setQuantity(item.id, 1)}
                                    >
                                        +
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </Card>

                <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-lg font-semibold">
                        <span>Total</span>
                        <span>${total.toFixed(2)}</span>
                    </div>
                    {premiumCashTotal > 0 && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>Includes premium charges</span>
                            <span>${premiumCashTotal.toFixed(2)}</span>
                        </div>
                    )}
                </div>

                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        className="flex-1"
                        onClick={handleClear}
                    >
                        Clear
                    </Button>
                    <Button
                        className="flex-1"
                        disabled={mode === null && submitting}
                        onClick={mode === null ? handleCheckout : addToCart}
                    >
                        {mode === null
                            ? submitting
                                ? "Placing order..."
                                : "Check Out"
                            : editingId
                              ? "Update"
                              : "Add"}
                    </Button>
                </div>
            </div>

            {/* Top two-thirds on mobile; on desktop this wrapper disappears (md:contents)
            so the add buttons and menu become columns 2 and 3 */}
            <div className="flex min-h-0 flex-[2] flex-col gap-2 md:contents">
                {/* Add buttons: hidden on mobile once one is chosen */}
                <div
                    className={`min-h-0 flex-1 flex-col gap-2 ${
                        mode !== null ? "hidden md:flex" : "flex"
                    }`}
                >
                    {ADD_BUTTONS.map((label) => (
                        <Button
                            key={label}
                            variant={mode === label ? "default" : "secondary"}
                            className="flex-1 text-base"
                            onClick={() => {
                                if (label !== mode) {
                                    setEditingId(null);
                                    setSelected([]);
                                }
                                setMode(label);
                            }}
                        >
                            Add {label}
                        </Button>
                    ))}
                </div>

                {/* Menu: hidden on mobile until an add button is chosen */}
                <div
                    className={`min-h-0 flex-1 flex-col gap-2 ${
                        mode === null ? "hidden md:flex" : "flex"
                    }`}
                >
                    <Button
                        variant="outline"
                        className="self-start md:hidden"
                        onClick={handleBack}
                    >
                        ← Back
                    </Button>

                    <Card className="min-h-0 flex-1 overflow-y-auto">
                        {mode === null && (
                            <CardContent>
                                <p className="text-sm text-muted-foreground">
                                    Choose an item type to start.
                                </p>
                            </CardContent>
                        )}
                        {showMainItems && (
                            <>
                        <CardHeader>
                            <CardTitle>Entrees</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {entrees.map((item) => (
                                <Button
                                    key={item.menuItemId}
                                    variant="outline"
                                    className="justify-start gap-3"
                                    disabled={
                                        entreesFull &&
                                        !selected.includes(item.menuItemName)
                                    }
                                    onClick={() =>
                                        toggleEntree(item.menuItemName)
                                    }
                                >
                                    <Checkbox
                                        checked={selected.includes(
                                            item.menuItemName,
                                        )}
                                        className="pointer-events-none"
                                        tabIndex={-1}
                                    />
                                    {item.menuItemName}
                                    {item.premiumCharge > 0 && (
                                        <span className="ml-auto text-sm text-muted-foreground">
                                            +${item.premiumCharge.toFixed(2)}
                                        </span>
                                    )}
                                </Button>
                            ))}
                        </CardContent>
                        <CardHeader>
                            <CardTitle>Sides</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {sides.map((item) => (
                                <Button
                                    key={item.menuItemId}
                                    variant="outline"
                                    className="justify-start gap-3"
                                    disabled={
                                        sidesFull &&
                                        !selected.includes(item.menuItemName)
                                    }
                                    onClick={() =>
                                        toggleEntree(item.menuItemName)
                                    }
                                >
                                    <Checkbox
                                        checked={selected.includes(
                                            item.menuItemName,
                                        )}
                                        className="pointer-events-none"
                                        tabIndex={-1}
                                    />
                                    {item.menuItemName}
                                    {item.premiumCharge > 0 && (
                                        <span className="ml-auto text-sm text-muted-foreground">
                                            +${item.premiumCharge.toFixed(2)}
                                        </span>
                                    )}
                                </Button>
                            ))}
                        </CardContent>
                            </>
                        )}
                        {showAppetizers && (
                            <>
                        <CardHeader>
                            <CardTitle>Appetizers</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {appetizers.map((item) => (
                                <Button
                                    key={item.menuItemId}
                                    variant="outline"
                                    className="justify-start gap-3"
                                    onClick={() =>
                                        toggleEntree(item.menuItemName)
                                    }
                                >
                                    <Checkbox
                                        checked={selected.includes(
                                            item.menuItemName,
                                        )}
                                        className="pointer-events-none"
                                        tabIndex={-1}
                                    />
                                    {item.menuItemName}
                                    {item.premiumCharge > 0 && (
                                        <span className="ml-auto text-sm text-muted-foreground">
                                            +${item.premiumCharge.toFixed(2)}
                                        </span>
                                    )}
                                </Button>
                            ))}
                        </CardContent>
                            </>
                        )}
                        {showDrinks && (
                            <>
                        <CardHeader>
                            <CardTitle>Drinks</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {drink.map((item) => (
                                <Button
                                    key={item.menuItemId}
                                    variant="outline"
                                    className="justify-start gap-3"
                                    onClick={() =>
                                        toggleEntree(item.menuItemName)
                                    }
                                >
                                    <Checkbox
                                        checked={selected.includes(
                                            item.menuItemName,
                                        )}
                                        className="pointer-events-none"
                                        tabIndex={-1}
                                    />
                                    {item.menuItemName}
                                    {item.premiumCharge > 0 && (
                                        <span className="ml-auto text-sm text-muted-foreground">
                                            +${item.premiumCharge.toFixed(2)}
                                        </span>
                                    )}
                                </Button>
                            ))}
                        </CardContent>
                            </>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}

export default CashierOrderScreen;