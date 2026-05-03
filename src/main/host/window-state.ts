import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const windowBoundsSchema = z.object({
  height: z.number().int().positive(),
  width: z.number().int().positive(),
  x: z.number().int(),
  y: z.number().int(),
});

export const savedWindowSchema = z.object({
  bounds: windowBoundsSchema,
  type: z.literal("main"),
  url: z.string().optional(),
});

export const windowStateSchema = z.object({
  lastFocusedUrl: z.string().optional(),
  windows: z.array(savedWindowSchema),
});

export type SavedWindow = z.infer<typeof savedWindowSchema>;
export type WindowState = z.infer<typeof windowStateSchema>;

export function getWindowStatePath(userDataPath: string): string {
  return path.join(userDataPath, "window-state.json");
}

export async function loadWindowState(filePath: string): Promise<WindowState> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return windowStateSchema.parse(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { windows: [] };
    }

    throw new Error(`Failed to load window state at ${filePath}.`, {
      cause: error,
    });
  }
}

export async function saveWindowState(
  filePath: string,
  state: WindowState
): Promise<WindowState> {
  const parsed = windowStateSchema.parse(state);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");

  return parsed;
}
