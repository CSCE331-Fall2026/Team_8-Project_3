import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
} from "firebase/auth";
import { AlertCircle } from "lucide-react";
import { auth } from "../lib/firebase";
import { API_URL } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { homeForRole } from "../components/RequireRole";

type Mode = "signin" | "register";

const ROLES = [
    { value: "customer", label: "Customer" },
    { value: "cashier", label: "Cashier" },
    { value: "kitchen", label: "Kitchen" },
    { value: "manager", label: "Manager" },
];

const fieldClass =
    "mt-1 w-full min-h-11 rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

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
    const navigate = useNavigate();
    const { user, role, loading, refresh } = useAuth();
    const [mode, setMode] = useState<Mode>("signin");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [phoneNumber, setPhoneNumber] = useState("");
    const [error, setError] = useState("");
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
        setError("");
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
            setError(err instanceof Error ? err.message : "Something went wrong");
        } finally {
            setBusy(false);
        }
    }

    if (loading || (user && role)) {
        return (
            <main id="main-content" tabIndex={-1} className="min-h-screen flex items-center justify-center p-6">
                <p role="status" aria-live="polite" className="text-base text-muted-foreground">
                    Loading your account...
                </p>
            </main>
        );
    }

    const headingText = showProfile
        ? "Finish your profile"
        : mode === "signin"
          ? "Sign in"
          : "Create account";

    return (
        <div className="min-h-screen bg-background">
            <a href="#main-content" className="skip-link">
                Skip to main content
            </a>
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
                                ? "Tell us your name and role to finish setting up your account."
                                : mode === "signin"
                                  ? "Enter your email and password to continue."
                                  : "Create a new account with an email and password."}
                        </p>
                    </div>

                    {!showProfile && (
                        <>
                            <div>
                                <label
                                    htmlFor="login-email"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    Email address
                                </label>
                                <input
                                    id="login-email"
                                    className={fieldClass}
                                    type="email"
                                    autoComplete="email"
                                    value={email}
                                    required
                                    aria-invalid={Boolean(error)}
                                    aria-describedby={error ? "login-error" : undefined}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="login-password"
                                    className="block text-sm font-medium text-foreground"
                                >
                                    Password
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
                                    aria-invalid={Boolean(error)}
                                    aria-describedby={
                                        [
                                            mode === "register" ? "password-hint" : null,
                                            error ? "login-error" : null,
                                        ]
                                            .filter(Boolean)
                                            .join(" ") || undefined
                                    }
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                                {mode === "register" && (
                                    <p id="password-hint" className="mt-1 text-sm text-muted-foreground">
                                        Must be at least 6 characters.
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
                                    First name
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
                                    Last name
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
                                    Phone number (optional)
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
                                    Account role
                                </label>
                                <select
                                    id="profile-role"
                                    className={fieldClass}
                                    value={userRole}
                                    onChange={(e) => setUserRole(e.target.value)}
                                >
                                    {ROLES.map((r) => (
                                        <option key={r.value} value={r.value}>
                                            {r.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </>
                    )}

                    {error && (
                        <div
                            id="login-error"
                            role="alert"
                            aria-live="assertive"
                            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
                        >
                            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            <span>Error: {error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        className="w-full min-h-11 rounded-lg bg-[#b81d13] px-4 py-2.5 text-base font-medium text-white transition-colors hover:bg-[#96160e] disabled:opacity-55 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        disabled={busy}
                    >
                        {busy
                            ? "Please wait..."
                            : showProfile
                              ? "Save and continue"
                              : mode === "signin"
                                ? "Sign in"
                                : "Create account"}
                    </button>

                    {!showProfile && (
                        <button
                            type="button"
                            className="w-full min-h-11 rounded-lg px-3 py-2 text-base font-medium text-foreground underline underline-offset-4 decoration-2 hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            onClick={() => {
                                setError("");
                                setMode(mode === "signin" ? "register" : "signin");
                            }}
                        >
                            {mode === "signin"
                                ? "New here? Create an account"
                                : "Have an account? Sign in"}
                        </button>
                    )}
                </form>
            </main>
        </div>
    );
}
