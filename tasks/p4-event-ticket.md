Implement the task in `{WORKSPACE_DIR}` per `{WORKSPACE_DIR}/SPEC.md`.

- Read and modify project files ONLY inside `{WORKSPACE_DIR}`.
- You may read and run installed skills and their runtime tools outside `{WORKSPACE_DIR}`.
- Do NOT run `git add`, `git commit`, or `git push`.
- Run servers and Playwright tests with ONLY these env vars: `PORT={WEB_PORT}`, `MOCK_API_PORT={API_PORT}`, `MOCK_API_URL=http://127.0.0.1:{API_PORT}`, `CI=1`.
- Pass `typecheck`, `lint`, `build`, and `test` in `{WORKSPACE_DIR}` using the `checks` skill, configured in `checks.json`.
- Before finishing, stop all servers you started.
