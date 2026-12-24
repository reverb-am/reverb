/** Бесплатный адрес GitHub Pages по имени репозитория: «имя/reverb» → https://имя.github.io/reverb. */
export function pagesUrl(repo) {
  const [owner, name] = String(repo || "").split("/");
  if (!owner || !name) return "";
  const host = `${owner.toLowerCase()}.github.io`;
  return `https://${host}${name.toLowerCase() === host ? "" : `/${name}`}`;
}

/** Адрес сайта по настройкам: свой домен, если он вписан, иначе бесплатный. */
export const siteAddress = ({ domain, repo }) => (domain ? `https://${domain}` : pagesUrl(repo));
