// Tiny Markdown renderer for canvas cards: headings, bold/italic, inline code, lists, paragraphs.
(function () {
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
      .replace(/\[\[([^\]]+)\]\]/g, "$1");
  }
  function render(md) {
    const out = [];
    let list = null, para = [];
    const flushPara = () => { if (para.length) { out.push("<p>" + para.map(inline).join("<br>") + "</p>"); para = []; } };
    const flushList = () => { if (list) { out.push("<ul>" + list.map(i => "<li>" + inline(i) + "</li>").join("") + "</ul>"); list = null; } };
    for (const raw of (md || "").split("\n")) {
      const line = raw.trimEnd();
      let m;
      if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
        flushPara(); flushList();
        const lvl = Math.min(m[1].length, 3);
        out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
      } else if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) {
        flushPara(); (list = list || []).push(m[1]);
      } else if (!line.trim()) {
        flushPara(); flushList();
      } else {
        flushList(); para.push(line);
      }
    }
    flushPara(); flushList();
    return out.join("");
  }
  // First meaningful line, stripped of Markdown: used as a card's name in the history log.
  function title(md) {
    const first = (md || "").split("\n").find(l => l.trim()) || "";
    return first.replace(/^#+\s*/, "").replace(/\*\*|__|`/g, "").trim();
  }
  window.MD = { render, title };
})();
