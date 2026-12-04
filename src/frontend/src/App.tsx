import { Routes, Route } from "react-router-dom";
import { Toaster } from "./components/ui/toast";
import UserLayout from "./components/UserLayout";
import RequireRole from "./components/RequireRole";
import Cashier from "./pages/Cashier";
import Customer from "./pages/Customer";
import Kitchen from "./pages/Kitchen";
import Login from "./pages/Login";
import Manager from "./pages/Manager";
import Profile from "./pages/Profile";

export default function App() {
  return (
    <>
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
        <Route path="*" element={<p className="p-4">Page not found</p>} />
      </Routes>
      <Toaster />
    </>
  );
}
