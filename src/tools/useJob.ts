import { useEffect, useRef, useState } from 'react';
import { userMessage } from '../lib/limits';

/**
 * Runs a tool's long task. Leaving the tool aborts the task's signal, so work
 * stops; a task calls `signal.throwIfAborted()` before it downloads anything, or
 * a file would arrive after the user has moved on.
 */
export function useJob(setError: (message: string | null) => void) {
  const [running, setRunning] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  /** `name` tells apart the jobs of a tool that has more than one. */
  async function run(
    task: (signal: AbortSignal) => Promise<void>,
    fallback: string,
    name = 'job',
  ): Promise<void> {
    const { signal } = (controller.current = new AbortController());
    setError(null);
    setRunning(name);
    try {
      await task(signal);
    } catch (e) {
      if (signal.aborted) return;
      console.error(e);
      setError(userMessage(e, fallback));
    } finally {
      setRunning(null);
    }
  }

  return { running, busy: running !== null, run };
}
