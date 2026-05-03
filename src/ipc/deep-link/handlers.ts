import { os } from "@orpc/server";
import { parseMailboxDeepLink } from "@/main/host/deep-link";
import { parseDeepLinkInputSchema, parseDeepLinkOutputSchema } from "./schemas";

export const parseDeepLink = os
  .input(parseDeepLinkInputSchema)
  .output(parseDeepLinkOutputSchema)
  .handler(({ input }) => ({
    target: parseMailboxDeepLink(input.url),
  }));
