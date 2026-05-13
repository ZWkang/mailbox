// @vitest-environment node

import { ORPCError } from "@orpc/server";
import { toMailProcedureError } from "@/ipc/mail/handlers";

test("converts exposed mail failures to oRPC errors instead of internal server errors", () => {
  const error = Object.assign(new Error("Command failed"), {
    response: "3 NO AUTHENTICATE failed.",
  });

  const result = toMailProcedureError(error);

  expect(result).toBeInstanceOf(ORPCError);
  expect(result.code).toBe("MAIL_OPERATION_FAILED");
  expect(result.status).toBe(400);
  expect(result.message).toBe("Command failed: 3 NO AUTHENTICATE failed.");
});

test("scrubs token-like values from exposed mail procedure errors", () => {
  const result = toMailProcedureError(
    new Error("OAuth failed with refresh_token=very-long-refresh-token-value")
  );

  expect(result.message).toBe("OAuth failed with refresh_token=***");
  expect(result.message).not.toContain("long-secret-value");
});
