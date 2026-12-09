# CLAUDE.md - Read MEMORY.md first

Before starting any work, read MEMORY.md in this directory.
It contains general lessons learned and workspace rules.
MEMORY.md is the persistent memory for all agents.
Also read C:\Users\admin\Desktop\Projects\AGENTS.md for global workspace rules.

## Rules for MEMORY.md
- User preferences are ONLY added when the user explicitly says 'Merk dir das'
- Do NOT add preferences, decisions, or project-specific info unless instructed
- Keep MEMORY.md minimal: only general lessons learned
- Project-specific info belongs in STATUS.md, not MEMORY.md

## Staging-Regel (gilt für JEDE Session, ohne Ausnahme)

Jo prüft keine Pull Requests und will **keine Kosten**: keine GitHub Actions benutzen oder anlegen (Minuten kosten Geld). Geprüft wird lokal, ausgeliefert wird über 1blu bzw. die kostenlosen Hoster (z. B. Vercel), die direkt vom Branch bauen.

1. Auf einem eigenen Branch arbeiten. Prüfen: `bash scripts/staging-pruefen.sh` (baut, testet, lädt alle Seiten). Bei Rot selbst reparieren.
2. Grün: in `staging` mergen und `staging` pushen. Ist main/master weiter als staging, erst `git merge origin/<main>` in staging.
3. Auf `staging` erneut: `bash scripts/staging-pruefen.sh --uebernehmen`. Nur bei Grün schiebt das Skript `staging` nach main/master (nur vorwärts, nie Force-Push).
4. Nie direkt auf main/master pushen, keine PRs zur Prüfung an Jo, keine Workflows unter `.github/workflows/` anstoßen oder neu anlegen.
5. Repo-eigene Zusatzprüfungen gehören in `scripts/staging-check.sh` (das Prüfskript führt sie mit aus).
6. An Jo nur melden, was live ist (mit Adresse), nicht was zu prüfen wäre.
