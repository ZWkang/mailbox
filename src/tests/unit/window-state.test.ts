import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  loadWindowState,
  saveWindowState,
  type WindowState,
} from "@/main/host/window-state";

async function createTempFile(name: string): Promise<string> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "mailbox-window-"));
  return path.join(directory, name);
}

test("returns an empty window state when no state file exists", async () => {
  const filePath = await createTempFile("missing-window-state.json");

  await expect(loadWindowState(filePath)).resolves.toEqual({ windows: [] });
});

test("saves and loads window bounds with the last URL", async () => {
  const filePath = await createTempFile("window-state.json");
  const state: WindowState = {
    lastFocusedUrl: "http://localhost:3000/?mailbox=inbox",
    windows: [
      {
        bounds: {
          height: 720,
          width: 1080,
          x: 10,
          y: 20,
        },
        type: "main",
        url: "file:///app/index.html#/message/abc",
      },
    ],
  };

  await saveWindowState(filePath, state);

  await expect(loadWindowState(filePath)).resolves.toEqual(state);
});

test("surfaces invalid window state files", async () => {
  const filePath = await createTempFile("bad-window-state.json");
  await fs.writeFile(filePath, JSON.stringify({ windows: "bad" }), "utf8");

  await expect(loadWindowState(filePath)).rejects.toThrow(
    "Failed to load window state"
  );
});
