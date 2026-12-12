# Auto-commit from Obsidian

Every change to the map becomes a dated git commit, so the [timeline](../TIMELINE.md)
and the viewer's **History** panel can replay how the map grew.

This repository is **one folder inside a larger Obsidian vault**, not the whole vault.
Only that folder is tracked; nothing else in the vault ever reaches git.

## 1. One-time setup

You need [Git](https://git-scm.com/downloads) installed and signed in to GitHub
(Git Credential Manager, bundled with Git for Windows, handles the sign-in on first push).

Open a terminal **inside the map folder** (the folder that holds `Topic_Map.canvas`) and run:

```bash
git init -b main
git remote add origin https://github.com/<user>/physics-foundations-map.git
git fetch origin
git reset --mixed origin/main      # adopt the repo's history, keep your local files
git status                          # check: only files from this folder are listed
```

If the folder is new and empty, `git clone https://github.com/<user>/physics-foundations-map.git "<folder name>"` does the same.

### Keep your email out of the history

Commits store an author name and email. Use GitHub's private no-reply address for this repo:

```bash
git config user.name  "<your GitHub username>"
git config user.email "<id>+<username>@users.noreply.github.com"
```

The exact address is on GitHub under **Settings → Emails** ("Keep my email addresses private").
Turning on "Block command line pushes that expose my email" there is a good safety net.

## 2. Obsidian Git plugin

1. **Settings → Community plugins → Browse**, install **Git** (by Vinzent) and enable it.
2. In the plugin settings, under **Advanced**, set **Custom base path (Git repository path)**
   to the map folder's path relative to the vault root, for example `Courses/Physics Foundations`.
   This makes the plugin use this folder's repository instead of looking for one at the vault root.
3. Under **Automatic**:
   - **Auto commit-and-sync interval**: `10` minutes
   - **Auto commit-and-sync after stopping file edits**: on
   - **Auto pull interval**: `10` minutes (picks up the daily timeline update)
   - **Pull on startup**: on
4. Under **Commit message**:
   - **Commit message on auto commit-and-sync**: `map: {{date}}`
   - **{{date}} placeholder format**: `YYYY-MM-DD HH:mm`

Restart Obsidian, move a card, and wait: a commit should appear on GitHub within the interval.
Run **Git: Commit-and-sync** from the command palette to push right away.

## 3. Coloring convention

The timeline reads colors, so keep them consistent:

| Color | Meaning |
|---|---|
| 🟧 orange | the chapter has a key result to prove (marked 🔶 in its title), not done yet |
| 🟩 green | learned: you can explain it and redo its proof without notes; keep the 🔶 |
| no color | not started / no key proof |

## 4. Seeing the history

- On GitHub: [`TIMELINE.md`](../TIMELINE.md) is refreshed once a day by a GitHub Action
  (or run it now from **Actions → Update timeline → Run workflow**).
- Locally:

  ```bash
  python3 tools/timeline.py        # writes TIMELINE.md and timeline.json
  python3 -m http.server 8000      # then open http://localhost:8000/?history
  ```
