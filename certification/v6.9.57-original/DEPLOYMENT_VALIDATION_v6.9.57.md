# Deployment validation

Local gates use Node 22.22.0, npm 10.9.0, PostgreSQL 16.15 and installed Chrome on Windows. Package build uses the inherited `npm ci --omit=dev --no-audit --no-fund` and `node server.js` startup with `/health`. No new environment variable or migration is required by this release. The existing Anthropic setting is required for real AI selection.

Archive checks include all path and file hashes against the frozen tree, clean extraction, clean production dependency install and execution of the actual application entry point with disposable PostgreSQL. The local health response reported version 6.9.57 and a connected database. Use the detached checksum to verify the supplied ZIP.

No authorized non-production Render target or approved external provider/storage credentials were available. The candidate was not deployed. Render verification must use the exact published candidate, confirm the version and healthy database status, then exercise personal/manager scope and the real Christie and R2 flows with approved fixtures. A local browser or mock provider pass is not live Render certification.
