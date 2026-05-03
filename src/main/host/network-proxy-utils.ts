export function splitCommaSeparated(value: string | undefined): string[] {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export interface NoProxyRule {
  host: string;
  port?: number;
  wildcard: boolean;
}

function parseIpv6Rule(entry: string): NoProxyRule | null {
  if (!entry.startsWith("[")) {
    return null;
  }

  const closeBracketIndex = entry.indexOf("]");
  if (closeBracketIndex <= 0) {
    return null;
  }

  const host = entry.slice(1, closeBracketIndex);
  const remainder = entry.slice(closeBracketIndex + 1);
  if (!remainder.startsWith(":")) {
    return {
      host,
      wildcard: false,
    };
  }

  const port = Number.parseInt(remainder.slice(1), 10);
  return Number.isNaN(port)
    ? {
        host,
        wildcard: false,
      }
    : {
        host,
        port,
        wildcard: false,
      };
}

function parsePortRule(entry: string): NoProxyRule | null {
  const lastColonIndex = entry.lastIndexOf(":");
  if (lastColonIndex <= 0) {
    return null;
  }

  const port = Number.parseInt(entry.slice(lastColonIndex + 1), 10);
  if (Number.isNaN(port)) {
    return null;
  }

  return {
    host: entry.slice(0, lastColonIndex),
    port,
    wildcard: false,
  };
}

function parseNoProxyRule(entry: string): NoProxyRule {
  if (entry === "*") {
    return {
      host: "*",
      wildcard: true,
    };
  }

  const cleaned = entry.startsWith(".") ? entry.slice(1) : entry;
  return (
    parseIpv6Rule(cleaned) ??
    parsePortRule(cleaned) ?? {
      host: cleaned,
      wildcard: false,
    }
  );
}

export function parseNoProxyRules(noProxy: string | undefined): NoProxyRule[] {
  return splitCommaSeparated(noProxy)
    .map((entry) => entry.toLowerCase())
    .map(parseNoProxyRule);
}

const DEFAULT_PORTS: Record<string, number> = {
  "http:": 80,
  "https:": 443,
};

export function shouldBypassProxy(
  url: string | URL,
  rules: NoProxyRule[]
): boolean {
  if (rules.length === 0) {
    return false;
  }

  const parsed = typeof url === "string" ? new URL(url) : url;
  const hostname = parsed.hostname.toLowerCase();
  const host = hostname.startsWith("[") ? hostname.slice(1, -1) : hostname;
  const port = parsed.port
    ? Number.parseInt(parsed.port, 10)
    : DEFAULT_PORTS[parsed.protocol];

  for (const rule of rules) {
    if (rule.wildcard) {
      return true;
    }

    if (rule.port !== undefined && rule.port !== port) {
      continue;
    }

    if (host === rule.host || host.endsWith(`.${rule.host}`)) {
      return true;
    }
  }

  return false;
}
