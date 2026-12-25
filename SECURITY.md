# Security

Dawa is a graduation research project at the prototype stage. It holds no real patient data and is not a public service.

## Report a problem

Do not open an issue for a security problem. Write to one of the authors directly ([@ahm4dd](https://github.com/ahm4dd), [@lawand2233](https://github.com/lawand2233)) with the affected part, the steps, and what an attacker could do. You get an answer within three working days.

## If a secret is committed

1. Replace the secret first. Deleting the file in a new commit does not help.
2. Then tell the other author and clean the history together.

## Rules

- No secrets, phone numbers, names or real medicine requests in code, tests, logs, issues or screenshots.
- `.env` stays on your own computer. `.env.example` contains only harmless values.
- CI scans the whole history for secrets on every pull request.
- The prototype has a role picker instead of sign-in. It must never be reachable from the internet; it refuses to start with `NODE_ENV=production`.

The threat model is in [SAD §13](docs/SAD.md).
