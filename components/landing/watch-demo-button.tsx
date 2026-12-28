"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function WatchDemoButton({
  className,
  label = "Watch Demo",
}: {
  className?: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleWatchDemo() {
    setLoading(true);
    try {
      // Same gated, rate-limited server route as "Try demo" (the old browser RPC
      // was revoked from anon/authenticated and always failed).
      const res = await fetch("/api/demo/create", { method: "POST" });
      const data = (await res.json()) as { success?: boolean; slug?: string; error?: string };
      if (!res.ok || !data.success || !data.slug) {
        toast.error(data.error ?? "Couldn't start the demo. Please try again.");
        return;
      }
      toast.success("Demo restaurant ready! It self-deletes in 24 hours.");
      router.push(`/order/${data.slug}`);
    } catch (err) {
      console.error(err);
      toast.error("Couldn't start the demo. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleWatchDemo}
      disabled={loading}
      className={cn("landing-btn-ghost-lg disabled:opacity-50", className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {label}
    </button>
  );
}
