import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";

interface CollapsibleCardProps {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function CollapsibleCard({
  title,
  description,
  defaultOpen = false,
  children,
}: CollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const panelId = `collapsible-${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`;

  return (
    <Card>
      <button
        type="button"
        className="w-full cursor-pointer text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
      >
        <CardHeader className="grid-cols-[1fr_auto]">
          <div>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          <ChevronDown
            aria-hidden="true"
            className={`size-5 self-center text-muted-foreground transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </CardHeader>
      </button>
      {isOpen && (
        <CardContent id={panelId} className="pt-4">
          {children}
        </CardContent>
      )}
    </Card>
  );
}
