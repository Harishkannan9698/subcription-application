# Final Submission Checklist

Only items backed by verified evidence are checked (`[x]`). Complete remaining manual items before final submission.

- [ ] **GitHub repository prepared** — *Partial:* `.gitignore` and `.env.example` files are verified, and zero secrets are in `subapp/`. **Action required:** initialize a dedicated Git repo inside `subapp/` (currently the parent folder `Attachments/` is the Git root, leaving `subapp/` untracked) and push when authorized.
- [x] **README completed** — Comprehensive 28-section [README.md](../README.md) aligned to actual implementation.
- [x] **Source code organized** — Clean monorepo structure (`frontend/`, `backend/`, `docs/`), no mock imports left in customer/admin portals.
- [x] **Environment secrets protected** — `.gitignore` excludes `.env`, `.env.*`, `*.pem`, `*.key`, `node_modules/`, `dist/`, `build/`, logs, and temp files. No `.env` files exist in the workspace. *(Rotate the API key previously pasted in Step 5 chat before live use.)*
- [x] **Application tested (automated + build)** — `npm --prefix backend test` (`28/28` passed), `npm run lint` (exit `0`), `npm run build` (exit `0`), `npm audit --omit=dev` (`0` vulnerabilities in backend & frontend).
- [ ] **Deployment verified** — Configs ready (`render.yaml`, `frontend/vercel.json`), **not yet deployed** to live Render/Vercel/Atlas.
- [ ] **Live application URL recorded** — Pending deployment.
- [ ] **Screenshots captured** — Checklist ready in [docs/screenshots/README.md](screenshots/README.md); manual capture pending (no browser screenshot tool available in workspace).
- [ ] **Demo video recorded** — 2-minute script ready in [demo-video-script.md](demo-video-script.md); recording pending.
- [x] **API documentation completed** — [api-documentation.md](api-documentation.md) matches all implemented Express routes.
- [x] **Architecture documented** — [architecture.md](architecture.md) with Mermaid diagrams and [database-design.md](database-design.md) with ER diagram.
- [x] **AI usage documented** — [ai-tools-and-usage.md](ai-tools-and-usage.md) separating AI-assisted dev vs. Gemini vs. deterministic rules.
- [x] **Presentation prepared** — 16-slide outline in [project-presentation.md](project-presentation.md).
- [ ] **Final submission reviewed** — Complete after live deployment, screenshot capture, demo recording, and final read-through.

