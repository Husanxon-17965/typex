import type { Difficulty, Lang } from '../../content/texts';
import { buildGhostTrace } from '../../engine/ghost';
import { heatLevels, keyAverages, type HeatLevel, type KeyAverage } from '../../engine/keystats';
import { errorTimes, speedSamples, type RaceStats, type SpeedSample } from '../../engine/metrics';
import { rankFor, type Rank } from '../../engine/ranks';
import type { TypingSession } from '../../engine/typing';
import { recordSoloResult, settingsKey, type SoloDuration } from '../../lib/soloStore';

export interface SoloRunSettings {
  difficulty: Difficulty;
  duration: SoloDuration;
  lang: Lang;
}

export interface SoloResultData {
  settings: SoloRunSettings;
  stats: RaceStats;
  samples: SpeedSample[];
  /** seconds */
  errors: number[];
  slowest: KeyAverage[];
  heat: Record<string, HeatLevel>;
  rank: Rank;
  isPb: boolean;
  /** WPM gained over the previous best, when positive */
  pbDiff: number | null;
  testsToday: number;
}

const KEY_LAST = 'typex.solo.last';

/** Turn a finished session into the result screen data and save it (PB, history, tests today). */
export function finishSoloRun(session: TypingSession, now: number, settings: SoloRunSettings, date: Date): SoloResultData {
  const stats = session.stats(now);
  const ghost = buildGhostTrace(session.correctTimes, stats.elapsedMs);
  const outcome = recordSoloResult(settingsKey(settings), stats, ghost, date);
  const averages = keyAverages(session.keyTimes);
  const prevWpm = outcome.previous ? Math.round(outcome.previous.wpm) : null;
  const diff = prevWpm === null ? null : Math.round(stats.wpm) - prevWpm;
  return {
    settings,
    stats,
    samples: speedSamples(session.strokes, stats.elapsedMs, session.correctTimes),
    errors: errorTimes(session.strokes),
    slowest: averages.slice(0, 5),
    heat: heatLevels(averages),
    rank: rankFor(stats.wpm),
    isPb: outcome.isPb,
    pbDiff: outcome.isPb && diff !== null && diff > 0 ? diff : null,
    testsToday: outcome.testsToday,
  };
}

export function saveLastResult(r: SoloResultData): void {
  try {
    window.sessionStorage.setItem(KEY_LAST, JSON.stringify(r));
  } catch {
    // ignore
  }
}

export function loadLastResult(): SoloResultData | null {
  try {
    const raw = window.sessionStorage.getItem(KEY_LAST);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SoloResultData>;
    if (!v.stats || !v.settings || !Array.isArray(v.samples)) return null;
    return v as SoloResultData;
  } catch {
    return null;
  }
}
