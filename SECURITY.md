# Security

Dawa is a graduation research project in development. It holds no real patient data and is not a public service.

## Report a problem

Do not open an issue for a security problem. Write to one of the authors directly ([@ahm4dd](https://github.com/ahm4dd), [@lawand2233](https://github.com/lawand2233)) with the affected part, the steps, and what an attacker could do. You get an answer within three working days.

## If a secret is committed

1. Replace the secret first. Deleting the file in a new commit does not help.
2. Then tell the other author and clean the history together.

## Rules

- No secrets, phone numbers, names or real medicine requests in code, tests, logs, issues or screenshots.
- Files with your own settings, such as `.env`, stay on your own computer. `.env.example` lists the settings and contains only harmless values.
- CI scans the whole history for secrets on every pull request.
- The demo (`pnpm demo`) has no sign-in: anyone can be anyone. It must never be reachable from the internet, and it refuses to start with `NODE_ENV=production`.
- `pnpm start` has real sign-in. It is not for real people yet: first the launch gates of [SRS §12.5](docs/SRS.md) must be passed.

The threat model is in [SAD §13](docs/SAD.md).
