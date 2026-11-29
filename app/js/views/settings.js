import { h, toast, download, confirmDialog, pageHead } from '../ui/dom.js';
import { updatesPanel } from '../ui/updates.js';
import { CODE_LANGS, codeLang, setCodeLang } from '../ui/langs.js';

export function settingsView(ctx) {
  const { store } = ctx;
  const st = store.data.settings;
  const set = (k, v) => {
    store.setSetting(k, v);
    ctx.applySettings();
  };
  const sel = (k, opts, label) => h('label', { class: 'setting-row' }, h('span', { class: 'lbl' }, label), h('select', { onchange: (e) => set(k, isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)) }, opts.map(([v, l]) => h('option', { value: v, selected: String(st[k]) === String(v) }, l))));
  const file = h('input', {
    type: 'file',
    class: 'sr-only',
    tabindex: '-1',
    accept: '.json,application/json',
    'aria-label': 'progress file to import',
    onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const text = await f.text();
      e.target.value = '';
      if (!(await confirmDialog({ title: 'Import progress?', message: 'Importing replaces the progress stored on this computer with the contents of the file.', confirm: 'Import and replace', danger: true }))) return;
      const r = store.importJSON(text);
      toast(r.ok ? 'Progress imported.' : r.error, 4000, r.ok ? 'ok' : 'bad');
      if (r.ok) ctx.go('#/');
    },
  });
  const upd = updatesPanel();
  if (upd) ctx.setCleanup(upd.cleanup);
  return h(
    'div',
    {},
    pageHead({ eyebrow: 'Records', title: 'Settings and Data', subtitle: 'Display preferences, and the progress stored on this device.' }),
    h(
      'section',
      { class: 'panel' },
      h('h2', {}, 'Display'),
      sel('theme', [['system', 'Follow the system'], ['light', 'Light'], ['dark', 'Dark']], 'Theme'),
      sel('motion', [['system', 'Follow the system'], ['reduce', 'Reduce motion'], ['full', 'Full animation']], 'Animation'),
      sel('speed', [[0.5, '0.5×'], [1, '1×'], [2, '2×'], [4, '4×']], 'Default playback speed'),
      h('label', { class: 'setting-row' }, h('span', { class: 'lbl' }, 'Show code in', h('small', {}, 'Every code panel, simulation and walkthrough follows this; switch any time with the language tabs above the code.')), h('select', { 'aria-label': 'code language', onchange: (e) => setCodeLang(e.target.value) }, CODE_LANGS.map((l) => h('option', { value: l.id, selected: l.id === codeLang() }, l.id === 'c' ? 'C (where available)' : l.label)))),
      h('label', { class: 'setting-row' }, h('span', { class: 'lbl' }, 'Ask for predictions in lessons', h('small', {}, 'Simulations pause before key steps so you can guess first.')), h('input', { type: 'checkbox', checked: !!st.predictMode, onchange: (e) => set('predictMode', e.target.checked) })),
      h('div', { class: 'setting-row' }, h('span', { class: 'lbl' }, 'Practice timer', h('small', {}, 'Optional; it never stops you.')), h('span', { class: 'row' }, h('input', { type: 'checkbox', 'aria-label': 'practice timer', checked: !!st.timer, onchange: (e) => set('timer', e.target.checked) }), h('input', { type: 'number', min: 3, max: 30, value: st.timerMinutes, style: { width: '70px' }, 'aria-label': 'timer minutes', onchange: (e) => set('timerMinutes', Math.max(3, Math.min(30, Number(e.target.value) || 8))) }), 'minutes')),
    ),
    h(
      'section',
      { class: 'panel' },
      h('h2', {}, 'Your progress data'),
      h('p', { class: 'small muted' }, 'Progress is stored only on this computer (browser storage; in the desktop app, its own profile folder). No account, no server, no internet needed.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => download(`ds-study-lab-progress-${new Date().toISOString().slice(0, 10)}.json`, store.exportJSON()) }, 'Export progress (.json)'), h('button', { class: 'btn', onclick: () => file.click() }, 'Import progress…'), file),
      h('hr'),
      h('h3', {}, 'Reset all progress'),
      h('p', { class: 'small' }, 'Deletes every attempt, mistake, lesson checkmark and the current practice session. Display settings are kept. This cannot be undone — export first if unsure.'),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog({ title: 'Reset all progress?', message: 'Every attempt, error record, completed step and the current practice session will be deleted. This cannot be undone.', confirm: 'Reset all progress', danger: true })) { store.reset(); toast('All progress was reset.', 2600, 'ok'); ctx.go('#/'); } } }, 'Reset all progress'),
    ),
    upd,
    h(
      'section',
      { class: 'panel' },
      h('h2', {}, 'About'),
      h('p', { class: 'prose', style: { fontSize: '15px' } }, 'DS Study Lab covers arrays, linked lists, stacks, queues, trees and graphs, from pointer-level mechanics to traversal algorithms. Topics beyond the core material are labeled “Extension”, and callouts point out common errors and places where references use different conventions or names. All grading is deterministic: answers are computed by the same simulator you watch. Free-text reflections are never graded; Lab programs are checked by running them on test cases.'),
    ),
  );
}
