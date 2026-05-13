import { useMemo } from "react";
import { cn } from "@/utils/tailwind";

type LoadingVariant = "bars" | "dots" | "ring";

const LOADING_VARIANTS: LoadingVariant[] = ["dots", "bars", "ring"];

export function PanelStatus({
  centered,
  destructive,
  label,
  loading,
}: {
  centered?: boolean;
  destructive?: boolean;
  label: string;
  loading?: boolean;
}) {
  const loadingVariant = useMemo(
    () => LOADING_VARIANTS[Math.floor(Math.random() * LOADING_VARIANTS.length)],
    []
  );

  return (
    <div
      aria-live={loading ? "polite" : undefined}
      className={cn(
        "text-sm",
        centered
          ? "flex min-h-0 flex-1 items-center justify-center px-4 py-6 text-center"
          : "px-4 py-4",
        destructive ? "text-destructive" : "text-muted-foreground"
      )}
      role={loading ? "status" : undefined}
    >
      <div className="flex flex-col items-center gap-3">
        {loading && <LoadingAnimation variant={loadingVariant} />}
        <span>{label}</span>
      </div>
    </div>
  );
}

function LoadingAnimation({ variant }: { variant: LoadingVariant }) {
  if (variant === "ring") {
    return (
      <span
        aria-hidden="true"
        className="size-7 animate-spin rounded-full border border-muted-foreground/20 border-t-muted-foreground/70"
        data-loading-animation
      />
    );
  }

  if (variant === "bars") {
    return (
      <span
        aria-hidden="true"
        className="flex h-7 items-end gap-1"
        data-loading-animation
      >
        {[0, 1, 2, 3].map((item) => (
          <span
            className="h-3 w-1 animate-pulse rounded-full bg-muted-foreground/60"
            key={item}
            style={{ animationDelay: `${item * 120}ms` }}
          />
        ))}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-7 items-center gap-1.5"
      data-loading-animation
    >
      {[0, 1, 2].map((item) => (
        <span
          className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70"
          key={item}
          style={{ animationDelay: `${item * 120}ms` }}
        />
      ))}
    </span>
  );
}
