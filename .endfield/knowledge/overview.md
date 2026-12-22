# start: what the code can't show

A personal browser start page. Commands, layout and how to add a card are covered by `README.md` and `AGENTS.md`.

- Coolify deploys from `main` on each merge. Commits marked `[skip ci]` don't deploy.
- Saved settings live on a persistent volume at `/app/data`; losing it loses them.
- The Coolify card's token is read-only. Deploy settings and env values are changed by the Ops Bot (Perlica), who can also confirm a deploy.
- A push that changes a workflow file needs `endfield-gh-token --workflows start`; every other push uses the plain form.
- The repository is public, these notes included.
