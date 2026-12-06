// The order screen as it was before the customer redesign (commit 7ca6dd75), kept for the
// cashier. Customer.tsx uses the redesigned OrderScreen.tsx; this file is not that file's
// ancestor any more, so a change to one does not reach the other.
import { useState, useEffect, useRef } from "react";
import { AlertCircle, ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/toast";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";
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
    const { price, itemName } = useMenuText();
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
            <span className="min-w-0 flex-1 truncate">{itemName(item.menuItemName)}</span>
            {item.premiumCharge > 0 && (
                <span className="ml-auto shrink-0 text-sm text-muted-foreground">
                    +{price(item.premiumCharge)}
                </span>
            )}
        </Button>
    );
}

// https://team-8-project-3.onrender.com/menu
// LIST OF MENU ITEMS CAN BE FOUND HERE

function CashierOrderScreen({ role }: { role: DevRole }) {
    const { t } = useTranslation();
    const { price, itemName, sizeName } = useMenuText();
    const [cart, setCart] = useState<CartItem[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [selected, setSelected] = useState<string[]>([]);
    const [menu, setMenu] = useState<MenuItem[]>([]);
    const [menuError, setMenuError] = useState<string | null>(null);
    const [comboPrices, setComboPrices] = useState<Record<number, number>>({});
    const [announcement, setAnnouncement] = useState("");
    const menuHeadingRef = useRef<HTMLHeadingElement>(null);

    // Inactive items are hidden from ordering
    const activeMenu = menu.filter((m) => m.isActive !== false);
    const entrees = activeMenu.filter((m) => m.menuItemType === "ENTREE");
    const sides = activeMenu.filter((m) => m.menuItemType === "SIDE");
    const appetizers = activeMenu.filter((m) => m.menuItemType === "APPETIZER");
    const drink = activeMenu.filter((m) => m.menuItemType === "DRINK");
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
            .then((data: MenuItem[]) => {
                setMenu(data);
                setMenuError(null);
            })
            .catch((error) => {
                console.error("Failed to fetch menu:", error);
                setMenuError(i18n.t("cashier.menuLoadFailed"));
            });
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
        setAnnouncement(t("order.announce.cleared"));
    };

    const handleBack = () => {
        setMode(null);
        setSelected([]);
        setEditingId(null);
        setAnnouncement(t("cashier.announce.returnedToSizes"));
    };

    const selectMode = (label: string) => {
        if (label !== mode) {
            setEditingId(null);
            setSelected([]);
        }
        setMode(label);
        setAnnouncement(t("cashier.announce.sizeSelected", { size: sizeName(label) }));
        menuHeadingRef.current?.focus();
    };

    const removeFromCart = (id: string) => {
        const line = cart.find((item) => item.id === id);
        if (!line) return;
        if (!window.confirm(t("order.confirm.removeLine", { name: sizeName(line.name) }))) return;
        setCart((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) {
            setEditingId(null);
            setMode(null);
            setSelected([]);
        }
        setAnnouncement(t("cashier.announce.removedFromCart", { name: sizeName(line.name) }));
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
        setAnnouncement(t("cashier.announce.editing", { name: sizeName(item.name) }));
        menuHeadingRef.current?.focus();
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
            setAnnouncement(t("cashier.announce.updatedInCart", { size: sizeName(mode) }));
        } else {
            const item: CartItem = {
                id: crypto.randomUUID(),
                name: mode,
                quantity: 1,
                items: selected,
            };
            setCart((prev) => [...prev, item]);
            setAnnouncement(t("cashier.announce.addedToCart", { size: sizeName(mode) }));
        }
        setMode(null);
        setSelected([]);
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
                    await errorMessage(res, t("order.toast.checkoutFailedStatus", { status: res.status })),
                );
            await res.json();
            toast.add({
                title: t("order.toast.orderPlaced"),
                type: "success",
            });
            setAnnouncement(t("order.announce.placed"));
            setCart([]);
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
            } else if (key === "c" && mode === null && cart.length > 0 && !submitting) {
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

    const showEntreeCount =
        mode !== null && mode !== "Drink" && Number.isFinite(entreeLimit);

    const showSideCount = mode !== null && mode !== "Drink" && mode !== "Single Item";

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
                    {t("cashier.cart")}
                </h2>

                <Card className="min-h-0 flex-1 overflow-y-auto">
                    {cart.length === 0 ? (
                        <p className="p-4 text-base text-muted-foreground">
                            {t("cashier.cartEmpty")}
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
                                                <span>{sizeName(item.name)}</span>
                                                {isEditingItem && (
                                                    <span className="rounded-full bg-primary px-2 py-0.5 text-sm font-semibold text-primary-foreground">
                                                        {t("cashier.editing")}
                                                    </span>
                                                )}
                                            </h3>
                                            {item.items.length > 0 && (
                                                <span className="text-sm text-muted-foreground">
                                                    {item.items.map(itemName).join(", ")}
                                                </span>
                                            )}
                                            {premiumTotal(item.items) > 0 && (
                                                <span className="text-sm font-medium text-primary">
                                                    {t("order.premiumAmount", { price: price(premiumTotal(item.items)) })}
                                                </span>
                                            )}
                                            <span className="text-sm font-medium text-muted-foreground">
                                                {price(unitPrice(item))}
                                            </span>
                                        </div>
                                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                aria-label={t("order.editItem", { name: sizeName(item.name) })}
                                                onClick={() => startEdit(item)}
                                            >
                                                {t("order.edit")}
                                            </Button>
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                aria-label={t("cashier.removeFromCart", { name: sizeName(item.name) })}
                                                onClick={() => removeFromCart(item.id)}
                                            >
                                                {t("order.remove")}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="icon-sm"
                                                aria-label={t("order.decreaseQuantity", { name: sizeName(item.name) })}
                                                onClick={() => setQuantity(item.id, -1)}
                                            >
                                                <Minus aria-hidden="true" />
                                            </Button>
                                            <span
                                                className="w-7 text-center text-base font-medium"
                                                aria-label={t("order.quantity", { count: item.quantity })}
                                            >
                                                {item.quantity}
                                            </span>
                                            <Button
                                                variant="outline"
                                                size="icon-sm"
                                                aria-label={t("order.increaseQuantity", { name: sizeName(item.name) })}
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

                <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-lg font-bold text-foreground">
                        <span>{t("order.total")}</span>
                        <span>{price(total)}</span>
                    </div>
                    {premiumCashTotal > 0 && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>{t("order.includesPremium")}</span>
                            <span>{price(premiumCashTotal)}</span>
                        </div>
                    )}
                </div>

                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        size="lg"
                        className="flex-1"
                        disabled={cart.length === 0 && mode === null}
                        onClick={handleClear}
                    >
                        {t("order.clear")}
                    </Button>
                    <Button
                        size="lg"
                        className="flex-1"
                        disabled={mode === null && (cart.length === 0 || submitting)}
                        onClick={mode === null ? handleCheckout : addToCart}
                    >
                        {mode === null
                            ? submitting
                                ? t("order.placingOrder")
                                : t("order.checkOut")
                            : editingId
                              ? t("cashier.update")
                              : t("cashier.add")}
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
                        {t("order.mealSizes")}
                    </h2>
                    <div className="flex min-h-0 flex-1 flex-col gap-2">
                        {ADD_BUTTONS.map((label, index) => {
                            const isSelected = mode === label;
                            const displayPrice = comboPrice(COMBO_IDS[label], PRICES[label]);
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
                                        <span>{t("cashier.addSize", { size: sizeName(label) })}</span>
                                        {isSelected && (
                                            <span className="rounded-full bg-black/20 px-2 py-0.5 text-sm font-medium">
                                                {t("order.selected")}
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
                                        <span>{price(displayPrice)}</span>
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
                            {mode ? t("cashier.menuFor", { size: sizeName(mode) }) : t("cashier.menu")}
                        </h2>
                        <Button
                            variant="outline"
                            size="sm"
                            className="md:hidden"
                            onClick={handleBack}
                        >
                            <ArrowLeft aria-hidden="true" />
                            {t("order.back")}
                        </Button>
                    </div>

                    {menuError && (
                        <div
                            role="alert"
                            aria-live="assertive"
                            className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
                        >
                            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                            <span>{t("errors.prefix", { message: menuError })}</span>
                        </div>
                    )}

                    <Card className="min-h-0 flex-1 overflow-y-auto">
                        {mode === null && (
                            <CardContent>
                                <p className="text-base text-muted-foreground">
                                    {t("cashier.chooseType")}
                                </p>
                            </CardContent>
                        )}
                        {showMainItems && (
                            <>
                                <CardHeader>
                                    <CardTitle as="h3">
                                        {showEntreeCount
                                            ? t("cashier.headingCount", {
                                                  label: t("order.groups.entrees"),
                                                  selected: selectedEntreeCount,
                                                  limit: entreeLimit,
                                              })
                                            : t("order.groups.entrees")}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-2">
                                    {entrees.map((item) => {
                                        const isSelected = selected.includes(item.menuItemName);
                                        return (
                                            <MenuOptionButton
                                                key={item.menuItemId}
                                                item={item}
                                                isSelected={isSelected}
                                                disabled={entreesFull && !isSelected}
                                                onClick={() => toggleEntree(item.menuItemName)}
                                            />
                                        );
                                    })}
                                </CardContent>

                                <CardHeader>
                                    <CardTitle as="h3">
                                        {showSideCount
                                            ? t("cashier.headingCount", {
                                                  label: t("order.groups.sides"),
                                                  selected: selectedSideCount,
                                                  limit: 1,
                                              })
                                            : t("order.groups.sides")}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-2">
                                    {sides.map((item) => {
                                        const isSelected = selected.includes(item.menuItemName);
                                        return (
                                            <MenuOptionButton
                                                key={item.menuItemId}
                                                item={item}
                                                isSelected={isSelected}
                                                disabled={sidesFull && !isSelected}
                                                onClick={() => toggleEntree(item.menuItemName)}
                                            />
                                        );
                                    })}
                                </CardContent>
                            </>
                        )}
                        {showAppetizers && (
                            <>
                                <CardHeader>
                                    <CardTitle as="h3">{t("order.groups.appetizers")}</CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-2">
                                    {appetizers.map((item) => {
                                        const isSelected = selected.includes(item.menuItemName);
                                        return (
                                            <MenuOptionButton
                                                key={item.menuItemId}
                                                item={item}
                                                isSelected={isSelected}
                                                disabled={false}
                                                onClick={() => toggleEntree(item.menuItemName)}
                                            />
                                        );
                                    })}
                                </CardContent>
                            </>
                        )}
                        {showDrinks && (
                            <>
                                <CardHeader>
                                    <CardTitle as="h3">{t("order.groups.drinks")}</CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-2">
                                    {drink.map((item) => {
                                        const isSelected = selected.includes(item.menuItemName);
                                        return (
                                            <MenuOptionButton
                                                key={item.menuItemId}
                                                item={item}
                                                isSelected={isSelected}
                                                disabled={false}
                                                onClick={() => toggleEntree(item.menuItemName)}
                                            />
                                        );
                                    })}
                                </CardContent>
                            </>
                        )}
                    </Card>
                </section>
            </div>
        </main>
    );
}

export default CashierOrderScreen;
