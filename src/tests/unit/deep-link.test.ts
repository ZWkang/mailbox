import { parseMailboxDeepLink } from "@/main/host/deep-link";

test("parses compose deep links", () => {
  expect(
    parseMailboxDeepLink(
      "mailbox://compose?to=a%40example.com&subject=Hello&body=World"
    )
  ).toEqual({
    body: "World",
    kind: "compose",
    subject: "Hello",
    to: "a@example.com",
  });
});

test("parses search and message deep links", () => {
  expect(parseMailboxDeepLink("mailbox://search?q=invoice")).toEqual({
    kind: "search",
    query: "invoice",
  });
  expect(parseMailboxDeepLink("mailbox://message/message-123")).toEqual({
    kind: "message",
    messageId: "message-123",
  });
});

test("rejects invalid message deep links clearly", () => {
  expect(() => parseMailboxDeepLink("mailbox://message")).toThrow(
    "requires a message id"
  );
});

test("ignores non-mailbox protocols", () => {
  expect(parseMailboxDeepLink("https://example.com")).toBeNull();
});
