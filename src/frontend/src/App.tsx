import { useEffect } from "react";
import { Link, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "./components/ui/toast";
import UserLayout from "./components/UserLayout";
import RequireRole from "./components/RequireRole";
import Cashier from "./pages/Cashier";
import Customer from "./pages/Customer";
import Kitchen from "./pages/Kitchen";
import Login from "./pages/Login";
import Manager from "./pages/Manager";
import Profile from "./pages/Profile";

const PAGE_TITLES: Record<string, string> = {
  "/": "Sign In | Panda Express POS",
  "/customer": "Customer Order | Panda Express POS",
  "/cashier": "Cashier Register | Panda Express POS",
  "/staff": "Kitchen Inventory | Panda Express POS",
  "/manager": "Manager Dashboard | Panda Express POS",
  "/profile": "My Profile | Panda Express POS",
};

function RouteTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = PAGE_TITLES[pathname] ?? "Page Not Found | Panda Express POS";
  }, [pathname]);

  return null;
}

function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">404 – Page not found</h1>
      <p className="text-base text-muted-foreground">
        The page you requested does not exist or may have moved.
      </p>
      <p>
        <Link to="/" className="text-base font-medium text-foreground">
          Return to sign in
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
