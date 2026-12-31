#!/data/data/com.termux/files/usr/bin/bash
set -e
if [ ! -f package.json ] || [ ! -d public ] || [ ! -d server ]; then
  echo "افتح Termux داخل مجلد game-platform-pro الذي يحتوي package.json و public و server."
  exit 1
fi
read -rp "الصق رابط مستودع GitHub الفارغ (https://github.com/USER/REPO.git): " REPO
if [ -z "$REPO" ]; then echo "لم تدخل رابط المستودع"; exit 1; fi
if [ ! -d .git ]; then git init; fi
git add .
git status
git commit -m "Publish game platform" || true
git branch -M main
if git remote get-url origin >/dev/null 2>&1; then git remote set-url origin "$REPO"; else git remote add origin "$REPO"; fi
git push -u origin main
