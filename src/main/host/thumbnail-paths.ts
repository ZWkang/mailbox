import path from "node:path";

const THUMBNAIL_SCHEME = "mailbox-thumbnail";

export function getAttachmentCacheRoot(userDataPath: string): string {
  return path.join(userDataPath, "attachments");
}

export function isPathInsideRoot(filePath: string, rootPath: string): boolean {
  const resolvedFile = path.resolve(filePath);
  const resolvedRoot = path.resolve(rootPath);
  const relative = path.relative(resolvedRoot, resolvedFile);

  return (
    relative === "" ||
    (!!relative && !(relative.startsWith("..") || path.isAbsolute(relative)))
  );
}

export function buildAttachmentThumbnailUrl(
  filePath: string,
  attachmentRoot: string
): string {
  if (!path.isAbsolute(filePath)) {
    throw new Error("Attachment thumbnail path must be absolute.");
  }

  if (!isPathInsideRoot(filePath, attachmentRoot)) {
    throw new Error(
      "Attachment thumbnail path is outside the attachment cache."
    );
  }

  return `${THUMBNAIL_SCHEME}://attachment/${encodeURIComponent(
    path.resolve(filePath)
  )}`;
}

export function createThumbnailCacheKey(
  filePath: string,
  mtime: number
): string {
  return `${path.resolve(filePath)}:${mtime}`;
}
