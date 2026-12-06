import assert from "node:assert/strict";
import { test } from "node:test";

import { isAutomaticallyApprovedEmail } from "../src/lib/account-approval";

test("automatic approval requires a verified Google campus email", () => {
  assert.equal(
    isAutomaticallyApprovedEmail("student@zewailcity.edu.eg", "google", true),
    true,
  );
  assert.equal(
    isAutomaticallyApprovedEmail("student@zewailcity.edu.eg", "credentials", false),
    false,
  );
  assert.equal(
    isAutomaticallyApprovedEmail("student@zewailcity.edu.eg", "google", false),
    false,
  );
  // The old, non-existent domain must never auto-approve.
  assert.equal(
    isAutomaticallyApprovedEmail("student@zewail.edu.eg", "google", true),
    false,
  );
  // Suffix look-alikes must not pass.
  assert.equal(
    isAutomaticallyApprovedEmail("student@evilzewailcity.edu.eg", "google", true),
    false,
  );
});

test("automatic approval is case-insensitive and rejects empty emails", () => {
  assert.equal(
    isAutomaticallyApprovedEmail("Student@ZewailCity.Edu.EG", "google", true),
    true,
  );
  assert.equal(isAutomaticallyApprovedEmail(null, "google", true), false);
});
