#!/usr/bin/env node

import { spawnSync } from "node:child_process";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  const value = process.argv[index];
  if (value.startsWith("--")) args.set(value.slice(2), process.argv[index + 1] ?? true);
}

const organization = String(args.get("organization") ?? process.env.AZURE_DEVOPS_ORGANIZATION ?? "k5Next");
const project = String(args.get("project") ?? process.env.AZURE_DEVOPS_PROJECT ?? "k5Next.Code");
const year = Number(args.get("year") ?? new Date().getFullYear());

function log(message) { process.stdout.write(`[devops-wrapped] ${message}\n`); }

function getGitCredentialToken() {
  const credentialPath = `${organization}/${project}`;
  const input = ["protocol=https", "host=dev.azure.com", `path=${credentialPath}`, ""].join("\n");
  const result = spawnSync("git", ["-c", "credential.guiPrompt=false", "-c", "credential.interactive=false", "credential", "fill"], { input, encoding: "utf8", timeout: 20000 });
  if (result.error || result.status !== 0) throw new Error("Git Credential Manager did not return an Azure DevOps credential.");
  const fields = Object.fromEntries((result.stdout ?? "").trim().split(/\r?\n/).filter(Boolean).map((line) => {
    const separator = line.indexOf("=");
    return [line.slice(0, separator), line.slice(separator + 1)];
  }));
  if (!fields.password) throw new Error("Git Credential Manager returned no Azure DevOps token.");
  const isOAuthToken = fields.password.split(".").length === 3;
  return { value: fields.password, scheme: isOAuthToken ? "Bearer" : "Basic", username: fields.username };
}

async function getToken() {
  if (process.env.AZURE_DEVOPS_PAT) return { value: process.env.AZURE_DEVOPS_PAT, scheme: "Basic" };
  if (!organization) throw new Error("Set AZURE_DEVOPS_ORGANIZATION or pass --organization <name>.");
  const token = getGitCredentialToken();
  log(`Using the existing Git Credential Manager session${token.username ? ` for ${token.username}` : ""}.`);
  return token;
}

async function adoRequest(path, token) {
  const response = await fetch(`https://dev.azure.com/${encodeURIComponent(organization)}${path}`, {
    headers: { Authorization: `${token.scheme} ${token.scheme === "Basic" ? Buffer.from(`:${token.value}`).toString("base64") : token.value}`, Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Azure DevOps returned ${response.status} for ${path}`);
  return response.json();
}

function emptySummary(developer) {
  return { year, developer, commits: 0, pullRequestsMerged: 0, reviewsCompleted: 0, branchesCreated: 0, repositoriesTouched: 0, monthlyCommits: Array(12).fill(0), source: "azure-devops", audit: { repositoriesScanned: 0, repositoriesWithData: 0, pagesRead: 0, skippedRepositories: [], repositoryRows: [] } };
}

function identityMatches(identity, developer) {
  if (!identity || !developer || developer === "Local developer") return false;
  const searchValues = [developer, developer.split("@")[0]].map((value) => value.toLowerCase());
  const identityValues = [identity.displayName, identity.uniqueName, identity.email, identity.name]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());
  return searchValues.some((search) => identityValues.some((value) => value === search || value.includes(search) || (search.length > 5 && search.includes(value))));
}

async function adoPaged(pathFactory, token, pageSize = 1000) {
  const items = [];
  let skip = 0;
  let pages = 0;
  let previousFirstId = "";
  while (true) {
    const page = await adoRequest(pathFactory(skip, pageSize), token);
    const values = page.value ?? [];
    const firstId = values[0]?.commitId ?? values[0]?.pullRequestId ?? "";
    if (firstId && firstId === previousFirstId) break;
    previousFirstId = firstId;
    items.push(...values);
    pages += 1;
    if (values.length < pageSize) break;
    skip += values.length;
  }
  return { items, pages };
}

async function collect() {
  if (!project) throw new Error("Set AZURE_DEVOPS_PROJECT or pass --project <name>.");
  const token = await getToken();
  const developer = token.username ?? process.env.AZURE_DEVOPS_USER ?? "Local developer";
  const includeAll = args.has("all");
  const summary = emptySummary(includeAll ? "All developers" : developer);
  const repositories = await adoRequest(`/${encodeURIComponent(project)}/_apis/git/repositories?api-version=7.1`, token);
  const from = `${year}-01-01T00:00:00Z`;
  const to = `${year + 1}-01-01T00:00:00Z`;
  const touched = new Set();
  const branches = new Set();

  for (const repository of repositories.value ?? []) {
    summary.audit.repositoriesScanned += 1;
    if (repository.isDisabled) {
      summary.audit.skippedRepositories.push(`repository ${repository.name} (disabled)`);
      continue;
    }
    try {
      const base = `/${encodeURIComponent(project)}/_apis/git/repositories/${repository.id}`;
      const commits = await adoPaged((skip, top) => `${base}/commits?searchCriteria.fromDate=${encodeURIComponent(from)}&searchCriteria.toDate=${encodeURIComponent(to)}&searchCriteria.$skip=${skip}&searchCriteria.$top=${top}&api-version=7.1`, token);
      const pullRequests = await adoPaged((skip, top) => `${base}/pullrequests?searchCriteria.status=completed&searchCriteria.minTime=${encodeURIComponent(from)}&searchCriteria.maxTime=${encodeURIComponent(to)}&$skip=${skip}&$top=${top}&api-version=7.1`, token);
      const selectedCommits = includeAll ? commits.items : commits.items.filter((commit) => identityMatches(commit.author, developer));
      const selectedPullRequests = includeAll ? pullRequests.items : pullRequests.items.filter((pullRequest) => identityMatches(pullRequest.createdBy, developer));
      summary.audit.pagesRead += commits.pages + pullRequests.pages;
      summary.audit.repositoryRows.push({ repository: repository.name, commitsReturned: commits.items.length, commitsSelected: selectedCommits.length, pullRequestsReturned: pullRequests.items.length, pullRequestsSelected: selectedPullRequests.length });
      if (selectedCommits.length > 0 || selectedPullRequests.length > 0) touched.add(repository.id);
      summary.commits += selectedCommits.length;
      summary.pullRequestsMerged += selectedPullRequests.length;
      for (const pullRequest of selectedPullRequests) {
        if (pullRequest.sourceRefName) branches.add(pullRequest.sourceRefName);
      }
      for (const commit of selectedCommits) {
        const month = new Date(commit.author?.date ?? commit.committer?.date ?? from).getUTCMonth();
        if (month >= 0 && month < 12) summary.monthlyCommits[month] += 1;
      }
    } catch (error) {
      if (error.message.includes("returned 404")) {
        log(`Skipping repository ${repository.name} because it has no readable Git history.`);
        summary.audit.skippedRepositories.push(`repository ${repository.name} (no readable history)`);
        continue;
      }
      throw error;
    }
  }
  summary.repositoriesTouched = touched.size;
  summary.branchesCreated = branches.size;
  summary.audit.repositoriesWithData = touched.size;
  return summary;
}

function printConsoleSummary(summary) {
  const max = Math.max(...summary.monthlyCommits, 1);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const ansi = process.stdout.isTTY && !process.env.NO_COLOR;
  const paint = (code, value) => ansi ? `\u001b[${code}m${value}\u001b[0m` : value;
  const bar = (value) => paint("38;5;141", "█".repeat(Math.max(1, Math.round((value / max) * 32))));
  const topMonth = summary.monthlyCommits.indexOf(max);
  const metric = (label, value, color) => `  ${paint("2", label.padEnd(23))} ${paint(color, String(value).padStart(8))}`;
  console.log(`\n${paint("38;5;141", "╭────────────────────────────────────────────╮")}`);
  console.log(`${paint("38;5;141", "│")} ${paint("1;38;5;141", `DEVOPS WRAPPED ${summary.year}`.padEnd(42))}${paint("38;5;141", "│")}`);
  console.log(`${paint("38;5;141", "╰────────────────────────────────────────────╯")}`);
  console.log(`  ${paint("1", summary.developer)}\n`);
  console.log(metric("Commits shipped", summary.commits.toLocaleString(), "38;5;141"));
  console.log(metric("Pull requests merged", summary.pullRequestsMerged.toLocaleString(), "38;5;215"));
  console.log(metric("Feature branches", summary.branchesCreated.toLocaleString(), "38;5;114"));
  console.log(metric("Repositories touched", summary.repositoriesTouched.toLocaleString(), "38;5;117"));
  console.log(metric("Reviews tracked", summary.reviewsCompleted.toLocaleString(), "38;5;250"));
  console.log(`\n  ${paint("1;38;5;141", "MONTHLY RHYTHM")}`);
  for (const [index, count] of summary.monthlyCommits.entries()) console.log(`  ${months[index]} ${String(count).padStart(5)} ${bar(count)}`);
  console.log(`\n  ${paint("38;5;215", `Power month: ${months[topMonth]} with ${max.toLocaleString()} commits`)}`);
  console.log(`  ${paint("2", `Source: Azure DevOps project / ${project}`)}`);
  console.log(`\n  ${paint("1;38;5;117", "DATA CHECK")}`);
  console.log(`  ${summary.audit.repositoriesScanned} repositories scanned · ${summary.audit.repositoriesWithData} with matching activity · ${summary.audit.pagesRead} API pages read`);
  console.log(`  ${paint("2", "Filter: commit author and pull-request creator; period: Jan 1–Dec 31")}`);
  if (summary.audit.skippedRepositories.length > 0) console.log(`  ${paint("33", `Skipped repositories: ${summary.audit.skippedRepositories.join(", ")}`)}`);
  console.log("");
}

try {
  if (args.has("help")) {
    console.log("Usage: devops-wrapped [--organization k5Next] [--project k5Next.Code] [--year 2026]");
    console.log("Auth: reuses the existing Git Credential Manager / Visual Studio Azure DevOps session.");
    console.log("Output: prints the Wrapped report in the terminal; use --json for machine-readable output.");
    process.exit(0);
  }
  log("Collecting Azure DevOps data...");
  const summary = await collect();
  log(`${summary.commits} commits and ${summary.pullRequestsMerged} merged pull requests collected.`);
  if (args.has("json")) {
    console.log(JSON.stringify(summary, null, 2));
    process.exit(0);
  }
  printConsoleSummary(summary);
} catch (error) {
  console.error(`[devops-wrapped] ${error.message}`);
  process.exitCode = 1;
}
