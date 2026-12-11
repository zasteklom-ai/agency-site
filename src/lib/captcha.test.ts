import { describe, expect, it } from "vitest";
import { randomCaptchaPair, seededCaptchaPair } from "./captcha";

describe("captcha", () => {
  it("seededCaptchaPair детерминирован и возвращает числа 1..9", () => {
    const first = seededCaptchaPair("_r_7_");
    const second = seededCaptchaPair("_r_7_");
    expect(first).toEqual(second);
    for (const id of ["_r_0_", "_r_1_", "_r_12_", "abc"]) {
      const [a, b] = seededCaptchaPair(id);
      expect(a).toBeGreaterThanOrEqual(1);
      expect(a).toBeLessThanOrEqual(9);
      expect(b).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(9);
    }
  });

  it("randomCaptchaPair возвращает числа 1..9", () => {
    for (let i = 0; i < 50; i++) {
      const [a, b] = randomCaptchaPair();
      expect(a).toBeGreaterThanOrEqual(1);
      expect(a).toBeLessThanOrEqual(9);
      expect(b).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(9);
    }
  });
});
