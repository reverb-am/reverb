import { loadConfig } from "../src/config.mjs";
import { auditSite } from "../src/site-audit.mjs";
const cfg = loadConfig();
console.log("Проверка сайта:", auditSite(cfg.distDir, cfg.siteUrl));
