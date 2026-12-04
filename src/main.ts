import { $, esc } from './dom';
import {
  activeCues, findIssues, formatTime, isTimed, nextCueAfter, parseTime, roundTime, sortCues, splitLines, toSrt,
  type Cue,
} from './logic';

const video = $<HTMLVideoElement>('video');
const seek = $<HTMLInputElement>('seek');
const cuesEl = $('cues');

// ---- 状態（メモリのみ） ----
let nextId = 1;
let cues: Cue[] = [];
let selectedId: number | null = null;
let videoUrl: string | null = null;

// ---- 動画 ----
$<HTMLInputElement>('file').addEventListener('change', e => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(f);   // 動画はアップロードせず、ブラウザ内の URL で再生する
  video.src = videoUrl;
  video.hidden = false;
  $('empty').hidden = true;
});
video.addEventListener('loadedmetadata', () => {
  seek.max = String(video.duration);
  $('dur').textContent = formatTime(video.duration);
  for (const id of ['seek', 'play', 'back5', 'fwd5']) $<HTMLInputElement | HTMLButtonElement>(id).disabled = false;
  tick();
});
video.addEventListener('error', () => alert('この動画形式はブラウザで再生できません。MP4（H.264）や WebM をお試しください。'));
video.addEventListener('play', () => { $('play').textContent = '一時停止'; loop(); });
video.addEventListener('pause', () => { $('play').textContent = '再生'; tick(); });
video.addEventListener('seeked', tick);
video.addEventListener('click', togglePlay);
$('play').onclick = togglePlay;
$('back5').onclick = () => seekBy(-5);
$('fwd5').onclick = () => seekBy(5);
$<HTMLSelectElement>('rate').onchange = e => { video.playbackRate = Number((e.target as HTMLSelectElement).value); };
seek.addEventListener('input', () => { video.currentTime = Number(seek.value); tick(); });

function togglePlay(): void {
  if (!video.src) return;
  if (video.paused) void video.play(); else video.pause();
}
function seekBy(d: number): void {
  if (!video.src) return;
  video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + d));
  tick();
}
function loop(): void {
  tick();
  if (!video.paused) requestAnimationFrame(loop);
}

let lastActiveKey: string | null = '';
/** 再生位置の表示と字幕の重ね表示を更新する（表示中の字幕が変わったときだけ DOM を書き換える） */
function tick(): void {
  const t = video.currentTime || 0;
  $('cur').textContent = formatTime(t);
  if (document.activeElement !== seek) seek.value = String(t);
  const active = activeCues(cues, t);
  const key = active.map(c => c.id + ':' + c.text).join('|');
  if (key === lastActiveKey) return;
  lastActiveKey = key;
  $('overlay').innerHTML = active.map(c => `<span>${esc(c.text)}</span>`).join('<br>');
  cuesEl.querySelectorAll<HTMLElement>('tr').forEach(tr =>
    tr.classList.toggle('now', active.some(c => c.id === Number(tr.dataset.id))));
}

// ---- 字幕の操作 ----
const selected = () => cues.find(c => c.id === selectedId);
const now = () => roundTime(video.currentTime || 0);

function setStart(): void {
  const c = selected();
  if (!c) return alert('字幕一覧から字幕を選択してください。');
  c.start = now();
  if (c.end != null && c.end <= c.start) c.end = null;
  render();
}
function setEnd(): void {
  const c = selected();
  if (!c) return alert('字幕一覧から字幕を選択してください。');
  c.end = now();
  const next = nextCueAfter(cues, c);
  if (next) selectedId = next.id;
  render();
}
function addCue(start: number | null, end: number | null, text = ''): Cue {
  const c = { id: nextId++, start, end, text };
  cues.push(c);
  return c;
}
$('setStart').onclick = setStart;
$('setEnd').onclick = setEnd;
$('addAtCur').onclick = () => {
  const t = now();
  const c = addCue(t, roundTime(t + 2));
  selectedId = c.id;
  render();
  cuesEl.querySelector<HTMLInputElement>(`tr[data-id="${c.id}"] input[data-f="text"]`)?.focus();
};
$('addEmpty').onclick = () => { selectedId = addCue(null, null).id; render(); };
$('importBulk').onclick = () => {
  const bulk = $<HTMLTextAreaElement>('bulk');
  const lines = splitLines(bulk.value);
  if (!lines.length) return;
  const added = lines.map(text => addCue(null, null, text));
  bulk.value = '';
  // 選択中の字幕が無い、または時刻設定済みなら、追加した最初の字幕を選択する
  const cur = selected();
  if (!cur || cur.start != null) selectedId = added[0].id;
  render();
};

function render(): void {
  const list = sortCues(cues);
  $('cueCount').textContent = cues.length + '件';
  cuesEl.innerHTML = list.length ? list.map((c, i) => {
    const bad = isTimed(c) && c.end <= c.start;
    return `<tr data-id="${c.id}" class="${c.id === selectedId ? 'sel' : ''}">
      <td>${i + 1}</td>
      <td><input type="text" class="t ${bad ? 'invalid' : ''}" data-f="start" value="${formatTime(c.start)}" placeholder="未設定"></td>
      <td><input type="text" class="t ${bad ? 'invalid' : ''}" data-f="end" value="${formatTime(c.end)}" placeholder="未設定"></td>
      <td class="small muted">${isTimed(c) ? (c.end - c.start).toFixed(2) + '秒' : '—'}</td>
      <td><input type="text" data-f="text" value="${esc(c.text)}" placeholder="字幕テキスト"></td>
      <td style="white-space:nowrap">
        <button class="small" data-act="jump" ${c.start == null ? 'disabled' : ''} title="開始位置へ移動">▶</button>
        <button class="small danger" data-act="del" aria-label="削除">×</button>
      </td></tr>`;
  }).join('') : '<tr><td colspan="6" class="muted">字幕がありません。一括入力するか「現在位置に字幕を追加」を押してください。</td></tr>';

  const issues = findIssues(cues);
  const badges = [
    issues.untimed && `<span class="badge warn">時刻未設定 ${issues.untimed}件</span>`,
    issues.invalid && `<span class="badge ng">終了が開始以前 ${issues.invalid}件</span>`,
    issues.overlaps && `<span class="badge warn">表示区間の重なり ${issues.overlaps}か所</span>`,
  ].filter(Boolean);
  $('issues').innerHTML = badges.length ? `<div class="row" style="margin-bottom:8px">${badges.join('')}</div>` : '';
  lastActiveKey = null;
  tick();
}

const cueOf = (el: Element) => cues.find(c => c.id === Number(el.closest<HTMLElement>('tr[data-id]')?.dataset.id));

cuesEl.addEventListener('click', e => {
  const target = e.target as HTMLElement;
  const c = cueOf(target);
  if (!c) return;
  const act = target.dataset.act;
  if (act === 'del') {
    cues = cues.filter(x => x !== c);
    if (selectedId === c.id) selectedId = null;
    render();
  } else if (act === 'jump') {
    if (video.src && c.start != null) video.currentTime = c.start;
    selectedId = c.id;
    render();
  } else if (selectedId !== c.id) {
    // 入力中のフォーカスを失わないよう、再描画せず選択表示だけ切り替える
    selectedId = c.id;
    cuesEl.querySelectorAll<HTMLElement>('tr').forEach(r => r.classList.toggle('sel', Number(r.dataset.id) === c.id));
  }
});
cuesEl.addEventListener('change', e => {
  const input = e.target as HTMLInputElement;
  const f = input.dataset.f;
  const c = cueOf(input);
  if (!c || (f !== 'start' && f !== 'end')) return;
  const v = parseTime(input.value);
  if (Number.isNaN(v)) {
    alert('時刻は「分:秒.小数」または秒数で入力してください。');
    input.value = formatTime(c[f]);
    return;
  }
  c[f] = v == null ? null : roundTime(v);
  render();
});
cuesEl.addEventListener('input', e => {
  const input = e.target as HTMLInputElement;
  const c = cueOf(input);
  if (!c || input.dataset.f !== 'text') return;
  c.text = input.value;
  lastActiveKey = null;
  tick();
});

// ---- SRT 書き出し ----
$('exportSrt').onclick = () => {
  const srt = toSrt(cues);
  if (!srt) return alert('時刻とテキストが設定された字幕がありません。');
  const url = URL.createObjectURL(new Blob([srt], { type: 'text/plain' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'subtitles.srt' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ---- キーボードショートカット ----
document.addEventListener('keydown', e => {
  const t = e.target as HTMLElement;
  if (t.matches?.('input[type="text"], textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const actions: Record<string, () => void> = {
    Space: togglePlay, KeyI: setStart, KeyO: setEnd, ArrowLeft: () => seekBy(-1), ArrowRight: () => seekBy(1),
  };
  const fn = actions[e.code];
  if (fn) { e.preventDefault(); fn(); }
});

render();
