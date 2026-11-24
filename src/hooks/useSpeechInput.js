import { useEffect, useRef, useState } from "react";

// Dictation through the browser's speech recognition (Chrome and Edge; Safari in part).
// The user turns it on and off. While it is on, a session that the browser ends on its own
// (silence, a time limit) is restarted, and what was heard is kept across restarts.
// It only turns speech into text. The caller decides what to do with the text.

function getRecognitionClass() {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

// SpeechRecognition error code -> suffix of the chat.voice.* translation key.
// "aborted" is us cancelling and "no-speech" is only silence, so neither is shown.
const ERROR_KEYS = {
  "not-allowed": "denied",
  "service-not-allowed": "denied",
  "audio-capture": "noMic",
  network: "network",
};
const QUIET_ERRORS = new Set(["aborted", "no-speech"]);

const join = (...parts) =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");

export function useSpeechInput(lang) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState(null);
  // One object per dictation: { wanted, discard, heard, session, interim, onDone, recognition }
  const runRef = useRef(null);
  const supported = Boolean(getRecognitionClass());

  useEffect(
    () => () => {
      const run = runRef.current;
      if (!run) return;
      run.wanted = false;
      run.discard = true;
      run.recognition?.abort();
    },
    [],
  );

  function finish(run) {
    runRef.current = null;
    setListening(false);
    setSpeaking(false);
    setFinalText("");
    setInterimText("");
    if (!run.discard && run.heard) run.onDone(run.heard);
  }

  function begin(run) {
    const recognition = new (getRecognitionClass())();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = (event) => {
      let confirmed = "";
      let pending = "";
      for (const result of Array.from(event.results)) {
        if (result.isFinal) confirmed += result[0].transcript;
        else pending += result[0].transcript;
      }
      run.session = confirmed;
      run.interim = pending;
      setFinalText(join(run.heard, confirmed));
      setInterimText(pending.trim());
    };
    recognition.onspeechstart = () => setSpeaking(true);
    recognition.onspeechend = () => setSpeaking(false);
    recognition.onerror = (event) => {
      if (QUIET_ERRORS.has(event.error)) return;
      run.wanted = false;
      setError(ERROR_KEYS[event.error] ?? "failed");
    };
    recognition.onend = () => {
      // Keep what this session heard, even words the browser had not confirmed yet.
      run.heard = join(run.heard, run.session, run.interim);
      run.session = "";
      run.interim = "";
      setFinalText(run.heard);
      setInterimText("");
      setSpeaking(false);
      if (run.wanted) {
        try {
          begin(run);
          return;
        } catch {
          setError("failed");
        }
      }
      finish(run);
    };
    run.recognition = recognition;
    recognition.start();
  }

  // onDone receives everything heard, once, when dictation ends (not when it is discarded).
  function start(onDone) {
    if (!supported || runRef.current) return;
    const run = {
      wanted: true,
      discard: false,
      heard: "",
      session: "",
      interim: "",
      onDone,
      recognition: null,
    };
    setError(null);
    try {
      begin(run);
    } catch {
      setError("failed");
      return;
    }
    runRef.current = run;
    setListening(true);
  }

  return {
    supported,
    listening,
    speaking,
    finalText,
    interimText,
    error,
    start,
    // Finish and hand over what was heard.
    stop() {
      const run = runRef.current;
      if (!run) return;
      run.wanted = false;
      run.recognition?.stop();
    },
    // Throw everything away.
    cancel() {
      const run = runRef.current;
      if (!run) return;
      run.wanted = false;
      run.discard = true;
      run.recognition?.abort();
    },
  };
}
