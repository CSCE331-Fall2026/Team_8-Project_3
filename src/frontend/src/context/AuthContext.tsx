import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import { API_URL } from "../lib/api";

export type Role = "customer" | "cashier" | "manager" | "kitchen";

const ROLES: Role[] = ["customer", "cashier", "manager", "kitchen"];

interface AuthState {
  user: User | null;
  role: Role | null; // null with a user = signed in but no (active) profile
  loading: boolean;
  refresh: () => Promise<void>; // call after POST /users creates a profile
}


const AuthContext = createContext<AuthState>({
  user: null,
  role: null,
  loading: true,
  refresh: async () => {},
});

async function fetchRole(user: User): Promise<Role | null> {
  const token = await user.getIdToken();
  const res = await fetch(`${API_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null; // no profile (or soft-deleted)
  if (!res.ok) throw new Error(`GET /users/me failed: ${res.status}`);
  const profile = await res.json();
  // The enum serializes as "MANAGER" etc., so normalize to lowercase
  const role = String(profile.userRole).toLowerCase() as Role;
  return ROLES.includes(role) ? role : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRole = useCallback(async (u: User | null) => {
    if (!u) {
      setRole(null);
      return;
    }
    try {
      setRole(await fetchRole(u));
    } catch (err) {
      console.error(err);
      setRole(null);
    }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setLoading(true);
      setUser(u);
      await loadRole(u);
      setLoading(false);
    });
  }, [loadRole]);

  const refresh = useCallback(async () => {
    setLoading(true);
    await loadRole(auth.currentUser);
    setLoading(false);
  }, [loadRole]);

  return (
    <AuthContext.Provider value={{ user, role, loading, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);