import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import envPaths from 'env-paths';
import { z } from 'zod/mini';
import { CliError, ExitCode } from './errors.js';

export const configPath = join(envPaths('sakura-cli', { suffix: '' }).config, 'config.json');

const schema = z.strictObject({
  browserPath: z.optional(z.string().check(z.minLength(1))),
});

export async function loadConfig(file = configPath): Promise<z.infer<typeof schema>> {
  let content: string;
  try {
    content = await readFile(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return {};
    throw new CliError(`${file}: 設定ファイルを読み込めませんでした。`, ExitCode.config);
  }

  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new CliError(`${file}: JSONの構文を確認してください。`, ExitCode.config);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new CliError(
      `${file}: 設定できる項目は browserPath（空でない文字列）だけです。`,
      ExitCode.config,
    );
  }
  return result.data;
}
