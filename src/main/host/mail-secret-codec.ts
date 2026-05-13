import type { SecretCodec } from "./mail-account-store";

export class PlainTextMailSecretCodec implements SecretCodec {
  decrypt(value: string): string {
    return value;
  }

  encrypt(value: string): string {
    return value;
  }
}
