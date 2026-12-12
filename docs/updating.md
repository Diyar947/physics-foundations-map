# Updating the map

The map is edited in [Obsidian](https://obsidian.md) and saved to git **by hand, once a day**,
at the end of a study session. Each daily commit becomes one entry in the
[timeline](../TIMELINE.md) and one step in the viewer's **History** panel.

This repository is **one folder inside a larger Obsidian vault**, not the whole vault.
Only that folder is tracked; nothing else in the vault ever reaches git.

## Daily update

From a terminal inside the map folder:

```bash
git pull --rebase                       # bring in the latest timeline update
git add -A
git commit -m "map: $(date +%F)"        # PowerShell: git commit -m "map: $(Get-Date -Format yyyy-MM-dd)"
git push
```

After the push, a GitHub Action rebuilds [`TIMELINE.md`](../TIMELINE.md) and `viewer/data.js` (the copy that lets
`index.html` open straight from disk) and commits them,
which is why the next update starts with `git pull --rebase`.

## Coloring convention

The timeline reads colors, so keep them consistent:

| Mark | Meaning |
|---|---|
| 🔶 in the title | the chapter contains a key result to prove (stays after the card turns green) |
| 🟧 orange | that proof is not done yet |
| 🟩 green | learned: you can explain it and redo its proof without notes |
| no color | not started / no key proof |

## One-time setup (new machine)

You need [Git](https://git-scm.com/downloads) installed and signed in to GitHub
(Git Credential Manager, bundled with Git for Windows, handles the sign-in on first push).

Inside the map folder:

```bash
git init -b main
git remote add origin https://github.com/<user>/physics-foundations-map.git
git fetch origin
git checkout -B main --track origin/main
```

Commits store an author name and email. Use GitHub's private no-reply address
(**Settings → Emails → Keep my email addresses private** on GitHub):

```bash
git config user.name  "<your GitHub username>"
git config user.email "<id>+<username>@users.noreply.github.com"
```

## Seeing the history locally

```bash
python3 tools/timeline.py        # writes TIMELINE.md and timeline.json
python3 -m http.server 8000      # then open http://localhost:8000/?history
```
