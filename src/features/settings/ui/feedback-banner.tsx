import { CheckCircle2 } from "lucide-react";
import type { FeedbackState } from "./types";

export function FeedbackBanner({ feedback }: { feedback: FeedbackState }) {
  if (feedback.status === "idle") {
    return null;
  }

  if (feedback.status === "loading") {
    return (
      <div
        className="rounded-md bg-muted px-3 py-2 text-muted-foreground text-xs"
        role="status"
      >
        {feedback.label}
      </div>
    );
  }

  if (feedback.status === "error") {
    return (
      <div
        className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-xs"
        role="alert"
      >
        {feedback.error}
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-2 rounded-md bg-success/10 px-3 py-2 text-success text-xs"
      role="status"
    >
      <CheckCircle2 className="size-3.5" />
      <span>{feedback.message}</span>
    </div>
  );
}
