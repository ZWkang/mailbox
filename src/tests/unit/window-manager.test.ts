import { beforeEach, expect, test, vi } from "vitest";

const electronMock = vi.hoisted(() => {
  let nextWebContentsId = 1;
  const windows: TestBrowserWindow[] = [];

  class TestBrowserWindow {
    private readonly listeners = new Map<string, Array<() => void>>();
    private readonly webContentsValue: {
      getURL: ReturnType<typeof vi.fn>;
      id: number;
      inspectElement: ReturnType<typeof vi.fn>;
      isDestroyed: ReturnType<typeof vi.fn>;
      on: ReturnType<typeof vi.fn>;
      setWindowOpenHandler: ReturnType<typeof vi.fn>;
    };

    private destroyed = false;
    private webContentsDestroyed = false;

    readonly focus = vi.fn();
    readonly getBounds = vi.fn(() => ({
      height: 780,
      width: 1160,
      x: 0,
      y: 0,
    }));
    readonly isMinimized = vi.fn(() => false);
    readonly loadFile = vi.fn(() => Promise.resolve());
    readonly loadURL = vi.fn(() => Promise.resolve());
    readonly restore = vi.fn();
    readonly show = vi.fn();

    constructor() {
      this.webContentsValue = {
        getURL: vi.fn(() => "http://localhost:5173/"),
        id: nextWebContentsId,
        inspectElement: vi.fn(),
        isDestroyed: vi.fn(() => this.webContentsDestroyed),
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      };
      nextWebContentsId += 1;
      windows.push(this);
    }

    get webContents() {
      if (this.webContentsDestroyed) {
        throw new TypeError("Object has been destroyed");
      }

      return this.webContentsValue;
    }

    isDestroyed() {
      return this.destroyed;
    }

    on(eventName: string, listener: () => void) {
      const listeners = this.listeners.get(eventName) ?? [];
      listeners.push(listener);
      this.listeners.set(eventName, listeners);
      return this;
    }

    once(eventName: string, listener: () => void) {
      return this.on(eventName, listener);
    }

    emitClosed() {
      this.destroyed = true;
      this.webContentsDestroyed = true;
      for (const listener of this.listeners.get("closed") ?? []) {
        listener();
      }
    }
  }

  return {
    BrowserWindow: Object.assign(TestBrowserWindow, {
      getAllWindows: vi.fn(() => windows),
      getFocusedWindow: vi.fn(() => null),
    }),
    Menu: {
      buildFromTemplate: vi.fn(() => ({
        popup: vi.fn(),
      })),
    },
    reset: () => {
      nextWebContentsId = 1;
      windows.length = 0;
    },
    shell: {
      openExternal: vi.fn(),
    },
  };
});

vi.mock("electron", () => electronMock);

beforeEach(() => {
  electronMock.reset();
  Object.assign(globalThis, {
    MAIN_WINDOW_VITE_DEV_SERVER_URL: "http://localhost:5173",
    MAIN_WINDOW_VITE_NAME: "main_window",
  });
});

test("cleans up closed windows without reading destroyed webContents", async () => {
  const { WindowManager } = await import("@/main/host/window-manager");
  const manager = new WindowManager();
  const window = manager.createWindow() as InstanceType<
    typeof electronMock.BrowserWindow
  >;

  expect(() => window.emitClosed()).not.toThrow();
  expect(manager.hasWindows()).toBe(false);
});
