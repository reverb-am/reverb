/** Бесплатный адрес GitHub Pages по имени репозитория: «имя/reverb» → https://имя.github.io/reverb. */
export function pagesUrl(repo) {
  const [owner, name] = String(repo || "").split("/");
  if (!owner || !name) return "";
  const host = `${owner.toLowerCase()}.github.io`;
  return `https://${host}${name.toLowerCase() === host ? "" : `/${name}`}`;
}
