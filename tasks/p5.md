Implement the task in `{WORKSPACE_DIR}` per `{WORKSPACE_DIR}/SPEC.md`.

- Read and modify project files ONLY inside `{WORKSPACE_DIR}`.
- You may read and run installed skills and their runtime tools outside `{WORKSPACE_DIR}`.
- Do NOT run `git add`, `git commit`, or `git push`.
- Run the app using the `simulator` skill with `--udid {SIM_UDID} --port-base {METRO_PORT}`.
- Rely on `simulator.json` to start the mock API and set `MOCK_API_PORT` and `EXPO_PUBLIC_API_URL` automatically.
- Inspect the simulator UI and take screenshots using the `expoctl` skill.
- Pass `typecheck`, `lint`, `build`, and `test` in `{WORKSPACE_DIR}` using the `checks` skill.
- Before finishing, stop all simulator sessions you started.
