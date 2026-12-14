import { describeError, ExitCode } from './errors.js';
import { openInbox } from './pages/messages.js';
import { withPage } from './session.js';

export interface LoginStatus {
  state: 'authenticated' | 'not_logged_in' | 'expired' | 'network_error' | 'unknown';
  message: string;
  exitCode: ExitCode;
}

export async function checkStatus(open = withPage): Promise<LoginStatus> {
  let sessionLoaded = false;
  try {
    await open('headless', async (page) => {
      sessionLoaded = true;
      await openInbox(page);
    });
    return { state: 'authenticated', message: 'ログイン中です。', exitCode: ExitCode.success };
  } catch (error) {
    const { message, exitCode } = describeError(error);
    switch (exitCode) {
      case ExitCode.auth:
        return sessionLoaded
          ? {
              state: 'expired',
              message:
                'セッションの期限が切れています。sakura-cli login でログインし直してください。',
              exitCode,
            }
          : { state: 'not_logged_in', message: `未ログインです。${message}`, exitCode };
      case ExitCode.network:
        return { state: 'network_error', message, exitCode };
      case ExitCode.failure:
        return {
          state: 'unknown',
          message: `ログイン状態を判定できませんでした。${message}`,
          exitCode,
        };
      default:
        // 設定の誤りやブラウザの未検出は、ログイン状態とは別の問題として通知する。
        throw error;
    }
  }
}
