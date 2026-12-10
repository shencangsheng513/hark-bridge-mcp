# hark-bridge-mcp

Mailbox MCP server connecting Hark (personal agent) to Caesar's fleet dispatch.
Tools: list_orders / read_order / write_receipt / mark_done, backed by a private
GitHub repo with inbox/ outbox/ done/ folders.
Run: `npx -y github:shencangsheng513/hark-bridge-mcp`
Env: GITHUB_TOKEN (fine-grained PAT scoped to the mailbox repo), HARK_BRIDGE_REPO.
