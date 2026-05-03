import "@testing-library/jest-dom";

const noop = () => undefined;

class TestResizeObserver {
  disconnect() {
    return undefined;
  }
  observe() {
    return undefined;
  }
  unobserve() {
    return undefined;
  }
}

if (typeof globalThis.ResizeObserver === "undefined") {
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: TestResizeObserver,
  });
}

if (typeof window !== "undefined") {
  if (typeof window.ResizeObserver === "undefined") {
    Object.defineProperty(window, "ResizeObserver", {
      configurable: true,
      value: TestResizeObserver,
    });
  }

  Object.defineProperty(window, "mailboxHost", {
    configurable: true,
    value: {
      onHostEvent: () => noop,
      startORPCServer: noop,
    },
  });
}
