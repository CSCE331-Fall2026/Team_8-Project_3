import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Gift, Pencil } from "lucide-react";
import { Button } from "../components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { apiFetch } from "../lib/api";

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

// Combos cost 90 points per dollar of menu price
const POINTS_PER_DOLLAR_REDEEMED = 90;

const inputClass =
  "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function Profile() {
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
        setError("Failed to load your profile");
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const startEditing = () => {
    if (!user) return;
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setPhoneNumber(user.phoneNumber ?? "");
    setSaveError(null);
    setSaved(false);
    setIsEditing(true);
  };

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
      setSaveError(e instanceof Error ? e.message : "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  const role = user?.userRole.toLowerCase() ?? "customer";
  const points = user?.rewardsPoints ?? 0;
  const initials = user ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() : "";

  return (
    <main className="min-h-full w-full bg-background p-4">
      <div className="mx-auto max-w-3xl">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">My Profile</h1>
            <p className="text-sm text-muted-foreground">Account details and rewards</p>
          </div>
          <Button variant="outline" onClick={() => navigate(HOME[role] ?? "/customer")}>
            <ArrowLeft />
            Back
          </Button>
        </header>

        {error && (
          <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {isLoading && (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading profile...</p>
        )}

        {user && (
          <div className="grid gap-4">
            <Card>
              <CardContent className="flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xl font-semibold">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                  <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-xs font-medium capitalize">
                    {role}
                  </span>
                </div>
              </CardContent>
            </Card>

            {role === "customer" && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Gift className="size-4" />
                    Rewards
                  </CardTitle>
                  <CardDescription>Earn 10 points for every $1 you spend.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Points balance</p>
                    <p className="mt-1 text-2xl font-semibold">{points.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Worth about</p>
                    <p className="mt-1 text-2xl font-semibold">
                      ${(points / POINTS_PER_DOLLAR_REDEEMED).toFixed(2)}
                    </p>
                    <p className="text-xs text-muted-foreground">toward menu items</p>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Account details</CardTitle>
                {!isEditing && (
                  <CardAction>
                    <Button variant="outline" size="sm" onClick={startEditing}>
                      <Pencil />
                      Edit
                    </Button>
                  </CardAction>
                )}
              </CardHeader>
              <CardContent>
                {saved && !isEditing && (
                  <p className="mb-3 text-sm text-green-700">Profile updated.</p>
                )}

                {isEditing ? (
                  <form onSubmit={handleSave} className="grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-sm">
                        First name
                        <input className={inputClass} value={firstName} required maxLength={50}
                               onChange={(e) => setFirstName(e.target.value)} />
                      </label>
                      <label className="grid gap-1 text-sm">
                        Last name
                        <input className={inputClass} value={lastName} required maxLength={50}
                               onChange={(e) => setLastName(e.target.value)} />
                      </label>
                    </div>
                    <label className="grid gap-1 text-sm">
                      Phone (optional)
                      <input className={inputClass} type="tel" value={phoneNumber} maxLength={16}
                             onChange={(e) => setPhoneNumber(e.target.value)} />
                    </label>

                    {saveError && <p className="text-sm text-destructive">{saveError}</p>}

                    <div className="flex gap-2">
                      <Button type="submit" disabled={isSaving}>
                        {isSaving ? "Saving..." : "Save changes"}
                      </Button>
                      <Button type="button" variant="outline" disabled={isSaving}
                              onClick={() => setIsEditing(false)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Name</dt>
                      <dd>{user.firstName} {user.lastName}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Email</dt>
                      <dd className="break-all">{user.email}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Phone</dt>
                      <dd>{user.phoneNumber || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Member since</dt>
                      <dd>{formatDate(user.createdAt)}</dd>
                    </div>
                  </dl>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}

export default Profile;
