# App template

This app was built from the app template, `dylan-smith/AppTemplate`, and new apps start from it too. The template
only keeps up with what its apps learn if their changes are carried across, so every change to a part of this repo
that the template also has gets an answer to one question: does the template need the same change?

## Answering the question

Every pull request answers under "## App template" in its description, with one of:

- A link to the template's pull request or issue that carries the change, such as `dylan-smith/AppTemplate#12`. Open
  it when you open this pull request: a pull request when the change is ready to make there, an issue when it isn't.
- "Not needed:" and a reason of a few words, such as "Not needed: segments only".

The `App Template Considered` check (`.github/workflows/app-template.yml`) fails a pull request that changes a shared
path, listed below, and leaves the answer out. It runs again when the description is edited. A pull request that
changes nothing shared passes without an answer, and so do Dependabot's, since the template has a Dependabot of its
own.

In the template, the app is named after the template itself, so `OpenCaveMap` in a path or in code is the template's
name there. Its `scaffold/` folder has no counterpart here. Carrying a change from the template into an app that
already exists is not covered.

## Shared paths

The parts of this repo that came from the template and still correspond to it. The check reads this block: one
pattern a line, where `*` matches within a folder, `**` matches across folders, and a line starting with `!` takes
paths back out. Code that only this app has, such as segments, stays off the list. So do the preview's seed data,
which is this app's own, the package lock, which follows `package.json`, and the database scripts, which are never
edited once shipped. Add a path when the template gains its counterpart, and remove one when the two stop
corresponding.

```text
.devcontainer/**
.editorconfig
.gitignore
.github/**
!.github/scripts/preview-seed-data.json
AGENTS.md
CLAUDE.md
CONTRIBUTING.md
README.md
SECURITY.md
OpenCaveMap.slnx
docs/agents/app-template.md
backend/Directory.Build.props
backend/OpenCaveMap.Database/*
backend/OpenCaveMap.Api/*
backend/OpenCaveMap.Api/Properties/**
backend/OpenCaveMap.Api/Authentication/**
backend/OpenCaveMap.Api/Data/**
backend/OpenCaveMap.Api/Contracts/MeResponse.cs
backend/OpenCaveMap.Api/Contracts/ProjectRequest.cs
backend/OpenCaveMap.Api/Controllers/MeController.cs
backend/OpenCaveMap.Api/Controllers/ProjectsController.cs
backend/OpenCaveMap.Api/Models/Project.cs
backend/OpenCaveMap.Api/Models/User.cs
backend/OpenCaveMap.Api.Tests/*
!backend/OpenCaveMap.Api.Tests/Segments*.cs
frontend/*
!frontend/package-lock.json
frontend/e2e/**
!frontend/e2e/segments.spec.ts
frontend/src/*
frontend/src/api/client.ts
frontend/src/api/projects.ts
frontend/src/auth/**
frontend/src/pages/NotFoundPage.tsx
frontend/src/pages/ProjectDetailPage.tsx
frontend/src/pages/ProjectsPage.tsx
frontend/src/pages/parseId.ts
frontend/src/test/App.test.tsx
frontend/src/test/ErrorBoundary.test.tsx
frontend/src/test/auth.test.tsx
frontend/src/test/config.test.ts
frontend/src/test/googleSignIn.test.tsx
frontend/src/test/setup.ts
frontend/src/test/telemetry.test.ts
infra/**
```
