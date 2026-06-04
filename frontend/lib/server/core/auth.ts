// Basic Auth
import { config } from "./config";

export function checkBasicAuth(headers: Headers): boolean {
  const h = headers.get("authorization");
  if (!h || !h.toLowerCase().startsWith("basic ")) return false;
  try {
    const decoded = Buffer.from(h.split(" ")[1], "base64").toString("utf-8");
    const idx = decoded.indexOf(":");
    if (idx < 0) return false;
    const user = decoded.slice(0, idx);
    const pass = decoded.slice(idx + 1);
    return user === config.adminUser && pass === config.adminPass;
  } catch {
    return false;
  }
}
