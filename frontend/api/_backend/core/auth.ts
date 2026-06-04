// Basic Auth 校验
import { config } from "./config.js";

export function checkBasicAuth(headers: Record<string, any>): boolean {
  const h = headers["authorization"] || headers["Authorization"];
  if (!h || !String(h).toLowerCase().startsWith("basic ")) return false;
  try {
    const decoded = Buffer.from(String(h).split(" ")[1], "base64").toString("utf-8");
    const idx = decoded.indexOf(":");
    if (idx < 0) return false;
    const user = decoded.slice(0, idx);
    const pass = decoded.slice(idx + 1);
    return user === config.adminUser && pass === config.adminPass;
  } catch {
    return false;
  }
}
