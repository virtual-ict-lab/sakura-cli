export const ExitCode = {
  success: 0,
  failure: 1,
  usage: 2,
  auth: 3,
  config: 4,
  network: 5,
  notFound: 6,
} as const;

export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];

export class CliError extends Error {
  constructor(
    message: string,
    readonly exitCode: ExitCode,
  ) {
    super(message);
  }
}

export function describeError(error: unknown): { message: string; exitCode: ExitCode } {
  if (error instanceof CliError) return { message: error.message, exitCode: error.exitCode };
  if (!(error instanceof Error)) return { message: String(error), exitCode: ExitCode.failure };
  // 画面の変更でもタイムアウトするため、通信失敗とは断定しない。
  if (error.name === 'TimeoutError') {
    return {
      message: '表示がタイムアウトしました。sakura-cli open で画面を確認してください。',
      exitCode: ExitCode.failure,
    };
  }
  // ERR_ABORTED は画面遷移の中断でも発生する。
  const network = error.message.match(/net::(ERR_(?!ABORTED\b)\w+)/);
  if (network) {
    return {
      message: `さくら連絡網に接続できませんでした。通信環境を確認してください。（${network[1]}）`,
      exitCode: ExitCode.network,
    };
  }
  return { message: error.message, exitCode: ExitCode.failure };
}
