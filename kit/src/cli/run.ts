import { spawnSync } from 'node:child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { exportIDERules } from '../bootstrap/export_ide_rules.js';
import { bootstrapProject } from '../bootstrap/bootstrap_project.js';
import { initProject } from '../bootstrap/init_project.js';
import {
  generateJobCommands,
  printJobCommandResult,
  verifyJobCommands
} from '../jobs/generate_job_commands.js';
import { installUserJobCommands } from '../jobs/install_job_commands.js';
import { parseTodayJobsMarkdown, suggestJob } from '../jobs/suggest_job.js';
import { ghGitHubPort } from '../doctor/github.js';
import { alignProject, printAlignResult } from '../align/align_project.js';
import { printAlignOwnedResult, runAlignOwned } from '../align/align_owned.js';
import { printDoctorResult, runDoctor } from '../doctor/run.js';
import { evaluateOwnership, shouldInstallInitHooks } from '../doctor/ownership.js';
import { composeMCP, restoreProjectMcp } from '../bootstrap/compose_mcp.js';
import { profileToRestore } from '../bootstrap/mcp_profile_stamp.js';
import { debugCiFailed } from '../debug/debug_ci_failed.js';
import { initDebugBoardSession } from '../debug/init_debug_board.js';
import { handleEddEvalCli } from '../edd/edd_cli.js';
import { runEvals } from '../edd/run_evals.js';
import { validateEvals } from '../edd/validate_evals.js';
import {
  checkOntology,
  lintMemoryGraph,
  regenerateOntologyIndex
} from '../ontology/index.js';
import { checkBoundaries } from '../boundaries/check.js';
import { archiveSpec } from '../workspace/layout.js';
import { generateCursorPlugin } from '../plugin/cursor.js';
import {
  measureContextBudget,
  measureWorkspaceContext,
  printContextBudget,
  printWorkspaceContext
} from '../quality/measure_context_budget.js';
import { runKitCheck } from '../quality/quality_gate.js';
import { renderAnalyticsSummary } from '../quality/telemetry_analytics.js';
import { assemblePagesSite, defaultPagesSiteDest } from '../site/assemble.js';
import { scanSkillSecurity } from '../skills/scan_skill_security.js';
import { parseSyncArgs, syncExternalSkills } from '../skills/sync_external_skills.js';
import {
  printRoleSkillLineBudgetResult,
  verifyRoleSkillLineBudget
} from '../skills/verify_role_skill_line_budget.js';
import {
  printRoleSkillGotchasResult,
  verifyRoleSkillGotchas
} from '../skills/verify_role_skill_gotchas.js';
import { printSkillsLayoutResult, verifySkillsLayout } from '../skills/verify_skills_layout.js';
import {
  printSubagentAllowlistResult,
  verifySubagentAllowlist
} from '../skills/verify_subagent_allowlist.js';
import {
  generateSubagentStubs,
  printSubagentStubResult,
  verifySubagentStubs
} from '../skills/generate_subagent_stubs.js';
import { installUserSubagentStubs } from '../skills/install_subagent_stubs.js';
import {
  formatInstalled,
  installSkillProfile,
  listSkillProfileNames,
  loadInstalledView,
  planSkillProfile,
  printSkillProfileVerifyResult,
  verifySkillProfiles
} from '../skills/skill_profile.js';
import {
  buildLaunchPrompt,
  defaultProjectName,
  formatSubagentStatus,
  subagentStatus
} from '../skills/subagent_runtime.js';
import { resolveModel } from '../models/catalog.js';
import { validateConventionalCommit } from '../commits/conventional.js';
import { applyClaudeAllowlist, suggestClaudeAllowlist } from '../host-hooks/allowlist.js';
import { installHostHooks } from '../host-hooks/install_hooks.js';
import { runHostHooks } from '../host-hooks/run_hook.js';
import { applyGrafanaObservability } from '../observability/grafana_apply.js';
import {
  loadGrafanaIngestEnv,
  mergeGrafanaApplyEnv,
  writeGrafanaApplyFiles
} from '../observability/grafana_files.js';
import { writeAgentDashboardFiles } from '../observability/grafana_dashboards.js';
import { enableGrafanaCollectorAtLogin } from '../observability/grafana_launchd.js';
import { loadHostOtelEnv } from '../observability/grafana_hosts.js';
import {
  probeGrafanaOtlp,
  resolveGrafanaOtlpConfig
} from '../observability/grafana_otlp_probe.js';
import {
  resolveCursorApiBaseUrl,
  resolveCursorApiKey,
  syncCloudAgentRuns
} from '../observability/cloud_agent_sync.js';
import { rotateCursorOtelLog } from '../observability/rotate_cursor_otel_log.js';
import { setHostHooksDisabled } from '../host-hooks/session_store.js';
import { installTddGuardHooks } from '../tdd-guard/install_hooks.js';
import { runTddGuardHook } from '../tdd-guard/run_hook.js';
import { setTddGuardDisabled } from '../tdd-guard/session_store.js';
import {
  completeKitLine,
  installCompletions,
  listMcpProfileNames,
  renderCompletion
} from './completion.js';
import { printKitVersion } from '../version/print_kit_version.js';
import { printLoopsResult, runLoops, loopsResultToFindings } from '../quality-loops/run.js';
import { errorMessage, printKitHelp } from './help.js';
import { shouldShowInteractiveMenu } from './interactiveMenu.js';
import { promptInteractiveMenu } from './runInteractiveMenu.js';
import { formatUnknownCommand } from './suggest.js';
import {
  alignOwnedResultToJson,
  alignResultToJson,
  doctorResultToJson,
  jobSuggestToJson,
  jobsListToJson,
  printJsonReport,
  statusToJson
} from './json_report.js';
import { cliOutcomeExit, cliOutcomeFromOk, cliOutcomeShouldColor, printCliOutcome } from './outcome.js';
import type { KitCommand } from './parse.js';

export interface RunKitContext {
  repoDir: string;
  env?: NodeJS.ProcessEnv;
  homedir?: string;
  cwd?: string;
  stdoutIsTTY?: boolean;
  promptMenu?: (input: { cwd: string; repoDir: string }) => Promise<KitCommand>;
}

function status(ok: boolean): number {
  return ok ? 0 : 1;
}

function memoryGraphPath(ctx: RunKitContext): string {
  const env = ctx.env ?? process.env;
  const home = ctx.homedir ?? os.homedir();
  return env.MEMORY_FILE_PATH?.trim() || path.join(home, '.agents', 'sync', 'mcp-memory.jsonl');
}

function maybeInstallUserSubagentStubsAfterSync(
  repoDir: string,
  args: string[],
  homedir: string
): void {
  let parsed;
  try {
    parsed = parseSyncArgs(args);
  } catch {
    return;
  }
  if (parsed.help || parsed.dryRun) return;
  const result = installUserSubagentStubs({ kitRepoDir: repoDir, homedir });
  printCliOutcome(
    'ok',
    'agents install',
    `${result.written.length} file(s) in ~/.cursor/agents and ~/.claude/agents`
  );
}

export async function runKitCommand(command: KitCommand, ctx: RunKitContext): Promise<number> {
  const { repoDir } = ctx;

  switch (command.kind) {
    case 'menu': {
      const env = ctx.env ?? process.env;
      const stdoutIsTTY = ctx.stdoutIsTTY ?? process.stdout.isTTY === true;
      if (!shouldShowInteractiveMenu({ stdoutIsTTY, env })) {
        printKitHelp();
        return 0;
      }
      const cwd = ctx.cwd ?? process.cwd();
      const next = ctx.promptMenu
        ? await ctx.promptMenu({ cwd, repoDir })
        : await promptInteractiveMenu({ cwd, repoDir });
      return runKitCommand(next, ctx);
    }

    case 'help':
      printKitHelp(console.log, command.topic);
      return 0;

    case 'unknown':
      console.error(formatUnknownCommand(command.command));
      return 1;

    case 'usage':
      console.error(command.message);
      return 2;

    case 'init': {
      let installHook = command.installHook;
      if (installHook) {
        const ownership = evaluateOwnership(ghGitHubPort().viewFromCwd(command.targetDir));
        if (!shouldInstallInitHooks(ownership, true)) {
          console.log(`Skipping git hooks (${ownership.reason}). Install hooks only on repos you admin.`);
          installHook = false;
        }
      }
      initProject({
        targetDir: command.targetDir,
        mcpProfile: command.mcpProfile,
        installMCP: command.installMCP,
        installIDE: command.installIDE,
        installHook,
        hosts: command.hosts
      });
      return 0;
    }

    case 'bootstrap': {
      bootstrapProject({
        targetDir: command.targetDir,
        mcpProfile: command.mcpProfile,
        hosts: command.hosts,
        kitRepoDir: repoDir,
        homedir: ctx.homedir
      });
      printCliOutcome('ok', 'bootstrap', command.targetDir);
      return 0;
    }

    case 'job-suggest': {
      const suggestion = suggestJob(command.prompt);
      if (command.json) {
        printJsonReport(jobSuggestToJson({ ...suggestion, prompt: command.prompt }));
      } else {
        console.log(`job:    ${suggestion.jobId}`);
        console.log(`skill:  ${suggestion.skill}`);
        console.log(`cmd:    ${suggestion.cmd}`);
        console.log(`why:    ${suggestion.reason}`);
        console.log(`source: docs/today-jobs.md`);
      }
      return 0;
    }

    case 'jobs-list': {
      const mdPath = path.join(repoDir, 'docs', 'today-jobs.md');
      const jobs = parseTodayJobsMarkdown(fs.readFileSync(mdPath, 'utf8'));
      if (command.json) {
        printJsonReport(jobsListToJson(jobs));
      } else {
        for (const job of jobs) {
          const skill = job.skill ? ` → ${job.skill}` : '';
          console.log(`${job.id.padEnd(16)} ${job.title}${skill}`);
        }
      }
      return 0;
    }

    case 'status': {
      const agents = subagentStatus({ repoDir, env: ctx.env });
      const align = alignProject({
        targetDir: command.targetDir,
        write: false,
        composeMcp: false,
        kitRepoDir: repoDir
      });
      const budget = measureContextBudget(repoDir);
      const report = statusToJson({
        ok: align.ok && budget.ok,
        alignOk: align.ok,
        contextOk: budget.ok,
        alwaysOnChars: budget.alwaysOnChars,
        next: 'wk job suggest "<symptom>"',
        agents: formatSubagentStatus(agents)
      });
      if (command.json) {
        printJsonReport(report);
      } else {
        printCliOutcome(report.ok ? 'ok' : 'fail', 'status', String(report.payload?.next ?? ''));
        console.log(formatSubagentStatus(agents));
        console.log(`align: ${align.ok ? 'ok' : 'drift'} · context: ${budget.alwaysOnChars}/${budget.targetChars}`);
      }
      return status(report.ok);
    }

    case 'doctor': {
      const result = runDoctor({
        targetDir: command.targetDir,
        write: command.write,
        owned: command.owned,
        scanDir: command.scanDir,
        repoClass: command.repoClass,
        installHook: command.installHook,
        login: command.login,
        kitRepoDir: repoDir,
        github: ghGitHubPort()
      });
      if (command.json) {
        printJsonReport(doctorResultToJson(result));
      } else {
        printDoctorResult(result);
      }
      if (result.error) return 1;
      return status(result.ok);
    }

    case 'mcp': {
      if (command.profile === 'restore' && !command.install && !command.outputFile) {
        restoreProjectMcp({
          hosts: command.hosts,
          projectDir: process.cwd()
        });
        return 0;
      }
      const profile =
        command.profile === 'restore' ? profileToRestore(process.cwd()) : command.profile;
      composeMCP(profile, command.outputFile, command.install, {
        hosts: command.hosts,
        installProject: command.project,
        projectDir: command.project ? process.cwd() : undefined,
        reset: command.reset
      });
      return 0;
    }

    case 'skills': {
      const home = ctx.homedir ?? os.homedir();
      try {
        if (!command.install) {
          const view = command.profile
            ? planSkillProfile(repoDir, home, command.profile)
            : loadInstalledView(repoDir, home);
          console.log(formatInstalled(view));
          return 0;
        }
        const result = installSkillProfile({
          repoDir,
          homedir: home,
          profile: command.profile ?? 'core'
        });
        printCliOutcome('ok', 'skills', `installed ${result.view.base}`);
        console.log(formatInstalled(result.view));
        return 0;
      } catch (err: unknown) {
        console.error(`ERROR: ${errorMessage(err)}`);
        return 1;
      }
    }

    case 'audit':
      return status(scanSkillSecurity(repoDir).ok);

    case 'validate':
      return status(validateEvals(repoDir).ok);

    case 'eval': {
      const eddCode = await handleEddEvalCli({ repoDir, args: command.rest });
      if (eddCode !== null) return eddCode;
      return status(runEvals());
    }

    case 'export-rules': {
      const ok = exportIDERules(command.dir, command.check);
      if (command.check) {
        printCliOutcome(cliOutcomeFromOk(ok), 'export-rules', ok ? 'host pointers present' : 'missing host pointer');
      }
      return status(ok);
    }

    case 'otel-probe': {
      const home = ctx.homedir ?? os.homedir();
      const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
      const env = mergeGrafanaApplyEnv(ctx.env ?? process.env, loadGrafanaIngestEnv(grafanaDir));
      const result = await probeGrafanaOtlp(env);
      printCliOutcome(result.ok ? 'ok' : 'fail', 'otel probe', result.message);
      return result.ok ? 0 : 1;
    }

    case 'otel-sync': {
      const home = ctx.homedir ?? os.homedir();
      const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
      const env = mergeGrafanaApplyEnv(ctx.env ?? process.env, loadGrafanaIngestEnv(grafanaDir));
      const cursorKey = resolveCursorApiKey(env);
      if (!cursorKey) {
        printCliOutcome(
          'fail',
          'otel sync',
          'Missing CURSOR_OTEL_API_TOKEN, CURSOR_API_KEY, or CURSOR_TOKEN.'
        );
        return 1;
      }
      const ingest = resolveGrafanaOtlpConfig(env);
      if (!ingest.ok) {
        printCliOutcome('fail', 'otel sync', ingest.reason);
        return 1;
      }
      const result = await syncCloudAgentRuns({
        cursorKey: resolveCursorApiKey(env),
        cursorBaseUrl: resolveCursorApiBaseUrl(env),
        ingest,
        ledgerPath: path.join(grafanaDir, 'cloud-agent-sync.json')
      });
      if (!result.ok) {
        printCliOutcome('fail', 'otel sync', result.reason);
        return 1;
      }
      printCliOutcome(
        'ok',
        'otel sync',
        `Exported ${result.exported} Cloud Agent run(s); skipped ${result.skipped}. Conversation content stays off.`
      );
      return 0;
    }

    case 'otel-collect': {
      const home = ctx.homedir ?? os.homedir();
      const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
      const ingestEnvPath = path.join(grafanaDir, 'ingest.env');
      if (!fs.existsSync(ingestEnvPath)) {
        printCliOutcome(
          'fail',
          'otel collect',
          `Missing ${ingestEnvPath}. Run wk otel apply first.`
        );
        return 1;
      }
      const collectorPath = path.join(grafanaDir, 'collector.yaml');
      if (!fs.existsSync(collectorPath)) {
        printCliOutcome(
          'fail',
          'otel collect',
          `Missing ${collectorPath}. Run wk otel apply first.`
        );
        return 1;
      }
      const env = mergeGrafanaApplyEnv(ctx.env ?? process.env, loadGrafanaIngestEnv(grafanaDir));
      const config = resolveGrafanaOtlpConfig(env);
      if (!config.ok) {
        printCliOutcome('fail', 'otel collect', config.reason);
        return 1;
      }
      const collectorBin = resolveOtelcolContrib(env, home);
      if (!collectorBin) {
        printCliOutcome(
          'fail',
          'otel collect',
          'otelcol-contrib is not on PATH or in ~/.local/bin.'
        );
        return 1;
      }
      const child = spawnSync(collectorBin, ['--config', collectorPath], {
        env,
        stdio: 'inherit'
      });
      if (child.error) {
        printCliOutcome('fail', 'otel collect', child.error.message);
        return 1;
      }
      return child.status ?? 1;
    }

    case 'otel-apply': {
      const home = ctx.homedir ?? os.homedir();
      const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
      const env = mergeGrafanaApplyEnv(ctx.env ?? process.env, loadGrafanaIngestEnv(grafanaDir));
      const result = await applyGrafanaObservability(env);
      if (!result.ok) {
        printCliOutcome('fail', 'otel apply', result.reason);
        return 1;
      }
      writeAgentDashboardFiles(path.join(repoDir, 'grafana'));
      const written = writeGrafanaApplyFiles({
        dir: grafanaDir,
        collectorYaml: result.collectorYaml,
        hostEnv: loadHostOtelEnv(),
        ingestEnv: {
          GRAFANA_URL: (env.GRAFANA_URL ?? '').trim().replace(/\/$/, ''),
          GRAFANA_CLOUD_OTLP_ENDPOINT: result.otlpEndpoint,
          GRAFANA_CLOUD_INSTANCE_ID: result.otlpInstanceId,
          GRAFANA_CLOUD_API_TOKEN: result.ingestToken
        }
      });
      let loginNote = 'Start the collector with wk otel collect.';
      if (process.platform === 'darwin') {
        const uid = typeof process.getuid === 'function' ? process.getuid() : 0;
        const login = enableGrafanaCollectorAtLogin({
          homeDir: home,
          uid,
          collectScript: written.collectScriptPath,
          pathEnv: launchdPath(env, home),
          platform: process.platform,
          runLaunchctl: (args) => spawnSync('launchctl', args, { encoding: 'utf8' })
        });
        if (!login.ok) {
          printCliOutcome('fail', 'otel apply', login.reason);
          return 1;
        }
        loginNote = `Collector login agent: ${login.plistPath}.`;
      }
      printCliOutcome(
        'ok',
        'otel apply',
        `${result.message} Files: ${written.collectorPath}, ${written.hostEnvPath}, ${written.ingestEnvPath}, ${written.cloudEnvPath}. ${loginNote} Cloud Agents and Automations use cloud.env on the Cursor dashboard; do not commit secrets.`
      );
      return 0;
    }

    case 'metrics':
      renderAnalyticsSummary();
      return 0;

    case 'verify': {
      const layout = verifySkillsLayout(repoDir);
      printSkillsLayoutResult(layout);
      const skillProfiles = verifySkillProfiles(repoDir);
      printSkillProfileVerifyResult(skillProfiles);
      const budget = verifyRoleSkillLineBudget(repoDir);
      printRoleSkillLineBudgetResult(budget);
      const gotchas = verifyRoleSkillGotchas(repoDir);
      printRoleSkillGotchasResult(gotchas);
      const subagents = verifySubagentAllowlist(repoDir);
      printSubagentAllowlistResult(subagents);
      const stubs = verifySubagentStubs(repoDir);
      printSubagentStubResult(stubs);
      const commands = verifyJobCommands(repoDir);
      printJobCommandResult(commands);
      const ok =
        layout.ok &&
        skillProfiles.ok &&
        budget.ok &&
        gotchas.ok &&
        subagents.ok &&
        stubs.ok &&
        commands.ok;
      printCliOutcome(
        cliOutcomeFromOk(ok),
        'verify',
        ok
          ? 'layout, line budget, gotchas, allowlist, stubs, commands'
          : 'see errors above'
      );
      return status(ok);
    }

    case 'sync': {
      const code = syncExternalSkills(repoDir, command.rest);
      if (code !== 0) return code;
      maybeInstallUserSubagentStubsAfterSync(repoDir, command.rest, ctx.homedir ?? os.homedir());
      return 0;
    }

    case 'measure-context': {
      if (command.roots.length > 0) {
        const result = measureWorkspaceContext(command.roots.map((root) => path.resolve(repoDir, root)));
        printWorkspaceContext(result);
        return status(result.ok);
      }
      const result = measureContextBudget(repoDir);
      printContextBudget(result);
      return status(result.ok);
    }

    case 'debug-board':
      try {
        const result = initDebugBoardSession({
          repoDir,
          project: command.project,
          title: command.title
        });
        console.log(`Wrote ${result.boardPath}`);
        console.log(`Handover: ${result.handoverPath}`);
        return 0;
      } catch (err: unknown) {
        console.error(`ERROR: ${errorMessage(err)}`);
        return 1;
      }

    case 'debug-ci':
      return debugCiFailed(command.rest);

    case 'loops': {
      try {
        const result = runLoops({
          action: command.action,
          targetDir: command.targetDir,
          write: command.write,
          kitRepoDir: repoDir
        });
        if (command.json) {
          printJsonReport({
            ok: result.outcome !== 'fail',
            command: 'loops',
            findings: loopsResultToFindings(result)
          });
        } else {
          printLoopsResult(result, command.action, command.write);
        }
        return cliOutcomeExit(result.outcome);
      } catch (err: unknown) {
        console.error(`ERROR: ${errorMessage(err)}`);
        return 1;
      }
    }

    case 'check':
      return runKitCheck(repoDir, {}, { json: command.json });

    case 'boundaries': {
      const result = checkBoundaries(command.dir);
      if (result.detail) console.error(result.detail);
      printCliOutcome(
        cliOutcomeFromOk(result.ok),
        'boundaries check',
        result.ok ? 'no forbidden imports' : 'forbidden import'
      );
      return status(result.ok);
    }

    case 'spec': {
      archiveSpec(command.dir, command.file, command.living);
      printCliOutcome('ok', 'spec archive', command.file);
      return 0;
    }

    case 'plugin': {
      generateCursorPlugin(repoDir, command.dir);
      printCliOutcome('ok', 'plugin cursor', command.dir);
      return 0;
    }

    case 'align': {
      if (command.owned) {
        const result = runAlignOwned({
          targetDir: command.targetDir,
          write: command.write,
          composeMcp: command.composeMcp,
          scanDir: command.scanDir,
          login: command.login,
          kitRepoDir: repoDir,
          github: ghGitHubPort()
        });
        if (command.json) {
          printJsonReport(alignOwnedResultToJson(result));
        } else {
          printAlignOwnedResult(result);
        }
        if (result.error) return 1;
        return status(result.ok);
      }
      const result = alignProject({
        targetDir: command.targetDir,
        kitRepoDir: repoDir,
        write: command.write,
        composeMcp: command.composeMcp
      });
      if (command.write) {
        installUserSubagentStubs({
          kitRepoDir: repoDir,
          homedir: ctx.homedir ?? os.homedir()
        });
      }
      if (command.json) {
        printJsonReport(alignResultToJson(result));
      } else {
        printAlignResult(result);
      }
      return status(result.ok);
    }

    case 'version': {
      const outcome = printKitVersion({
        kitRepoDir: repoDir,
        homedir: ctx.homedir,
        check: command.check
      });
      return cliOutcomeExit(outcome);
    }

    case 'complete': {
      const replies = completeKitLine(command.words, {
        mcpProfiles: listMcpProfileNames(repoDir),
        skillProfiles: listSkillProfileNames(repoDir)
      });
      if (replies.length > 0) process.stdout.write(`${replies.join('\n')}\n`);
      return 0;
    }

    case 'completion':
      process.stdout.write(renderCompletion(command.shell));
      return 0;

    case 'completion-install': {
      const result = installCompletions({
        homedir: ctx.homedir ?? os.homedir(),
        shells: command.shell ? [command.shell] : undefined
      });
      for (const file of result.files) console.log(`Wrote ${file}`);
      console.log(result.snippet);
      return 0;
    }

    case 'agents-generate': {
      const files = generateSubagentStubs(repoDir);
      printCliOutcome('ok', 'agents generate', `${files.length} stub(s) under agents/`);
      return 0;
    }

    case 'agents-install': {
      const result = installUserSubagentStubs({
        kitRepoDir: repoDir,
        homedir: ctx.homedir ?? os.homedir()
      });
      printCliOutcome(
        'ok',
        'agents install',
        `${result.written.length} file(s) in ~/.cursor/agents and ~/.claude/agents`
      );
      return 0;
    }

    case 'commands-generate': {
      const files = generateJobCommands(repoDir);
      printCliOutcome('ok', 'commands generate', `${files.length} command(s) under commands/`);
      return 0;
    }

    case 'commands-install': {
      const result = installUserJobCommands({
        kitRepoDir: repoDir,
        homedir: ctx.homedir ?? os.homedir()
      });
      printCliOutcome(
        'ok',
        'commands install',
        `${result.written.length} file(s) in ~/.claude/commands and ~/.cursor/commands`
      );
      return 0;
    }

    case 'agents-status': {
      const status = subagentStatus({
        repoDir,
        env: ctx.env ?? process.env,
        homedir: ctx.homedir ?? os.homedir()
      });
      if (command.json) {
        console.log(JSON.stringify(status));
        return 0;
      }
      console.log(formatSubagentStatus(status, { color: cliOutcomeShouldColor() }));
      return cliOutcomeExit(status.missRate.verdict === 'freeze' || status.missRate.verdict === 'not-enough' ? 'warn' : 'ok');
    }

    case 'agents-launch-prompt': {
      try {
        const body = buildLaunchPrompt({
          repoDir,
          skill: command.skill,
          project: command.project.trim() || defaultProjectName(process.cwd()),
          linearId: command.linearId,
          handoverPaths: command.handoverPaths,
          nextAgent: command.nextAgent,
          definitionOfDone: command.definitionOfDone,
          worktreePath: command.worktreePath,
          primaryRepoDir: process.cwd()
        });
        console.log(body);
        return 0;
      } catch (err: unknown) {
        console.error(`ERROR: ${errorMessage(err)}`);
        return 1;
      }
    }

    case 'ontology':
      if (command.sub === 'generate') {
        const result = regenerateOntologyIndex(repoDir);
        printCliOutcome('ok', 'ontology generate', 'wrote gitignored cache and homepage index');
        console.log(result.path);
        console.log(result.sitePath);
        return 0;
      }
      {
        const result = checkOntology(repoDir);
        for (const msg of result.messages) console.error(msg);
        printCliOutcome(
          cliOutcomeFromOk(result.ok),
          'ontology check',
          result.ok ? 'live-derived index' : 'broken refs or stale cache (see above)'
        );
        return status(result.ok);
      }

    case 'model-resolve': {
      try {
        const resolved = resolveModel(repoDir, {
          skill: command.skill,
          phase: command.phase,
          host: command.host,
          specComplete: command.specComplete,
          blocked: command.blocked
        });
        console.log(JSON.stringify(resolved));
        return 0;
      } catch (err: unknown) {
        console.error(`ERROR: ${errorMessage(err)}`);
        return 1;
      }
    }

    case 'memory-lint': {
      const result = lintMemoryGraph(repoDir, memoryGraphPath(ctx));
      const outcome = result.legacyUnknown.length > 0 ? 'warn' : 'ok';
      printCliOutcome(
        outcome,
        'memory lint',
        result.legacyUnknown.length > 0
          ? `${result.legacyUnknown.length} legacy entit(y/ies) outside allowlist`
          : 'entity types within allowlist'
      );
      for (const msg of result.messages) console.log(msg);
      for (const e of result.legacyUnknown) {
        console.log(`- ${e.name} (${e.entityType})`);
      }
      return cliOutcomeExit(outcome);
    }

    case 'commit-msg': {
      let raw = command.message;
      if (raw === undefined) {
        const file = command.file;
        if (!file) {
          console.error('Usage: wk commit-msg [--message <subject>] [file]');
          return 2;
        }
        try {
          raw = fs.readFileSync(file, 'utf8');
        } catch (err: unknown) {
          console.error(`ERROR: ${errorMessage(err)}`);
          return 1;
        }
      }
      const result = validateConventionalCommit(raw);
      if (!result.ok) {
        printCliOutcome('fail', 'commit-msg', result.error ?? 'not conventional');
        return 1;
      }
      printCliOutcome('ok', 'commit-msg', 'conventional subject');
      return 0;
    }

    case 'tdd-guard': {
      if (command.action === 'install') {
        const written = installTddGuardHooks(command.targetDir);
        printCliOutcome('ok', 'tdd-guard install', `${written.cursorHooks} + ${written.claudeSettings}`);
        return 0;
      }
      if (command.action === 'disable' || command.action === 'enable') {
        setTddGuardDisabled(command.targetDir, command.action === 'disable');
        printCliOutcome('ok', `tdd-guard ${command.action}`, command.targetDir);
        return 0;
      }
      const stdin = fs.readFileSync(0, 'utf8');
      const result = runTddGuardHook({ stdin, cwd: command.targetDir });
      process.stdout.write(`${result.stdout}\n`);
      return result.exitCode;
    }

    case 'hooks': {
      if (command.action === 'install') {
        const written = installHostHooks(command.targetDir, {
          withTelemetry: command.withTelemetry
        });
        const telem = written.withTelemetry ? ' + skill telemetry' : '';
        printCliOutcome(
          'ok',
          'hooks install',
          `${written.cursorHooks} + ${written.claudeSettings}${telem}`
        );
        return 0;
      }
      if (command.action === 'disable' || command.action === 'enable') {
        setHostHooksDisabled(command.targetDir, command.action === 'disable');
        printCliOutcome('ok', `hooks ${command.action}`, command.targetDir);
        return 0;
      }
      if (command.action === 'rotate-otel-log') {
        const rotated = rotateCursorOtelLog({
          homeDir: ctx.homedir ?? os.homedir(),
          env: ctx.env ?? process.env
        });
        printCliOutcome(
          rotated.ok ? 'ok' : 'warn',
          'hooks rotate-otel-log',
          rotated.ok
            ? rotated.rotated
              ? `rotated ${rotated.logPath}`
              : `no rotation needed for ${rotated.logPath}`
            : (rotated.reason ?? 'rotation skipped')
        );
        return 0;
      }
      if (command.action === 'allowlist-suggest' || command.action === 'allowlist-apply') {
        const suggestion = suggestClaudeAllowlist({
          homeDir: ctx.homedir ?? os.homedir(),
          projectRoot: command.targetDir
        });
        if (command.action === 'allowlist-suggest') {
          if (command.json) {
            process.stdout.write(`${JSON.stringify(suggestion, null, 2)}\n`);
          } else {
            printCliOutcome(
              'ok',
              'hooks allowlist suggest',
              `${suggestion.source} (${suggestion.allow.length} allow, ${suggestion.ask.length} ask)`
            );
            for (const note of suggestion.notes) console.log(`  ${note}`);
            console.log('allow:');
            for (const entry of suggestion.allow) console.log(`  - ${entry}`);
            console.log('ask:');
            for (const entry of suggestion.ask) console.log(`  - ${entry}`);
          }
          return 0;
        }
        const written = applyClaudeAllowlist(command.targetDir, suggestion, {
          local: command.writeLocal
        });
        printCliOutcome(
          'ok',
          'hooks allowlist apply',
          `${written.path} (${written.allowCount} allow; ${written.local ? 'local' : 'project'})`
        );
        return 0;
      }
      const stdin = fs.readFileSync(0, 'utf8');
      const result = runHostHooks({ stdin, cwd: command.targetDir, env: ctx.env });
      process.stdout.write(`${result.stdout}\n`);
      return result.exitCode;
    }

    case 'site-assemble': {
      const dest = command.dest ?? defaultPagesSiteDest(repoDir);
      try {
        const result = assemblePagesSite({ kitRoot: repoDir, dest });
        printCliOutcome('ok', 'site assemble', `${result.fileCount} files -> ${result.dest}`);
        return 0;
      } catch (err: unknown) {
        console.error(`ERROR: ${errorMessage(err)}`);
        return 1;
      }
    }
  }
}

function launchdPath(env: NodeJS.ProcessEnv, home: string): string {
  const parts = [
    path.join(home, '.local', 'bin'),
    path.dirname(process.execPath),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin'
  ];
  if (env.PATH) parts.push(env.PATH);
  return [...new Set(parts.filter(Boolean))].join(path.delimiter);
}

function resolveOtelcolContrib(env: NodeJS.ProcessEnv, home: string): string | undefined {
  const pathValue = env.PATH ?? '';
  for (const dir of pathValue.split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, 'otelcol-contrib');
    if (fs.existsSync(candidate)) return candidate;
  }
  const localBin = path.join(home, '.local', 'bin', 'otelcol-contrib');
  if (fs.existsSync(localBin)) return localBin;
  return undefined;
}
