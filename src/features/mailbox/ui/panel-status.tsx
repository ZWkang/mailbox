import { cn } from "@/utils/tailwind";

export function PanelStatus({
  destructive,
  label,
}: {
  destructive?: boolean;
  label: string;
}) {
  return (
    <div
      className={cn(
        "px-4 py-4 text-sm",
        destructive ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {label}
    </div>
  );
}
