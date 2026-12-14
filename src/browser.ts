import { homedir } from 'node:os';
import { posix, win32 } from 'node:path';
import { sync as isExecutable } from 'isexe';
import { CliError, ExitCode } from './errors.js';

function executable(file: string) {
  return isExecutable(file, { ignoreErrors: true });
}

function* candidates(platform: NodeJS.Platform, env: NodeJS.ProcessEnv, home: string) {
  const windows = platform === 'win32';
  const path = windows ? win32 : posix;
  const names = windows
    ? ['chromium.exe', 'chrome.exe']
    : ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'];
  const dirs = (env.PATH || '').split(path.delimiter);
  if (platform === 'linux') dirs.push('/usr/bin', '/usr/local/bin', '/snap/bin');
  for (const dir of new Set(dirs.filter(path.isAbsolute))) {
    for (const name of names) yield path.join(dir, name);
  }

  if (platform === 'darwin') {
    for (const dir of ['/Applications', path.join(home, 'Applications')]) {
      for (const name of ['Chromium', 'Google Chrome']) {
        yield path.join(dir, `${name}.app`, 'Contents', 'MacOS', name);
      }
    }
  } else if (windows) {
    for (const dir of [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA]) {
      if (!dir || !path.isAbsolute(dir)) continue;
      yield path.join(dir, 'Chromium', 'Application', 'chrome.exe');
      yield path.join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe');
    }
  }
}

interface BrowserOptions {
  browserPath?: string;
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  home?: string;
  canRun?: typeof executable;
}

export function findBrowser({
  browserPath,
  platform = process.platform,
  env = process.env,
  home = homedir(),
  canRun = executable,
}: BrowserOptions = {}) {
  if (browserPath !== undefined) {
    const path = platform === 'win32' ? win32 : posix;
    if (path.isAbsolute(browserPath) && canRun(browserPath)) return browserPath;
    throw new CliError(
      'config.json の browserPath にブラウザの実行ファイルの絶対パスを指定してください。',
      ExitCode.config,
    );
  }
  for (const file of candidates(platform, env, home)) {
    if (canRun(file)) return file;
  }
  throw new CliError(
    'Chromium または Google Chrome が見つかりません。sakura-cli config path で設定先を確認し、browserPath を指定してください。',
    ExitCode.config,
  );
}
