import { useCallback, useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Home, Keyboard, LogOut, User as UserIcon } from "lucide-react";
import { auth } from "../lib/firebase";
import { API_URL } from "../lib/api";
import { isEditableTarget } from "../lib/shortcuts";
import { useAuth } from "../context/AuthContext";
import { homeForRole } from "./RequireRole";
import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";
import { Button } from "./ui/button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useTranslation } from "react-i18next";

export default function UserLayout() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { role } = useAuth();
    const [name, setName] = useState("");
    const [shortcutsOpen, setShortcutsOpen] = useState(false);

    const homePath = role ? homeForRole[role] : "/";

    // Look up the signed-in user's name whenever the auth state or page changes
    useEffect(() => {
        return onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setName("");
                return;
            }
            try {
                const token = await user.getIdToken();
                const res = await fetch(`${API_URL}/users/me`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const me = await res.json();
                    setName(`${me.firstName} ${me.lastName}`);
                }
            } catch {
                // leave the name blank if the lookup fails
            }
        });
    }, [pathname]);

    const closeShortcuts = useCallback(() => setShortcutsOpen(false), []);

    // Global keyboard shortcuts (Alt+key modifiers per WCAG 2.1.4)
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.altKey && !event.ctrlKey && !event.metaKey) {
                const key = event.key.toLowerCase();
                if (key === "h" && role) {
                    event.preventDefault();
                    navigate(homeForRole[role]);
                } else if (key === "p") {
                    event.preventDefault();
                    navigate("/profile");
                } else if (key === "m") {
                    event.preventDefault();
                    const main = document.getElementById("main-content");
                    main?.focus();
                } else if (event.key === "/" || event.key === "?") {
                    event.preventDefault();
                    setShortcutsOpen((prev) => !prev);
                }
            } else if (
                event.key === "?" &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !isEditableTarget(event.target)
            ) {
                event.preventDefault();
                setShortcutsOpen((prev) => !prev);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [navigate, role]);

    async function handleSignOut() {
        await signOut(auth);
        navigate("/");
    }

    return (
        <div className="flex h-screen flex-col">
            <a href="#main-content" className="skip-link">
                {t("common.skipToContent")}
            </a>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-2">
                <div className="flex items-center gap-3">
                    <span className="text-base font-semibold text-foreground">
                        Panda Express POS
                    </span>
                    <span className="text-sm text-muted-foreground" aria-label={t("layout.signedInUser")}>
                        {name || t("layout.notSignedIn")}
                    </span>
                </div>
                <nav aria-label={t("layout.primaryNavigation")} className="flex flex-wrap items-center gap-2">
                    {role && (
                        <Button
                            variant={pathname === homePath ? "secondary" : "outline"}
                            size="sm"
                            nativeButton={false}
                            render={
                                <Link
                                    to={homePath}
                                    aria-current={pathname === homePath ? "page" : undefined}
                                />
                            }
                        >
                            <Home aria-hidden="true" />
                            <span className={pathname === homePath ? "underline underline-offset-4 decoration-2" : ""}>
                                {t("layout.home")}
                            </span>
                        </Button>
                    )}
                    <Button
                        variant={pathname === "/profile" ? "secondary" : "outline"}
                        size="sm"
                        nativeButton={false}
                        render={
                            <Link
                                to="/profile"
                                aria-current={pathname === "/profile" ? "page" : undefined}
                            />
                        }
                    >
                        <UserIcon aria-hidden="true" />
                        <span className={pathname === "/profile" ? "underline underline-offset-4 decoration-2" : ""}>
                            {t("layout.profile")}
                        </span>
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShortcutsOpen(true)}
                        aria-haspopup="dialog"
                        aria-expanded={shortcutsOpen}
                    >
                        <Keyboard aria-hidden="true" />
                        {t("layout.shortcuts")}
                    </Button>
                    <LanguageSwitcher />
                    <Button variant="outline" size="sm" onClick={handleSignOut}>
                        <LogOut aria-hidden="true" />
                        {t("layout.signOut")}
                    </Button>
                </nav>
            </header>
            {/* relative: absolutely positioned children (sr-only text) stay inside this scroller
                instead of stretching the whole document and leaving a blank strip below the layout */}
            <div className="relative min-h-0 flex-1 overflow-auto">
                <Outlet />
            </div>
            <KeyboardShortcutsDialog
                open={shortcutsOpen}
                onClose={closeShortcuts}
                pathname={pathname}
            />
        </div>
    );
}
