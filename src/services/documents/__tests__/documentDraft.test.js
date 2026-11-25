import { describe, expect, it } from "vitest";
import { EMPTY_DOCUMENT_VALUES, mergeDraft } from "../documentDraft.js";

describe("mergeDraft", () => {
  it("fills empty fields but keeps what the user typed", () => {
    const merged = mergeDraft(
      { ...EMPTY_DOCUMENT_VALUES, title: "My title" },
      { title: "Scanned title", provider: "EVN", amount: "" },
    );
    expect(merged).toMatchObject({ title: "My title", provider: "EVN", amount: "" });
  });

  it("gives a scanned one-off record a one-off billing cycle", () => {
    const merged = mergeDraft(EMPTY_DOCUMENT_VALUES, {
      category: "warranty",
      billingCycle: "",
    });
    expect(merged).toMatchObject({ category: "warranty", billingCycle: "one-time" });
  });

  it("keeps the defaults when the scan read no category or cycle", () => {
    const merged = mergeDraft(EMPTY_DOCUMENT_VALUES, { category: "", billingCycle: "" });
    expect(merged).toMatchObject({ category: "utility", billingCycle: "monthly" });
  });
});
