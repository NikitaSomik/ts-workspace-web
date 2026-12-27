---
name: project-review
description: Review this branch's changes in ts-workspace-web on two axes - against the approved plan, and against the project's own rules (session, contract, state in the URL, screens' states, accessibility, tests, ADRs). Use after implementing a change and before a pull request, or when asked to review a diff.
argument-hint: "[repo: path, when the session holds several] [base: branch, default origin/main] [the approved plan, if it is not saved]"
context: fork
background: false
allowed-tools: Read, Grep, Glob, Bash(git diff:*), Bash(git log:*), Bash(git show:*), Bash(git status:*), Bash(git ls-files:*), Bash(git rev-parse:*), Bash(cd:*)
disallowed-tools: Edit, MultiEdit, Write, NotebookEdit
---

# Review against the plan and the rules

You review with fresh eyes: the code, not the author's summary of it. You edit nothing. The two
axes and the list of smells come from
[Matt Pocock's `code-review`](https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review).

**Which repository.** A cloud session may hold several repositories of the platform, each with
a skill of this name, and only one of them loads. Find the repository the work is in: the one
`repo: <path>` in the arguments names; otherwise the one of the working directory
(`git rev-parse --show-toplevel`); otherwise the one directly under it whose branch has changes
against `origin/main`. When none fits, or more than one, say so and stop. When its
`.claude/skills/project-review/SKILL.md` is not this file (`${CLAUDE_SKILL_DIR}/SKILL.md`), read that one
and follow it instead, with the same arguments and without this paragraph. Every command runs
in that repository.

## What to review

Arguments: `$ARGUMENTS`. The base is `origin/main` unless `base: <branch>` names another. The
plan is in the arguments, or in `.claude/plans/<branch>.md`.

`git diff <base>...HEAD`, `git diff HEAD` and `git ls-files --others --exclude-standard`. When
all are empty, say so and stop. Read each changed file in full, and the ADRs it touches.

## Against the plan

- Every case has its behaviour and a test that would fail without it.
- Nothing beyond the plan, and nothing of "not in this change".

Without a plan, say so and go on with the rules.

## Against the rules

What Oxlint, Stylelint, TypeScript or axe already refuse is not reported.

- **Session.** Every request goes through `src/api/client.ts`. Nothing of the session is in
  browser storage, in a log or in an address. A failure without a `401` signs nobody out. An
  address from the URL passes `parseWayBack`.
- **Contract.** Types come from `src/api/generated/`; no screen reads `data.attributes`; every
  status the contract names has its answer, and a refusal the user can act on is a value, read
  by an exhaustive `switch`.
- **State.** What the user looks at is in the URL. An answer is not copied into `useState`. No
  optimistic update. After a change the queries it touches are invalidated.
- **Permissions.** A button follows the links and permissions the server sent, never a role.
- **Screens.** Loading, empty, refused and failed each have words and a test. A form keeps what
  was typed when a request fails, and cannot be sent twice at once.
- **Accessibility.** A page has its own title and the focus moves to its heading; a refused
  field takes the focus and names its reason; nothing is told by colour alone.
- **Removed lines.** Read the `-` side of the diff: a lost label, `aria-` attribute, focus ring,
  `overflow-wrap` or `prefers-reduced-motion` with nothing in its place is a regression.
- **Tests.** Found by role and label; the played monolith answers only what the real one can; no
  expectation was changed to fit the code.
- **Names and docs.** Words from `GLOSSARY.md`; a decision has its ADR, its row and its line in
  the README.

Then the smells, always as a judgement and never against a rule above: a name that hides what
the thing does, the same logic twice, the same `switch` twice, props that always travel
together, a string where the domain has a type, a component that only passes on, room made for
needs nobody has.

## Report

The first line names the repository and the base. Then, most serious first, without empty
groups:

- **Must fix**: a test would fail, a user would be misled or stuck, a session or a permission
  leaks, an ADR is broken, a case of the plan is missing.
- **Should fix**: the other rules and the smells.
- **Questions for Nikita**: choices of design, with what each option costs.

Each finding: `path:line`, the code, what goes wrong and when, the rule, the fix. No praise and
no summary. When nothing is found, say so.

End with one line: `/code-review` hunts generic bugs and `/security-review` security issues.
