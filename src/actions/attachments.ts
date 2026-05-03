import { ipc } from "@/ipc/manager";

export async function buildAttachmentThumbnailUrl(
  filePath: string
): Promise<string> {
  const result = await ipc.client.attachments.buildThumbnailUrl({ filePath });
  return result.url;
}
