import { scrubHostLogMessage } from "@/main/host/logger";

test("scrubs secrets and home paths in host log messages", () => {
  const message = scrubHostLogMessage(
    "IMAP failed in /Users/zhou/mailbox with token=secret-token and Bearer abcdefghijklmnop",
    "/Users/zhou"
  );

  expect(message).toContain("~/mailbox");
  expect(message).toContain("token=***");
  expect(message).toContain("Bearer ***");
  expect(message).not.toContain("secret-token");
  expect(message).not.toContain("/Users/zhou");
});
