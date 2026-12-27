---
name: pr
description: Write the title and description of a pull request in ts-workspace-web - why, what changes, evidence, merge danger, what is not here, docs. Use whenever a pull request is opened or its description is rewritten. When the work is in another of the platform's repositories, it hands over to that repository's copy.
---

# Pull request description

**Which repository.** A cloud session may hold several repositories of the platform, each with
a skill of this name, and only one of them loads. Find the repository the work is in: the one
the arguments or Nikita's request names; otherwise the one of the working directory
(`git rev-parse --show-toplevel`); otherwise the one directly under it whose branch has changes
against `origin/main`. When none fits, or more than one, ask Nikita. When its
`.claude/skills/pr/SKILL.md` is not this file (`${CLAUDE_SKILL_DIR}/SKILL.md`), read that one
and follow it instead, with the same arguments and without this paragraph. Every command runs
in that repository.

Written for Nikita, who decides on the merge from it. Lead with what that decision needs;
leave out the story of how the change was made.

- **Title**: the commit line, `type(area): lowercase imperative summary`.
- **Opening**: one or two sentences on why the change exists, with its ADR.

## What changes

Behaviour first: what a user can now do, and what they are told when it is refused. Then the
files by area.

## Evidence

- For a screen: screenshots, wide and on a phone, in both themes. GitHub's API takes no images,
  so give them to Nikita in the thread and name here what was looked at.
- A test that failed before the change and passes after.
- The end of `make verify`.

## Merge danger

- **Two-way door**, when reverting leaves nothing behind; **one-way door** otherwise, and how it
  would be undone.
- **Blast radius**: the screens it touches, and which commit of a service it needs.

## Not here

What was left out on purpose, and where it goes next.

## Docs

The ADR, the README, the glossary, or "None".

## Rules

- English. No Claude attribution, no "Generated with" line, no session link.
- Nikita is neither assignee nor reviewer.
