import { describe, expect, it } from "vitest";
import { isAllowedEmail } from "../email-domain";

describe("isAllowedEmail", () => {
  it("accepts IIT accounts in any case", () => {
    expect(isAllowedEmail("student@iit.ac.lk", "iit.ac.lk")).toBe(true);
    expect(isAllowedEmail("Lecturer@IIT.AC.LK", "iit.ac.lk")).toBe(true);
  });
  it("rejects other domains and look-alikes", () => {
    expect(isAllowedEmail("someone@gmail.com", "iit.ac.lk")).toBe(false);
    expect(isAllowedEmail("x@iit.ac.lk.evil.com", "iit.ac.lk")).toBe(false);
    expect(isAllowedEmail("x@sub.iit.ac.lk", "iit.ac.lk")).toBe(false);
    expect(isAllowedEmail("iit.ac.lk", "iit.ac.lk")).toBe(false);
    expect(isAllowedEmail(null, "iit.ac.lk")).toBe(false);
  });
});
