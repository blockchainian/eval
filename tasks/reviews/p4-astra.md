Use ONLY `codex-manager review` for Astra.

- Review code and visuals separately in anonymized copies of `{WORKSPACE_DIR}`.
- Prepare screenshots and verification results before review.
- Fill in `templates/reviews/p4-event-ticket.md` for code and `templates/reviews/p4-event-ticket-visual.md` for visuals.
- Use the starter commit as `base` and the completed template as `rules`.
- Map P0–P1 to High, P2 to Medium, and P3 to Low.
- Exclude false positives, deduplicate by root cause, and calibrate severity.
