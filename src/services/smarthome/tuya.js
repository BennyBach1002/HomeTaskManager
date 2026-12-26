import { request } from "./aqara";

export async function fetchTuyaAcs() {
  const { acs } = await request("/tuya/ac");
  return acs;
}

export async function sendTuyaAcCommand({ id, code, value }) {
  await request("/tuya/ac", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, code, value }),
  });
}
