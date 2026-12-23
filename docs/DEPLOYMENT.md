# Deployment

## GitHub (first push)
    npm install          # creates package-lock.json, commit it
    npm test && npm run build
    git init && git add . && git commit -m "Portfolio"
    git branch -M main
    git remote add origin https://github.com/USERNAME/REPO.git
    git push -u origin main
In the repository settings, enable secret scanning and Dependabot alerts.

## Hostinger
1. Create a MySQL database and user in hPanel (not root, this database only).
2. Add a Node.js web app from the GitHub repository. Node 22, build `npm run build`, start `npm start`.
3. Add every variable from `.env.example`. Set SITE_URL to the exact https address.
4. Deploy, then open `/api/v1/health` (expects {"ok":true}) and `/admin/login`.

Tables are created on the first request. There are no destructive migrations.

## Search engines (after the first deploy)
1. Set SITE_URL and NEXT_PUBLIC_SITE_URL to the real https domain, then rebuild.
2. In Google Search Console add the domain, put the code in GOOGLE_SITE_VERIFICATION, redeploy and verify.
3. Submit `/sitemap.xml`, then use URL inspection > Request indexing for `/` and `/ar`.
4. Add the site link to the YouTube, Facebook, Instagram, LinkedIn and GitHub profiles, under the same name.
5. Repeat step 3 in Bing Webmaster Tools.

## Encrypted messages
Visitor messages are stored with AES-256-GCM, keyed from SECRET_KEY. Keep a copy of SECRET_KEY:
if it changes or is lost, stored messages cannot be read.

## Rollback
Run `git revert <commit>`, push, and redeploy. Take a backup first.

## Backup and recovery
Run `scripts/backup.sh` daily with cron over SSH if the plan allows it; otherwise export from phpMyAdmin.
Keep a copy and the passphrase off the server, and test a restore into an empty database.

## Known remaining risks
- No lint step, integration tests or end-to-end tests.
- Rate limits by IP depend on the proxy headers of the host.
- Uploaded files are not malware scanned (admin-only uploads, type checked).
- GitHub Actions are referenced by tag, not commit SHA.
- The assistant matches keywords; it is not a language model.
