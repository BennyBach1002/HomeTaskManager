import { useEffect, useState } from "react";
import { fetchTuyaAcs } from "../../services/smarthome/tuya";

// Loads the Tuya ACs. result is null while loading, then { acs } or { error }.
export function useTuyaAcs() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    fetchTuyaAcs().then(
      (acs) => current && setResult({ acs }),
      (error) => current && setResult({ error }),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const reload = () => {
    setResult(null);
    setAttempt((value) => value + 1);
  };

  // Merges { id, ...changed fields } into that AC.
  const updateAc = (change) =>
    setResult((current) =>
      current?.acs
        ? {
            acs: current.acs.map((ac) =>
              ac.id === change.id ? { ...ac, ...change } : ac,
            ),
          }
        : current,
    );

  return { result, reload, updateAc };
}
