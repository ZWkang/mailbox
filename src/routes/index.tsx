import { createFileRoute } from "@tanstack/react-router";
import { MailboxPage } from "@/features/mailbox/ui/mailbox-page";

export const Route = createFileRoute("/")({
  component: MailboxPage,
});
