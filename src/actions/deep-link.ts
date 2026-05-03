import type { DeepLinkTarget } from "@/ipc/deep-link/schemas";

export function subscribeToDeepLinkNavigation(
  callback: (target: DeepLinkTarget) => void
): () => void {
  return window.mailboxHost.onHostEvent((event) => {
    if (event.type === "deep-link") {
      callback(event.target);
    }
  });
}

export function subscribeToMailboxHostEvents(
  callback: Parameters<typeof window.mailboxHost.onHostEvent>[0]
): () => void {
  return window.mailboxHost.onHostEvent(callback);
}
