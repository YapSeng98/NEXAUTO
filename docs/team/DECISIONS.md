# Team decisions

Newest first. Each entry: date, question, options, decision, why.

## 2026-12-03 — How members talk to each other

- **Question:** should everything pass through the Lead Orchestrator, or may members talk to each other?
- **Options:** only through the Orchestrator; members talk freely; members ask each other questions directly while the Orchestrator alone assigns work and records decisions.
- **Decision:** the third. Every hand-over also ends with For the next member, Questions and Challenges; reviews include a cross-check of each other's findings; a feature ends with each member's sign-off.
- **Why:** the owner asked for the team to work together to get things right. Direct questions save round trips and catch misunderstandings early. Keeping assignments and decisions with one person stops two members pulling the work in different directions, and the folder keeps the record if a chat closes.

## 2026-12-03 — How the team is organised

- **Question:** one set of agents for every project on this Mac, or one per project?
- **Options:** shared agents in `~/.claude/agents/`; project agents in `.claude/agents/`.
- **Decision:** project agents, in this repository.
- **Why:** nothing mixes with other projects, the rules are NEXAUTO's own, and the team travels with the code to any computer.

## 2026-12-03 — Who is the Lead Orchestrator

- **Question:** a seventh agent, or the main chat?
- **Decision:** the main chat the owner talks to ("NEXAUTO Main").
- **Why:** in Claude Code a subagent cannot start other subagents, so only the main session can run the others.
