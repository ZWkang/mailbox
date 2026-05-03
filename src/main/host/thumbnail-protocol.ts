import fs from "node:fs/promises";
import path from "node:path";
import { nativeImage, protocol } from "electron";
import { thumbnailLog } from "./logger";
import { createThumbnailCacheKey, isPathInsideRoot } from "./thumbnail-paths";

const THUMBNAIL_SIZE = 64;
const MAX_CACHE_ENTRIES = 200;
const THUMBNAIL_SCHEME = "mailbox-thumbnail";

const IMAGE_EXTENSIONS = new Set([
  "bmp",
  "gif",
  "heic",
  "heif",
  "ico",
  "jpeg",
  "jpg",
  "png",
  "tif",
  "tiff",
  "webp",
]);

const OS_THUMBNAIL_EXTENSIONS = new Set(["ai", "pdf", "psd", "svg"]);
const ALL_PREVIEWABLE = new Set([
  ...IMAGE_EXTENSIONS,
  ...OS_THUMBNAIL_EXTENSIONS,
]);

const thumbnailCache = new Map<string, { data: Buffer; mtime: number }>();

function evictCacheIfNeeded(): void {
  while (thumbnailCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = thumbnailCache.keys().next().value;
    if (!oldestKey) {
      return;
    }
    thumbnailCache.delete(oldestKey);
  }
}

async function generateThumbnail(
  filePath: string,
  extension: string
): Promise<Buffer | null> {
  const supportsOsThumbnails =
    process.platform === "darwin" || process.platform === "win32";

  if (supportsOsThumbnails) {
    const thumbnail = await nativeImage.createThumbnailFromPath(filePath, {
      height: THUMBNAIL_SIZE,
      width: THUMBNAIL_SIZE,
    });
    if (!thumbnail.isEmpty()) {
      return thumbnail.toPNG();
    }
  }

  if (!IMAGE_EXTENSIONS.has(extension)) {
    return null;
  }

  const image = nativeImage.createFromPath(filePath);
  if (image.isEmpty()) {
    return null;
  }

  return image
    .resize({
      height: THUMBNAIL_SIZE,
      width: THUMBNAIL_SIZE,
    })
    .toPNG();
}

export function registerThumbnailScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      privileges: {
        corsEnabled: true,
        standard: true,
        stream: true,
        supportFetchAPI: true,
      },
      scheme: THUMBNAIL_SCHEME,
    },
  ]);
}

export function registerThumbnailHandler(attachmentRoot: string): void {
  protocol.handle(THUMBNAIL_SCHEME, async (request) => {
    const url = new URL(request.url);
    const filePath = decodeURIComponent(url.pathname.slice(1));

    if (!path.isAbsolute(filePath)) {
      return new Response("Thumbnail path must be absolute.", { status: 400 });
    }

    if (!isPathInsideRoot(filePath, attachmentRoot)) {
      thumbnailLog.warn("Blocked thumbnail outside attachment root", {
        attachmentRoot,
        filePath,
      });
      return new Response("Thumbnail path is outside attachment cache.", {
        status: 403,
      });
    }

    const extension = path.extname(filePath).slice(1).toLowerCase();
    if (!ALL_PREVIEWABLE.has(extension)) {
      return new Response("Attachment type is not previewable.", {
        status: 404,
      });
    }

    const stat = await fs.stat(filePath);
    const cacheKey = createThumbnailCacheKey(filePath, stat.mtimeMs);
    const cached = thumbnailCache.get(cacheKey);
    if (cached) {
      return new Response(new Uint8Array(cached.data), {
        headers: {
          "Cache-Control": "max-age=3600",
          "Content-Type": "image/png",
        },
      });
    }

    const data = await generateThumbnail(filePath, extension);
    if (!data) {
      return new Response("Thumbnail generation failed.", {
        status: 404,
      });
    }

    thumbnailCache.set(cacheKey, {
      data,
      mtime: stat.mtimeMs,
    });
    evictCacheIfNeeded();

    return new Response(new Uint8Array(data), {
      headers: {
        "Cache-Control": "max-age=3600",
        "Content-Type": "image/png",
      },
    });
  });
}
