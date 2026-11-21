import { beforeEach, describe, expect, it, vi } from "vitest";
import heic2any from "heic2any";
import { convertHeicToJpeg, isHeicFile } from "../heic";

vi.mock("heic2any", () => ({ default: vi.fn() }));

const file = (name, type = "") => new File(["x"], name, { type });

describe("isHeicFile", () => {
  it.each([
    ["a.bin", "image/heic"],
    ["a.bin", "image/heif"],
    ["IMG_1.HEIC", ""],
    ["IMG_1.heif", ""],
  ])("accepts %s with type %j", (name, type) => {
    expect(isHeicFile(file(name, type))).toBe(true);
  });

  it.each([
    ["a.jpg", "image/jpeg"],
    ["a.png", "image/png"],
    ["heic.txt", "text/plain"],
  ])("rejects %s with type %j", (name, type) => {
    expect(isHeicFile(file(name, type))).toBe(false);
  });
});

describe("convertHeicToJpeg", () => {
  beforeEach(() => {
    heic2any.mockReset();
  });

  it("asks heic2any for a JPEG and renames the file", async () => {
    heic2any.mockResolvedValue(new Blob(["jpeg"]));
    const source = file("IMG_1.HEIC", "image/heic");

    const result = await convertHeicToJpeg(source);

    expect(heic2any).toHaveBeenCalledWith({
      blob: source,
      toType: "image/jpeg",
      quality: 0.8,
    });
    expect(result).toBeInstanceOf(File);
    expect(result.name).toBe("IMG_1.jpg");
    expect(result.type).toBe("image/jpeg");
  });

  it("uses the first blob when heic2any returns an array", async () => {
    heic2any.mockResolvedValue([new Blob(["first"]), new Blob(["second"])]);

    const result = await convertHeicToJpeg(file("a.heif"));

    expect(result.size).toBe(5);
  });

  it("throws when the conversion fails", async () => {
    heic2any.mockRejectedValue(new Error("bad heic"));

    await expect(convertHeicToJpeg(file("a.heic"))).rejects.toThrow("bad heic");
  });
});
