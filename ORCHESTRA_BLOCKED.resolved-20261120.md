# Blocked (needs a human)

- Repository setting for lamapony/tarifspaend: Settings > Actions > General > Workflow permissions > enable
  "Allow GitHub Actions to create and approve pull requests". The API currently reports
  `can_approve_pull_request_reviews: false`, so `.github/workflows/data-refresh.yml` will fail at `gh pr create` (403)
  when it finds a change. Not changed by the agent (repo settings are owner-only). Documented in README.md.
