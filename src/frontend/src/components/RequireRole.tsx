import { Link, Navigate, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { type Role, useAuth } from "../context/AuthContext";

export const homeForRole: Record<Role, string> = {
  customer: "/customer",
  cashier: "/cashier",
  kitchen: "/staff",
  manager: "/manager",
};

function Forbidden({ role }: { role: Role }) {
  const { t } = useTranslation();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl p-6 space-y-3">
      <h1 className="text-2xl font-bold">{t("access.forbiddenHeading")}</h1>
      <p className="text-base text-muted-foreground">
        {t("access.forbiddenBody")}
      </p>
      <p>
        <Link to={homeForRole[role]} className="text-base font-medium text-foreground">
          {t("access.goHome")}
        </Link>
      </p>
    </main>
  );
}

export default function RequireRole({ allowedRoles }: { allowedRoles: Role[] }) {
  const { t } = useTranslation();
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <main id="main-content" tabIndex={-1} className="p-6">
        <p role="status" aria-live="polite" className="text-base text-muted-foreground">
          {t("access.loading")}
        </p>
      </main>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  if (!role) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl p-6 space-y-3">
        <h1 className="text-2xl font-bold">{t("access.profileRequired")}</h1>
        <p role="alert" className="text-base text-muted-foreground">
          {t("access.noProfile")}
        </p>
        <p>
          <Link to="/" className="text-base font-medium text-foreground">
            {t("access.finishProfile")}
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
