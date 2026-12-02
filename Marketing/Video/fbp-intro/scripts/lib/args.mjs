// Tiny argument parser: `--flag`, `--name value`. Anything else is returned in `rest`.
import {realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const WITH_VALUE = new Set(['video', 'env', 'from', 'format', 'only', 'brand']);

export function parseArgs(argv = process.argv.slice(2)) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { rest.push(a); continue; }
    const name = a.slice(2);
    if (WITH_VALUE.has(name)) {
      if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`--${name} needs a value.`);
      flags[name] = argv[++i];
    } else flags[name] = true;
  }
  return {flags, rest};
}

/** True when this module is the program that was started (not imported by another script). */
export const isMain = (metaUrl) => {
  try {
    return realpathSync(fileURLToPath(metaUrl)) === realpathSync(resolve(process.argv[1]));
  } catch {
    return false;
  }
};
