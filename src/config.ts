import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import envPaths from 'env-paths';
import { z } from 'zod/mini';

export const configPath = join(envPaths('sakura-cli', { suffix: '' }).config, 'config.json');

const schema = z.strictObject({
  browserPath: z.optional(z.string().check(z.minLength(1))),
  color: z.optional(z.enum(['auto', 'always', 'never'])),
});

export type Config = z.infer<typeof schema>;

export async function loadConfig(file = configPath): Promise<Config> {
  let content: string;
  try {
    content = await readFile(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return {};
    throw error;
  }

  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error(`${file}: JSONの構文を確認してください。`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(
      `${file}: browserPath（空でない文字列）と color（auto / always / never）だけを指定できます。`,
    );
  }
  return result.data;
}
