"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  RANGE_PRESETS,
  rangeToSearch,
  type DashboardRangeSelection,
} from "./dashboard-range";

/** Starts from the period on screen, so it follows the presets too. */
function CustomRange({
  from,
  to,
  active,
  onApply,
}: {
  from: string;
  to: string;
  active: boolean;
  onApply: (next: DashboardRangeSelection) => void;
}) {
  const t = useTranslations("admin.dashboard.range");
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);

  const applyCustom = (event: FormEvent) => {
    event.preventDefault();
    if (customFrom && customTo && customFrom <= customTo) {
      onApply({ kind: "custom", from: customFrom, to: customTo });
    }
  };

  return (
    <form onSubmit={applyCustom} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="range-from" className="text-xs text-muted-foreground">
          {t("from")}
        </Label>
        <Input
          id="range-from"
          type="date"
          value={customFrom}
          max={customTo || undefined}
          onChange={(e) => setCustomFrom(e.target.value)}
          className="h-9 w-40"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="range-to" className="text-xs text-muted-foreground">
          {t("to")}
        </Label>
        <Input
          id="range-to"
          type="date"
          value={customTo}
          min={customFrom || undefined}
          onChange={(e) => setCustomTo(e.target.value)}
          className="h-9 w-40"
        />
      </div>
      <Button
        type="submit"
        variant={active ? "default" : "outline"}
        disabled={!customFrom || !customTo || customFrom > customTo}
      >
        {t("apply")}
      </Button>
    </form>
  );
}

/**
 * The one filter row, above everything it scopes. A change re-renders the
 * server page; until it arrives the old numbers stay, dimmed.
 */
export function DashboardFrame({
  selection,
  from,
  to,
  children,
}: {
  selection: DashboardRangeSelection;
  /** The period actually shown, for the custom inputs. */
  from: string;
  to: string;
  children: ReactNode;
}) {
  const t = useTranslations("admin.dashboard.range");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const go = (next: DashboardRangeSelection) =>
    startTransition(() => router.push(`/admin${rangeToSearch(next)}`, { scroll: false }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label={t("label")} className="inline-flex rounded-md border bg-background p-0.5">
          {RANGE_PRESETS.map((days) => {
            const active = selection.kind === "preset" && selection.days === days;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => go({ kind: "preset", days })}
                className={cn(
                  "rounded px-3 py-1.5 text-sm",
                  active ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t("lastDays", { days })}
              </button>
            );
          })}
        </div>
        <CustomRange key={`${from}-${to}`} from={from} to={to} active={selection.kind === "custom"} onApply={go} />
      </div>

      <div aria-busy={pending} className={cn("transition-opacity", pending && "opacity-50")}>
        {children}
      </div>
    </div>
  );
}
