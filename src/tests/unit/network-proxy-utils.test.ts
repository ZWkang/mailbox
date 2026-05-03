import {
  parseNoProxyRules,
  shouldBypassProxy,
} from "@/main/host/network-proxy-utils";

test("parses empty and wildcard NO_PROXY rules", () => {
  expect(parseNoProxyRules(undefined)).toEqual([]);
  expect(parseNoProxyRules("*")).toEqual([{ host: "*", wildcard: true }]);
});

test("matches exact hosts and domain suffixes", () => {
  const rules = parseNoProxyRules("localhost,.example.com");

  expect(shouldBypassProxy("http://localhost:3000", rules)).toBe(true);
  expect(shouldBypassProxy("https://api.example.com", rules)).toBe(true);
  expect(shouldBypassProxy("https://notexample.com", rules)).toBe(false);
});

test("respects port-scoped NO_PROXY rules and default ports", () => {
  const httpsRules = parseNoProxyRules("example.com:443");
  const customRules = parseNoProxyRules("example.com:8080");

  expect(shouldBypassProxy("https://example.com/path", httpsRules)).toBe(true);
  expect(shouldBypassProxy("http://example.com/path", httpsRules)).toBe(false);
  expect(shouldBypassProxy("http://example.com:8080", customRules)).toBe(true);
  expect(shouldBypassProxy("http://example.com:9090", customRules)).toBe(false);
});

test("handles IPv6 literal NO_PROXY rules", () => {
  const rules = parseNoProxyRules("[::1]:3000");

  expect(shouldBypassProxy("http://[::1]:3000/path", rules)).toBe(true);
  expect(shouldBypassProxy("http://[::1]:4000/path", rules)).toBe(false);
});
