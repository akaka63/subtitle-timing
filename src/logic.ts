export interface Cue {
  id: number;
  /** 開始時刻（秒）。未設定は null */
  start: number | null;
  /** 終了時刻（秒）。未設定は null */
  end: number | null;
  text: string;
}

export type TimedCue = Cue & { start: number; end: number };

export const isTimed = (c: Cue): c is TimedCue => c.start != null && c.end != null;

/** 0.01 秒単位に丸める */
export const roundTime = (t: number): number => Math.round(t * 100) / 100;

/** 秒を「分:秒.小数2桁」（例 1:05.30）に整形する。null は空文字 */
export function formatTime(t: number | null): string {
  if (t == null || !Number.isFinite(t)) return '';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

/**
 * 「分:秒.小数」または秒数の文字列を秒に変換する。
 * 空文字は null（未設定）、解釈できない文字列は NaN を返す。全角の「：」「．」も受け付ける。
 */
export function parseTime(input: string): number | null {
  const str = input.trim().replace(/：/g, ':').replace(/．/g, '.');
  if (!str) return null;
  const m = str.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  if (/^\d+(\.\d+)?$/.test(str)) return Number(str);
  return NaN;
}

/** SRT 形式の時刻（00:01:02,345） */
export function srtTime(t: number): string {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000), mi = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(h)}:${p(mi)}:${p(s)},${p(ms % 1000, 3)}`;
}

/** 時刻が付いたものを開始順に、未設定は入力順（id 順）で後ろに並べる */
export function sortCues(cues: Cue[]): Cue[] {
  return [...cues].sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity) || a.id - b.id);
}

/** 再生時刻 t に表示すべき字幕（開始 ≤ t < 終了） */
export function activeCues(cues: Cue[], t: number): TimedCue[] {
  return cues.filter(isTimed).filter(c => c.start <= t && t < c.end);
}

export interface CueIssues {
  /** 開始か終了が未設定の件数 */
  untimed: number;
  /** 終了が開始以前になっている件数 */
  invalid: number;
  /** 前の字幕の表示中に次の字幕が始まる箇所の数 */
  overlaps: number;
}

export function findIssues(cues: Cue[]): CueIssues {
  const timed = sortCues(cues).filter(isTimed);
  let overlaps = 0;
  for (let i = 1; i < timed.length; i++) if (timed[i].start < timed[i - 1].end) overlaps++;
  return {
    untimed: cues.filter(c => !isTimed(c)).length,
    invalid: timed.filter(c => c.end <= c.start).length,
    overlaps,
  };
}

/** 時刻とテキストが正しく設定された字幕だけを SRT 形式にする */
export function toSrt(cues: Cue[]): string {
  return sortCues(cues)
    .filter(isTimed)
    .filter(c => c.end > c.start && c.text.trim())
    .map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`)
    .join('\n');
}

/**
 * 終了時刻を設定した後に選択を移す次の字幕を決める。
 * 並び順で後ろにある「未設定」か「現在以降に始まる」字幕を優先し、なければ未設定の字幕を探す。
 */
export function nextCueAfter(cues: Cue[], current: Cue): Cue | undefined {
  const list = sortCues(cues);
  const i = list.indexOf(current);
  return list.slice(i + 1).find(x => x.start == null || (current.start != null && x.start >= current.start))
    ?? list.find(x => x.start == null && x !== current);
}

/** 一括入力のテキストを1行1字幕に分割する（空行は除く） */
export function splitLines(text: string): string[] {
  return text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}
