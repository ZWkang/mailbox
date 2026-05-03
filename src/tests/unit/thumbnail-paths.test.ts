import path from "node:path";
import {
  buildAttachmentThumbnailUrl,
  createThumbnailCacheKey,
  getAttachmentCacheRoot,
  isPathInsideRoot,
} from "@/main/host/thumbnail-paths";

test("builds thumbnail URLs only for files under the attachment cache", () => {
  const root = getAttachmentCacheRoot("/tmp/mailbox-user-data");
  const filePath = path.join(root, "account-1", "message-1", "invoice.png");

  expect(isPathInsideRoot(filePath, root)).toBe(true);
  expect(buildAttachmentThumbnailUrl(filePath, root)).toBe(
    `mailbox-thumbnail://attachment/${encodeURIComponent(path.resolve(filePath))}`
  );
});

test("rejects relative and outside attachment thumbnail paths", () => {
  const root = getAttachmentCacheRoot("/tmp/mailbox-user-data");

  expect(() => buildAttachmentThumbnailUrl("invoice.png", root)).toThrow(
    "must be absolute"
  );
  expect(() =>
    buildAttachmentThumbnailUrl("/tmp/other/invoice.png", root)
  ).toThrow("outside the attachment cache");
});

test("uses path and mtime as the thumbnail cache key", () => {
  const filePath = "/tmp/mailbox-user-data/attachments/a.png";

  expect(createThumbnailCacheKey(filePath, 12)).toBe(
    `${path.resolve(filePath)}:12`
  );
});
