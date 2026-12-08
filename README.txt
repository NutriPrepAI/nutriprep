NutriPrep V15 — cloud account integration, project URL and public key configured.
1. Back up each V14.1 account before replacing the website. Export ordinary app data while unlocked; encrypted vault backups require V14.1 to decrypt. Never upload personal backups to GitHub.
2. Create a Supabase project. In SQL Editor run setup.sql once. In Authentication URL Configuration set Site URL and allowed redirect URL to https://nutriprepai.github.io/nutriprep/ . Enable email confirmation. Configure SMTP for reliable email delivery.
3. cloud-config.js is already configured with your project URL and public publishable key. Never use service role or secret keys in browser code.
4. Upload frontend files to existing repository root. Do not upload personal backups or secrets. SQL and backend folder are not needed on GitHub Pages.
5. Test with two separate accounts, verify email/reset, cross-device access and that each account cannot read or modify the other account's rows. Import only your own old app data. Test before entering sensitive information.
Cloud records are access-controlled, not end-to-end encrypted. Internet required for sign-in and saves. Concurrent edits are rejected rather than silently overwriting; export unsaved data before reload. Sessions are not persisted across reloads. No live cross-device updates; sign out and sign in to refresh. Existing AI backend needs separate configuration and security review. Calendar reminders retain prior limitations. No live backend or iPhone testing performed.

V15.1: workout planner, optional live mode, session persistence. Existing SQL unchanged. Health restrictions block automatic plans; calendar alerts require import. Test with dummy accounts before sensitive data.

V15.3: Upload dashboard.js and dashboard.css alongside all existing frontend files. Home uses existing account data; reminder links lead to existing Calendar exports.
