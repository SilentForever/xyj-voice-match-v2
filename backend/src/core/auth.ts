// Basic Auth 校验
import { config } from "./config.js";
import type { FastifyReply, FastifyRequest } from "fastify";

export function checkBasicAuth(req: FastifyRequest, reply: FastifyReply): boolean {
  const h = req.headers["authorization"];
  if (!h || !h.toLowerCase().startsWith("basic ")) {
    reply.code(401).header("WWW-Authenticate", 'Basic realm="admin"').send({ detail: "Unauthorized" });
    return false;
  }
  try {
    const decoded = Buffer.from(h.split(" ")[1], "base64").toString("utf-8");
    const idx = decoded.indexOf(":");
    if (idx < 0) throw new Error("bad format");
    const user = decoded.slice(0, idx);
    const pass = decoded.slice(idx + 1);
    if (user !== config.adminUser || pass !== config.adminPass) {
      reply.code(401).header("WWW-Authenticate", 'Basic realm="admin"').send({ detail: "Unauthorized" });
      return false;
    }
  } catch {
    reply.code(401).header("WWW-Authenticate", 'Basic realm="admin"').send({ detail: "Unauthorized" });
    return false;
  }
  return true;
}
