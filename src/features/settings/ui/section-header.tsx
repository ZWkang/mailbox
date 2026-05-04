import type { ReactNode } from "react";

export function SectionHeader({
  description,
  icon,
  title,
}: {
  description: string;
  icon: ReactNode;
  title: string;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="font-medium text-sm">{title}</h2>
        <p className="mt-1 text-muted-foreground text-xs leading-5">
          {description}
        </p>
      </div>
    </div>
  );
}
