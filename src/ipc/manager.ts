import { type ClientContext, createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/message-port";
import type { RouterClient } from "@orpc/server";
import { IPC_CHANNELS } from "@/constants";
import type { router } from "./router";

type RPCClient = RouterClient<typeof router>;

function createDeferredRPCClient(
  resolveClient: () => Promise<RPCClient>
): RPCClient {
  const buildProxy = (path: PropertyKey[]): unknown =>
    new Proxy(() => undefined, {
      apply(_target, _thisArg, args) {
        return resolveClient().then((client) => {
          const procedure = path.reduce<unknown>(
            (value, key) => (value as Record<PropertyKey, unknown>)[key],
            client
          );

          if (typeof procedure !== "function") {
            throw new Error(
              `oRPC procedure is not callable: ${path.join(".")}`
            );
          }

          return procedure(...args);
        });
      },
      get(_target, key) {
        if (key === "then") {
          return undefined;
        }

        return buildProxy([...path, key]);
      },
    });

  return buildProxy([]) as RPCClient;
}

class IPCManager {
  private readonly clientPromise: Promise<RPCClient>;

  private initialized = false;

  readonly client: RPCClient;

  constructor() {
    this.clientPromise = this.createClientPromise();
    this.client = createDeferredRPCClient(() => this.clientPromise);
  }

  initialize() {
    if (this.initialized) {
      return;
    }

    this.initialized = true;
    window.mailboxHost.startORPCServer();
  }

  private createClientPromise(): Promise<RPCClient> {
    return new Promise((resolve, reject) => {
      const handler = (event: MessageEvent) => {
        if (event.data !== IPC_CHANNELS.ORPC_CLIENT_PORT) {
          return;
        }

        window.removeEventListener("message", handler);

        const [clientPort] = event.ports;
        if (!clientPort) {
          reject(new Error("Missing MessagePort for oRPC client startup."));
          return;
        }

        clientPort.start();
        resolve(
          createORPCClient(
            new RPCLink<ClientContext>({
              port: clientPort,
            })
          )
        );
      };

      window.addEventListener("message", handler);
    });
  }
}

export const ipc = new IPCManager();
ipc.initialize();
