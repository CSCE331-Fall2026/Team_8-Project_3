import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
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
  headingLevel?: "h2" | "h3" | "h4";
  children: ReactNode;
}

export function CollapsibleCard({
  title,
  description,
  defaultOpen = false,
  headingLevel = "h2",
  children,
}: CollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const id = useId();
  const headingId = `${id}-heading`;
  const panelId = `${id}-panel`;

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle as={headingLevel} id={headingId}>
          <button
            type="button"
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left text-foreground outline-none hover:text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen((open) => !open)}
          >
            <span>{title}</span>
            <ChevronDown
              aria-hidden="true"
              className={`size-5 shrink-0 text-foreground transition-transform ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {isOpen && (
        <CardContent
          id={panelId}
          role="region"
          aria-labelledby={headingId}
          className="pt-2"
        >
          {children}
        </CardContent>
      )}
    </Card>
  );
}
