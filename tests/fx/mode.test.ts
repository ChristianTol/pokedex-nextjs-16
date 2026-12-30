import { describe, expect, it } from "vitest";
import { nextFxMode, parseFxMode, playsByItself } from "@/lib/fx/mode";

describe("parseFxMode", () => {
  it("knows the three modes and falls back to auto", () => {
    expect(parseFxMode("tap")).toBe("tap");
    expect(parseFxMode("off")).toBe("off");
    expect(parseFxMode("auto")).toBe("auto");
    expect(parseFxMode(null)).toBe("auto");
    expect(parseFxMode("nonsense")).toBe("auto");
    expect(parseFxMode(null, "tap")).toBe("tap");
    expect(parseFxMode("off", "tap")).toBe("off");
  });
});

describe("nextFxMode", () => {
  it("goes round: auto, tap, off, auto", () => {
    expect(nextFxMode("auto")).toBe("tap");
    expect(nextFxMode("tap")).toBe("off");
    expect(nextFxMode("off")).toBe("auto");
  });
});

describe("playsByItself", () => {
  it("only in auto mode, and not when data is saved", () => {
    expect(playsByItself("auto", false)).toBe(true);
    expect(playsByItself("auto", true)).toBe(false);
    expect(playsByItself("tap", false)).toBe(false);
    expect(playsByItself("off", false)).toBe(false);
  });
});
