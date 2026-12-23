// Поведение страниц reverb: лента и фильтры, «поделиться», оформление, размер текста, старые ссылки.
import { EMPTY, filterSearch, readFilters } from "../src/feed.mjs";
import { toString } from "../src/lib/html.mjs";
import { normalizeTextSize } from "../src/reading.mjs";
import { nameOf, storyCard, useSprite } from "../src/ui/story.mjs";
import { selectStories, unpackDay } from "../src/ui/view.mjs";

function startPage() {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* приватный режим */ } },
  };
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  // ── оформление и размер текста ──
  const dark = () => (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
  const panel = $("#text-size-panel");
  const trigger = $("[data-text-size-open]");
  function applyTextSize(value) {
    const percent = normalizeTextSize(value);
    root.style.setProperty("--font-scale", String(percent / 100));
    root.dataset.textSize = String(percent);
    root.toggleAttribute("data-text-large", percent >= 140);
    $$("button[data-text-size]", panel).forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.textSize) === percent)));
    const label = `${trigger.dataset.label} · ${percent}%`;
    trigger.setAttribute("aria-label", label);
    trigger.title = label;
    return percent;
  }
  if (panel && trigger) {
    applyTextSize(store.get("rz-text-size"));
    const close = (refocus = false) => { panel.hidden = true; trigger.setAttribute("aria-expanded", "false"); if (refocus) trigger.focus({ preventScroll: true }); };
    const place = () => {
      const b = trigger.getBoundingClientRect();
      const p = panel.getBoundingClientRect();
      panel.style.left = `${Math.max(12, Math.min(b.right - p.width, innerWidth - p.width - 12))}px`;
      panel.style.top = `${Math.max(12, Math.min(b.bottom + 10, innerHeight - p.height - 12))}px`;
    };
    trigger.addEventListener("click", () => {
      if (!panel.hidden) return close();
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      place();
      $('[aria-pressed="true"]', panel)?.focus({ preventScroll: true });
    });
    panel.addEventListener("click", (e) => {
      const choice = e.target.closest("button[data-text-size]");
      if (choice) store.set("rz-text-size", String(applyTextSize(choice.dataset.textSize)));
      if (e.target.closest("[data-text-size-close]")) close(true);
    });
    document.addEventListener("pointerdown", (e) => { if (!panel.hidden && !panel.contains(e.target) && !trigger.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) close(true); });
    addEventListener("resize", () => { if (!panel.hidden) place(); });
  }

  // Боковая колонка выше экрана: прокручивается вместе с лентой и останавливается на своём нижнем крае.
  const side = $("[data-side]");
  if (side && "ResizeObserver" in window) new ResizeObserver(() => side.style.setProperty("--side", `${side.offsetHeight}px`)).observe(side);

  // ── картинки: ссылки площадок со временем устаревают — карточка остаётся аккуратной ──
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.classList.contains("ava")) {
      const span = document.createElement("span");
      span.className = "ava";
      span.setAttribute("aria-hidden", "true");
      span.style.cssText = img.style.cssText;
      span.textContent = img.dataset.initial || "·";
      img.replaceWith(span);
    } else if (img.closest(".shot")) {
      const box = img.closest(".media");
      img.closest(".shot").remove();
      if (box && !box.children.length) { box.closest(".has-media")?.classList.remove("has-media"); box.remove(); }
    }
  }, true);
  // Ошибки, случившиеся до загрузки скрипта.
  $$("img.ava, .shot img").forEach((img) => { if (img.complete && !img.naturalWidth && img.loading !== "lazy") img.dispatchEvent(new Event("error")); });

  // ── лента ──
  const feed = $("[data-feed]");
  if (feed) startFeed(feed);

  function startFeed(box) {
    const options = JSON.parse(box.dataset.options);
    const text = options.texts;
    const list = $("[data-feed-list]", box);
    const more = $("[data-feed-more]", box);
    const state = $("[data-feed-state]", box);
    const result = $("[data-feed-result]", box);
    const failure = $("[data-feed-error]", box);
    const empty = $("[data-feed-empty]", box);
    const tools = $("[data-feed-tools]", box);
    const toolsToggle = $("[data-tools-toggle]", box);
    const query = $("[data-feed-query]", box);
    const language = $("[data-feed-language]", box);
    const sort = $("[data-feed-sort]", box);
    const share = $("[data-day]", box);
    const original = { url: share.dataset.url, text: share.dataset.text, image: share.dataset.image, label: $("span", share).textContent };
    const ads = $$("[data-feed-ad]", list).map((ad) => ad.cloneNode(true));
    const carried = $$(".lang a, .daynav a[rel]").map((a) => ({ a, href: a.href }));
    const total = Number(box.dataset.total);
    let filters = readFilters(location.search);
    let day = null;
    let request = null;
    let limit = options.page;
    let revision = 0;
    let timer = 0;
    let shown = "";

    const fill = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), text[key] ?? key);
    const dateOf = (post) => new Intl.DateTimeFormat("en-CA", { timeZone: options.tz }).format(new Date(post.createdAt));
    const ui = {
      lang: options.lang, tz: options.tz, reference: options.date, t: fill,
      pageHref: (post) => (day?.pages.has(post.id) ? `${options.entry}${dateOf(post)}/${post.id}/` : ""),
      shareUrl: (post) => `${options.entryAbs}${dateOf(post)}/${post.id}/`,
      cardImage: (post) => (day?.cards.has(post.id) ? `${options.card}${post.id}.png` : options.dayCard),
    };
    useSprite(options.sprite);
    $("[data-feed-controls]", box).hidden = false;
    const focus = $("[data-feed-focus]", box);
    if (focus) focus.hidden = false;
    watchFreshness(box);
    const own = $("[data-feed-own]", box);
    if (own) own.hidden = filterSearch(filters) !== "";
    more.hidden = total <= limit;

    async function load() {
      if (day) return day;
      request ||= fetch(box.dataset.feedUrl, { credentials: "same-origin", signal: AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined })
        .then((res) => { if (!res.ok) throw new Error("feed"); return res.json(); })
        .then((data) => { day = unpackDay(data); day.pages = new Set(data.pages?.[options.lang] || []); day.cards = new Set(data.cards?.[options.lang] || []); return day; })
        .finally(() => { request = null; });
      return request;
    }

    const sourceName = () => { const post = day && Object.values(day.posts).find((p) => p.author.org === filters.source); return post ? nameOf(post.author, options.lang) : filters.source; };
    const focusName = () => $(`[data-name="${CSS.escape(filters.name)}"]`, box)?.textContent || day?.focus?.find((f) => f.key === filters.name)?.forms?.[options.lang] || "";
    const active = () => filterSearch(filters) !== "";

    function sync() {
      const search = filterSearch(filters);
      $$("[data-topic]", box).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.topic ? filters.topics.includes(b.dataset.topic) : !filters.topics.length)));
      $$("[data-platform]", box).forEach((b) => b.setAttribute("aria-pressed", String(filters.platforms.includes(b.dataset.platform))));
      $$("[data-name]", box).forEach((b) => b.setAttribute("aria-pressed", String(filters.name === b.dataset.name)));
      if (own) own.hidden = search !== "";
      $$(".res-top, .heat, .rising", box).forEach((el) => { el.hidden = search !== ""; });
      language.value = filters.language;
      sort.value = filters.sort;
      if (query.value.trim() !== filters.query) query.value = filters.query;
      toolsToggle.classList.toggle("on", Boolean(filters.platforms.length || filters.language || filters.query || filters.sort === "latest"));
      for (const { a, href } of carried) { const url = new URL(href); url.search = search; a.href = url.href; }
      const labels = [filters.name && fill("onlyName", { name: focusName() }), filters.source && fill("onlySource", { name: sourceName() }), ...filters.topics.map((t) => text[t])].filter(Boolean);
      const url = new URL(original.url);
      url.search = search;
      share.dataset.url = url.href;
      share.dataset.text = search ? `${original.text}${labels.length ? ` — ${labels.join(", ")}` : ""}` : original.text;
      $("span", share).textContent = search ? text.shareSelection : original.label;
      return labels;
    }

    async function render({ push = false, append = false, target = "" } = {}) {
      const current = ++revision;
      const search = filterSearch(filters);
      sync();
      if (push) { const url = new URL(location.href); url.search = search; url.hash = ""; history.pushState(null, "", url); }
      failure.hidden = true;
      list.setAttribute("aria-busy", "true");
      more.disabled = true;
      if (!day) { state.hidden = false; result.textContent = text.loading; }
      try {
        await load();
        if (current !== revision) return;
        const labels = sync();
        const found = selectStories(day, filters, options.lang, options);
        if (target) {
          const index = found.findIndex(({ story }) => story.members.includes(target));
          if (index >= 0) limit = Math.max(limit, Math.ceil((index + 1) / options.page) * options.page);
        }
        const keep = append && shown === search ? $$(".story", list).length : 0;
        const markup = found.slice(keep, limit).map(({ story, lead }, i) => toString(storyCard(ui, day, story, { rank: keep + i + 1, lead })));
        if (keep) list.insertAdjacentHTML("beforeend", markup.join(""));
        else list.innerHTML = markup.join("");
        placeAds();
        shown = search;
        empty.hidden = found.length > 0;
        more.hidden = found.length <= limit;
        state.hidden = !search && found.length <= options.page;
        $("[data-feed-reset]", state).hidden = !search;
        result.textContent = [...labels, fill("results", { shown: Math.min(limit, found.length), total: found.length })].join(" · ");
        if (append) $$(".story", list)[keep]?.querySelector(".story-title a")?.focus({ preventScroll: true });
        if (target) {
          const id = found.find(({ story }) => story.members.includes(target))?.lead.id;
          const card = id && document.getElementById(`post-${id}`);
          if (card) { card.scrollIntoView({ block: "start" }); card.classList.add("found"); }
        }
      } catch {
        if (current === revision) { failure.hidden = false; state.hidden = true; }
      } finally {
        if (current === revision) { list.removeAttribute("aria-busy"); more.disabled = false; }
      }
    }
    function placeAds() {
      if (!ads.length) return;
      $$("[data-feed-ad]", list).forEach((ad) => ad.remove());
      const cards = $$(".story", list);
      options.adAfter.forEach((position, i) => cards[position - 1]?.after(ads[i % ads.length].cloneNode(true)));
    }

    const update = () => { clearTimeout(timer); limit = options.page; void render({ push: true }); };
    const toggle = (values, value) => (values.includes(value) ? values.filter((v) => v !== value) : [...values, value].sort());
    box.addEventListener("click", (e) => {
      const topic = e.target.closest("[data-topic]");
      const platform = e.target.closest("[data-platform]");
      const name = e.target.closest("[data-name]");
      if (topic) { filters = { ...filters, topics: topic.dataset.topic ? toggle(filters.topics, topic.dataset.topic) : [] }; update(); }
      else if (platform) { filters = { ...filters, platforms: toggle(filters.platforms, platform.dataset.platform) }; update(); }
      else if (name) { filters = { ...filters, name: filters.name === name.dataset.name ? "" : name.dataset.name }; update(); }
      else if (e.target.closest("[data-feed-reset]")) { filters = { ...EMPTY }; update(); }
      else if (e.target.closest("[data-only-own]")) { filters = { ...filters, language: options.lang }; update(); }
      else if (e.target.closest("[data-feed-more]")) { limit += options.page; void render({ append: true }); }
      else if (e.target.closest("[data-feed-retry]")) void render();
      else if (e.target.closest("[data-tools-toggle]")) {
        const open = tools.classList.toggle("open");
        toolsToggle.setAttribute("aria-expanded", String(open));
        if (open) query.focus({ preventScroll: true });
      }
    });
    language.addEventListener("change", () => { filters = { ...filters, language: language.value }; update(); });
    sort.addEventListener("change", () => { filters = { ...filters, sort: sort.value }; update(); });
    query.addEventListener("input", () => { clearTimeout(timer); filters = { ...filters, query: query.value.trim().slice(0, 200) }; timer = setTimeout(update, 250); });
    query.addEventListener("focus", () => void load().catch(() => {}), { once: true });

    const hashTarget = () => decodeURIComponent(location.hash.match(/^#post-([\w-]+)$/)?.[1] || "");
    addEventListener("popstate", () => { clearTimeout(timer); filters = readFilters(location.search); limit = options.page; void render({ target: hashTarget() }); });
    if (active()) void render({ target: hashTarget() });
    else if (hashTarget() && !document.getElementById(`post-${hashTarget()}`)) void render({ target: hashTarget() });
    // Продолжение ленты готовим заранее, только когда читатель действительно листает.
    const tenth = $$(".story", list)[9];
    if (tenth && "IntersectionObserver" in window && !navigator.connection?.saveData) {
      const watch = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) { watch.disconnect(); void load().catch(() => {}); } });
      watch.observe(tenth);
    }
  }

  // ── возраст ленты: «обновлено 12 минут назад», честное предупреждение и сигнал о новой ──
  function watchFreshness(box) {
    const label = $("[data-updated]", box);
    const pill = $("[data-feed-newer]", box);
    if (!label || !pill) return;
    const at = Date.parse(label.dataset.updated);
    const words = JSON.parse(box.dataset.options);
    // Часть браузеров не знает армянского и подставила бы английское «4 minutes ago».
    const relative = words.lang === "hy" ? { format: (n, unit) => `${-n} ${unit === "minute" ? "րոպե" : "ժամ"} առաջ` } : new Intl.RelativeTimeFormat(words.lang, { style: "long", numeric: "always" });
    let asked = Date.now();
    const show = () => {
      const minutes = Math.max(1, Math.round((Date.now() - at) / 6e4));
      if (minutes < 60 * 24) label.textContent = words.texts.ago.replace("{time}", minutes < 60 ? relative.format(-minutes, "minute") : relative.format(-Math.round(minutes / 60), "hour"));
      // Робот обновляет ленту не реже раза в два часа; пять часов тишины — уже поломка.
      $("[data-feed-stale]", box).hidden = minutes < 300;
    };
    const ask = async () => {
      show();
      if (document.hidden || Date.now() - asked < 6e5) return;
      asked = Date.now();
      try {
        const res = await fetch(pill.dataset.nowUrl, { cache: "no-cache" });
        if (res.ok && Date.parse((await res.json()).at) > at) pill.hidden = false;
      } catch { /* нет сети — спросим позже */ }
    };
    show();
    setInterval(ask, 6e4);
    document.addEventListener("visibilitychange", ask);
    pill.addEventListener("click", (e) => { if (e.target.closest("[data-feed-reload]")) { scrollTo(0, 0); location.reload(); } });
  }

  // ── видео и полный пост открываются здесь же; с Ctrl, ⌘ или колёсиком ссылка ведёт на площадку ──
  function embedOf(href) {
    let url;
    try { url = new URL(href); } catch { return null; }
    const video = /(^|\.)youtube\.com$/.test(url.hostname) && (url.searchParams.get("v") || url.pathname.match(/^\/shorts\/([\w-]{11})$/)?.[1]);
    if (video) return { kind: url.pathname.startsWith("/shorts/") ? "video short" : "video", src: `https://www.youtube-nocookie.com/embed/${video}?autoplay=1&rel=0` };
    const post = url.hostname === "t.me" && url.pathname.match(/^\/(\w{4,32})\/(\d+)$/);
    return post ? { kind: "post", src: `https://t.me/${post[1]}/${post[2]}?embed=1&mode=tme${dark() ? "&dark=1" : ""}` } : null;
  }
  function openHere(href, title, after, source) {
    const target = embedOf(href);
    if (!target) return false;
    after.parentElement.querySelector(".player")?.remove();
    const box = document.createElement("div");
    box.className = `player ${target.kind}`;
    const frame = document.createElement("iframe");
    Object.assign(frame, { src: target.src, title, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", referrerPolicy: "strict-origin-when-cross-origin" });
    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn";
    close.textContent = $("[data-share-close]")?.getAttribute("aria-label") || "×";
    close.addEventListener("click", () => { box.remove(); source.focus({ preventScroll: true }); });
    box.append(frame, close);
    after.after(box);
    return true;
  }
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-embed]");
    if (button) { openHere(button.dataset.embed, button.textContent, button.closest(".story-actions"), button); return; }
    const shot = e.target.closest(".shot");
    if (!shot?.querySelector(".play") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (openHere(shot.href, shot.getAttribute("aria-label"), shot.closest(".story-main") || shot.closest(".media"), shot)) e.preventDefault();
  });
  // Вставка Telegram сама сообщает свою высоту.
  addEventListener("message", (e) => {
    if (e.origin !== "https://t.me") return;
    const frame = $$(".player iframe").find((f) => f.contentWindow === e.source);
    let height = 0;
    try { const data = JSON.parse(e.data); if (data.event === "resize") height = Number(data.height); } catch { /* не наше сообщение */ }
    if (frame && height > 0) frame.style.height = `${Math.min(height, 6000)}px`;
  });

  // ── «Резонанс»: ответ читателя открывает, как отозвались другие. Хранится только в этом браузере. ──
  const stances = (() => { try { return JSON.parse(store.get("rz-stance")) || {}; } catch { return {}; } })();
  function showStance(box, side) {
    const words = JSON.parse(box.closest("[data-res]").dataset.texts);
    box.dataset.open = "";
    $$("[data-side]", box).forEach((b) => { if (b.dataset.side === "show") b.hidden = true; else b.setAttribute("aria-pressed", String(b.dataset.side === side)); });
    if (side === "show") return;
    const yes = Number(box.dataset.yes || 0);
    const no = Number(box.dataset.no || 0);
    const n = yes + no ? Math.round((100 * (side === "for" ? yes : no)) / (yes + no)) : -1;
    const name = $(`[data-side="${side}"]`, box).textContent.toLocaleLowerCase(root.lang);
    $("[data-you]", box).textContent = words[n < 0 ? "resAlone" : n >= 50 ? "resMostly" : "resRarely"].replace("{side}", name).replace("{n}", n);
    const share = $("[data-share]", box);
    share.dataset.text = share.dataset[side];
  }
  function tally() {
    const line = $("[data-tally]");
    if (!line) return;
    const rated = Object.values(stances).filter((s) => s.w !== undefined);
    line.hidden = rated.length < 3;
    line.textContent = JSON.parse(line.closest("[data-res]").dataset.texts).resTally.replace("{all}", rated.length).replace("{with}", rated.filter((s) => s.w).length).replace("{without}", rated.filter((s) => !s.w).length);
  }
  $$("[data-stance-of]").forEach((box) => { const known = stances[box.dataset.stanceOf]; if (known) showStance(box, known.s); });
  tally();
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-side]");
    const box = button?.closest("[data-stance-of]");
    if (!box) return;
    const side = button.dataset.side;
    if (side !== "show") {
      const yes = Number(box.dataset.yes || 0);
      const no = Number(box.dataset.no || 0);
      stances[box.dataset.stanceOf] = { s: side, ...(yes + no ? { w: (side === "for" ? yes : no) * 2 >= yes + no } : {}) };
      const keys = Object.keys(stances);
      keys.slice(0, Math.max(0, keys.length - 400)).forEach((k) => delete stances[k]);
      store.set("rz-stance", JSON.stringify(stances));
    }
    $$(`[data-stance-of="${CSS.escape(box.dataset.stanceOf)}"]`).forEach((b) => showStance(b, side));
    tally();
  });

  // ── вкладки ──
  $$("[data-tabs]").forEach((box) => {
    const tabs = $$('[role="tab"]', box);
    const select = (i, focusTab = false) => tabs.forEach((tab, j) => {
      tab.setAttribute("aria-selected", String(i === j));
      tab.tabIndex = i === j ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = i !== j;
      if (i === j && focusTab) tab.focus();
    });
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i));
      tab.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); select((i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length, true); } });
    });
    select(0);
  });

  // ── поделиться ──
  const dialog = $("#share-dialog");
  let shared = null;
  const TARGETS = {
    telegram: (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    facebook: (url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    x: (url, text) => `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    threads: (url, text) => `https://www.threads.net/intent/post?text=${encodeURIComponent(`${text} ${url}`)}`,
  };
  function openShare(button) {
    const { url, text = "", image = "" } = button.dataset;
    shared = { button, data: { url, text, title: text } };
    $("[data-share-caption]", dialog).textContent = text;
    $("[data-share-url]", dialog).value = url;
    $("[data-share-status]", dialog).textContent = "";
    $$("[data-share-network]", dialog).forEach((a) => { a.href = TARGETS[a.dataset.shareNetwork](url, text); });
    const preview = $("[data-share-preview]", dialog);
    const download = $("[data-share-download]", dialog);
    preview.hidden = download.hidden = !image;
    if (image) { preview.src = image; download.href = image; download.download = `reverb-${image.split("/").pop()}`; }
    $("[data-native-share]", dialog).hidden = typeof navigator.share !== "function";
    dialog.showModal();
  }
  function copy(value, done) {
    const manual = () => {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.cssText = "position:fixed;opacity:0";
      ($("dialog[open]") || document.body).appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { /* нет доступа к буферу */ }
      area.remove();
      done(ok);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(value).then(() => done(true), manual);
    else manual();
  }
  dialog?.addEventListener("close", () => shared?.button.focus({ preventScroll: true }));
  dialog?.addEventListener("click", (e) => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });
  $("[data-share-preview]", dialog || document)?.addEventListener("error", (e) => { e.target.hidden = true; $("[data-share-download]", dialog).hidden = true; });
  // Перевод: текст карточки подставляем в адрес перед самым переходом, чтобы не утяжелять страницу.
  const translate = (e) => {
    const a = e.target.closest("[data-translate]");
    if (!a) return;
    const text = $$(".story-title, h1, .story-body", a.closest(".story-text, .story-page")).map((el) => el.textContent.trim()).join("\n\n").slice(0, 1500);
    a.href = `${a.href.split("&text=")[0]}&text=${encodeURIComponent(text)}`;
  };
  document.addEventListener("pointerdown", translate);
  document.addEventListener("click", translate, true);
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-share]");
    if (button && dialog) { e.preventDefault(); openShare(button); return; }
    if (e.target.closest("[data-share-close]")) dialog.close();
    else if (e.target.closest("[data-share-copy]")) {
      copy(shared.data.url, (ok) => {
        $("[data-share-status]", dialog).textContent = ok ? dialog.dataset.copied : dialog.dataset.copyError;
        if (!ok) $("[data-share-url]", dialog).select();
      });
    } else if (e.target.closest("[data-native-share]")) {
      navigator.share(shared.data).catch((err) => { if (err?.name !== "AbortError") $("[data-share-status]", dialog).textContent = dialog.dataset.shareError; });
    } else if (e.target.closest("[data-theme-toggle]")) {
      root.dataset.theme = dark() ? "light" : "dark";
      store.set("rz-theme", root.dataset.theme);
    } else if (e.target.closest("[data-copy-from]")) {
      const from = e.target.closest("[data-copy-from]");
      copy(document.getElementById(from.dataset.copyFrom).value, (ok) => { from.dataset.state = ok ? "ok" : "fail"; });
    } else if (e.target.closest(".lang a, [data-lang-prompt] a")) store.set("rz-lang-choice", "1");
    else if (e.target.closest("[data-lang-dismiss]")) { store.set("rz-lang-choice", "1"); $("[data-lang-prompt]").hidden = true; }
  });

  // ── подсказка языка ──
  const prompt = $("[data-lang-prompt]");
  if (prompt && !store.get("rz-lang-choice")) {
    const alts = JSON.parse(prompt.dataset.langPrompt);
    const wanted = (navigator.languages || [navigator.language || ""]).map((l) => String(l).slice(0, 2).toLowerCase());
    const best = wanted.find((l) => alts[l] || l === root.lang);
    if (best && best !== root.lang) {
      const a = $("a", prompt);
      a.href = alts[best].href;
      a.textContent = alts[best].label;
      a.lang = best;
      prompt.hidden = false;
    }
  }

  // ── старая ссылка на пост: страницы больше нет, но его день в архиве остался ──
  const lost = $("[data-not-found]");
  const old = lost && location.pathname.match(/\/(hy|ru|en)\/p\/(\d{4}-\d{2}-\d{2})\/([\w-]+)\/?$/);
  if (old) {
    const base = location.href.slice(0, location.href.indexOf(old[0]));
    const [, lang, date, id] = old;
    $("h1", lost).textContent = lost.dataset.opening;
    fetch(`${base}/${lang}/d/${date}/`, { method: "HEAD" }).then((res) => location.replace(res.ok ? `${base}/${lang}/d/${date}/#post-${id}` : `${base}/${lang}/#post-${id}`), () => location.replace(`${base}/${lang}/`));
  }
}
startPage();
