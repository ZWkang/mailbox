import { os } from "@orpc/server";
import { buildAttachmentThumbnailUrl } from "@/main/host/thumbnail-paths";
import { ipcContext } from "../context";
import {
  buildAttachmentThumbnailUrlInputSchema,
  buildAttachmentThumbnailUrlOutputSchema,
} from "./schemas";

export const buildThumbnailUrl = os
  .use(ipcContext.hostContext)
  .input(buildAttachmentThumbnailUrlInputSchema)
  .output(buildAttachmentThumbnailUrlOutputSchema)
  .handler(({ context, input }) => ({
    url: buildAttachmentThumbnailUrl(input.filePath, context.attachmentRoot),
  }));
