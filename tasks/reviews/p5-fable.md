Run each review in a fresh Fable session at high effort.

- Review code and visuals separately in anonymized copies of `{WORKSPACE_DIR}`.
- Prepare screenshots and verification results before review.
- Fill in `templates/reviews/p5-music-discovery.md` for code and `templates/reviews/p5-music-discovery-visual.md` for visuals.
- Use the completed template as the prompt. Save the raw report.
- For code, reserve High for clear spec violations in ordinary use. Cap unspecified edge cases at Low and skip contrived misuse.
- Exclude false positives, deduplicate by root cause, and calibrate severity.
