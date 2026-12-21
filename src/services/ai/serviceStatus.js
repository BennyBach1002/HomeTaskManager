// True when nothing answers behind the path (nginx and Vercel reply 502 or 504 then).
// Any other reply, even "use POST", means the service is up.
export async function isServiceDown(path) {
  try {
    const { status } = await fetch(path);
    return status === 502 || status === 504;
  } catch {
    return true;
  }
}
