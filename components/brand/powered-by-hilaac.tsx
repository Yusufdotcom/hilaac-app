import Image from "next/image";
import { cn } from "@/lib/utils";
import { getAppUrl } from "@/lib/app-url";

type PoweredByHilaacProps = {
  variant?: "light" | "dark";
  className?: string;
};

export function PoweredByHilaac({ variant = "light", className }: PoweredByHilaacProps) {
  return (
    <footer className={cn("flex justify-center", className)}>
      <a
        href={getAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-1.5 text-xs transition-opacity hover:opacity-80",
          variant === "dark"
            ? "text-white/50 hover:text-white/70"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Image
          src="/logo-icon.png"
          alt=""
          width={16}
          height={16}
          className="h-4 w-4 object-contain"
          aria-hidden="true"
        />
        <span>Powered by Hilaac Smart Solution</span>
      </a>
    </footer>
  );
}
