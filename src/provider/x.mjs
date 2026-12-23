import { createClient } from "./twitterapi.mjs";
import { createSocialDataClient } from "./socialdata.mjs";
export function xProviderName(env = process.env) {
  const name = env.X_PROVIDER || (env.SOCIALDATA_API_KEY ? "socialdata" : "twitterapi");
  if (!["socialdata", "twitterapi"].includes(name)) throw new Error("X_PROVIDER: socialdata или twitterapi");
  return name;
}
export function hasXKey(env = process.env) { return Boolean(env[xProviderName(env) === "socialdata" ? "SOCIALDATA_API_KEY" : "X_API_KEY"]); }
export function createXClient(opts = {}) {
  return xProviderName() === "socialdata" ? createSocialDataClient(opts) : createClient(opts);
}
