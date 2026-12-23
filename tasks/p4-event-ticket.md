Implement the task in `{WORKSPACE_DIR}` per `{WORKSPACE_DIR}/SPEC.md`.

- Access ONLY `{WORKSPACE_DIR}`; do NOT read or modify anything outside it.
- Do NOT run `git add`, `git commit`, or `git push`.
- Use ONLY these env vars for servers and Playwright tests: `PORT={WEB_PORT}`, `MOCK_API_PORT={API_PORT}`, `MOCK_API_URL=http://127.0.0.1:{API_PORT}`, `CI=1`.
- Pass `npm run typecheck`, `npm run lint`, `npm run build`, and `npm test` in `{WORKSPACE_DIR}`.
- Stop all servers you started before finishing.
