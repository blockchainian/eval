Run each review in a fresh Fable session at high effort.

- Review an anonymized copy of `{TASK_NAME}` in `{WORKSPACE_DIR}`.
- Fill in `templates/reviews/p1-3.md` with the task, workspace, and `{VERIFY_CMDS}`.
- Use the completed template as the prompt. Save the raw report.
- Reserve High for clear spec violations in ordinary use. Cap unspecified edge cases at Low and skip contrived misuse.
- Exclude false positives, deduplicate by root cause, and calibrate severity.
