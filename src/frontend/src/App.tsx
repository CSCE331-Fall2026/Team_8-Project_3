import { useEffect } from "react";
import { Link, Routes, Route, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Toaster } from "./components/ui/toast";
import UserLayout from "./components/UserLayout";
import RequireRole from "./components/RequireRole";
import Cashier from "./pages/Cashier";
import Customer from "./pages/Customer";
import Kitchen from "./pages/Kitchen";
import Login from "./pages/Login";
import Manager from "./pages/Manager";
import Profile from "./pages/Profile";

// Keys under app.pages for each route's browser tab title
const PAGE_TITLES: Record<string, string> = {
  "/": "signIn",
  "/customer": "customer",
  "/cashier": "cashier",
  "/staff": "kitchen",
  "/manager": "manager",
  "/profile": "profile",
};

function RouteTitleManager() {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  // t changes with the language, so the tab title updates when the language does
  useEffect(() => {
    const page = t(`app.pages.${PAGE_TITLES[pathname] ?? "notFound"}`);
    document.title = t("app.titleSuffix", { page });
  }, [pathname, t]);

  return null;
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">{t("app.notFoundHeading")}</h1>
      <p className="text-base text-muted-foreground">
        {t("app.notFoundBody")}
      </p>
      <p>
        <Link to="/" className="text-base font-medium text-foreground">
          {t("app.returnToSignIn")}
        </Link>
      </p>
    </main>
  );
}

export default function App() {
  return (
    <>
      <RouteTitleManager />
      <Routes>
        <Route element={<UserLayout />}>
          <Route element={<RequireRole allowedRoles={["cashier", "manager"]} />}>
            <Route path="/cashier" element={<Cashier />} />
          </Route>
          <Route element={<RequireRole allowedRoles={["customer", "cashier", "manager"]} />}>
            <Route path="/customer" element={<Customer />} />
          </Route>
          <Route element={<RequireRole allowedRoles={["kitchen", "manager"]} />}>
            <Route path="/staff" element={<Kitchen />} />
          </Route>
          <Route element={<RequireRole allowedRoles={["manager"]} />}>
            <Route path="/manager" element={<Manager />} />
          </Route>
          <Route element={<RequireRole allowedRoles={["customer", "cashier", "kitchen", "manager"]} />}>
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Route>
        <Route path="/" element={<Login />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster />
    </>
  );
}
