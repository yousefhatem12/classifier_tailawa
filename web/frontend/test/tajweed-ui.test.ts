import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const webDir = join(import.meta.dirname, "..");

describe("web demo tajweed integration", () => {
  it("exposes off/warn/enforce policy selector in index.html", () => {
    const html = readFileSync(join(webDir, "index.html"), "utf8");
    expect(html).toContain('id="tajweed-mode"');
    expect(html).toContain('value="off"');
    expect(html).toContain('value="warn"');
    expect(html).toContain('value="enforce"');
  });

  it("renders tajweed spans and checker rule labels in main.ts", () => {
    const main = readFileSync(join(webDir, "src/main.ts"), "utf8");
    expect(main).toContain("tajweed: { nunSakinahTanwin }");
    expect(main).toContain("e.tajweedSpans");
    expect(main).toContain("e.tajweed");
  });
});
