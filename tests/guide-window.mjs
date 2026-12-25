// Match server.guide.Window. Count completed responses conservatively so
// network latency cannot make the next request arrive too early.
import {setTimeout as sleep} from 'node:timers/promises'

export function guideWindow(now = () => performance.now(), wait = sleep) {
  const ends = []
  return {
    async ready() {
      while (ends.length >= 12) {
        const delay = ends[0] + 60_100 - now()
        if (delay > 0) await wait(Math.ceil(delay))
        else ends.shift()
      }
    },
    completed() {
      ends.push(now())
    }
  }
}
