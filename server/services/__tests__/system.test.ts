import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { basicSystem, getMemory, getTemperature } from '../system';

let root: string;

const write = async (relative: string, content: string): Promise<void> => {
  const file = path.join(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${content}\n`);
};

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'start-sys-'));
  vi.stubEnv('SYSTEM_TEMPERATURE_ROOT', root);
  vi.stubEnv('SYSTEM_TEMPERATURE_PATH', '');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('getTemperature', () => {
  it('returns undefined when there are no sensors', async () => {
    expect(await getTemperature(process.env)).toBeUndefined();
  });

  it('reads a thermal zone in millidegrees', async () => {
    await write('class/thermal/thermal_zone0/type', 'acpitz');
    await write('class/thermal/thermal_zone0/temp', '41234');

    expect(await getTemperature(process.env)).toBe(41.2);
  });

  it('prefers the CPU package sensor over ACPI, NVMe and GPU sensors', async () => {
    await write('class/thermal/thermal_zone0/type', 'acpitz');
    await write('class/thermal/thermal_zone0/temp', '27800');
    await write('class/thermal/thermal_zone1/type', 'x86_pkg_temp');
    await write('class/thermal/thermal_zone1/temp', '52000');
    await write('class/hwmon/hwmon0/name', 'nvme');
    await write('class/hwmon/hwmon0/temp1_input', '38850');
    await write('class/hwmon/hwmon1/name', 'amdgpu');
    await write('class/hwmon/hwmon1/temp1_input', '61000');

    expect(await getTemperature(process.env)).toBe(52);
  });

  it.each(['acpitz', 'pch_cannonlake', 'drivetemp'])('ranks %s below a sensor it does not know', async (name) => {
    await write('class/hwmon/hwmon0/name', name);
    await write('class/hwmon/hwmon0/temp1_input', '90000');
    await write('class/hwmon/hwmon1/name', 'nct6775');
    await write('class/hwmon/hwmon1/temp1_input', '40000');

    expect(await getTemperature(process.env)).toBe(40);
  });

  it('uses the hwmon CPU sensor (k10temp Tctl) when present', async () => {
    await write('class/hwmon/hwmon2/name', 'k10temp');
    await write('class/hwmon/hwmon2/temp1_input', '48375');
    await write('class/hwmon/hwmon2/temp1_label', 'Tctl');
    await write('class/hwmon/hwmon3/name', 'nvme');
    await write('class/hwmon/hwmon3/temp1_input', '35850');
    await write('class/hwmon/hwmon3/temp1_label', 'Composite');

    expect(await getTemperature(process.env)).toBe(48.4);
  });

  it('ignores unreadable and out-of-range values', async () => {
    await write('class/thermal/thermal_zone0/type', 'x86_pkg_temp');
    await write('class/thermal/thermal_zone0/temp', 'garbage');
    await write('class/thermal/thermal_zone1/type', 'cpu-thermal');
    await write('class/thermal/thermal_zone1/temp', '999999');
    await write('class/thermal/thermal_zone2/type', 'acpitz');
    await write('class/thermal/thermal_zone2/temp', '30000');

    expect(await getTemperature(process.env)).toBe(30);
  });

  it('honours SYSTEM_TEMPERATURE_PATH and falls back to scanning when it is unreadable', async () => {
    await write('class/thermal/thermal_zone0/type', 'x86_pkg_temp');
    await write('class/thermal/thermal_zone0/temp', '50000');
    await write('custom/sensor', '45500');

    vi.stubEnv('SYSTEM_TEMPERATURE_PATH', path.join(root, 'custom/sensor'));
    expect(await getTemperature(process.env)).toBe(45.5);

    vi.stubEnv('SYSTEM_TEMPERATURE_PATH', path.join(root, 'missing'));
    expect(await getTemperature(process.env)).toBe(50);
  });
});

describe('getMemory', () => {
  const kB = 1024;

  beforeEach(() => {
    // What `os.freemem()` gives on Bun versions that do not subtract disk cache.
    vi.spyOn(os, 'totalmem').mockReturnValue(1000 * kB);
    vi.spyOn(os, 'freemem').mockReturnValue(20 * kB);
  });

  it('does not count disk cache as used', async () => {
    await write('meminfo', 'MemTotal:        1000 kB\nMemFree:           20 kB\nMemAvailable:     620 kB\nCached:           600 kB');
    expect(getMemory(path.join(root, 'meminfo'))).toEqual({ total: 1000 * kB, free: 620 * kB, used: 380 * kB, usedPercent: 38 });
  });

  it('falls back to os.freemem() without a usable meminfo', async () => {
    const fallback = { total: 1000 * kB, free: 20 * kB, used: 980 * kB, usedPercent: 98 };
    expect(getMemory(path.join(root, 'missing'))).toEqual(fallback);
    await write('meminfo', 'MemTotal:        1000 kB\nMemFree:           20 kB');
    expect(getMemory(path.join(root, 'meminfo'))).toEqual(fallback);
  });

  it.runIf(process.platform === 'linux')('is what the server card reports', () => {
    expect(basicSystem({ status: 'ready' }).memory.total).not.toBe(1000 * kB);
  });
});
