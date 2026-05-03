import { z } from "zod";

export const buildAttachmentThumbnailUrlInputSchema = z.object({
  filePath: z.string().min(1),
});

export const buildAttachmentThumbnailUrlOutputSchema = z.object({
  url: z.string().startsWith("mailbox-thumbnail://"),
});

export type BuildAttachmentThumbnailUrlInput = z.infer<
  typeof buildAttachmentThumbnailUrlInputSchema
>;
export type BuildAttachmentThumbnailUrlOutput = z.infer<
  typeof buildAttachmentThumbnailUrlOutputSchema
>;
