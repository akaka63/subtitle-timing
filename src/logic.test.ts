import { describe, expect, it } from 'vitest';
import {
  activeCues, findIssues, formatTime, nextCueAfter, parseTime, sortCues, splitLines, srtTime, toSrt, type Cue,
} from './logic';

const cue = (id: number, start: number | null, end: number | null, text = `字幕${id}`): Cue => ({ id, start, end, text });

describe('formatTime / parseTime', () => {
  it('分:秒.小数 に整形する', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(65.3)).toBe('1:05.30');
    expect(formatTime(null)).toBe('');
  });
  it('分:秒 と秒数の両方を読める', () => {
    expect(parseTime('1:05.3')).toBeCloseTo(65.3);
    expect(parseTime('12.5')).toBe(12.5);
    expect(parseTime('１')).toBeNaN(); // 全角数字は非対応
  });
  it('全角のコロン・ピリオドも受け付ける', () => {
    expect(parseTime('1：02．5')).toBeCloseTo(62.5);
  });
  it('空文字は null、解釈できないものは NaN', () => {
    expect(parseTime('  ')).toBeNull();
    expect(parseTime('abc')).toBeNaN();
    expect(parseTime('1:2:3')).toBeNaN();
  });
  it('formatTime の出力を parseTime で元に戻せる', () => {
    for (const t of [0, 1.25, 59.99, 61, 3599.5]) expect(parseTime(formatTime(t))).toBeCloseTo(t);
  });
});

describe('srtTime', () => {
  it('時:分:秒,ミリ秒 に整形する', () => {
    expect(srtTime(0)).toBe('00:00:00,000');
    expect(srtTime(3723.456)).toBe('01:02:03,456');
  });
});

describe('sortCues', () => {
  it('開始順に並べ、未設定は id 順で後ろ', () => {
    const r = sortCues([cue(1, null, null), cue(2, 5, 6), cue(3, 1, 2), cue(4, null, null)]);
    expect(r.map(c => c.id)).toEqual([3, 2, 1, 4]);
  });
});

describe('activeCues', () => {
  const cues = [cue(1, 0, 2), cue(2, 1.5, 3), cue(3, null, null)];
  it('開始 ≤ t < 終了 の字幕を返す', () => {
    expect(activeCues(cues, 1.6).map(c => c.id)).toEqual([1, 2]);
    expect(activeCues(cues, 2).map(c => c.id)).toEqual([2]);
    expect(activeCues(cues, 3)).toEqual([]);
  });
});

describe('findIssues', () => {
  it('未設定・逆転・重なりを数える', () => {
    expect(findIssues([cue(1, 0, 2), cue(2, 1, 3), cue(3, 5, 4), cue(4, 6, null)]))
      .toEqual({ untimed: 1, invalid: 1, overlaps: 1 });
  });
  it('接しているだけなら重なりではない', () => {
    expect(findIssues([cue(1, 0, 2), cue(2, 2, 3)]).overlaps).toBe(0);
  });
});

describe('toSrt', () => {
  it('有効な字幕だけを開始順に番号付きで出力する', () => {
    const srt = toSrt([cue(1, 3, 4, '二つ目'), cue(2, 0, 1.5, '一つ目'), cue(3, null, null), cue(4, 5, 5), cue(5, 6, 7, ' ')]);
    expect(srt).toBe('1\n00:00:00,000 --> 00:00:01,500\n一つ目\n\n2\n00:00:03,000 --> 00:00:04,000\n二つ目\n');
  });
});

describe('nextCueAfter', () => {
  it('後ろにある未設定の字幕へ進む', () => {
    const a = cue(1, 0, 1), b = cue(2, null, null), c = cue(3, null, null);
    expect(nextCueAfter([a, b, c], a)).toBe(b);
  });
  it('後ろが無ければ前方の未設定を探す', () => {
    const a = cue(1, null, null), b = cue(2, null, 3);
    expect(nextCueAfter([a, b], b)).toBe(a);
  });
  it('進む先が無ければ undefined', () => {
    const a = cue(1, 0, 1);
    expect(nextCueAfter([a], a)).toBeUndefined();
  });
});

describe('splitLines', () => {
  it('改行で分けて空行を除く', () => {
    expect(splitLines('a\r\n\n  b  \n')).toEqual(['a', 'b']);
  });
});
