import { session } from "electron";
import { Agent, Dispatcher, ProxyAgent, setGlobalDispatcher } from "undici";
import type { ProxySettings } from "@/ipc/host-settings/schemas";
import { proxyLog } from "./logger";
import {
  type NoProxyRule,
  parseNoProxyRules,
  shouldBypassProxy,
  splitCommaSeparated,
} from "./network-proxy-utils";

let currentDispatcher: Dispatcher | null = null;

function hasProxyServer(settings: ProxySettings): boolean {
  return !!(settings.httpProxy || settings.httpsProxy);
}

class ProtocolProxyDispatcher extends Dispatcher {
  private readonly direct = new Agent();
  private readonly httpProxy: ProxyAgent | null;
  private readonly httpsProxy: ProxyAgent | null;
  private readonly noProxyRules: NoProxyRule[];

  constructor(settings: ProxySettings) {
    super();
    this.httpProxy = settings.httpProxy
      ? new ProxyAgent(settings.httpProxy)
      : null;
    this.httpsProxy = settings.httpsProxy
      ? new ProxyAgent(settings.httpsProxy)
      : null;
    this.noProxyRules = parseNoProxyRules(settings.noProxy);
  }

  dispatch(
    options: Dispatcher.DispatchOptions,
    handler: Dispatcher.DispatchHandler
  ): boolean {
    const origin =
      typeof options.origin === "string"
        ? options.origin
        : options.origin?.toString();

    if (origin && shouldBypassProxy(origin, this.noProxyRules)) {
      return this.direct.dispatch(options, handler);
    }

    const proxy = origin?.startsWith("https:")
      ? (this.httpsProxy ?? this.httpProxy)
      : this.httpProxy;

    return (proxy ?? this.direct).dispatch(options, handler);
  }

  async close(): Promise<void> {
    await Promise.all([
      this.direct.close(),
      this.httpProxy?.close(),
      this.httpsProxy?.close(),
    ]);
  }

  async destroy(): Promise<void> {
    await Promise.all([
      this.direct.destroy(),
      this.httpProxy?.destroy(),
      this.httpsProxy?.destroy(),
    ]);
  }
}

function closeCurrentDispatcher(): void {
  if (!currentDispatcher) {
    return;
  }

  currentDispatcher.close().catch((error: unknown) => {
    proxyLog.warn("Failed to close previous proxy dispatcher", error);
  });
  currentDispatcher = null;
}

function configureNodeProxy(settings: ProxySettings): void {
  closeCurrentDispatcher();

  if (!(settings.enabled && hasProxyServer(settings))) {
    const direct = new Agent();
    setGlobalDispatcher(direct);
    currentDispatcher = direct;
    return;
  }

  const dispatcher = new ProtocolProxyDispatcher(settings);
  setGlobalDispatcher(dispatcher);
  currentDispatcher = dispatcher;
}

function buildElectronProxyConfig(
  settings: ProxySettings
): Electron.ProxyConfig {
  if (!(settings.enabled && hasProxyServer(settings))) {
    return {
      mode: "direct",
    };
  }

  const rules: string[] = [];
  if (settings.httpProxy) {
    rules.push(`http=${settings.httpProxy}`);
  }
  if (settings.httpsProxy) {
    rules.push(`https=${settings.httpsProxy}`);
  }

  return {
    mode: "fixed_servers",
    proxyBypassRules: settings.noProxy
      ? splitCommaSeparated(settings.noProxy).join(",")
      : undefined,
    proxyRules: rules.join(";"),
  };
}

export async function applyProxySettings(
  settings: ProxySettings
): Promise<void> {
  configureNodeProxy(settings);
  await session.defaultSession.setProxy(buildElectronProxyConfig(settings));
  proxyLog.info("Applied proxy settings", {
    enabled: settings.enabled,
    hasHttpProxy: !!settings.httpProxy,
    hasHttpsProxy: !!settings.httpsProxy,
    hasNoProxy: !!settings.noProxy,
  });
}
