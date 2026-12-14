import assert from 'node:assert/strict';
import test from 'node:test';
import { describeError, ExitCode } from '../src/errors.js';

test('原因を断定できないタイムアウトや画面遷移の中断は、通信失敗として扱わない', () => {
  const timeout = new Error('page.goto: Timeout 30000ms exceeded.');
  timeout.name = 'TimeoutError';
  assert.equal(describeError(timeout).exitCode, ExitCode.failure);
  const aborted = new Error('page.goto: net::ERR_ABORTED at https://example.com/');
  assert.equal(describeError(aborted).exitCode, ExitCode.failure);
  assert.equal(describeError(new Error('想定外のエラー')).exitCode, ExitCode.failure);
});
