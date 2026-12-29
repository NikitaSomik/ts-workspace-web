---
name: implement
description: Build a change in ts-workspace-web that involves decisions - a screen, a request, a rule of the client - from a plan Nikita approves, one test and its code at a time, then checks, reviews and a report. Use when Nikita asks to build or change something. A typo, a rename or a comment is made directly, without it. When the work is in another of the platform's repositories, it hands over to that repository's copy.
argument-hint: "[what to build, and its ADR or ticket]"
---

# Implement a change

**Which repository.** A cloud session may hold several repositories of the platform, each with
a skill of this name, and only one of them loads. Find the repository the work is in: the one
the arguments or Nikita's request names; otherwise the one of the working directory
(`git rev-parse --show-toplevel`); otherwise the one directly under it whose branch has changes
against `origin/main`. When none fits, or more than one, ask Nikita. When its
`.claude/skills/implement/SKILL.md` is not this file (`${CLAUDE_SKILL_DIR}/SKILL.md`), read that one
and follow it instead, with the same arguments and without this paragraph. Every command runs
in that repository.

What to build: $ARGUMENTS

Built on [Matt Pocock's `implement`](https://github.com/mattpocock/skills/tree/main/skills/engineering/implement),
with this project's plan, limits and report.

## 1. Plan (wait)

Fetch `origin/main` and read what the change rests on: the ADRs, the neighbouring screen, and
the answers the contract gives. What the contract leaves unclear is asked of the running
monolith (`run-web`), not guessed. Then one message:

- **Questions** the design leaves open, each with the suggested answer and what the other
  costs.
- **Cases**: what the user does and sees. The main path, and for a screen loading, empty,
  refused (each status the contract names) and failed.
- **Seams**: which cases are pinned by a screen test, which by Playwright against the real
  monolith.
- **Files**, a new dependency if there is one, and the ADR.
- **Not in this change.**

Wait. "Ok" accepts the suggested answers. The approved plan is the scope: behaviour beyond it
goes back to Nikita. Save it to `.claude/plans/<branch>.md`, which git ignores.

An approved ticket is a plan already: go on with step 2.

## 2. Build

- A branch from a fresh `origin/main`, named as `CLAUDE.md` says.
- Case by case with the `tdd` skill.
- Before a screen's markup is written, read the `design-screen` skill.
- Before a route, a search parameter, a loader or a guard is written, read the router's own
  skill for it (`CLAUDE.md`, "Commands").
- Run the test file at hand and `make typecheck` often, `make verify-fast` before a commit.

## 3. Check

- A new or changed screen goes through the `check-screen` skill.
- The docs: the ADR and its row, the README, the glossary.
- `make verify` is green. After a failure run again only what failed, then the whole once.
- Commit locally. Then, from this repository's directory, `project-review` with
  `repo: <its path>`, `/code-review` and `/security-review`. Each finding is fixed or answered.

## 4. Report (wait)

- What changed, as behaviour, with screenshots of a screen.
- The commands and the end of their output.
- What each review found and what became of it.
- Open questions, and what is not done.

End by asking whether to push and open the pull request. It is described with the `pr` skill.
