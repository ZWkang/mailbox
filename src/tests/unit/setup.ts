import "@testing-library/jest-dom";

const noop = () => undefined;

Object.defineProperty(window, "mailboxHost", {
  configurable: true,
  value: {
    onHostEvent: () => noop,
    startORPCServer: noop,
  },
});
