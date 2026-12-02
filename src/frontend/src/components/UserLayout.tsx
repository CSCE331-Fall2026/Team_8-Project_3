import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { LogOut } from "lucide-react";
import { auth } from "../lib/firebase";
import { API_URL } from "../lib/api";
import pandaExpressLogo from "../assets/PX Logo_Lockup_No Registered R_0.png";
import { Navbar } from "./Navbar";
import { Button } from "./ui/button";

const pageSubtitles: Record<string, string> = {
    "/customer": "Guest Ordering",
    "/cashier": "Cashier Station",
    "/staff": "Kitchen & Inventory",
    "/manager": "Manager Dashboard",
};

export default function UserLayout() {
    const navigate = useNavigate();
    const location = useLocation();
    const [name, setName] = useState("");

    // Look up the signed-in user's name whenever the auth state changes
    useEffect(() => {
        return onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setName("");
                return;
            }
            try {
                const token = await user.getIdToken();
                const res = await fetch(`${API_URL}/users/me`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const me = await res.json();
                    setName(`${me.firstName} ${me.lastName}`);
                }
            } catch {
                // leave the name blank if the lookup fails
            }
        });
    }, []);

    async function handleSignOut() {
        await signOut(auth);
        navigate("/");
    }

    return (
        <div className="flex h-screen flex-col bg-background">
            <Navbar
                logo={
                    <img
                        src={pandaExpressLogo}
                        alt="Panda Express"
                        className="h-16 w-16 object-contain"
                    />
                }
                subtitle={pageSubtitles[location.pathname] ?? "Team Operations"}
                userName={name}
                actions={
                    <Button
                        variant="outline"
                        size="sm"
                        className="border-white/30 bg-white/10 text-white hover:bg-white hover:text-neutral-950"
                        onClick={handleSignOut}
                    >
                        <LogOut />
                        Sign out
                    </Button>
                }
            />
            <div className="min-h-0 flex-1 overflow-auto bg-white">
                <Outlet />
            </div>
        </div>
    );
}