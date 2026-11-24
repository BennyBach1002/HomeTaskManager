import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSpeechInput } from "../useSpeechInput";

let sessions;

class FakeRecognition {
  constructor() {
    sessions.push(this);
  }
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
}

const current = () => sessions.at(-1);
// One recognition result per entry: [transcript, isFinal].
const heard = (...entries) => ({
  results: entries.map(([transcript, isFinal]) => ({
    isFinal,
    0: { transcript },
  })),
});

describe("useSpeechInput", () => {
  beforeEach(() => {
    sessions = [];
    window.SpeechRecognition = FakeRecognition;
  });
  afterEach(() => {
    delete window.SpeechRecognition;
  });

  it("shows confirmed and not-yet-confirmed words while the user talks", () => {
    const { result } = renderHook(() => useSpeechInput("vi-VN"));
    act(() => result.current.start(() => {}));

    expect(result.current.listening).toBe(true);
    expect(current().lang).toBe("vi-VN");
    expect(current().continuous).toBe(true);

    act(() => current().onresult(heard(["bật đèn", true], [" phòng khách", false])));
    expect(result.current.finalText).toBe("bật đèn");
    expect(result.current.interimText).toBe("phòng khách");
  });

  it("keeps listening when the browser ends a session on its own, and keeps the words", () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en-US"));
    act(() => result.current.start(onDone));

    act(() => current().onresult(heard(["turn on the light", true])));
    act(() => current().onend()); // browser ends the session after a pause
    expect(sessions).toHaveLength(2);
    expect(result.current.listening).toBe(true);
    expect(result.current.finalText).toBe("turn on the light");

    act(() => current().onresult(heard(["in the kitchen", true])));
    act(() => result.current.stop());

    expect(result.current.listening).toBe(false);
    expect(onDone).toHaveBeenCalledOnce();
    expect(onDone).toHaveBeenCalledWith("turn on the light in the kitchen");
  });

  it("hands over words the browser had not confirmed when the user taps done", () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en-US"));
    act(() => result.current.start(onDone));
    act(() => current().onresult(heard(["add a task", true], ["buy rice", false])));
    act(() => result.current.stop());
    expect(onDone).toHaveBeenCalledWith("add a task buy rice");
  });

  it("throws everything away on cancel", () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en-US"));
    act(() => result.current.start(onDone));
    act(() => current().onresult(heard(["secret", true])));
    act(() => result.current.cancel());

    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.listening).toBe(false);
    expect(result.current.finalText).toBe("");
  });

  it("ends on a denied microphone, shows why and still keeps what was heard", () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en-US"));
    act(() => result.current.start(onDone));
    act(() => current().onresult(heard(["hello", true])));
    act(() => current().onerror({ error: "not-allowed" }));
    act(() => current().onend());

    expect(result.current.error).toBe("denied");
    expect(result.current.listening).toBe(false);
    expect(sessions).toHaveLength(1);
    expect(onDone).toHaveBeenCalledWith("hello");
  });

  it("treats silence as normal and keeps listening", () => {
    const { result } = renderHook(() => useSpeechInput("en-US"));
    act(() => result.current.start(() => {}));
    act(() => current().onerror({ error: "no-speech" }));
    act(() => current().onend());

    expect(result.current.error).toBeNull();
    expect(result.current.listening).toBe(true);
    expect(sessions).toHaveLength(2);
  });

  it("reports when the browser has no speech recognition", () => {
    delete window.SpeechRecognition;
    const { result } = renderHook(() => useSpeechInput("en-US"));
    expect(result.current.supported).toBe(false);
  });
});
