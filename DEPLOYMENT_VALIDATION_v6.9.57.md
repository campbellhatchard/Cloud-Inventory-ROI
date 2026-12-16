# v6.9.57 deployment validation

The Product Owner will deploy the final archive to the existing Render service. Verify its ZIP checksum and record the exact Git commit Render deploys. The application version is 6.9.57 for both the release candidates and the final build, so the version alone cannot identify the deployed code. Render settings and all 46 SQL migrations are inherited from RC4.

Use the detached `clean-archive-validation.json` to review fresh extraction, locked production dependency installation, migrations, application health, and authenticated scenario save and reload. Use `POST_DEPLOYMENT_RENDER_CHECKLIST_v6.9.57.md` for candidate-specific live checks, including structured Anthropic acceptance and R2-backed attachments and Turnover. Render validation is pending the Product Owner's deployment.

---

# Deployment validation for v6.9.57-RC2

The deployable artifact is `cloud-inventory-roi-v6.9.57-corrective-render-ready.zip`. Application version remains 6.9.57. The existing install command is `npm ci --omit=dev --no-audit --no-fund`, the start command is `node server.js`, and the health path is `/health`. The lockfile, runtime contract, Render configuration, and database migrations through 046 are inherited.

Live Render and production certification were deferred by the Product Owner. No remote push, Render deployment or deployed-site validation occurred. The detached SHA-256, machine-readable clean ZIP verification and post-deployment checklist accompany the frozen package.
