import { describe, expect, it } from "vitest";
import { rgbaToThumbHash } from "thumbhash";
import { thumbHashUrl } from "@reavir/thumbhash";

/** A 32 x 32 gradient, encoded as the app stores it. */
function sampleHash(): string {
  const size = 32;
  const rgba = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) rgba.set([i % 256, (i * 3) % 256, 128, 255], i * 4);
  return btoa(String.fromCharCode(...rgbaToThumbHash(size, size, rgba)));
}

describe("thumbHashUrl", () => {
  it("decodes a stored hash into a PNG preview", () => {
    const hash = sampleHash();
    expect(hash.length).toBeLessThan(40);
    expect(thumbHashUrl(hash)).toMatch(/^data:image\/png;base64,/);
  });

  it("gives no preview for a missing or damaged hash", () => {
    expect(thumbHashUrl(null)).toBeNull();
    expect(thumbHashUrl(undefined)).toBeNull();
    expect(thumbHashUrl("not base64 at all!")).toBeNull();
  });
});
