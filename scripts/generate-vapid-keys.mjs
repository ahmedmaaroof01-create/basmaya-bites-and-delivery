#!/usr/bin/env node
import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
});
const publicJwk = publicKey.export({ format: "jwk" });
const privateJwk = privateKey.export({ format: "jwk" });

const publicKeyBase64Url = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(publicJwk.x, "base64url"),
  Buffer.from(publicJwk.y, "base64url"),
]).toString("base64url");
const privateKeyBase64Url = Buffer.from(
  privateJwk.d,
  "base64url",
).toString("base64url");

if (
  Buffer.from(publicKeyBase64Url, "base64url").length !== 65 ||
  Buffer.from(privateKeyBase64Url, "base64url").length !== 32
) {
  throw new Error("Generated VAPID key pair has an unexpected length");
}

console.log(JSON.stringify({
  VITE_WEB_PUSH_PUBLIC_KEY: publicKeyBase64Url,
  WEB_PUSH_VAPID_PUBLIC_KEY: publicKeyBase64Url,
  WEB_PUSH_VAPID_PRIVATE_KEY: privateKeyBase64Url,
  WEB_PUSH_VAPID_SUBJECT: "mailto:REPLACE_WITH_RESTAURANT_SUPPORT_EMAIL",
}, null, 2));
