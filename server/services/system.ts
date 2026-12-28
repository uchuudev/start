import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import type { SectionMeta, SystemSection } from '../../src/types/dashboard';

import { getEnv, readyMeta, type CardEnv } from './shared';

const execFileAsync = promisify(execFile);

type TemperatureCandidate = {
  celsius: number;
  score: number;
};

const readTemperature = async (sensorPath: string): Promise<number | undefined> => {
  try {
    const rawValue = Number((await readFile(sensorPath, 'utf8')).trim());
    const celsius = Math.abs(rawValue) > 1_000 ? rawValue / 1_000 : rawValue;

    if (!Number.isFinite(celsius) || celsius < -100 || celsius > 200) {
      return undefined;
    }

    return Math.round(celsius * 10) / 10;
  } catch {
    return undefined;
  }
};

const readLabel = async (labelPath: string): Promise<string> => {
  try {
    return (await readFile(labelPath, 'utf8')).trim().toLowerCase();
  } catch {
    return '';
  }
};

const scoreSensor = (description: string, source: 'thermal' | 'hwmon'): number => {
  const scores: Array<[RegExp, number]> = [
    [/\bx86_pkg_temp\b/, 160],
    [/\b(package|physical id)\b/, 100],
    [/\b(tdie|tctl)\b/, 90],
    [/\b(coretemp|k10temp|zenpower)\b/, 80],
    [/\b(cpu|processor)\b/, 70],
    [/\bsoc\b/, 30],
    [/\bcore\b/, 20],
    // Names go on after these: acpitz, pch_cannonlake, drivetemp.
    [/\b(acpi|pch|nvme|drive|gpu|amdgpu)/, -50]
  ];

  return (source === 'hwmon' ? 10 : 0) + scores.reduce((total, [pattern, score]) => (
    pattern.test(description) ? total + score : total
  ), 0);
};

const getThermalZoneCandidates = async (sysRoot: string): Promise<TemperatureCandidate[]> => {
  const thermalRoot = path.join(sysRoot, 'class/thermal');

  try {
    const entries = await readdir(thermalRoot);
    return (await Promise.all(entries
      .filter((entry) => entry.startsWith('thermal_zone'))
      .map(async (entry): Promise<TemperatureCandidate | undefined> => {
        const zonePath = path.join(thermalRoot, entry);
        const [celsius, type] = await Promise.all([
          readTemperature(path.join(zonePath, 'temp')),
          readLabel(path.join(zonePath, 'type'))
        ]);

        return celsius == null
          ? undefined
          : { celsius, score: scoreSensor(`${entry} ${type}`, 'thermal') };
      }))).filter((candidate): candidate is TemperatureCandidate => candidate != null);
  } catch {
    return [];
  }
};

const getHwmonCandidates = async (sysRoot: string): Promise<TemperatureCandidate[]> => {
  const hwmonRoot = path.join(sysRoot, 'class/hwmon');

  try {
    const devices = await readdir(hwmonRoot);
    const candidates = await Promise.all(devices
      .filter((device) => device.startsWith('hwmon'))
      .map(async (device): Promise<TemperatureCandidate[]> => {
        const devicePath = path.join(hwmonRoot, device);

        try {
          const [files, name] = await Promise.all([
            readdir(devicePath),
            readLabel(path.join(devicePath, 'name'))
          ]);

          return (await Promise.all(files
            .filter((file) => /^temp\d+_input$/.test(file))
            .map(async (file): Promise<TemperatureCandidate | undefined> => {
              const sensorNumber = file.match(/^temp(\d+)_input$/)?.[1];
              const [celsius, label] = await Promise.all([
                readTemperature(path.join(devicePath, file)),
                readLabel(path.join(devicePath, `temp${sensorNumber}_label`))
              ]);

              return celsius == null
                ? undefined
                : { celsius, score: scoreSensor(`${name} ${label}`, 'hwmon') };
            }))).filter((candidate): candidate is TemperatureCandidate => candidate != null);
        } catch {
          return [];
        }
      }));

    return candidates.flat();
  } catch {
    return [];
  }
};

export const getTemperature = async (env: CardEnv): Promise<number | undefined> => {
  const configuredPath = getEnv('SYSTEM_TEMPERATURE_PATH', env);
  if (configuredPath) {
    const configuredTemperature = await readTemperature(configuredPath);
    if (configuredTemperature != null) {
      return configuredTemperature;
    }
  }

  const sysRoot = getEnv('SYSTEM_TEMPERATURE_ROOT', env) ?? '/sys';
  const candidates = await Promise.all([
    getThermalZoneCandidates(sysRoot),
    getHwmonCandidates(sysRoot)
  ]);

  return candidates
    .flat()
    .sort((left, right) => right.score - left.score)[0]
    ?.celsius;
};

const getDisk = async (): Promise<SystemSection['disk']> => {
  try {
    const { stdout } = await execFileAsync('df', ['-kP', '/'], { timeout: 3_000 });
    const [, row] = stdout.trim().split('\n');
    const parts = row?.replace(/\s+/g, ' ').split(' ');

    if (!parts || parts.length < 6) {
      return undefined;
    }

    const total = Number.parseInt(parts[1], 10) * 1024;
    const used = Number.parseInt(parts[2], 10) * 1024;
    const available = Number.parseInt(parts[3], 10) * 1024;

    return {
      mount: parts[5],
      total,
      used,
      available,
      usedPercent: total > 0 ? Math.round((used / total) * 100) : 0
    };
  } catch {
    return undefined;
  }
};

/**
 * Memory in use, not counting disk cache the kernel gives back when programs need it. Linux reports
 * that as `MemAvailable`; `os.freemem()` is the fallback, because some Bun versions return `MemFree`.
 */
export const getMemory = (meminfoPath = '/proc/meminfo'): SystemSection['memory'] => {
  let total = os.totalmem();
  let free = os.freemem();
  try {
    const meminfo = readFileSync(meminfoPath, 'utf8');
    const bytes = (field: string): number => Number(meminfo.match(new RegExp(`^${field}:\\s+(\\d+) kB$`, 'm'))?.[1]) * 1024;
    const memTotal = bytes('MemTotal');
    const memAvailable = bytes('MemAvailable');
    if (memTotal > 0 && memAvailable <= memTotal) {
      total = memTotal;
      free = memAvailable;
    }
  } catch {
    // Not Linux: keep the values from `os`.
  }

  const used = total - free;
  return { total, free, used, usedPercent: total > 0 ? Math.round((used / total) * 100) : 0 };
};

/** Host facts that are quick to read; also the fallback when the full metrics fail. */
export const basicSystem = (meta: SectionMeta): SystemSection => {
  const cpus = os.cpus();

  return {
    ...meta,
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    uptimeSeconds: os.uptime(),
    loadAverage: os.loadavg(),
    cpuCount: cpus.length,
    cpuModel: cpus[0]?.model ?? 'Unknown CPU',
    memory: getMemory(),
    nodeVersion: process.version
  };
};

/** CPU, memory, disk, load and temperature of the host the server runs on. */
export const getSystem = async (env: CardEnv): Promise<SystemSection> => {
  const [temperatureCelsius, disk] = await Promise.all([getTemperature(env), getDisk()]);

  return {
    ...basicSystem(readyMeta()),
    disk,
    temperatureCelsius
  };
};
