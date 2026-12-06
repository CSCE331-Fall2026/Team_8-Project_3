import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Gift, Pencil } from "lucide-react";
import { Button } from "../components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { useTranslation } from "react-i18next";
import { CustomerOrderHistory } from "../components/CustomerOrderHistory";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";

interface User {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  userRole: string;
  createdAt: string;
  rewardsPoints: number | null;
}

const HOME: Record<string, string> = {
  manager: "/manager",
  cashier: "/cashier",
  kitchen: "/staff",
  customer: "/customer",
};

const POINTS_PER_DOLLAR_REDEEMED = 10;

const inputClass =
  "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function Profile() {
  const { t } = useTranslation();
  const { price, points: formatPoints } = useMenuText();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/users/me", {}, { role: "customer" });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        setUser(await res.json());
      } catch (e) {
        console.error("Request failed:", e);
        setError(i18n.t("profile.loadFailed"));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const startEditing = useCallback(() => {
    if (!user) return;
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setPhoneNumber(user.phoneNumber ?? "");
    setSaveError(null);
    setSaved(false);
    setIsEditing(true);
  }, [user]);

  // Alt+E starts editing, Escape cancels editing
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isEditing && !isSaving) {
        event.preventDefault();
        setIsEditing(false);
      } else if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "e" &&
        !isEditing &&
        user
      ) {
        event.preventDefault();
        startEditing();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEditing, isSaving, startEditing, user]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSaving(true);
    setSaveError(null);

    try {
      const res = await apiFetch(`/users/${user.userId}`, {
        method: "PUT",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phoneNumber: phoneNumber.trim() || null,
          userRole: user.userRole.toLowerCase(),
        }),
      });
      if (!res.ok) throw new Error((await res.text()) || `${res.status} ${res.statusText}`);
      setUser(await res.json());
      setIsEditing(false);
      setSaved(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : t("profile.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const role = user?.userRole.toLowerCase() ?? "customer";
  const points = user?.rewardsPoints ?? 0;
  const initials = user ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() : "";

  return (
    <main id="main-content" tabIndex={-1} className="min-h-full w-full bg-background p-4">
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("profile.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("profile.subtitle")}</p>
          </div>
          <Button variant="outline" onClick={() => navigate(HOME[role] ?? "/customer")}>
            <ArrowLeft aria-hidden="true" />
            {t("order.back")}
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("errors.prefix", { message: error })}</span>
          </div>
        )}

        {isLoading && (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            {t("profile.loading")}
          </p>
        )}

        {user && (
          <div className="grid gap-4">
            <Card>
              <CardContent className="flex items-center gap-4">
                <div
                  aria-hidden="true"
                  className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground"
                >
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold text-foreground">
                    {user.firstName} {user.lastName}
                  </h2>
                  <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                  <span className="mt-1 inline-block rounded-full border border-border bg-muted px-2.5 py-0.5 text-sm font-medium capitalize text-foreground">
                    {t(`roles.${role}`, { defaultValue: role })}
                  </span>
                </div>
              </CardContent>
            </Card>

            {role === "customer" && (
              <Card>
                <CardHeader>
                  <CardTitle as="h2" className="flex items-center gap-2">
                    <Gift className="size-5" aria-hidden="true" />
                    {t("profile.rewardsTitle")}
                  </CardTitle>
                  <CardDescription>
                    {t("profile.rewardsDescription")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("profile.pointsAvailable")}</p>
                    <p className="mt-1 text-2xl font-bold text-foreground">
                      {formatPoints(points)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t("profile.worthAbout")}</p>
                    <p className="mt-1 text-2xl font-bold text-foreground">
                      {price(points / POINTS_PER_DOLLAR_REDEEMED)}
                    </p>
                    <p className="text-sm text-muted-foreground">{t("profile.towardMenuItems")}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle as="h2">{t("profile.accountDetails")}</CardTitle>
                {!isEditing && (
                  <CardAction>
                    <Button variant="outline" size="sm" onClick={startEditing}>
                      <Pencil aria-hidden="true" />
                      {t("order.edit")}
                    </Button>
                  </CardAction>
                )}
              </CardHeader>
              <CardContent>
                {saved && !isEditing && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="mb-3 flex items-center gap-1.5 text-sm font-medium text-green-800"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    {t("profile.updated")}
                  </p>
                )}

                {isEditing ? (
                  <form onSubmit={handleSave} className="grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-sm font-medium text-foreground">
                        {t("login.firstName")}
                        <input
                          className={inputClass}
                          autoComplete="given-name"
                          value={firstName}
                          required
                          maxLength={50}
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                      </label>
                      <label className="grid gap-1 text-sm font-medium text-foreground">
                        {t("login.lastName")}
                        <input
                          className={inputClass}
                          autoComplete="family-name"
                          value={lastName}
                          required
                          maxLength={50}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      </label>
                    </div>
                    <label className="grid gap-1 text-sm font-medium text-foreground">
                      {t("profile.phoneOptional")}
                      <input
                        className={inputClass}
                        type="tel"
                        autoComplete="tel"
                        value={phoneNumber}
                        maxLength={16}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                      />
                    </label>

                    {saveError && (
                      <p
                        role="alert"
                        aria-live="assertive"
                        className="flex items-center gap-1.5 text-sm font-medium text-destructive"
                      >
                        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                        <span>{t("errors.prefix", { message: saveError })}</span>
                      </p>
                    )}

                    <div className="flex gap-2">
                      <Button type="submit" disabled={isSaving}>
                        {isSaving ? t("profile.saving") : t("profile.saveChanges")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isSaving}
                        onClick={() => setIsEditing(false)}
                      >
                        {t("order.cancel")}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm font-medium text-muted-foreground">{t("profile.name")}</dt>
                      <dd className="text-base text-foreground">
                        {user.firstName} {user.lastName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-muted-foreground">{t("profile.email")}</dt>
                      <dd className="break-all text-base text-foreground">{user.email}</dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-muted-foreground">{t("profile.phone")}</dt>
                      <dd className="text-base text-foreground">
                        {user.phoneNumber || t("profile.notProvided")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-muted-foreground">{t("profile.memberSince")}</dt>
                      <dd className="text-base text-foreground">{formatDate(user.createdAt)}</dd>
                    </div>
                  </dl>
                )}
              </CardContent>
            </Card>

            {role === "customer" && <CustomerOrderHistory currentPoints={points} />}
          </div>
        )}
      </div>
    </main>
  );
}

export default Profile;
