import { describe, expect, it } from "vitest";
import { formatEuros } from "@/lib/users";

describe("formatEuros : jamais coupé en deux lignes", () => {
  it("n'utilise que des espaces insécables", () => {
    expect(formatEuros(123456789)).toBe("1 234 567,89 €");
    expect(formatEuros(123456789)).not.toContain(" ");
    expect(formatEuros(0)).toBe("0,00 €");
  });
});
