#!/usr/bin/env python3
"""Build a change history of a JSON Canvas file from git.

Walks every commit that touched the canvas (oldest first), diffs each version
against the previous one, and writes:

  site/timeline.json  - consumed by the web viewer's "History" panel (replayable)
  site/viewer/data.js - canvas + history as a script, for opening index.html from disk
  site/TIMELINE.md    - a readable day-by-day log, plus per-course progress

Usage (from the repository root):
    python3 site/tools/timeline.py [Topic_Map.canvas]
"""
import json
import re
import subprocess
import sys
from collections import OrderedDict, defaultdict
from datetime import datetime

COLOR_NAMES = {"1": "red", "2": "orange", "3": "yellow", "4": "green", "5": "cyan", "6": "purple"}
COLOR_EMOJI = {"1": "🟥", "2": "🟧", "3": "🟨", "4": "🟩", "5": "🟦", "6": "🟪", None: "⬜"}
# Fields that only describe placement; changing them counts as "moved/resized".
GEOMETRY = {"x", "y", "width", "height"}


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def title(node):
    if node.get("type") == "group":
        return node.get("label") or "(group)"
    text = node.get("text") or node.get("file") or node.get("url") or ""
    first = next((l for l in text.splitlines() if l.strip()), "")
    return first.lstrip("#").replace("**", "").replace("`", "").strip() or "(empty card)"


def color_name(c):
    if not c:
        return "no color"
    return COLOR_NAMES.get(c, c)


def contains(group, node):
    cx = node["x"] + node["width"] / 2
    cy = node["y"] + node["height"] / 2
    return (group["x"] <= cx <= group["x"] + group["width"]
            and group["y"] <= cy <= group["y"] + group["height"])


def course_of(node, groups):
    # Smallest group that contains the card's centre.
    best = None
    for g in groups:
        if g["id"] != node["id"] and contains(g, node):
            if best is None or g["width"] * g["height"] < best["width"] * best["height"]:
                best = g
    return best.get("label") if best else None


def diff(prev, cur):
    """Return (changed_nodes, changed_edges, summary)."""
    pn = {n["id"]: n for n in prev.get("nodes", [])}
    cn = {n["id"]: n for n in cur.get("nodes", [])}
    pe = {e["id"]: e for e in prev.get("edges", [])}
    ce = {e["id"]: e for e in cur.get("edges", [])}
    nodes, edges, summary = OrderedDict(), OrderedDict(), []
    moved = 0

    for nid, n in cn.items():
        old = pn.get(nid)
        if old is None:
            nodes[nid] = n
            summary.append({"id": nid, "kind": "added", "text": f"Added “{title(n)}”"})
            continue
        if old == n:
            continue
        nodes[nid] = n
        changed = {k for k in set(old) | set(n) if old.get(k) != n.get(k)}
        if "color" in changed:
            summary.append({
                "id": nid, "kind": "color", "from": old.get("color"), "to": n.get("color"),
                "text": f"“{title(n)}”: {{color:{old.get('color') or 'none'}}} {color_name(old.get('color'))}"
                        f" → {{color:{n.get('color') or 'none'}}} {color_name(n.get('color'))}",
            })
        if changed & {"text", "label", "file", "url"}:
            summary.append({"id": nid, "kind": "edited", "text": f"Edited “{title(n)}”"})
        if changed and changed <= GEOMETRY:
            moved += 1
    for nid, n in pn.items():
        if nid not in cn:
            nodes[nid] = None
            summary.append({"id": nid, "kind": "removed", "text": f"Removed “{title(n)}”"})
    if moved:
        summary.append({"kind": "moved", "text": f"Moved/resized {moved} card{'s' if moved > 1 else ''}"})

    def end(nid):
        n = cn.get(nid) or pn.get(nid)
        return title(n) if n else "?"

    for eid, e in ce.items():
        old = pe.get(eid)
        if old == e:
            continue
        edges[eid] = e
        label = f" ({e['label']})" if e.get("label") else ""
        if old is None:
            summary.append({"kind": "link", "text": f"Linked “{end(e['fromNode'])}” → “{end(e['toNode'])}”{label}"})
        elif old.get("label") != e.get("label"):
            summary.append({"kind": "link", "text": f"Relabelled link “{end(e['fromNode'])}” → “{end(e['toNode'])}”{label}"})
    for eid, e in pe.items():
        if eid not in ce:
            edges[eid] = None
            summary.append({"kind": "unlink", "text": f"Removed link “{end(e['fromNode'])}” → “{end(e['toNode'])}”"})
    return nodes, edges, summary


def progress(canvas):
    """Count cards per course by color."""
    groups = [n for n in canvas.get("nodes", []) if n.get("type") == "group"]
    table = defaultdict(lambda: defaultdict(int))
    for n in canvas.get("nodes", []):
        # Only chapter cards: skip groups and heading cards (titles, shared ideas).
        if n.get("type") == "group" or (n.get("text") or "").lstrip().startswith("#"):
            continue
        course = course_of(n, groups)
        if course:
            table[course][n.get("color")] += 1
    return table


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "Topic_Map.canvas"
    log = git("log", "--reverse", "--format=%H%x09%aI%x09%s", "--", path).strip()
    if not log:
        sys.exit(f"No commits touch {path} yet.")

    commits, prev = [], {"nodes": [], "edges": []}
    for line in log.splitlines():
        sha, date, subject = line.split("\t", 2)
        try:
            cur = json.loads(git("show", f"{sha}:{path}"))
        except (subprocess.CalledProcessError, json.JSONDecodeError):
            continue  # file deleted or mid-edit in this commit
        nodes, edges, summary = diff(prev, cur)
        if not prev["nodes"] and not prev["edges"]:
            cards = sum(1 for n in cur.get("nodes", []) if n.get("type") != "group")
            summary = [{"kind": "init", "text": f"Started the map: {cards} cards, {len(cur.get('edges', []))} links"}]
        if nodes or edges:
            commits.append({"hash": sha[:7], "date": date, "message": subject,
                            "nodes": nodes, "edges": edges, "summary": summary})
        prev = cur

    timeline = {"file": path, "commits": commits}
    with open("site/timeline.json", "w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, separators=(",", ":"))
    # Same data as a script, so index.html also works when opened straight from disk (file://).
    with open(path, encoding="utf-8") as f:
        current = json.load(f)
    with open("site/viewer/data.js", "w", encoding="utf-8") as f:
        f.write("// Generated by tools/timeline.py: lets index.html work without a web server.\n")
        f.write("window.MAP_DATA = ")
        json.dump({"canvas": current, "timeline": timeline}, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    # ---- TIMELINE.md
    out = ["# Timeline", "",
           f"How `{path}` changed over time, generated from the git history.",
           "Colors: 🟩 green = learned · 🟧 orange = key proof not done yet (🔶 marks chapters with a key proof) · ⬜ = no color. Only chapter cards are counted.", ""]

    out += ["## Progress now", "", "| Course | " + " | ".join(COLOR_EMOJI[c] for c in ["4", "2", "3", "1", None]) + " | Total |",
            "|---|" + "---:|" * 6]
    for course, counts in sorted(progress(prev).items()):
        cells = [str(counts.get(c, 0)) for c in ["4", "2", "3", "1", None]]
        out.append(f"| {course} | " + " | ".join(cells) + f" | {sum(counts.values())} |")
    out.append("")

    out += ["## Log", ""]
    by_day = OrderedDict()
    for c in commits:
        by_day.setdefault(c["date"][:10], []).append(c)
    for day in reversed(by_day):
        out.append(f"### {datetime.fromisoformat(day).strftime('%a %d %b %Y')}")
        out.append("")
        for c in reversed(by_day[day]):
            t = c["date"][11:16]
            for s in c["summary"]:
                text = s["text"]
                for code, emoji in COLOR_EMOJI.items():
                    text = text.replace("{color:%s}" % (code or "none"), emoji)
                text = re.sub(r"\{color:[^}]*\}", "", text)
                out.append(f"- `{t}` {text}")
        out.append("")
    with open("site/TIMELINE.md", "w", encoding="utf-8") as f:
        f.write("\n".join(out))
    print(f"{len(commits)} changes → site/TIMELINE.md, site/timeline.json, site/viewer/data.js")


if __name__ == "__main__":
    main()
