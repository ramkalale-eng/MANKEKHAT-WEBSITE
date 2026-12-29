const crypto = require("crypto");

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error("Missing environment variable: " + name);
  return value;
}
function basicAuth() {
  return "Basic " + Buffer.from(env("RAZORPAY_KEY_ID") + ":" + env("RAZORPAY_KEY_SECRET")).toString("base64");
}
async function redis(command) {
  const response = await fetch(env("KV_REST_API_URL"), {
    method: "POST",
    headers: { Authorization: "Bearer " + env("KV_REST_API_TOKEN"), "Content-Type": "application/json" },
    body: JSON.stringify(command)
  });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error("Redis request failed");
  return data.result;
}
async function save(key, value, seconds = 60 * 60 * 24 * 45) {
  return redis(["SET", key, JSON.stringify(value), "EX", seconds]);
}
async function load(key) {
  const value = await redis(["GET", key]);
  return value ? JSON.parse(value) : null;
}
function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b) || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
function hmac(value, secret) {
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}
module.exports = { env, basicAuth, redis, save, load, safeEqualHex, hmac };
