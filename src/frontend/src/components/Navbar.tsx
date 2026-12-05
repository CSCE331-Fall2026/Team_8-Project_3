import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";

export interface NavbarLink {
  label: string;
  to: string;
}

interface NavbarProps {
  logo?: ReactNode;
  brand?: string;
  subtitle?: string;
  links?: NavbarLink[];
  userName?: string;
  actions?: ReactNode;
}

export function Navbar({
  logo,
  brand,
  subtitle,
  links = [],
  userName,
  actions,
}: NavbarProps) {
  return (
    <header className="relative z-20 shrink-0 border-b-4 border-neutral-900 bg-primary text-white">
      <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6 lg:px-8">
        {(logo || brand || subtitle) && (
          <Link
            to={links[0]?.to ?? "/"}
            className="group mr-auto flex items-center gap-4 rounded-lg text-white no-underline outline-none hover:underline hover:underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {logo && <span className="grid shrink-0 place-items-center">{logo}</span>}
            {(brand || subtitle) && (
              <span>
                {brand && (
                  <span className="block text-xl font-black uppercase leading-none tracking-tight text-white">
                    {brand}
                  </span>
                )}
                {subtitle && (
                  <span className="mt-1 block text-sm font-bold uppercase tracking-[0.12em] text-white">
                    {subtitle}
                  </span>
                )}
              </span>
            )}
          </Link>
        )}

        {links.length > 0 && (
          <nav
            aria-label="Primary navigation"
            className="order-3 flex w-full gap-1.5 overflow-x-auto lg:order-2 lg:ml-4 lg:w-auto"
          >
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  [
                    "min-h-10 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white",
                    isActive
                      ? "bg-white text-foreground underline underline-offset-4 decoration-2"
                      : "text-white underline underline-offset-4 decoration-white/60 hover:bg-black/25 hover:decoration-white",
                  ].join(" ")
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        )}

        {(userName || actions) && (
          <div className="order-2 ml-auto flex items-center gap-3 lg:order-3">
            {userName && (
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-white">
                  Signed in as <span className="font-bold">{userName}</span>
                </p>
              </div>
            )}
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
