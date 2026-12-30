import { introMessage, introPage, isHostingIntro, isIntro, isIntroInPlace } from "./intro-rules";

const intro = { videoKey: "abcdefghijk", picture: "/h/anna/intro-picture?v=abcdefghijk", play: "Play Anna's intro video", cannotPlay: null };

describe("the intro video on a host's page", () => {
  it("takes the server's answer", () => {
    expect(isIntro(intro, "anna")).toBe(true);
    expect(isIntro({ ...intro, cannotPlay: "Your intro video cannot be played." }, "anna")).toBe(true);
  });

  it("takes no picture from anywhere but her own page and this video", () => {
    expect(isIntro(intro, "bea")).toBe(false);
    expect(isIntro({ ...intro, picture: "https://elsewhere.example/p.jpg" }, "anna")).toBe(false);
    expect(isIntro({ ...intro, picture: "/h/anna/intro-picture?v=zzzzzzzzzzz" }, "anna")).toBe(false);
  });

  it("takes nothing that is no video's number", () => {
    for (const videoKey of ["", "short", "abcdefghijkl", "abc'efghijk", 'abc"efghijk', "abc<efghijk", "abcdefghij/"]) {
      expect(isIntro({ ...intro, videoKey, picture: `/h/anna/intro-picture?v=${videoKey}` }, "anna")).toBe(false);
      expect(introPage(videoKey, true)).toBeNull();
    }
    expect(isIntro({ ...intro, play: 1 }, "anna")).toBe(false);
    expect(isIntro(null, "anna")).toBe(false);
  });
});

describe("the player's page", () => {
  it("holds YouTube's player without cookies, started without sound, with her own channel's suggestions only", () => {
    const page = introPage("abcdefghijk", true) ?? "";
    expect(page).toContain("host:'https://www.youtube-nocookie.com'");
    expect(page).toContain("videoId:'abcdefghijk'");
    expect(page).toContain("rel:0");
    expect(page).toContain("playsinline:1");
    expect(page).toContain("mute:1");
    expect(page).toContain("say('ready');e.target.mute();e.target.playVideo()");
    expect(page).toContain('src="https://www.youtube.com/iframe_api"');
  });

  it("plays with sound after a press", () => {
    const page = introPage("abcdefghijk", false) ?? "";
    expect(page).not.toContain("mute");
    expect(page).toContain("e.target.playVideo()");
  });
});

describe("what the player says", () => {
  it("knows playing, the end, a video that cannot be played, a start the phone refused, and a start that failed", () => {
    expect(introMessage("ready")).toBe("ready");
    expect(introMessage("state:1")).toBe("started");
    expect(introMessage("state:3")).toBe("started");
    expect(introMessage("state:0")).toBe("ended");
    for (const code of ["2", "100", "101", "150"]) expect(introMessage(`error:${code}`)).toBe("cannot");
    expect(introMessage("error:5")).toBe("failed");
    expect(introMessage("blocked")).toBe("blocked");
    expect(introMessage("noscript")).toBe("failed");
  });

  it("takes not started yet, pausing and anything unknown as nothing", () => {
    for (const message of ["state:-1", "state:2", "state:5", "", "hello", "state:10"]) expect(introMessage(message)).toBeNull();
  });
});

describe('what "Add my intro video" opens on her own page', () => {
  const form = { label: "Link to a YouTube video from my channel", hint: "It can be public or unlisted.", button: "Save", most: 300 };

  it("takes the box for a link, or a sentence in its place, each with \"Cancel\"", () => {
    expect(isIntroInPlace({ form, note: null, cancel: "Cancel" })).toBe(true);
    expect(isIntroInPlace({ form: null, note: "Connect your YouTube channel first, on Creator Blvd's website, under \"Hosting\".", cancel: "Cancel" })).toBe(true);
  });

  it("refuses a part with nothing to show, with no way to shut it, or with a box it cannot draw", () => {
    expect(isIntroInPlace({ form: null, note: null, cancel: "Cancel" })).toBe(false);
    expect(isIntroInPlace({ form: null, note: "", cancel: "Cancel" })).toBe(false);
    expect(isIntroInPlace({ form, note: null })).toBe(false);
    expect(isIntroInPlace({ form, note: null, cancel: "" })).toBe(false);
    expect(isIntroInPlace({ form: { ...form, most: 0 }, note: null, cancel: "Cancel" })).toBe(false);
    expect(isIntroInPlace({ form: { ...form, button: "" }, note: null, cancel: "Cancel" })).toBe(false);
    expect(isIntroInPlace(null)).toBe(false);
  });
});

describe("the part on her accounts screen", () => {
  const part = { title: "My intro video", about: "A short video of you.", form: { label: "Link", hint: "Public or unlisted.", button: "Save", most: 300 }, note: null, set: null };

  it("takes a form, a note in its place, and a video that is set", () => {
    expect(isHostingIntro(part)).toBe(true);
    expect(isHostingIntro({ ...part, form: null, note: "Connect your YouTube channel first." })).toBe(true);
    expect(isHostingIntro({ ...part, set: { words: "Your intro video is on your page.", remove: "Remove" } })).toBe(true);
  });

  it("refuses a part it cannot draw", () => {
    expect(isHostingIntro({ ...part, form: { ...part.form, most: 0 } })).toBe(false);
    expect(isHostingIntro({ ...part, set: { words: "x" } })).toBe(false);
    expect(isHostingIntro({ ...part, title: null })).toBe(false);
    expect(isHostingIntro(null)).toBe(false);
  });
});
