import { Link, Navigate, Outlet } from "react-router-dom";
import { type Role, useAuth } from "../context/AuthContext";

export const homeForRole: Record<Role, string> = {
  customer: "/customer",
  cashier: "/cashier",
  kitchen: "/staff",
  manager: "/manager",
};

function Forbidden({ role }: { role: Role }) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl p-6 space-y-3">
      <h1 className="text-2xl font-bold">403 – Forbidden</h1>
      <p className="text-base text-muted-foreground">
        Your account does not have access to this page.
      </p>
      <p>
        <Link to={homeForRole[role]} className="text-base font-medium text-foreground">
          Go to your home page
        </Link>
      </p>
    </main>
  );
}

export default function RequireRole({ allowedRoles }: { allowedRoles: Role[] }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <main id="main-content" tabIndex={-1} className="p-6">
        <p role="status" aria-live="polite" className="text-base text-muted-foreground">
          Loading account permissions...
        </p>
      </main>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  if (!role) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl p-6 space-y-3">
        <h1 className="text-2xl font-bold">Profile required</h1>
        <p role="alert" className="text-base text-muted-foreground">
          No active profile was found for this account.
        </p>
        <p>
          <Link to="/" className="text-base font-medium text-foreground">
            Finish setting up your profile
          </Link>
        </p>
      </main>
    );
  }
  if (!allowedRoles.includes(role)) {
    return <Forbidden role={role} />;
  }

  return <Outlet />;
}
