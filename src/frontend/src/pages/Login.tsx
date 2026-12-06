import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { auth } from "../lib/firebase";
import { API_URL } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { homeForRole } from "../components/RequireRole";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

type Mode = "signin" | "register";

const ROLES = ["customer", "cashier", "kitchen", "manager"] as const;

const fieldClass =
    "mt-1 w-full min-h-11 rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const FIREBASE_ERRORS = {
    "auth/invalid-credential": "errors.invalidCredential",
    "auth/wrong-password": "errors.invalidCredential",
    "auth/user-not-found": "errors.invalidCredential",
    "auth/email-already-in-use": "errors.emailInUse",
    "auth/invalid-email": "errors.invalidEmail",
    "auth/weak-password": "errors.weakPassword",
    "auth/too-many-requests": "errors.tooManyRequests",
    "auth/network-request-failed": "errors.network",
} as const;

// Firebase errors are translated by code. Backend messages are shown as-is.
function describeError(err: unknown, t: TFunction) {
    if (err instanceof FirebaseError) {
        const key = FIREBASE_ERRORS[err.code as keyof typeof FIREBASE_ERRORS];
        return key ? t(key) : t("errors.generic");
    }
    if (err instanceof Error && err.message) {
        return err.message;
    }
    return t("errors.generic");
}

// Calls the backend with the signed-in user's token
async function backend(path: string, init: RequestInit = {}) {
    const token = await auth.currentUser!.getIdToken();
    return fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
    });
}

export default function Login() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user, role, loading, refresh } = useAuth();
    const [mode, setMode] = useState<Mode>("signin");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [phoneNumber, setPhoneNumber] = useState("");
    const [error, setError] = useState<unknown>(null);
    const [busy, setBusy] = useState(false);
    const [userRole, setUserRole] = useState("customer");

    // Signed in but no profile yet -> finish the profile
    const showProfile = !!user && !role && !loading;

    // Once the role is known, send them to their home page
    useEffect(() => {
        if (!loading && role) navigate(homeForRole[role], { replace: true });
    }, [role, loading, navigate]);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setError(null);
        setBusy(true);
        try {
            if (showProfile) {
                const res = await backend("/users", {
                    method: "POST",
                    body: JSON.stringify({
                        firstName,
                        lastName,
                        phoneNumber: phoneNumber || null,
                        userRole: userRole,
                    }),
                });
                if (!res.ok && res.status !== 409) throw new Error(await res.text());
                await refresh(); // reloads the role; the effect above redirects
            } else if (mode === "signin") {
                await signInWithEmailAndPassword(auth, email, password);
            } else {
                await createUserWithEmailAndPassword(auth, email, password);
            }
        } catch (err) {
            setError(err);
        } finally {
            setBusy(false);
        }
    }

    if (loading || (user && role)) {
        return (
            <main id="main-content" tabIndex={-1} className="min-h-screen flex items-center justify-center p-6">
                <p role="status" aria-live="polite" className="text-base text-muted-foreground">
                    {t("login.loading")}
                </p>
            </main>
        );
    }

    const errorText = error ? describeError(error, t) : "";

    const headingText = showProfile
        ? t("login.headingProfile")
        : mode === "signin"
          ? t("login.headingSignin")
          : t("login.headingRegister");

    return (
        <div className="min-h-screen bg-background">
            <a href="#main-content" className="skip-link">
                {t("common.skipToContent")}
            </a>
            <div className="fixed top-4 right-4 z-10">
                <LanguageSwitcher />
            </div>
            <main
                id="main-content"
                tabIndex={-1}
                className="min-h-screen flex items-center justify-center p-4"
            >
                <form
                    onSubmit={handleSubmit}
                    aria-labelledby="login-heading"
                    className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm"
                >
                    <div className="space-y-1">
                        <p className="text-sm font-semibold uppercase tracking-wide text-[#b81d13]">
                            Panda Express POS
                        </p>
                        <h1 id="login-heading" className="text-2xl font-bold text-foreground">
                            {headingText}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {showProfile
                                ? t("login.subtitleProfile")
                                : mode === "signin"
                                  ? t("login.subtitleSignin")
                                  : t("login.subtitleRegister")}
                        </p>
                    </div>

                    {!showProfile && (
                        <>
                            <div>
                                <label
                                    htmlFor="login-email"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    {t("login.email")}
                                </label>
                                <input
                                    id="login-email"
                                    className={fieldClass}
                                    type="email"
                                    autoComplete="email"
                                    value={email}
                                    required
                                    aria-invalid={Boolean(errorText)}
                                    aria-describedby={errorText ? "login-error" : undefined}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="login-password"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    {t("login.password")}
                                </label>
                                <input
                                    id="login-password"
                                    className={fieldClass}
                                    type="password"
                                    autoComplete={
                                        mode === "signin" ? "current-password" : "new-password"
                                    }
                                    value={password}
                                    required
                                    minLength={6}
                                    aria-invalid={Boolean(errorText)}
                                    aria-describedby={
                                        [
                                            mode === "register" ? "password-hint" : null,
                                            errorText ? "login-error" : null,
                                        ]
                                            .filter(Boolean)
                                            .join(" ") || undefined
                                    }
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                                {mode === "register" && (
                                    <p id="password-hint" className="mt-1 text-sm text-muted-foreground">
                                        {t("login.passwordHint")}
                                    </p>
                                )}
                            </div>
                        </>
                    )}

                    {showProfile && (
                        <>
                            <div>
                                <label
                                    htmlFor="profile-first-name"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    {t("login.firstName")}
                                </label>
                                <input
                                    id="profile-first-name"
                                    className={fieldClass}
                                    autoComplete="given-name"
                                    value={firstName}
                                    required
                                    onChange={(e) => setFirstName(e.target.value)}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="profile-last-name"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    {t("login.lastName")}
                                </label>
                                <input
                                    id="profile-last-name"
                                    className={fieldClass}
                                    autoComplete="family-name"
                                    value={lastName}
                                    required
                                    onChange={(e) => setLastName(e.target.value)}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="profile-phone"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    {t("login.phoneOptional")}
                                </label>
                                <input
                                    id="profile-phone"
                                    className={fieldClass}
                                    type="tel"
                                    autoComplete="tel"
                                    value={phoneNumber}
                                    onChange={(e) => setPhoneNumber(e.target.value)}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="profile-role"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    {t("login.accountRole")}
                                </label>
                                <select
                                    id="profile-role"
                                    className={fieldClass}
                                    value={userRole}
                                    onChange={(e) => setUserRole(e.target.value)}
                                >
                                    {ROLES.map((r) => (
                                        <option key={r} value={r}>
                                            {t(`roles.${r}`)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </>
                    )}

                    {errorText && (
                        <div
                            id="login-error"
                            role="alert"
                            aria-live="assertive"
                            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
                        >
                            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            <span>{t("errors.prefix", { message: errorText })}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        className="w-full min-h-11 rounded-lg bg-[#b81d13] px-4 py-2.5 text-base font-medium text-white transition-colors hover:bg-[#96160e] disabled:opacity-55 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        disabled={busy}
                    >
                        {busy
                            ? t("login.submitWait")
                            : showProfile
                              ? t("login.submitProfile")
                              : mode === "signin"
                                ? t("login.submitSignin")
                                : t("login.submitRegister")}
                    </button>

                    {!showProfile && (
                        <button
                            type="button"
                            className="w-full min-h-11 rounded-lg px-3 py-2 text-base font-medium text-foreground underline underline-offset-4 decoration-2 hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            onClick={() => {
                                setError(null);
                                setMode(mode === "signin" ? "register" : "signin");
                            }}
                        >
                            {mode === "signin"
                                ? t("login.switchToRegister")
                                : t("login.switchToSignin")}
                        </button>
                    )}
                </form>
            </main>
        </div>
    );
}
