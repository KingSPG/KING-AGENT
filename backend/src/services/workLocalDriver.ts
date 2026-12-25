/*
 * Libre WebUI
 * Copyright (C) 2025 Kroonen AI, Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at:
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

import type { WorkTaskRecord } from '../types/work.js';
import {
  ensurePrivateRuntimeDirectory,
  resolveDataDirectory,
} from '../utils/dataDirectory.js';
import { createLogger } from '../utils/logger.js';
import {
  sandboxEnvironmentPairs,
  type DiscoveredWorkContainer,
  type WorkExecOptions,
  type WorkProcessOptions,
  type WorkRuntimeDriver,
  type WorkRuntimeState,
  type WorkSandboxProcess,
  type WorkTerminalTransport,
} from './workRuntimeDriver.js';
import {
  type ProcessOptions,
  type ProcessResult,
  WorkRuntimeError,
  workRuntimeConfig as config,
} from './workRuntimeShared.js';

const logger = createLogger('services:work-runtime');
const SAFE_RESOURCE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

interface LocalWorkspaceMetadata {
  taskId: string;
  volumeName: string;
  containerName: string;
}

function validateResourceSegment(value: string, label: string): string {
  if (!SAFE_RESOURCE_SEGMENT.test(value)) {
    throw new WorkRuntimeError(
      `Invalid local Work ${label} identifier.`,
      400,
      'WORK_INVALID_RESOURCE'
    );
  }
  return value;
}

function isInsideDirectory(parentReal: string, candidateReal: string): boolean {
  return (
    candidateReal === parentReal ||
    candidateReal.startsWith(parentReal + path.sep)
  );
}

function pidIsAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readPreviewPid(pidFile: string): number | null {
  try {
    const raw = fs.readFileSync(pidFile, 'utf8').trim();
    const pid = Number.parseInt(raw, 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function reserveLoopbackPort(preferredPort?: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const tryListen = (port: number, allowRandomFallback: boolean) => {
      const server = net.createServer();
      server.unref();
      server.once('error', error => {
        if (allowRandomFallback && port !== 0) {
          tryListen(0, false);
          return;
        }
        reject(error);
      });
      server.listen(port, '127.0.0.1', () => {
        const address = server.address();
        const boundPort =
          typeof address === 'object' && address ? address.port : 0;
        server.close(closeError => {
          if (closeError) {
            reject(closeError);
            return;
          }
          resolve(boundPort);
        });
      });
    };
    tryListen(preferredPort ?? 0, preferredPort !== undefined && preferredPort > 0);
  });
}

function buildSandboxEnv(
  workspaceRealPath: string,
  tmpDir: string,
  extraEnv?: Record<string, string>
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    PATH:
      process.env.PATH ||
      '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    LANG: process.env.LANG || 'C.UTF-8',
    LC_ALL: process.env.LC_ALL || 'C.UTF-8',
    HOME: tmpDir,
    TMPDIR: tmpDir,
    NPM_CONFIG_CACHE: path.join(tmpDir, 'npm-cache'),
    LIBRE_WORK_WORKSPACE_DIR: workspaceRealPath,
    LIBRE_WORK_TMP_DIR: tmpDir,
    LIBRE_WORK_PREVIEW_HOST: '127.0.0.1',
  };
  for (const pair of sandboxEnvironmentPairs(extraEnv)) {
    const separator = pair.indexOf('=');
    if (separator > 0) {
      env[pair.slice(0, separator)] = pair.slice(separator + 1);
    }
  }
  return env;
}

/**
 * Process-scoped local Work workspace driver for environments without a
 * Docker daemon or Kubernetes cluster (such as managed single-container
 * deployments). Each task receives an isolated directory under
 * DATA_DIR/work-workspaces, its own temporary home/preview state, a
 * sanitized child-process environment, and dynamic loopback preview routing.
 */
export class LocalWorkRuntimeDriver implements WorkRuntimeDriver {
  readonly kind = 'local' as const;
  readonly image = 'local-node';

  private readonly activeProcesses = new Set<ChildProcess>();
  private readonly taskProcesses = new Map<string, Set<ChildProcess>>();
  private readonly runningTasks = new Set<string>();
  private readonly previewPorts = new Map<string, number>();

  private rootDirectory(): string {
    const override = process.env.WORK_LOCAL_WORKSPACES_DIR?.trim();
    if (override) return path.resolve(override);
    return path.join(resolveDataDirectory(), 'work-workspaces');
  }

  private metaDirectory(): string {
    return path.join(this.rootDirectory(), '.meta');
  }

  private tmpRootDirectory(): string {
    return path.join(this.rootDirectory(), '.tmp');
  }

  private metadataPath(containerName: string): string {
    const safeName = validateResourceSegment(containerName, 'container');
    return path.join(this.metaDirectory(), `${safeName}.json`);
  }

  private taskTmpDirectory(taskId: string): string {
    const safeId = validateResourceSegment(taskId, 'task');
    return path.join(this.tmpRootDirectory(), safeId);
  }

  private workspaceDirectory(task: WorkTaskRecord): string {
    if (task.hostPath) return path.resolve(task.hostPath);
    const safeVolume = validateResourceSegment(task.volumeName, 'volume');
    return path.join(this.rootDirectory(), safeVolume);
  }

  workspaceRoot(task: WorkTaskRecord): string {
    const candidate = this.workspaceDirectory(task);
    try {
      return fs.realpathSync(candidate);
    } catch {
      return path.resolve(candidate);
    }
  }

  async previewPortFor(task: WorkTaskRecord): Promise<number> {
    const existing = this.previewPorts.get(task.id);
    if (existing !== undefined) return existing;
    const inUseElsewhere = new Set(this.previewPorts.values());
    const preferred = inUseElsewhere.has(config.previewPort)
      ? 0
      : config.previewPort;
    const port = await reserveLoopbackPort(preferred);
    this.previewPorts.set(task.id, port);
    return port;
  }

  async probe(): Promise<void> {
    if (!fs.existsSync(process.execPath)) {
      throw new WorkRuntimeError(
        'Node.js runtime binary is unavailable for local Work workspaces.',
        503,
        'WORK_LOCAL_UNAVAILABLE'
      );
    }
    try {
      ensurePrivateRuntimeDirectory(this.rootDirectory());
      ensurePrivateRuntimeDirectory(this.metaDirectory());
      ensurePrivateRuntimeDirectory(this.tmpRootDirectory());
    } catch (error) {
      throw new WorkRuntimeError(
        `Local Work workspace directory could not be prepared: ${error instanceof Error ? error.message : String(error)}`,
        503,
        'WORK_LOCAL_UNAVAILABLE'
      );
    }
  }

  shutdown(): void {
    for (const child of this.activeProcesses) {
      try {
        child.kill('SIGKILL');
      } catch {
        // Process already exited.
      }
    }
    this.activeProcesses.clear();
    this.taskProcesses.clear();
    this.runningTasks.clear();
  }

  async ensureImage(): Promise<void> {
    // Local workspaces run directly against the host Node/git toolchain.
  }

  async ensureWorkspace(
    task: WorkTaskRecord,
    signal?: AbortSignal
  ): Promise<void> {
    signal?.throwIfAborted();
    ensurePrivateRuntimeDirectory(this.rootDirectory());
    ensurePrivateRuntimeDirectory(this.metaDirectory());
    ensurePrivateRuntimeDirectory(this.tmpRootDirectory());

    const workspaceDir = this.workspaceDirectory(task);
    const existingMeta = this.readMetadata(task.containerName);
    if (existingMeta && existingMeta.taskId !== task.id) {
      throw new WorkRuntimeError(
        `Refusing to operate unmanaged workspace "${task.volumeName}".`,
        409,
        'WORK_VOLUME_NAME_CONFLICT'
      );
    }

    if (task.hostPath) {
      if (!fs.existsSync(workspaceDir)) {
        throw new WorkRuntimeError(
          `Host workspace folder does not exist at ${workspaceDir}.`,
          404,
          'WORK_HOST_WORKSPACE_MISSING'
        );
      }
    } else {
      ensurePrivateRuntimeDirectory(workspaceDir);
    }

    const tmpDir = this.taskTmpDirectory(task.id);
    ensurePrivateRuntimeDirectory(tmpDir);

    if (!existingMeta) {
      const metadata: LocalWorkspaceMetadata = {
        taskId: task.id,
        volumeName: task.volumeName,
        containerName: task.containerName,
      };
      fs.writeFileSync(
        this.metadataPath(task.containerName),
        JSON.stringify(metadata, null, 2),
        { mode: 0o600 }
      );
    }
  }

  async ensureRuntime(
    task: WorkTaskRecord,
    signal?: AbortSignal
  ): Promise<void> {
    signal?.throwIfAborted();
    await this.ensureWorkspace(task, signal);
    this.runningTasks.add(task.id);
  }

  async runtimeState(task: WorkTaskRecord): Promise<WorkRuntimeState> {
    const existingMeta = this.readMetadata(task.containerName);
    if (existingMeta && existingMeta.taskId !== task.id) {
      throw new WorkRuntimeError(
        `Refusing to operate unmanaged workspace "${task.containerName}".`,
        409,
        'WORK_CONTAINER_NAME_CONFLICT'
      );
    }
    const workspaceDir = this.workspaceDirectory(task);
    if (!existingMeta && !fs.existsSync(workspaceDir)) {
      return 'absent';
    }
    const pid = readPreviewPid(
      path.join(this.taskTmpDirectory(task.id), 'libre-work-preview.pid')
    );
    if (this.runningTasks.has(task.id) || (pid !== null && pidIsAlive(pid))) {
      return 'running';
    }
    return 'stopped';
  }

  async stopRuntime(task: WorkTaskRecord, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    const existingMeta = this.readMetadata(task.containerName);
    if (existingMeta && existingMeta.taskId !== task.id) {
      throw new WorkRuntimeError(
        `Refusing to operate unmanaged workspace "${task.containerName}".`,
        409,
        'WORK_CONTAINER_NAME_CONFLICT'
      );
    }
    await this.killTaskProcesses(task.id);
    this.runningTasks.delete(task.id);
    this.previewPorts.delete(task.id);
  }

  async removeRuntime(
    task: WorkTaskRecord,
    signal?: AbortSignal
  ): Promise<void> {
    await this.stopRuntime(task, signal);
  }

  async removeTaskResources(
    task: WorkTaskRecord,
    signal?: AbortSignal
  ): Promise<void> {
    signal?.throwIfAborted();
    const existingMeta = this.readMetadata(task.containerName);
    if (existingMeta && existingMeta.taskId !== task.id) {
      throw new WorkRuntimeError(
        `Refusing to operate unmanaged workspace "${task.containerName}".`,
        409,
        'WORK_VOLUME_NAME_CONFLICT'
      );
    }
    await this.stopRuntime(task, signal);
    const metaPath = this.metadataPath(task.containerName);
    fs.rmSync(metaPath, { force: true });
    fs.rmSync(this.taskTmpDirectory(task.id), { recursive: true, force: true });
    if (!task.hostPath) {
      fs.rmSync(this.workspaceDirectory(task), {
        recursive: true,
        force: true,
      });
    }
  }

  async exec(
    task: WorkTaskRecord,
    command: string[],
    options: WorkExecOptions = {}
  ): Promise<ProcessResult> {
    if (command.length === 0) {
      throw new WorkRuntimeError(
        'Cannot execute an empty command.',
        400,
        'WORK_INVALID_COMMAND'
      );
    }
    options.abortSignal?.throwIfAborted();
    await this.ensureWorkspace(task, options.abortSignal);
    const workspaceReal = this.workspaceRoot(task);
    const tmpDir = this.taskTmpDirectory(task.id);
    const cwd = this.resolveExecWorkdir(workspaceReal, options.workdir);
    const [executable, ...args] = this.resolveExecutable(command);
    const env = buildSandboxEnv(workspaceReal, tmpDir);

    return runLocalProcess(executable, args, {
      ...options,
      cwd,
      env,
      track: child => this.trackProcess(task.id, child),
      untrack: child => this.untrackProcess(task.id, child),
    });
  }

  async openProcess(
    task: WorkTaskRecord,
    command: string[],
    options: WorkProcessOptions = {}
  ): Promise<WorkSandboxProcess> {
    if (command.length === 0) {
      throw new WorkRuntimeError(
        'Cannot execute an empty command.',
        400,
        'WORK_INVALID_COMMAND'
      );
    }
    await this.ensureWorkspace(task);
    const workspaceReal = this.workspaceRoot(task);
    const tmpDir = this.taskTmpDirectory(task.id);
    const cwd = this.resolveExecWorkdir(workspaceReal, options.workdir);
    const [executable, ...args] = this.resolveExecutable(command);
    const env = buildSandboxEnv(workspaceReal, tmpDir, options.env);

    const child = spawn(executable, args, {
      cwd,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.trackProcess(task.id, child);
    const exited = new Promise<number | null>(resolve => {
      child.once('error', error => {
        logger.warn(`Could not start a local Work process: ${error.message}`);
        this.untrackProcess(task.id, child);
        resolve(null);
      });
      child.once('close', code => {
        this.untrackProcess(task.id, child);
        resolve(code);
      });
    });
    child.stdin.on('error', () => undefined);
    return {
      stdin: child.stdin,
      stdout: child.stdout,
      stderr: child.stderr,
      exited,
      kill: () => {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill('SIGKILL');
        }
      },
    };
  }

  async previewEndpoint(
    task: WorkTaskRecord
  ): Promise<{ host: string; port: number } | undefined> {
    const pid = readPreviewPid(
      path.join(this.taskTmpDirectory(task.id), 'libre-work-preview.pid')
    );
    if (pid === null || !pidIsAlive(pid)) return undefined;
    const port = this.previewPorts.get(task.id) ?? config.previewPort;
    return { host: '127.0.0.1', port };
  }

  async screenEndpoint(): Promise<undefined> {
    return undefined;
  }

  async audioEndpoint(): Promise<undefined> {
    return undefined;
  }

  async listManaged(): Promise<DiscoveredWorkContainer[]> {
    const metaDir = this.metaDirectory();
    if (!fs.existsSync(metaDir)) return [];
    const results: DiscoveredWorkContainer[] = [];
    for (const entry of fs.readdirSync(metaDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const meta = this.readMetadataFile(path.join(metaDir, entry.name));
      if (!meta) continue;
      const pid = readPreviewPid(
        path.join(this.taskTmpDirectory(meta.taskId), 'libre-work-preview.pid')
      );
      results.push({
        name: meta.containerName,
        taskId: meta.taskId,
        running:
          this.runningTasks.has(meta.taskId) ||
          (pid !== null && pidIsAlive(pid)),
      });
    }
    return results;
  }

  async removeOrphan(name: string): Promise<void> {
    const meta = this.readMetadata(name);
    if (!meta) return;
    await this.killTaskProcesses(meta.taskId);
    this.runningTasks.delete(meta.taskId);
    this.previewPorts.delete(meta.taskId);
    fs.rmSync(this.metadataPath(name), { force: true });
    fs.rmSync(this.taskTmpDirectory(meta.taskId), {
      recursive: true,
      force: true,
    });
    if (SAFE_RESOURCE_SEGMENT.test(meta.volumeName)) {
      fs.rmSync(path.join(this.rootDirectory(), meta.volumeName), {
        recursive: true,
        force: true,
      });
    }
  }

  async listWorkspaces(): Promise<{ name: string; taskId: string }[]> {
    const metaDir = this.metaDirectory();
    if (!fs.existsSync(metaDir)) return [];
    const results: { name: string; taskId: string }[] = [];
    for (const entry of fs.readdirSync(metaDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const meta = this.readMetadataFile(path.join(metaDir, entry.name));
      if (!meta) continue;
      results.push({ name: meta.volumeName, taskId: meta.taskId });
    }
    return results;
  }

  terminalUnavailableReason(): string | null {
    return 'Interactive terminal requires the Docker or Kubernetes Work runtime. Use the Work agent or preview tools in local workspace mode.';
  }

  async openTerminal(): Promise<WorkTerminalTransport> {
    throw new WorkRuntimeError(
      this.terminalUnavailableReason() ?? 'Work terminal is unavailable.',
      503,
      'WORK_TERMINAL_UNAVAILABLE'
    );
  }

  private resolveExecutable(command: string[]): [string, ...string[]] {
    const [head, ...rest] = command;
    return [head === 'node' ? process.execPath : head, ...rest];
  }

  private resolveExecWorkdir(
    workspaceReal: string,
    requestedWorkdir?: string
  ): string {
    if (!requestedWorkdir || requestedWorkdir === '/workspace') {
      return workspaceReal;
    }
    let candidate: string;
    if (requestedWorkdir.startsWith('/workspace/')) {
      candidate = path.resolve(
        workspaceReal,
        requestedWorkdir.slice('/workspace/'.length)
      );
    } else if (path.isAbsolute(requestedWorkdir)) {
      candidate = path.resolve(requestedWorkdir);
    } else {
      candidate = path.resolve(workspaceReal, requestedWorkdir);
    }
    let candidateReal: string;
    try {
      candidateReal = fs.realpathSync(candidate);
    } catch {
      candidateReal = candidate;
    }
    if (!isInsideDirectory(workspaceReal, candidateReal)) {
      throw new WorkRuntimeError(
        'Working directory escapes the task workspace.',
        400,
        'WORK_INVALID_PATH'
      );
    }
    return candidateReal;
  }

  private readMetadata(containerName: string): LocalWorkspaceMetadata | null {
    if (!SAFE_RESOURCE_SEGMENT.test(containerName)) return null;
    return this.readMetadataFile(this.metadataPath(containerName));
  }

  private readMetadataFile(filePath: string): LocalWorkspaceMetadata | null {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(filePath, 'utf8')
      ) as Partial<LocalWorkspaceMetadata>;
      if (
        typeof parsed.taskId === 'string' &&
        parsed.taskId &&
        typeof parsed.volumeName === 'string' &&
        parsed.volumeName &&
        typeof parsed.containerName === 'string' &&
        parsed.containerName
      ) {
        return {
          taskId: parsed.taskId,
          volumeName: parsed.volumeName,
          containerName: parsed.containerName,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private trackProcess(taskId: string, child: ChildProcess): void {
    this.activeProcesses.add(child);
    let set = this.taskProcesses.get(taskId);
    if (!set) {
      set = new Set();
      this.taskProcesses.set(taskId, set);
    }
    set.add(child);
  }

  private untrackProcess(taskId: string, child: ChildProcess): void {
    this.activeProcesses.delete(child);
    const set = this.taskProcesses.get(taskId);
    if (set) {
      set.delete(child);
      if (set.size === 0) this.taskProcesses.delete(taskId);
    }
  }

  private async killTaskProcesses(taskId: string): Promise<void> {
    const tracked = this.taskProcesses.get(taskId);
    if (tracked) {
      for (const child of tracked) {
        try {
          child.kill('SIGKILL');
        } catch {
          // Process already exited.
        }
      }
      this.taskProcesses.delete(taskId);
    }

    const pidFile = path.join(
      this.taskTmpDirectory(taskId),
      'libre-work-preview.pid'
    );
    const pid = readPreviewPid(pidFile);
    if (pid !== null && pidIsAlive(pid)) {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        try {
          process.kill(pid, 'SIGTERM');
        } catch {
          // Ignore if already gone.
        }
      }
      await new Promise(resolve => setTimeout(resolve, 150));
      if (pidIsAlive(pid)) {
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {
          try {
            process.kill(pid, 'SIGKILL');
          } catch {
            // Ignore if already gone.
          }
        }
      }
    }
    fs.rmSync(pidFile, { force: true });
  }
}

function runLocalProcess(
  command: string,
  args: string[],
  options: ProcessOptions & {
    cwd: string;
    env: NodeJS.ProcessEnv;
    track: (child: ChildProcess) => void;
    untrack: (child: ChildProcess) => void;
  }
): Promise<ProcessResult> {
  options.abortSignal?.throwIfAborted();
  const timeoutMs = options.timeoutMs ?? config.commandTimeoutMs;
  const maxOutputChars = options.maxOutputChars ?? config.maxOutputChars;
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    options.track(child);
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let settled = false;
    let stdinError: Error | undefined;
    let timer: NodeJS.Timeout | undefined;
    const claimSettlement = (): boolean => {
      if (settled) return false;
      settled = true;
      if (timer) clearTimeout(timer);
      options.abortSignal?.removeEventListener('abort', abortProcess);
      return true;
    };
    const abortProcess = (): void => {
      child.kill('SIGKILL');
      if (!claimSettlement()) return;
      reject(
        options.abortSignal?.reason instanceof Error
          ? options.abortSignal.reason
          : new WorkRuntimeError(
              'The Work runtime operation was cancelled.',
              503,
              'WORK_RUNTIME_LEASE_CONFLICT'
            )
      );
    };
    const append = (current: string, chunk: Buffer): string => {
      const next = current + chunk.toString('utf8');
      if (next.length <= maxOutputChars) return next;
      truncated = true;
      const half = Math.floor(maxOutputChars / 2);
      return `${next.slice(0, half)}\n... output truncated ...\n${next.slice(-half)}`;
    };
    child.stdout.on('data', chunk => {
      stdout = append(stdout, chunk as Buffer);
    });
    child.stderr.on('data', chunk => {
      stderr = append(stderr, chunk as Buffer);
    });
    child.stdin.on('error', error => {
      if ((error as NodeJS.ErrnoException).code !== 'EPIPE') {
        stdinError = error;
      }
    });
    options.abortSignal?.addEventListener('abort', abortProcess, {
      once: true,
    });
    if (options.abortSignal?.aborted) abortProcess();
    child.on('error', error => {
      options.untrack(child);
      if (!claimSettlement()) return;
      reject(
        new WorkRuntimeError(
          `Could not start ${command}: ${error.message}`,
          503,
          'WORK_LOCAL_COMMAND_FAILED'
        )
      );
    });
    child.on('close', (code, signal) => {
      options.untrack(child);
      const result: ProcessResult = {
        exitCode: code ?? -1,
        stdout,
        stderr,
        truncated,
        signal: signal || undefined,
      };
      if (stdinError && !options.acceptFailure) {
        if (!claimSettlement()) return;
        reject(
          new WorkRuntimeError(
            `Could not write command input: ${stdinError.message}`,
            503,
            'WORK_LOCAL_STDIN_FAILED'
          )
        );
        return;
      }
      if (result.exitCode !== 0 && !options.acceptFailure) {
        if (!claimSettlement()) return;
        reject(
          new WorkRuntimeError(
            stderr.trim() ||
              stdout.trim() ||
              `${command} exited with code ${result.exitCode}.`,
            503,
            'WORK_LOCAL_COMMAND_FAILED'
          )
        );
        return;
      }
      if (claimSettlement()) resolve(result);
    });
    timer = setTimeout(() => {
      child.kill('SIGKILL');
      if (!claimSettlement()) return;
      reject(
        new WorkRuntimeError(
          `Command timed out after ${timeoutMs}ms.`,
          504,
          'WORK_COMMAND_TIMEOUT'
        )
      );
    }, timeoutMs);
    timer.unref();
    if (options.input !== undefined) {
      child.stdin.end(options.input);
    } else {
      child.stdin.end();
    }
  });
}
