import { useState } from "react";
import { sendTuyaAcCommand } from "../../services/smarthome/tuya";

// The index is the value Tuya expects.
export const AC_MODES = ["Cool", "Heat", "Auto", "Fan", "Dry"];
export const AC_WINDS = ["Auto", "Low", "Medium", "High"];
export const AC_MIN_TEMP = 16;
export const AC_MAX_TEMP = 30;

// Sends one AC's commands. The parent owns the AC, so the last command sent
// survives moving the card. onChange gets { id, [code]: value } after a command succeeds.
export function useTuyaAcCommand(ac, onChange) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  const send = async (code, value) => {
    setPending(true);
    setError(null);
    try {
      await sendTuyaAcCommand({ id: ac.id, code, value });
      onChange({ id: ac.id, [code]: value });
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  };

  return {
    on: ac.power === 1,
    disabled: pending || !ac.online,
    pending,
    error,
    send,
  };
}
