"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Native share sheet where there is one, otherwise copies the link. */
export function ShareButton({
  path,
  title,
  label,
  copiedMessage,
}: {
  path: string;
  title: string;
  label: string;
  copiedMessage: string;
}) {
  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // Dismissed by the user.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(copiedMessage);
    } catch {
      toast.error(url);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="h-12 w-12 rounded-xl"
      aria-label={label}
      title={label}
      onClick={share}
    >
      <Share2 className="h-5 w-5" />
    </Button>
  );
}
