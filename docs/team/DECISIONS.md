# Team decisions

Newest first. Each entry: date, question, options, decision, why.

## 2026-12-03 — How the team is organised

- **Question:** one set of agents for every project on this Mac, or one per project?
- **Options:** shared agents in `~/.claude/agents/`; project agents in `.claude/agents/`.
- **Decision:** project agents, in this repository.
- **Why:** nothing mixes with other projects, the rules are NEXAUTO's own, and the team travels with the code to any computer.

## 2026-12-03 — Who is the Lead Orchestrator

- **Question:** a seventh agent, or the main chat?
- **Decision:** the main chat the owner talks to ("NEXAUTO Main").
- **Why:** in Claude Code a subagent cannot start other subagents, so only the main session can run the others.
