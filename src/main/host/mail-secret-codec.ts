import { safeStorage } from "electron";
import type { SecretCodec } from "./mail-account-store";

export class ElectronSafeStorageSecretCodec implements SecretCodec {
  decrypt(value: string): string {
    return safeStorage.decryptString(Buffer.from(value, "base64"));
  }

  encrypt(value: string): string {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("Electron safeStorage encryption is not available.");
    }

    return safeStorage.encryptString(value).toString("base64");
  }
}
