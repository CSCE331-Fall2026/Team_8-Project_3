import { Navigate, Outlet } from "react-router-dom";
import { type Role, useAuth } from "../context/AuthContext";

export const homeForRole: Record<Role, string> = {
  customer: "/customer",
  cashier: "/cashier",
  kitchen: "/staff",
  manager: "/manager",
};

function Forbidden() {
  return (
    <div className="p-4 space-y-2">
      <h1 className="text-2xl font-bold">403 - Forbidden</h1>
      <p>Your account doesn't have access to this page.</p>
    </div>
  );
}

export default function RequireRole({ allowedRoles }: { allowedRoles: Role[] }) {
  const { user, role, loading } = useAuth();

  if (loading) return <p className="p-4">Loading...</p>;
  if (!user) return <Navigate to="/" replace />;
  if (!role) return <p className="p-4">No profile found for this account.</p>;
  if (!allowedRoles.includes(role)) {
    return <Forbidden/>;
  }

  return <Outlet />;
}