import { TIME_CONFIG } from './config.js';

// 只负责提供真实经过的毫秒数；年龄、暂停及结算由引擎决定。
export function createClock({ onTick, canRun = () => true, now = () => performance.now(),
  schedule = setInterval, cancel = clearInterval, logger = console, intervalMs = TIME_CONFIG.TICK_INTERVAL_MS }) {
  let timer = null, previous = 0, ticking = false;
  function reset() { previous = now(); }
  function flush() {
    if (timer === null || ticking) return;
    const current = now();
    const elapsed = Math.max(0, current - previous);
    previous = current;
    if (!canRun() || elapsed === 0) return;
    ticking = true;
    try { onTick(elapsed); }
    catch (error) { logger.error('[life-clock] tick failed', error); }
    finally { ticking = false; }
  }
  return {
    start() {
      if (timer !== null) return;
      reset(); timer = schedule(flush, intervalMs); timer.unref?.();
      logger.info('[life-clock] service started', { intervalMs });
    },
    stop() {
      if (timer === null) return;
      cancel(timer); timer = null;
      logger.info('[life-clock] service stopped');
    },
    flush, reset
  };
}
