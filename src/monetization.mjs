export function adsenseAllowed(cfg, posts = [], language = "hy") {
  return Boolean(cfg.site.monetization.adsense?.enabled && cfg.site.monetization.adsense?.client)
    && ["ru", "en"].includes(language)
    && posts.every(post => ["ru", "en"].includes(post.lang));
}
