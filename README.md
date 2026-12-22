# DevOps Wrapped

A Spotify Wrapped-inspired annual engineering summary for Azure DevOps teams.

## Run locally

```bash
npm install
npm run dev
```

The production user experience is terminal-first. The Next.js files in this repository are an optional visual prototype and are not installed as runtime dependencies of the npm CLI.

## Run with Azure DevOps data

The local CLI first asks Git Credential Manager for the existing Azure DevOps credential. This is the same secure credential integration used by Git and Visual Studio on Windows, so developers with an active Azure DevOps session need no additional setup. Azure CLI is not required.

```bash
npx .
```

The default output is a terminal-only Wrapped report. No browser dashboard is started.

```bash
# Human-readable terminal report
npx .

# Machine-readable JSON
npx . --json
```

The report includes a `DATA CHECK` section with the repositories scanned, matching repositories, API pages read and skipped repositories. Commits and pull requests are paginated, so repositories with more than 1,000 records are not silently truncated.

```bash
npx . --organization k5Next --project k5Next.Code --year 2026
```

For a globally installed package:

```bash
npm install --global devops-wrapped
devops-wrapped --organization k5Next --project k5Next.Code --year 2026
```

The CLI calls Azure DevOps through a local process and prints the report directly to the terminal. It does not open a browser or run a local web server. No Visual Studio token is read directly; Git Credential Manager provides the already-authenticated OAuth credential.

The project and organization can also be supplied through `AZURE_DEVOPS_ORGANIZATION` and `AZURE_DEVOPS_PROJECT`.

## Azure DevOps integration

- Azure DevOps Git REST API for commits, branches and pull requests
- Azure DevOps Analytics OData for historical work item and pipeline reporting
- Microsoft Entra ID for access control
- A normalized yearly snapshot per developer can be added later for team-wide reports.
