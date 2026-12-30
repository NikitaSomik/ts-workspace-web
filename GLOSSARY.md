# Glossary

The words of the web client, as code, ADRs and conversations use them. A name in the code
takes its words from here; a word under _Avoid_ is not used for that thing. A new term is
added here when it is settled, in the same pull request.

The words shared with the services (user, workspace, member, permission, task, plan,
meeting, transcript) mean what the monolith's
[glossary](https://github.com/NikitaSomik/php-workspace-service/blob/main/GLOSSARY.md) says
and are not redefined here.

**Contract**:
A service's OpenAPI file, copied into `contracts/` with the commit it came from.
_Avoid_: schema (for the file), spec

**Session**:
What the monolith's two cookies stand for: a signed-in user in this browser. Scripts cannot
see it; the profile's answer tells whether it is alive.
_Avoid_: token, auth state

**Refresh**:
Asking the monolith for a new access token with the refresh token's cookie, once, when a
request is answered `401`.
_Avoid_: renew, silent login

**Sign in, sign out**:
To start and to end a session, in code and on screen; only the API's paths say `login` and
`logout`.
_Avoid_: log in, log out

**Way back**:
The page of ours a user is returned to after sign-in, kept in the address of the sign-in
page.
_Avoid_: next, return URL

**Secret (of an invitation)**:
What follows `#` in the link of an invitation's letter. Whoever has it can see the invitation.
_Avoid_: token, code

**Theme**:
What the user chose: light, dark, or the same as the device.
_Avoid_: mode, colour scheme

**Group (of tasks, of meetings)**:
Those of one status in the list, with a heading and the count of all of them. The groups of
meetings are called "Now" and "Ended" on screen.
_Avoid_: section, column

**Transition**:
A move of a task from one status to another, named in the task's links while it is allowed.
_Avoid_: status change, action

**History**:
What was done to a task, by whom and when, as the task's panel shows it. It is built from the
monolith's audit log, which records the fields that changed; one thing done in it is a
happening, and what was done its deed.
_Avoid_: activity, audit log (on screen), changelog

**Call**:
What a meeting is while one is in it: the others' pictures and voices, over the whole window. One
joins a call and leaves it; a meeting is started and ended.
_Avoid_: room (LiveKit's word), conference

**Shown screen**:
The picture of someone's screen, window or tab that the others in the call see. One shows a screen
and stops showing it.
_Avoid_: screen share, presentation, stream

**Turn**:
What one person said in a meeting until someone else spoke or it was silent for long. A transcript
is shown as turns; Transcript itself answers with phrases.
_Avoid_: message, segment, line

**Origin**:
The words in a meeting that a task was created from: which meeting, who spoke and when. The words
themselves are read from the transcript.
_Avoid_: source

**Line**:
What carries the call between the user and LiveKit. It is connected while the call is on screen;
when it is cut, the reason is told in the call's words.
_Avoid_: connection (that is its state)

**Panel**:
What opens beside a page without leaving it, such as an open task or the form of a new one. It has its own address.
_Avoid_: drawer, modal, sidebar

**Token (design)**:
A named colour or corner of the design, a CSS variable in `src/styles/tokens.css` under
shadcn/ui's name for it, and a Tailwind class such as `bg-primary`.
_Avoid_: theme variable
