import { beforeEach, describe, expect, it, vi } from "vitest";

const takePhoto = vi.fn();
const ownPhotoState = vi.fn();
const bioSettings = vi.fn();
const youtubePhotoOn = vi.fn();
vi.mock("./photo", () => ({ takePhoto: (...given: unknown[]) => takePhoto(...given), ownPhotoState: (...given: unknown[]) => ownPhotoState(...given) }));
vi.mock("./bio-check", () => ({ bioSettings: () => bioSettings() }));
vi.mock("./youtube-photo", () => ({ youtubePhotoOn: () => youtubePhotoOn() }));

import { photoAfterConnecting, photoAfterConnectOn } from "./photo-after-connect";

const maya = "host-maya";

beforeEach(() => {
  vi.clearAllMocks();
  takePhoto.mockResolvedValue({ outcome: "done" });
  ownPhotoState.mockResolvedValue({ photo: null, locked: false });
  bioSettings.mockReturnValue({ instagram: { token: "set" } });
  youtubePhotoOn.mockReturnValue(true);
});

describe("the switch", () => {
  it("is off unless `PHOTO_AFTER_CONNECT` says \"on\"", () => {
    vi.stubEnv("PHOTO_AFTER_CONNECT", "");
    expect(photoAfterConnectOn()).toBe(false);
    for (const other of ["true", "1", "ON", "off"]) {
      vi.stubEnv("PHOTO_AFTER_CONNECT", other);
      expect(photoAfterConnectOn()).toBe(false);
    }
    vi.stubEnv("PHOTO_AFTER_CONNECT", "on");
    expect(photoAfterConnectOn()).toBe(true);
    vi.unstubAllEnvs();
  });
});

describe("her photo by itself, right after a host connects an account (when switched on)", () => {
  it("takes the account's picture when the sign-in connected one account more and she has no photo", async () => {
    await photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 1 });
    expect(takePhoto).toHaveBeenCalledExactlyOnceWith({ userId: maya, network: "instagram" }, {});
    await photoAfterConnecting({ userId: maya, network: "youtube", before: 1, after: 2 });
    expect(takePhoto).toHaveBeenLastCalledWith({ userId: maya, network: "youtube" }, {});
  });

  it("does nothing when the sign-in connected no account: it did not go through, or the account was hers already", async () => {
    await photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 0 });
    await photoAfterConnecting({ userId: maya, network: "youtube", before: 2, after: 2 });
    await photoAfterConnecting({ userId: maya, network: "youtube", before: 2, after: 1 });
    expect(ownPhotoState).not.toHaveBeenCalled();
    expect(takePhoto).not.toHaveBeenCalled();
  });

  it("leaves the photo she has, and gives none to a host whose photo was removed and reported", async () => {
    ownPhotoState.mockResolvedValueOnce({ photo: { id: "p1", network: "upload" }, locked: false });
    await photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 1 });
    ownPhotoState.mockResolvedValueOnce({ photo: null, locked: true });
    await photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 1 });
    expect(takePhoto).not.toHaveBeenCalled();
  });

  it("asks nothing where the network cannot give a photo right now", async () => {
    bioSettings.mockReturnValue({ instagram: null });
    await photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 1 });
    youtubePhotoOn.mockReturnValue(false);
    await photoAfterConnecting({ userId: maya, network: "youtube", before: 0, after: 1 });
    expect(ownPhotoState).not.toHaveBeenCalled();
    expect(takePhoto).not.toHaveBeenCalled();
  });

  it("does not keep her waiting for a photo that takes long: back after 8 seconds, and the try goes on", async () => {
    vi.useFakeTimers();
    let finish: () => void = () => {};
    takePhoto.mockReturnValueOnce(new Promise<{ outcome: string }>((done) => (finish = () => done({ outcome: "shown" }))));
    let back = false;
    const waited = photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 1 }).then(() => (back = true));
    await vi.advanceTimersByTimeAsync(7_900);
    expect(back).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    await waited;
    expect(back).toBe(true);
    finish();
    vi.useRealTimers();
  });

  it("never throws: the account is connected, whatever becomes of the photo", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    takePhoto.mockRejectedValueOnce(new Error("the picture server did not answer"));
    await expect(photoAfterConnecting({ userId: maya, network: "instagram", before: 0, after: 1 })).resolves.toBeUndefined();
    ownPhotoState.mockRejectedValueOnce(new Error("the database did not answer"));
    await expect(photoAfterConnecting({ userId: maya, network: "youtube", before: 0, after: 1 })).resolves.toBeUndefined();
    // What is written down names no person and no picture.
    for (const call of quiet.mock.calls) expect(JSON.stringify(call)).not.toContain(maya);
    quiet.mockRestore();
  });
});
