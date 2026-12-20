'use strict';
/* My Meditation Practice — practice, sleep and Gita reflection. All data stays on this device (localStorage). */

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayAt = off => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d; };
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const toMin = t => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
const dur = (b, w) => (toMin(w) - toMin(b) + 1440) % 1440;
const fmtHM = m => `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
const fmtClock = t => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; };
const fmtLong = d => d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
const fmtShort = d => d.toLocaleDateString([], { month: 'short', day: 'numeric' });
const fmtDay = d => d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('Could not save — storage full?'); } };

// ---------- content ----------
const ITEMS = [
  { k: 'ee', name: 'Energization Exercises', sub: 'EEs', type: 'bool' },
  { k: 'pray', name: 'Prayer', sub: 'With deep concentration', type: 'bool' },
  { k: 'chant', name: 'Chanting', sub: 'With feeling · feel the meaning', type: 'bool' },
  // posture: a reminder tick at the start of the Preliminaries; not counted, so earlier complete days stay complete
  { k: 'posture', name: 'Posture', sub: 'Seated posture · not counted toward a complete day', type: 'bool', group: 'prelim', short: 'Posture', optional: true },
  { k: 'tr', name: 'Tense & Relax', sub: 'T&R', type: 'bool', group: 'prelim', short: 'T&R' },
  { k: 'b20', name: '20-20-20 Breathing', sub: 'Breath', type: 'bool', group: 'prelim', short: '20-20-20' },
  { k: 'hongsau', name: 'Hong-Sau', sub: 'Minutes', type: 'mins' },
  { k: 'aum', name: 'Aum Technique', sub: 'Minutes', type: 'mins' },
  { k: 'mm', name: 'Maha Mudra', sub: '+9 Kriyas', type: 'bool' },
  { k: 'kriya', name: 'Kriya', sub: 'Count', type: 'count' },
  { k: 'k2', name: 'Kriya 2', sub: 'When practiced · not needed for a complete day', type: 'bool', optional: true },
  { k: 'k34', name: 'Kriya 3 & 4', sub: 'When practiced · not needed for a complete day', type: 'bool', optional: true },
  { k: 'jm', name: 'Jyoti Mudra', sub: '+3 Kriyas', type: 'bool' },
  { k: 'affirm', name: 'Affirmation', sub: 'At least once today · add yours in Settings', type: 'bool', daily: true },
  { k: 'silence', name: 'Sitting in silence', sub: 'Minutes', type: 'mins' },
  { k: 'devotion', name: 'Devotion', sub: 'Practice of devotion', type: 'bool' },
  { k: 'healing', name: 'Healing Technique', sub: 'At least once today', type: 'bool', daily: true },
  { k: 'lessons', name: 'Lessons', sub: 'At least once today', type: 'bool', daily: true, reading: true },
  { k: 'sgita', name: 'Bhagavad Gita', sub: 'At least once today', type: 'bool', daily: true, reading: true, tname: 'Gita' },
  { k: 'sscoc', name: 'The Second Coming of Christ', sub: 'At least once today', type: 'bool', daily: true, reading: true, tname: 'SCOC' },
  // "Other" reads as whatever the person types in Settings, e.g. Autobiography of a Yogi
  { k: 'sother', get name() { return ((S && S.settings.otherTitle) || '').trim() || 'Other reading'; }, sub: 'At least once today', type: 'bool', daily: true, reading: true, get tname() { return this.name; } },
];
const NEW_ITEMS = ['healing', 'affirm'];   // added Dec 2026: start switched off
const NEW_ITEMS3 = ['sgita', 'sscoc', 'sother'];                // scriptural study, added Dec 2026: start switched off
// rows that combine several switches; an "any" group counts as done when any one of its switches is ticked
const GROUPS = { prelim: { title: 'Preliminaries', any: false } };
// reading & study: each has its own pick-up point, and a goal of every day (part of a complete day) or once a week (not)
const PU = { lessons: [['lesson', 'Lesson'], ['page', 'Page'], ['para', 'Para']], sgita: [['ch', 'Chapter'], ['verse', 'Verse'], ['page', 'Page']],
  sscoc: [['disc', 'Discourse'], ['page', 'Page'], ['para', 'Para']], sother: [['ch', 'Chapter'], ['page', 'Page'], ['para', 'Para']] };
const puField = k => k === 'lessons' ? 'pickup' : 'pickup_' + k;
const readGoal = k => ((S.settings.readGoal || {})[k]) || (k === 'lessons' ? 'daily' : 'weekly');
// goals: 'daily' (part of a complete day), 'few' (3 times a week) or 'weekly' (once a week); only daily counts toward a complete day
const isWeeklyRead = it => it.reading && readGoal(it.k) !== 'daily';
const PER_WEEK = { few: 3, weekly: 1 };
const GOAL_WORDS = { few: '3 times a week', weekly: 'once a week' };
// the things a day is measured by: each technique, with an "any" group counted once.
// kind: 'daily' (once a day: either session), 'twice' (needed in the morning AND in the evening; a missed morning
// can't be made up in the evening). Readings with a weekly goal aren't part of a complete day.
const unitLabel = it => (it.tname || it.name) + (RANGES[it.k] && RANGES[it.k].goal ? ` ${RANGES[it.k].goal}+ min` : '');
function units(list) {
  const out = [], seen = {};
  list.forEach(it => {
    if (isWeeklyRead(it) || it.optional) return;
    if (it.group && GROUPS[it.group].any) {
      if (seen[it.group]) return; seen[it.group] = true;
      const ms = list.filter(x => x.group === it.group);
      out.push({ label: GROUPS[it.group].title, kind: 'daily', done: get => ms.some(m => isDone(m, get(m))) });
    } else out.push({ k: it.k, label: unitLabel(it), kind: it.daily ? 'daily' : 'twice', done: get => isDone(it, get(it)) });
  });
  return out;
}

const QUALITIES = [
  { sa: 'Abhayam', en: 'Fearlessness', desc: 'Standing unshaken in the soul’s immortality, so that loss, criticism and the unknown cannot grip the heart.', rem: 'When fear rises, place a hand on your heart and silently affirm: “I am protected; I am Spirit.” Then take the next right step.' },
  { sa: 'Sattva-samshuddhi', en: 'Purity of Heart', desc: 'A heart cleared of hidden motives, so that thought and action rise from goodwill rather than self-interest.', rem: 'Before speaking or acting, ask once: “What is my real motive here?”' },
  { sa: 'Jnana-yoga-vyavasthiti', en: 'Steadfastness in Yoga', desc: 'Remaining anchored in meditation and inner wisdom through busy hours, not only in quiet ones.', rem: 'At each doorway you pass through, pause for one breath and feel the stillness of your last meditation.' },
  { sa: 'Danam', en: 'Generosity', desc: 'Giving freely of time, attention, kindness and means, without wanting credit.', rem: 'Look for one quiet gift each day: a sincere compliment, a helping hand, your full attention.' },
  { sa: 'Damah', en: 'Self-Control', desc: 'Mastery of the senses: impulses are noticed and chosen rather than obeyed.', rem: 'When a craving or impulse arises, wait three slow breaths before acting on it.' },
  { sa: 'Yajna', en: 'Offering', desc: 'Performing every action as an offering to God, releasing attachment to its fruits.', rem: 'Begin each task with a silent “This is for You,” and end it with “Thank You.”' },
  { sa: 'Svadhyaya', en: 'Self-Study', desc: 'Studying sacred teaching and applying it to your own life through honest introspection.', rem: 'Read one passage in the morning and carry a single phrase from it through the day.' },
  { sa: 'Tapas', en: 'Self-Discipline', desc: 'Willingly accepting effort and inconvenience for the sake of spiritual growth.', rem: 'Choose one small, freely chosen discipline today, and keep it cheerfully.' },
  { sa: 'Arjavam', en: 'Straightforwardness', desc: 'Honesty and simplicity in all dealings, without pretense or manipulation.', rem: 'Say what you mean, kindly, the first time. Notice any urge to shade the truth.' },
  { sa: 'Ahimsa', en: 'Non-Harming', desc: 'Causing no injury in thought, word or deed, to others or to yourself.', rem: 'Catch the harsh thought before it becomes a harsh word, and send a blessing instead.' },
  { sa: 'Satyam', en: 'Truthfulness', desc: 'Speaking and living what is true, in harmony with what is beneficial.', rem: 'Let each statement pass two gates: Is it true? Is it kind?' },
  { sa: 'Akrodha', en: 'Freedom from Anger', desc: 'Meeting provocation with calm, seeing anger as a disturbance of your own peace.', rem: 'When heat rises, relax the jaw and shoulders and exhale slowly before you respond.' },
  { sa: 'Tyaga', en: 'Renunciation', desc: 'Inner non-attachment: doing your best while letting go of how things turn out.', rem: 'When you finish something, consciously release the outcome: “Thy will be done.”' },
  { sa: 'Shanti', en: 'Peacefulness', desc: 'A tranquil mind that is not swept away by events, rooted in the calm of meditation.', rem: 'Several times today, stop and listen for the silence beneath the noise.' },
  { sa: 'Apaishunam', en: 'Not Fault-Finding', desc: 'Refraining from slander, gossip and dwelling on the faults of others.', rem: 'When you notice another’s fault, find one of their virtues before saying anything.' },
  { sa: 'Daya Bhuteshu', en: 'Compassion for All', desc: 'Kindness and mercy toward every being, seeing the same Spirit in all.', rem: 'Silently wish each person you meet: “May you be well and at peace.”' },
  { sa: 'Aloluptvam', en: 'Freedom from Greed', desc: 'Contentment with what you have; no grasping after possessions, food or praise.', rem: 'Before taking or buying more, ask: “Do I need this, or do I just want more?”' },
  { sa: 'Mardavam', en: 'Gentleness', desc: 'Softness of manner and speech: strength that has no need to be harsh.', rem: 'In moments of tension, lower your voice and slow your pace.' },
  { sa: 'Hri', en: 'Modesty', desc: 'A natural humility and conscience that shrinks from wrong action and from self-display.', rem: 'Let one good deed go unmentioned today.' },
  { sa: 'Achapalam', en: 'Steadiness', desc: 'Freedom from restlessness and fickleness; finishing what you begin.', rem: 'When you feel the pull to check, scroll or switch tasks, return to the one thing in front of you.' },
  { sa: 'Tejas', en: 'Spiritual Vigor', desc: 'Radiant energy and enthusiasm drawn from within, the inner fire of the soul.', rem: 'When energy flags, sit tall, breathe deeply a few times, and will fresh energy into the body.' },
  { sa: 'Kshama', en: 'Forgiveness', desc: 'Letting go of grievances and offering others the patience you hope to receive.', rem: 'Name one person to forgive today, and silently send them goodwill.' },
  { sa: 'Dhriti', en: 'Fortitude', desc: 'Patient endurance; steady resolve that holds through difficulty.', rem: 'When something is hard, affirm “This too I can bear,” and take one more step.' },
  { sa: 'Shaucham', en: 'Purity', desc: 'Cleanliness of body, surroundings and mind.', rem: 'Tidy one space today, and treat it as tidying the mind as well.' },
  { sa: 'Adroha', en: 'Freedom from Malice', desc: 'Bearing no ill will or hatred; wishing harm to no one.', rem: 'If resentment appears, pray for that person’s welfare by name.' },
  { sa: 'Na-atimanita', en: 'Freedom from Pride', desc: 'Absence of conceit; knowing every ability as God’s gift working through you.', rem: 'When praised, inwardly say “Thank You, Lord,” and pass the credit upward.' },
];
const OUT = [
  { label: 'No moment', title: 'No moment to practice', sub: 'The moment didn’t come today.', bg: '#2E4275', fg: '#FBF5E3', tc: '#C9D1E4' },
  { label: 'Reacted', title: 'Reacted', sub: 'The old tendency won this skirmish. Tomorrow the field is new.', bg: '#8391BD', fg: '#0E1A36', tc: '#B9C3E2' },
  { label: 'Stayed even', title: 'Stayed even', sub: 'You held your ground.', bg: '#CDA853', fg: '#1A1608', tc: '#E2BE62' },
  { label: 'Triumphed', title: 'Triumphed', sub: 'You overcame the tendency.', bg: '#F7DC8A', fg: '#1A1608', tc: '#F7DC8A' },
];
const CYCLE = 14;
// Maha Mudra counts as 9 kriyas and Jyoti Mudra as 3, added on top of the count you tap
const MM_KRIYAS = 9, JM_KRIYAS = 3;
const KRIYA_ROWS = [[14, 24, 36, 48, 60], [0, 72, 84, 96, 108]];   // 0 = an empty place, so 72 sits under 24
const kriyaTotal = s => (s ? (s.kriya || 0) + (s.mm ? MM_KRIYAS : 0) + (s.jm ? JM_KRIYAS : 0) : 0);
// an item counts as done when checked, or when its value reaches its goal (default: anything above 0)
const isDone = (it, v) => it.type === 'bool' ? !!v : v >= ((RANGES[it.k] && RANGES[it.k].goal) || 1);
// Each counted practice is set with quick-set buttons: [stored value, button label]
// Hong-Sau through the day: a once-a-day reminder at four times; noticed only, never counted toward a complete day
// the sun is drawn in gold and the horizon in the button's own colour; on a ticked (gold) button the sun turns dark to show
const SUN = (inner) => sun => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner(sun)}</svg>`;
const HORIZON = '<path d="M3 17H21"/>';
const HALF_SUN = SUN(c => `${HORIZON}<g stroke="${c}"><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 8.5V6.5M6.2 11.2 4.8 9.8M17.8 11.2l1.4-1.4"/></g>`);
// midnight: no sun, just the horizon under a few scattered stars (small four-pointed sparkles)
const STAR = (x, y, r) => `<path d="M${x} ${y - r}V${y + r}M${x - r} ${y}H${x + r}"/>`;
const HS4 = [['sr', 'Sunrise', 'sunrise', HALF_SUN],
  ['noon', 'Noon', 'noon', SUN(c => `<g stroke="${c}"><circle cx="12" cy="12" r="4"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6"/></g>`)],
  ['ss', 'Sunset', 'sunset', HALF_SUN],
  ['mid', 'Midnight', 'midnight', SUN(() => `${HORIZON}<g stroke-width="1.4">${STAR(5.5, 5.5, 2)}${STAR(12, 11, 1.6)}${STAR(18.5, 7, 2.1)}</g>`)]];
// one line of six: <10 is faded (below the minimum), 30 is the goal the Lessons give, so it stands out in gold
const BANDS = [[5, '<10'], [10, '10'], [15, '15'], [20, '20'], [25, '25'], [30, '30']];
const BAND_ROWS = [[5, 10, 15, 20, 25, 30]], BAND_GOAL = 30;
const RANGES = {
  kriya: { hint: 'Count', cols: 5, step: 12, presets: [14, 24, 36, 72, 108].map(n => [n, String(n)]) },
  hongsau: { goal: 10, band: true, hint: 'Minutes · goal 30', cols: 3, presets: BANDS },
  aum: { goal: 10, band: true, hint: 'Minutes · goal 30', cols: 3, presets: BANDS },
  silence: { open: true, hint: 'Minutes', cols: 5, presets: [[5, '<10'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], plus: 5 },   // one small line like Aum; +5 for longer sittings
};
const silLabel = v => !v ? '–' : v < 10 ? '<10' : String(v);   // silence has no top band
const silGoal = () => Number(S.settings.silenceGoal) || 0;      // optional, per sitting; 0 = none
const fmtSilence = (a, b) => {
  const t = a + b; if (!t) return '0 min';
  if (t < 10) return '<10 min';
  return `${t}${a >= 20 || b >= 20 ? '+' : ''} min`;
};
const fmtVal = (k, v) => {
  if (ITEM[k].type !== 'mins') return String(v);
  if (!v) return '0 min';
  if ((RANGES[k].band || RANGES[k].open) && v < 10) return '<10 min';
  return `${v} min`;
};

// ---------- state ----------
// Demo mode (open the link with ?demo): sample entries kept under separate keys, never touching a real record
const DEMO = new URLSearchParams(location.search).has('demo');
// the preview copy (quietpractice.github.io/preview/) keeps its own entries, apart from the real record
const PREVIEW = /\/preview\//.test(location.pathname);
const NS = (PREVIEW ? 'preview.' : '') + (DEMO ? 'demo.' : '');
const PKEY = NS + 'practiceLog.v1', SKEY = PKEY + '.settings', GKEY = NS + 'gitaQualities.v1';
const emptySession = () => ({ lessons: false, ee: false, chant: false, posture: false, tr: false, b20: false, mm: false, hongsau: 0, kriya: 0, k2: false, k34: false, jm: false, aum: 0, silence: 0, pray: false, devotion: false, savedAt: null });
const emptySleep = () => ({ bed: '22:00', wake: '06:00', wakeups: 0, awake: 0, back: null, rest: null, notes: '', savedAt: null });
const defaultSettings = () => ({ goal: 450, hidden: ['k2', 'k34', ...NEW_ITEMS, ...NEW_ITEMS3], affirmation: '', readGoal: {}, otherTitle: '', longOn: false, fastOn: false, fast3On: false, depthOn: true, presenceOn: true, sleepOn: true });   // (no migration flags here: see normalizeSettings)
// Kriya 3 and 4 used to be separate switches; fold any saved choice into the combined one
function normalizeSettings(st) {
  const h = Array.isArray(st.hidden) ? st.hidden : ['k2', 'k34'];
  if (h.includes('k3') || h.includes('k4')) {
    const keep = h.filter(x => x !== 'k3' && x !== 'k4');
    st.hidden = h.includes('k3') && h.includes('k4') ? [...keep, 'k34'] : keep;
  } else st.hidden = h;
  // settings saved before the four newer techniques existed: keep them switched off
  // The seven newer techniques start switched off, once per phone. ('newOff' must never come from defaultSettings,
  // which is merged in first: an earlier version did that, so the switch-off was skipped and they all showed.)
  if (!st.newOff) { st.hidden = [...st.hidden, ...[...NEW_ITEMS, ...NEW_ITEMS3].filter(k => !st.hidden.includes(k))]; st.newOff = true; }
  // Chanting (added later) shows unless switched off; the three study readings, once switched together, start off so each is chosen separately
  if (!st.newOff4) { st.hidden = [...st.hidden.filter(x => !NEW_ITEMS3.includes(x)), ...NEW_ITEMS3]; st.newOff4 = true; }
  // Prayer and Devotion are now shown unless switched off: turn them on once on phones where they started off
  if (!st.prayOn) { st.hidden = st.hidden.filter(x => x !== 'pray' && x !== 'devotion'); st.prayOn = true; }
  // the affirmation as last settled (the box saves every keystroke, so the earlier words are remembered here)
  // the day the bedtime moved to 'tonight' (see nightBed): earlier days keep last night's bedtime on the waking day
  if (!st.sleepV2From) st.sleepV2From = keyOf(dayAt(0));
  if (st.affirmCommitted === undefined) { st.affirmCommitted = (st.affirmation || '').trim(); st.affirmFrom = st.affirmFrom || null; }
  return st;
}
const shown = () => ITEMS.filter(it => !(S.settings.hidden || []).includes(it.k));
const freshGita = () => ({ anchor: keyOf(dayAt(0)), anchorIdx: 0, entries: {} });

// a fresh two weeks of sample practice, sleep and reflections, rebuilt every time the demo opens
function seedDemo() {
  const at = (off, h, m) => { const d = dayAt(off); d.setHours(h, m, 0, 0); return d.getTime(); };
  // fixed-seed random numbers: the sample varies from day to day like a real record, but is the same every time it opens
  let seed = 108;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const yes = p => rnd() < p;
  const hm = mins => `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  const practice = {};
  for (let off = -13; off <= 0; off++) {
    const i = off + 13, k = keyOf(dayAt(off));
    const am = { ee: yes(0.9), posture: yes(0.85), tr: yes(0.85), b20: yes(0.8), hongsau: pick([10, 15, 15, 20, 20, 25]), aum: pick([0, 5, 10, 10, 15, 20]),
      mm: yes(0.85), kriya: pick([14, 24, 24, 36, 36, 48, 60, 72]), jm: yes(0.8), silence: pick([5, 10, 10, 15, 20, 25, 30]),
      savedAt: at(off, 6, 20 + Math.floor(rnd() * 50)) };
    let pm = { ee: yes(0.7), posture: yes(0.6), tr: yes(0.6), b20: yes(0.6), hongsau: pick([5, 10, 10, 15, 20]), aum: pick([0, 0, 5, 10]),
      mm: yes(0.6), kriya: pick([14, 14, 14, 24, 24, 36]), jm: yes(0.6), silence: pick([0, 5, 5, 10, 15]),
      savedAt: at(off, 20, 40 + Math.floor(rnd() * 55)) };
    am.chant = am.ee; pm.chant = pm.ee; am.pray = am.ee; pm.pray = pm.ee; am.devotion = am.jm; pm.devotion = pm.jm;
    if (i === 2 || i === 5) pm = {};                                       // two missed evenings
    if (i === 3) { am.aum = 0; am.mm = false; am.jm = false; am.kriya = 14; am.silence = 5; }   // a short, rushed morning
    // sleep: most nights fall a little short of the 7h 30m goal, a few reach it, a couple are rough
    const bed = 21 * 60 + 30 + Math.floor(rnd() * 110), sleepFor = pick([330, 360, 375, 390, 400, 405, 415, 420, 430, 440, 460, 480]) + Math.floor(rnd() * 10);
    const awake = pick([0, 5, 10, 10, 15, 20, 30, 40]), net = sleepFor - awake;
    const sleep = { bed: hm(bed), wake: hm(bed + sleepFor), wakeups: pick([0, 1, 1, 2, 3]), awake,
      back: pick(['easy', 'easy', 'slow', 'no']), rest: net > 450 ? pick(['good', 'great']) : net > 400 ? pick(['ok', 'good']) : pick(['low', 'ok']),
      notes: '', savedAt: at(off, 6, 10 + Math.floor(rnd() * 20)) };
    practice[k] = { am, pm, sleep, lessons: yes(0.7) };
    // today: a full, typical morning already saved; the evening is left for the viewer to fill in
    if (off === 0) practice[k] = { am: { ee: true, chant: true, pray: true, devotion: true, posture: true, tr: true, b20: true, hongsau: 20, aum: 10, mm: true, kriya: 36, jm: true, silence: 15,
      savedAt: at(0, 6, 40) }, pm: {}, lessons: true,
      sleep: { ...sleep, bed: '22:25', wake: '05:40', wakeups: 1, awake: 10, back: 'easy', rest: 'ok' } };   // last night: a little short, like most
  }
  // a few weeks of steady reading in the Lessons, so the reading log has something to show
  [[-13, '11', '2', '1'], [-10, '11', '5', '3'], [-7, '11', '8', ''], [-4, '12', '1', '2'], [-1, '12', '3', '2']]
    .forEach(([o, lesson, page, para]) => { if (practice[keyOf(dayAt(o))]) practice[keyOf(dayAt(o))].pickup = { lesson, page, para }; });
  [[-10, 'Calmness first; the rest follows.'], [-4, 'Small, steady effort every day matters more than great effort now and then.']]
    .forEach(([o, note]) => { const x = practice[keyOf(dayAt(o))]; if (x && x.pickup) x.pickup.note = note; });
  const entries = {};
  [[0, 'Let go of needing credit at work.'], [3, ''], [1, ''], [2, 'Noticed the urge to correct someone, and waited.'], [0, ''], [3, ''], [2, ''],
   [1, 'Defended my idea too strongly in a meeting.'], [2, ''], [0, ''], [3, 'Thanked a colleague publicly for work I had led.'], [2, ''], [3, ''], [2, '']]
    .forEach(([r, note], j) => { entries[keyOf(dayAt(-19 + j))] = { q: 25, r, note }; });
  [[2, ''], [3, 'Spoke up calmly in a hard conversation.'], [1, 'Put off a phone call I was dreading.'], [3, 'Made the call. It went better than I feared.'], [2, '']]
    .forEach(([r, note], j) => { entries[keyOf(dayAt(-5 + j))] = { q: 0, r, note }; });
  practice[keyOf(dayAt(-dayAt(0).getDay()))].long = 6;               // this week's long meditation, on Sunday
  Object.keys(practice).forEach((kk, j) => { practice[kk].depth = [3, 4, 3, 2, 3, 4, 4, 3, 5, 3, 2, 4, 3, 4][j % 14]; practice[kk].presence = [2, 3, 2, 2, 3, 3, 4, 2, 3, 3, 2, 3, 4, 3][j % 14]; });
  delete practice[keyOf(dayAt(0))].depth; delete practice[keyOf(dayAt(0))].presence;   // today's is left to fill in
  for (let w = 1; w <= 11; w++) { const t = dayAt(0); t.setDate(t.getDate() - t.getDay() - 7 * w); const kk = keyOf(t);
    if (w % 4 !== 2) practice[kk] = { ...(practice[kk] || {}), long: [3, 4, 5, 6, 8, 4, 6, 3, 5, 6, 4][w - 1] };
    if (w % 3) { t.setDate(t.getDate() + 3); practice[keyOf(t)] = { ...(practice[keyOf(t)] || {}), fast: true }; } }
  for (let m = 1; m <= 4; m++) { const t = dayAt(0); t.setDate(10); t.setMonth(t.getMonth() - m); for (let i = 0; i < (m === 3 ? 2 : 3); i++) { const kk = keyOf(t); practice[kk] = { ...(practice[kk] || {}), fast3: true }; t.setDate(t.getDate() + 1); } }
  [-1, -4].forEach(o => { const kk = keyOf(dayAt(o)); if (practice[kk]) practice[kk].sother = true; });
  [[-11, '24'], [-6, '25'], [-1, '26']].forEach(([o, ch]) => { if (practice[keyOf(dayAt(o))]) practice[keyOf(dayAt(o))].pickup_sother = { ch, page: '', para: '' }; });
  { const x = practice[keyOf(dayAt(-6))]; if (x && x.pickup_sother) x.pickup_sother.note = 'Even a little sincere practice carries you far.'; }
  store(PKEY, practice);
  store(SKEY, { goal: 450, hidden: ['k2', 'k34', ...NEW_ITEMS, 'sgita', 'sscoc'], newOff: true, newOff4: true, prayOn: true, otherTitle: 'Autobiography of a Yogi', longOn: true, fastOn: true, fast3On: true });
  store(GKEY, { anchor: keyOf(dayAt(-5)), anchorIdx: 0, entries, starts: { 0: keyOf(dayAt(-5)) } });
}
if (DEMO) seedDemo();

const S = {
  tab: 'today', off: 0, session: new Date().getHours() < 14 ? 'am' : 'pm',
  data: load(PKEY, {}),
  settings: normalizeSettings({ ...defaultSettings(), ...load(SKEY, {}) }),
  gita: load(GKEY, null) || freshGita(),
  gSel: 0, picker: false, pickup: false, review: false, sheet: null,
};
if (!localStorage.getItem(GKEY)) store(GKEY, S.gita);

const C = { pale: '#C9D1E4', ink: '#FBF5E3', muted: '#A9B4CF', gold: '#E2BE62', moon: '#CFDAF5', off: '#2E4275', chip: '#233663' };

function day(k) {
  const d = S.data[k] || {};
  const lessons = typeof d.lessons === 'boolean' ? d.lessons : !!((d.am && d.am.lessons) || (d.pm && d.pm.lessons));
  const sess = x => { const o = { ...emptySession(), ...x }; if (x && typeof x.k34 !== 'boolean') o.k34 = !!(x.k3 || x.k4); return o; };
  const daily = Object.fromEntries(ITEMS.filter(it => it.daily && it.k !== 'lessons').map(it => [it.k, !!d[it.k]]));   // once-a-day switches
  return { ...daily, long: Number(d.long) || 0, fast: !!d.fast, fast3: !!d.fast3, depth: Number(d.depth) || 0, presence: Number(d.presence) || 0, am: sess(d.am), pm: sess(d.pm), sleep: { ...emptySleep(), ...d.sleep }, lessons, pickup: d.pickup || (d.lessonNo || d.lessonPages ? { lesson: d.lessonNo || '', page: d.lessonPages || '', para: '' } : null), hs4: { ...d.hs4 } };
}
function update(k, part, patch, rerender = true) {
  const cur = day(k);
  S.data = { ...S.data, [k]: { ...cur, [part]: { ...cur[part], ...patch } } };
  store(PKEY, S.data);
  if (rerender) render();
}
// sleep saves as you go: any change to a night's entry also marks it saved (it counts from the first change;
// just opening the page saves nothing)
function sleepSet(patch, rerender = true) { update(curKey(), 'sleep', { ...patch, savedAt: Date.now() }, rerender); }
function setDaily(k, field, value, rerender = true) {
  S.data = { ...S.data, [k]: { ...(S.data[k] || {}), ...day(k), [field]: value } };
  store(PKEY, S.data);
  if (rerender) render();
}
function setSettings(patch) { S.settings = { ...S.settings, ...patch }; store(SKEY, S.settings); render(); }

let toastT;
function toast(msg, ms = 1800) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- animation styles ----------
const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
(() => {
  const css = `
  .lb-petal{transform-box:view-box;transform-origin:100px 78px}
  .lb.wait .lb-petal{opacity:0;transform:scale(.12)}.lb.wait .lb-raywrap{opacity:0}.lb.play .lb-petal{animation:lbOpen 1.8s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
  @keyframes lbOpen{from{transform:scale(.12);opacity:0}to{transform:scale(1);opacity:1}}
  .lb-rays{transform-box:view-box;transform-origin:100px 54px;animation:lbSpin 70s linear infinite}
  .lb.play .lb-raywrap{animation:lbFade 2.4s ease-out both}
  @keyframes lbSpin{to{transform:rotate(360deg)}}
  @keyframes lbFade{from{opacity:0}to{opacity:1}}
  .lb-glow{transform-box:fill-box;transform-origin:center;animation:breathe 5s ease-in-out infinite}
  .halo-glow{transform-box:fill-box;transform-origin:center;animation:haloBreathe 5s ease-in-out infinite}
  .halo-ring{transform-box:fill-box;transform-origin:center;animation:haloTurn 48s linear infinite}
  @keyframes haloBreathe{0%,100%{opacity:.35;transform:scale(.92)}50%{opacity:1;transform:scale(1.2)}}
  @keyframes haloTurn{to{transform:rotate(360deg)}}
  @keyframes breathe{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.1)}}
  .lb-spark{transform-box:fill-box;transform-origin:center;opacity:0;animation:twinkle 2.8s ease-in-out infinite;animation-delay:var(--d)}
  @keyframes twinkle{0%,100%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(1.15)}}
  .celebrate{position:fixed;inset:0;z-index:30;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:radial-gradient(circle at 50% 55%,rgba(244,217,138,.28),rgba(14,26,54,0) 62%);animation:celFade 3.4s ease-out forwards}
  .celebrate svg{width:min(130vw,860px);height:auto;animation:celGrow 3.4s cubic-bezier(.2,.7,.2,1) forwards}
  .celebrate .msg{font-family:var(--caps);letter-spacing:.18em;text-transform:uppercase;font-size:13px;color:#F7DC8A;position:absolute;left:0;right:0;top:calc(50% + 64px);width:max-content;margin:0 auto;padding:9px 30px;border-radius:999px;background:rgba(14,26,54,.95);box-shadow:0 0 26px 18px rgba(14,26,54,.85);animation:celMsg 3.4s ease-out forwards}
  @keyframes celGrow{0%{transform:scale(.12);opacity:0}20%{opacity:1}100%{transform:scale(1.2);opacity:0}}
  @keyframes celFade{0%{opacity:0}12%{opacity:1}75%{opacity:1}100%{opacity:0}}
  @keyframes celMsg{0%,25%{opacity:0;transform:translateY(8px)}45%,80%{opacity:1;transform:none}100%{opacity:0}}
  .burst{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
  .burst i{position:absolute;width:6px;height:6px;margin:-3px;border-radius:50%;background:#F7DC8A;box-shadow:0 0 8px #F7DC8A;animation:spark 1s ease-out forwards}
  @keyframes spark{to{transform:translate(var(--x),var(--y)) scale(.2);opacity:0}}
  .shine{animation:shine 1.6s ease-out}
  @keyframes shine{0%{text-shadow:0 0 0 rgba(247,220,138,0);transform:scale(1)}30%{text-shadow:0 0 20px rgba(247,220,138,.95);transform:scale(1.08)}100%{text-shadow:0 0 0 rgba(247,220,138,0);transform:scale(1)}}
  @media (prefers-reduced-motion: reduce){.lb *,.halo-glow,.halo-ring,.shine,.celebrate,.celebrate *{animation:none!important}.lb-spark{opacity:.8}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();

// ---------- svg art ----------
const ART = {
  stars: `<svg aria-hidden="true" viewBox="0 0 360 90" preserveAspectRatio="none" style="position:absolute;top:-10px;left:-20px;width:calc(100% + 40px);height:90px;pointer-events:none"><g fill="#F4E3A1"><circle cx="30" cy="18" r="1" opacity=".55"/><circle cx="72" cy="52" r=".8" opacity=".4"/><circle cx="104" cy="12" r="1.2" opacity=".5"/><circle cx="262" cy="20" r="1" opacity=".5"/><circle cx="300" cy="58" r=".8" opacity=".35"/><circle cx="334" cy="26" r="1.2" opacity=".55"/><circle cx="226" cy="64" r=".7" opacity=".3"/></g></svg>`,
  gear: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>`,
  meditator: `<svg aria-hidden="true" width="78" height="78" viewBox="0 0 120 120" fill="none" stroke="#E2BE62" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" style="position:relative;opacity:.8"><circle cx="60" cy="28" r="20" stroke-opacity=".25"/><circle cx="60" cy="28" r="27" stroke-opacity=".12" stroke-dasharray="2 5"/><circle cx="60" cy="28" r="9"/><path d="M51 40 Q60 36 69 40"/><path d="M51 40 C46 44 45 52 46 62 C47 70 48 74 50 79"/><path d="M69 40 C74 44 75 52 74 62 C73 70 72 74 70 79"/><path d="M49 45 C42 51 38 58 38 66 C38 72 36 77 33 80"/><path d="M71 45 C78 51 82 58 82 66 C82 72 84 77 87 80"/><circle cx="32" cy="81.5" r="2.4"/><circle cx="88" cy="81.5" r="2.4"/><path d="M24 87 C34 79 50 79 60 83 C70 79 86 79 96 87 C90 95 72 97 60 93 C48 97 30 95 24 87 Z"/><path d="M14 103 H106" stroke-opacity=".35"/></svg>`,
  meditatorLit: `<svg aria-hidden="true" width="78" height="78" viewBox="0 0 120 120" fill="none" stroke="#F4D98A" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" style="position:relative;overflow:visible">
    <defs><radialGradient id="haloG"><stop offset="0" stop-color="#F7DC8A" stop-opacity=".55"/><stop offset=".55" stop-color="#E2BE62" stop-opacity=".18"/><stop offset="1" stop-color="#E2BE62" stop-opacity="0"/></radialGradient></defs>
    <circle class="halo-glow" cx="60" cy="28" r="36" fill="url(#haloG)" stroke="none"/>
    <circle cx="60" cy="28" r="20" stroke-opacity=".7"/><circle class="halo-ring" cx="60" cy="28" r="27" stroke-opacity=".55" stroke-dasharray="2 5"/>
    <circle cx="60" cy="28" r="9" fill="rgba(247,220,138,.15)"/><path d="M51 40 Q60 36 69 40"/><path d="M51 40 C46 44 45 52 46 62 C47 70 48 74 50 79"/><path d="M69 40 C74 44 75 52 74 62 C73 70 72 74 70 79"/><path d="M49 45 C42 51 38 58 38 66 C38 72 36 77 33 80"/><path d="M71 45 C78 51 82 58 82 66 C82 72 84 77 87 80"/><circle cx="32" cy="81.5" r="2.4"/><circle cx="88" cy="81.5" r="2.4"/><path d="M24 87 C34 79 50 79 60 83 C70 79 86 79 96 87 C90 95 72 97 60 93 C48 97 30 95 24 87 Z"/><path d="M14 103 H106" stroke-opacity=".5"/></svg>`,
  lotusBloom: (w, play) => {
    const rays = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r1 = 30, r2 = i % 2 ? 72 : 96; return `<path d="M${(100 + r1 * Math.cos(a)).toFixed(1)} ${(54 + r1 * Math.sin(a)).toFixed(1)} L${(100 + r2 * Math.cos(a)).toFixed(1)} ${(54 + r2 * Math.sin(a)).toFixed(1)}"/>`; }).join('');
    const petal = (d, delay, fill) => `<path class="lb-petal" style="--d:${delay}s" d="${d}" fill="${fill}"/>`;
    const sparks = [[52, 30, 0], [150, 24, .7], [30, 58, 1.3], [172, 56, .4], [100, 2, 1.9], [76, 14, 1.1], [128, 10, 2.3]].map(([x, y, d]) => `<path class="lb-spark" style="--d:${d}s" transform="translate(${x} ${y})" d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z" fill="#F7DC8A" stroke="none"/>`).join('');
    return `<svg aria-hidden="true" class="lb${play ? ' wait' : ''}" width="${w}" height="${Math.round(w * .62)}" viewBox="0 -10 200 124" fill="none" stroke="#F4D98A" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" style="overflow:visible">
      <defs><radialGradient id="lbG"><stop offset="0" stop-color="#F7DC8A" stop-opacity=".5"/><stop offset="1" stop-color="#F7DC8A" stop-opacity="0"/></radialGradient></defs>
      <g class="lb-raywrap"><g class="lb-rays" stroke-opacity=".28" stroke-width="1">${rays}</g></g>
      <circle class="lb-glow" cx="100" cy="54" r="54" fill="url(#lbG)" stroke="none"/>
      ${petal('M100 76 C64 80 26 68 12 46 C44 46 78 58 100 76 Z', .5, 'rgba(226,190,98,.10)')}
      ${petal('M100 76 C136 80 174 68 188 46 C156 46 122 58 100 76 Z', .5, 'rgba(226,190,98,.10)')}
      ${petal('M100 79 C76 84 50 82 30 72 C54 68 80 70 100 79 Z', .35, 'rgba(226,190,98,.12)')}
      ${petal('M100 79 C124 84 150 82 170 72 C146 68 120 70 100 79 Z', .35, 'rgba(226,190,98,.12)')}
      ${petal('M100 76 C72 76 48 62 36 42 C60 44 84 56 100 76 Z', .25, 'rgba(226,190,98,.16)')}
      ${petal('M100 76 C128 76 152 62 164 42 C140 44 116 56 100 76 Z', .25, 'rgba(226,190,98,.16)')}
      ${petal('M100 74 C80 66 68 46 70 24 C86 32 96 52 100 74 Z', .15, 'rgba(226,190,98,.2)')}
      ${petal('M100 74 C120 66 132 46 130 24 C114 32 104 52 100 74 Z', .15, 'rgba(226,190,98,.2)')}
      ${petal('M100 74 C90 58 84 38 88 16 C96 32 100 52 100 74 Z', .08, 'rgba(226,190,98,.24)')}
      ${petal('M100 74 C110 58 116 38 112 16 C104 32 100 52 100 74 Z', .08, 'rgba(226,190,98,.24)')}
      ${petal('M100 10 C86 30 86 60 100 74 C114 60 114 30 100 10 Z', 0, 'rgba(247,220,138,.3)')}
      <path d="M40 88 H160" stroke-opacity=".4"/><path d="M64 93 H136" stroke-opacity=".22"/>
      ${sparks}</svg>`;
  },
  celebration: () => {
    const rays = Array.from({ length: 36 }, (_, i) => { const a = i * Math.PI / 18, r2 = i % 2 ? 150 : 195; return `<path d="M${(46 * Math.cos(a)).toFixed(1)} ${(46 * Math.sin(a)).toFixed(1)} L${(r2 * Math.cos(a)).toFixed(1)} ${(r2 * Math.sin(a)).toFixed(1)}"/>`; }).join('');
    return `<svg viewBox="-200 -200 400 400" fill="none" stroke="#F7DC8A" stroke-linecap="round" stroke-linejoin="round"><g stroke-opacity=".5" stroke-width="1.4">${rays}</g>
      <g transform="translate(-100 -60)" stroke-width="1.6">
        <path d="M100 76 C64 80 26 68 12 46 C44 46 78 58 100 76 Z M100 76 C136 80 174 68 188 46 C156 46 122 58 100 76 Z" fill="rgba(247,220,138,.12)"/>
        <path d="M100 76 C72 76 48 62 36 42 C60 44 84 56 100 76 Z M100 76 C128 76 152 62 164 42 C140 44 116 56 100 76 Z" fill="rgba(247,220,138,.16)"/>
        <path d="M100 74 C80 66 68 46 70 24 C86 32 96 52 100 74 Z M100 74 C120 66 132 46 130 24 C114 32 104 52 100 74 Z" fill="rgba(247,220,138,.2)"/>
        <path d="M100 10 C86 30 86 60 100 74 C114 60 114 30 100 10 Z" fill="rgba(247,220,138,.32)"/>
      </g></svg>`;
  },
  lotus: (w, op) => `<svg aria-hidden="true" width="${w}" height="${Math.round(w * .45)}" viewBox="0 0 200 90" fill="none" stroke="#E2BE62" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" style="opacity:${op}"><path d="M100 10 C86 30 86 58 100 72 C114 58 114 30 100 10 Z" fill="rgba(226,190,98,.08)"/><path d="M100 72 C80 64 68 44 70 22 C86 30 96 50 100 72 Z"/><path d="M100 72 C120 64 132 44 130 22 C114 30 104 50 100 72 Z"/><path d="M100 74 C72 74 48 60 36 40 C60 42 84 54 100 74 Z" stroke-opacity=".8"/><path d="M100 74 C128 74 152 60 164 40 C140 42 116 54 100 74 Z" stroke-opacity=".8"/><path d="M100 77 C76 82 50 80 30 70 C54 66 80 68 100 77 Z" stroke-opacity=".6"/><path d="M100 77 C124 82 150 80 170 70 C146 66 120 68 100 77 Z" stroke-opacity=".6"/><path d="M44 84 H156" stroke-opacity=".35"/><path d="M68 88 H132" stroke-opacity=".2"/><circle cx="100" cy="4" r="1.2" fill="#F4E3A1" stroke="none"/></svg>`,
  moon: `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24"><path d="M14 3 A9 9 0 1 0 21 15 A7 7 0 1 1 14 3 Z" fill="#E2BE62" opacity=".75"/></svg>`,
  diya: `<svg aria-hidden="true" width="44" height="44" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="14" r="11" fill="rgba(247,220,138,.12)"/><path d="M20 5 C24 11 25 15 20 20 C15 15 16 11 20 5 Z" fill="#F4D98A"/><path d="M20 12 C21.5 14.5 21.5 16.5 20 18.5 C18.5 16.5 18.5 14.5 20 12 Z" fill="#FBF5E3" opacity=".8"/><path d="M8 24 C10 32 30 32 32 24 Z" stroke="#E2BE62" stroke-width="1.3" stroke-linejoin="round"/><path d="M20 20 V24" stroke="#E2BE62" stroke-width="1.2"/></svg>`,
  battlefield: (() => {
    const L = [[8, 74], [18, 66], [28, 78], [38, 60], [48, 70], [58, 76], [68, 64], [78, 72], [88, 58], [98, 68], [108, 74], [118, 80]];
    const R = L.map(([x, y]) => [360 - x, y]);
    const spears = [...L, ...R].map(([x, y]) => `<path d="M${x} 104 V${y}"/>`).join('');
    const tips = [...L, ...R].filter(([x]) => ![38, 88, 272, 322].includes(x)).map(([x, y]) => `<path d="M${x} ${y - 4} l2 4 h-4 z"/>`).join('');
    const shields = [6, 26, 46, 66, 86, 106, 242, 262, 282, 302, 322, 342].map(x => `<path d="M${x} 104 a6 6 0 0 1 12 0"/>`).join('');
    const rays = [20, 40, 60, 80, 100, 120, 140, 160].map(a => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return `<path d="M${(180 + 58 * c).toFixed(1)} ${(104 - 58 * s).toFixed(1)} L${(180 + 70 * c).toFixed(1)} ${(104 - 70 * s).toFixed(1)}"/>`; }).join('');
    return `<svg aria-hidden="true" viewBox="0 0 360 124" style="width:100%;height:auto;display:block;margin:-4px 0 -6px" fill="none" stroke="#E2BE62" stroke-linecap="round" stroke-linejoin="round">
      <g fill="#F4E3A1" stroke="none"><circle cx="22" cy="14" r="1" opacity=".5"/><circle cx="64" cy="34" r=".8" opacity=".4"/><circle cx="118" cy="10" r="1.1" opacity=".5"/><circle cx="246" cy="12" r="1" opacity=".5"/><circle cx="300" cy="32" r=".8" opacity=".4"/><circle cx="342" cy="16" r="1.1" opacity=".5"/></g>
      <path d="M128 104 A52 52 0 0 1 232 104" fill="rgba(226,190,98,.07)" stroke-opacity=".45"/>
      <g stroke-opacity=".3">${rays}</g>
      <path d="M0 104 H360" stroke-opacity=".4"/><path d="M24 112 H336" stroke-opacity=".18"/><path d="M70 119 H290" stroke-opacity=".1"/>
      <g stroke-opacity=".5">${spears}${shields}</g>
      <g fill="#E2BE62" stroke="none" opacity=".55">${tips}</g>
      <path d="M38 60 L52 64 L38 68 Z" fill="rgba(226,190,98,.35)" stroke-opacity=".6"/><path d="M88 58 L102 62 L88 66 Z" fill="rgba(226,190,98,.35)" stroke-opacity=".6"/>
      <path d="M322 60 L308 64 L322 68 Z" fill="rgba(226,190,98,.35)" stroke-opacity=".6"/><path d="M272 58 L258 62 L272 66 Z" fill="rgba(226,190,98,.35)" stroke-opacity=".6"/>
      <g stroke-width=".9" stroke-opacity=".62">
        <path d="M118 87 L166.4 89" stroke-width="1.05"/>
        ${[[122, .28], [116, .36], [110, .45], [104, .56]].map(([x, o]) => `<g transform="translate(${x} 104) scale(1.05)" stroke-opacity="${o}" stroke-width=".9"><path d="M8 -17 C6 -20 5 -24 5 -27 L-2 -25.5 C-4 -26 -4.5 -28 -3 -29 L3 -35 L4 -38.5 L5.6 -35 C9 -31 11 -26 14 -23 C20 -22 26 -22 31 -22.5 C34 -22 35.5 -19 34.5 -16 L33 -13 L33.5 -7 L32.5 0 L30.5 0 L31 -7 L30 -13 C25 -14 18 -14 13 -14 L12.5 -7 L12.8 0 L10.8 0 L10.6 -7 L10 -14 C9 -15 8.5 -16 8 -17 Z" fill="#0E1A36"/><path d="M29 -13.4 L27.2 -7 L28.2 0 M34.5 -19 C39 -17 39.4 -10 37.2 -5.6 M6.2 -33.6 C9 -30 11 -27 13.4 -24.2"/></g>`).join('')}
        <g transform="translate(98 104) scale(1.05)" stroke-width=".9"><path d="M8 -17 C6 -20 5 -24 5 -27 L-2 -25.5 C-4 -26 -4.5 -28 -3 -29 L3 -35 L4 -38.5 L5.6 -35 C9 -31 11 -26 14 -23 C20 -22 26 -22 31 -22.5 C34 -22 35.5 -19 34.5 -16 L33 -13 L33.5 -7 L32.5 0 L30.5 0 L31 -7 L30 -13 C25 -14 18 -14 13 -14 L12.5 -7 L12.8 0 L10.8 0 L10.6 -7 L10 -14 C9 -15 8.5 -16 8 -17 Z" fill="#0E1A36"/><path d="M29 -13.4 L27.2 -7 L28.2 0 M34.5 -19 C39 -17 39.4 -10 37.2 -5.6 M6.2 -33.6 C9 -30 11 -27 13.4 -24.2"/><circle cx="0.6" cy="-30.6" r=".7" fill="rgba(226,190,98,.42)" stroke="none"/></g>
        ${[[98, .5], [104, .32], [110, .27], [116, .22], [122, .18]].map(([x, o]) => `<path d="M165.5 68.6 Q${((165.5 + x + 4) / 2).toFixed(1)} 79 ${x + 4} 73" stroke-opacity="${o}" stroke-width=".7"/>`).join('')}
        <path d="M166 90 H200 L196 80 H170 Z" fill="#0E1A36"/>
        <circle cx="182" cy="96" r="8" fill="#0E1A36"/>
        <path d="M182 88 V104 M174 96 H190 M176.3 90.3 L187.7 101.7 M187.7 90.3 L176.3 101.7" stroke-opacity=".6" stroke-width="1"/>
        <path d="M172 72.5 H177 V80 H170 V73.5" fill="#0E1A36" stroke-width=".85"/><g transform="translate(-3 -11.4)"><circle cx="175" cy="71.4" r="5.8" stroke-opacity=".55" stroke-width=".7"/><circle cx="175" cy="71.4" r="3.9" fill="#5C5A4E" stroke-width="1"/></g><path d="M162.6 80 H170" stroke-width=".95"/><path d="M172 63.9 V72.5 M172 72.5 L166.4 75.2 L165.4 79.6 M172 66.2 L165.5 68.6" stroke-width="1.05"/><path transform="rotate(18 172 60)" d="M171 55.9 L172 53.1 L173 55.9 Z" fill="rgba(226,190,98,.42)" stroke-width=".7"/><path d="M167.7 59.2 A4.4 4.4 0 0 1 176.3 61.1 L176.1 62.9 Q175.1 60.8 174.2 59.4 Z" fill="rgba(226,190,98,.42)" stroke-width=".8"/>
        <g transform="translate(188 54.6) scale(1.15) translate(-187 -63)"><circle cx="187" cy="63" r="3.4" fill="#4A4D52"/><path transform="rotate(18 187 63)" d="M186.3 59.5 L187 57.8 L187.7 59.5 Z" fill="rgba(226,190,98,.42)" stroke-width=".7"/><path d="M183.1 62.4 A3.9 3.9 0 0 1 190.8 64.1 L190.6 65.8 Q189.8 63.8 189 62.5 Z" fill="rgba(226,190,98,.42)" stroke-width=".9"/></g><path d="M188 58.5 V80 M188 62 L191 63.7 L196.6 61.4 M188 61.8 L184.4 64.2 L181.8 62.4"/><path d="M181.5 80 V71.2 Q181.5 69.6 183.1 69.6 H196 V80" fill="#0E1A36"/><g transform="translate(1.4 -6)"><path d="M182.7 67.3 C182.6 65.9 181.2 65.6 179.8 65.9 C178.6 66.1 177.5 66.1 176.5 65.1 C176.7 66.7 177.6 67.8 178.8 68.5 C180.3 69.3 182.8 69 182.7 67.3 Z" fill="rgba(226,190,98,.42)" stroke-width=".8"/><path d="M181.7 66.5 Q181.1 67.3 181.7 68.2" stroke="#0E1A36" stroke-width=".45" stroke-opacity=".7"/></g>
        <path d="M193 46 Q200.5 63 193 80"/><path d="M193 46 V80" stroke-opacity=".5" stroke-width=".8"/>
        <path d="M198 85 V36"/><path d="M198 36 L214 41 L198 46 Z" fill="rgba(226,190,98,.45)"/>
      </g></svg>`;
  })(),
};
const ornament = `<div class="ornament" aria-hidden="true"><span></span><span></span><span></span></div>`;
const stepper = (dec, inc, val, label, color, arg = '') => `<div class="stepper"><button class="rbtn" data-a="${dec}" data-v="${arg}" aria-label="Less ${esc(label)}">−</button><div class="val" style="color:${color || C.ink}">${val}</div><button class="rbtn" data-a="${inc}" data-v="${arg}" aria-label="More ${esc(label)}">+</button></div>`;
const dayNav = () => `<button class="ghost" data-a="prevDay" aria-label="Previous day" style="width:32px;height:32px;color:var(--muted);font-size:17px" ${S.off <= -59 ? 'disabled' : ''}>‹</button>
  <span>${esc(fmtLong(dayAt(S.off)))} · ${S.off === 0 ? 'Today' : S.off === -1 ? 'Yesterday' : `${-S.off} days ago`}</span>
  <button class="ghost" data-a="nextDay" aria-label="Next day" style="width:32px;height:32px;color:var(--muted);font-size:17px;opacity:${S.off >= 0 ? .3 : 1}" ${S.off >= 0 ? 'disabled' : ''}>›</button>`;

// a slim bar pinned to the top of the Practice page once the Morning / Evening switch scrolls away:
// which day and which session you are filling in. Gold-tinted when it is not today. Tap to go back to the top.
function dayBarHTML(sessionName) {
  const away = S.off !== 0, when = S.off === 0 ? 'Today' : S.off === -1 ? 'Yesterday' : `${-S.off} days ago`;
  const tint = away ? '#F4D98A' : C.muted;
  return `<div id="dayBar" aria-hidden="true" style="position:fixed;top:0;left:0;right:0;z-index:20;padding:env(safe-area-inset-top) 0 0;background:${away ? 'rgba(74,62,30,.96)' : 'rgba(14,26,54,.94)'};border-bottom:1px solid ${away ? 'rgba(226,190,98,.55)' : 'var(--line)'};box-shadow:0 4px 14px rgba(0,0,0,.3);transform:translateY(-110%);transition:transform .2s ease;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)">
    <div style="max-width:520px;margin:0 auto;display:flex;align-items:center;padding:0 6px 0 46px">
      <button class="ghost" data-a="toTop" tabindex="-1" aria-label="${sessionName}, ${esc(fmtLong(dayAt(S.off)))}, ${when}. Back to top" style="flex:1;padding:8px 0 9px;display:flex;justify-content:center;align-items:center;gap:8px;font-size:13px;font-weight:600;letter-spacing:.02em;color:${tint}">
        <span>${sessionName}</span><span aria-hidden="true" style="opacity:.6">·</span><span>${esc(fmtDay(dayAt(S.off)))}</span><span aria-hidden="true" style="opacity:.6">·</span><span style="font-weight:${away ? 700 : 500}">${when}</span></button>
      <button class="ghost" data-a="goTechniques" tabindex="-1" aria-label="Settings: your practices" style="width:40px;height:36px;display:flex;align-items:center;justify-content:center;color:${tint}">${ART.gear}</button>
    </div></div>`;
}
function updateDayBar() {
  const bar = $('#dayBar'), card = $('#sessionCard'); if (!bar || !card) return;
  const show = card.getBoundingClientRect().bottom < $('#scroll').getBoundingClientRect().top + 4;
  bar.style.transform = show ? 'translateY(0)' : 'translateY(-110%)'; bar.setAttribute('aria-hidden', show ? 'false' : 'true'); bar.querySelectorAll('button').forEach(b => { b.tabIndex = show ? 0 : -1; });
}
// Settings: a slim bar pinned to the top once the title scrolls away. "‹ Practice" on the left, then the sections
// by short name; the one you are in is underlined in gold. Tap a name to jump there, the bar itself to go to the top.
const SET_SECS = [['techniques', 'Practices'], ['sec-reflection', 'Reflection'], ['sec-reading', 'Reading'], ['sec-weekly', 'Weekly'], ['sec-sleep', 'Sleep'], ['sec-data', 'Data'], ['sec-about', 'About']];
function setBarHTML() {
  return `<div id="setBar" data-a="toTop" aria-hidden="true" style="position:fixed;top:0;left:0;right:0;z-index:20;padding:env(safe-area-inset-top) 0 0;background:rgba(14,26,54,.95);border-bottom:1px solid var(--line);box-shadow:0 4px 14px rgba(0,0,0,.3);transform:translateY(-110%);transition:transform .2s ease;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)">
    <div style="max-width:520px;margin:0 auto;display:flex;align-items:center">
      <button class="ghost" data-a="tab" data-v="today" tabindex="-1" style="flex:none;padding:10px 10px 10px 14px;font-size:13px;font-weight:600;color:var(--gold)"><span aria-hidden="true">‹ </span>Practice</button>
      <div id="setChips" style="flex:1;display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 10px,#000 calc(100% - 22px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 10px,#000 calc(100% - 22px),transparent 100%);padding:0 18px 0 6px">
        ${SET_SECS.map(([id, l]) => `<button class="ghost" data-a="jumpSec" data-v="${id}" tabindex="-1" style="flex:none;padding:10px 8px 8px;font-size:13px;font-weight:500;color:var(--muted);border-bottom:2px solid transparent">${l}</button>`).join('')}
      </div></div></div>`;
}
function updateSetBar() {
  const bar = $('#setBar'), head = $('#setHead'); if (!bar || !head) return;
  const top = $('#scroll').getBoundingClientRect().top, show = head.getBoundingClientRect().bottom < top + 4;
  bar.style.transform = show ? 'translateY(0)' : 'translateY(-110%)'; bar.setAttribute('aria-hidden', show ? 'false' : 'true');
  bar.querySelectorAll('button').forEach(b => { b.tabIndex = show ? 0 : -1; });
  const line = bar.getBoundingClientRect().bottom + 48; let cur = SET_SECS[0][0];
  SET_SECS.forEach(([id]) => { const h = document.getElementById(id); if (h && h.getBoundingClientRect().top <= line) cur = id; });
  const sc = $('#scroll'); if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) cur = SET_SECS[SET_SECS.length - 1][0];
  bar.querySelectorAll('[data-a="jumpSec"]').forEach(b => { const on = b.dataset.v === cur; b.style.color = on ? 'var(--gold)' : 'var(--muted)'; b.style.borderBottomColor = on ? 'var(--gold)' : 'transparent';
    if (on) { b.setAttribute('aria-current', 'true'); const row = $('#setChips'), l = b.offsetLeft, r = l + b.offsetWidth; if (l < row.scrollLeft + 10 || r > row.scrollLeft + row.clientWidth - 24) row.scrollLeft = l - 40; } else b.removeAttribute('aria-current'); });
}
// Virtues: a slim bar pinned to the top once the virtue's name scrolls away: the virtue and the day you are
// reflecting on, gold-tinted when it is not today. Tap it to go to the top.
function virtueBarHTML(q, sel) {
  const away = sel !== 0, when = sel === 0 ? 'Today' : sel === -1 ? 'Yesterday' : `${-sel} days ago`;
  return `<button id="vBar" class="ghost" data-a="toTop" tabindex="-1" aria-hidden="true" aria-label="${esc(q.en)}, ${esc(fmtLong(dayAt(sel)))}, ${when}. Back to top" style="position:fixed;top:0;left:0;right:0;z-index:20;padding:calc(env(safe-area-inset-top) + 8px) 16px 9px;display:flex;justify-content:center;align-items:center;gap:8px;font-size:13px;font-weight:600;letter-spacing:.02em;background:${away ? 'rgba(74,62,30,.96)' : 'rgba(14,26,54,.94)'};color:${away ? '#F4D98A' : C.muted};border-bottom:1px solid ${away ? 'rgba(226,190,98,.55)' : 'var(--line)'};box-shadow:0 4px 14px rgba(0,0,0,.3);transform:translateY(-110%);transition:transform .2s ease;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)">
    <span style="color:${away ? '#F4D98A' : 'var(--gold)'}">${esc(q.en)}</span><span aria-hidden="true" style="opacity:.6">·</span><span>${esc(fmtDay(dayAt(sel)))}</span><span aria-hidden="true" style="opacity:.6">·</span><span style="font-weight:${away ? 700 : 500}">${when}</span></button>`;
}
function updateVBar() {
  const bar = $('#vBar'), nm = $('#vName'); if (!bar || !nm) return;
  const show = nm.getBoundingClientRect().bottom < $('#scroll').getBoundingClientRect().top + 4;
  bar.style.transform = show ? 'translateY(0)' : 'translateY(-110%)'; bar.setAttribute('aria-hidden', show ? 'false' : 'true'); bar.tabIndex = show ? 0 : -1;
}
// evening only: one quiet line pointing to the Virtues page, for days in the current two weeks
function virtueNudgeHTML() {
  const m = gitaModel(); if (S.off < m.startOff) return '';
  const r = m.rOf(keyOf(dayAt(S.off)));
  return `<button class="ghost" data-a="openVirtue" data-v="${S.off}" style="align-self:center;margin:-8px 0 -4px;padding:6px 8px;font-size:13px;color:var(--muted)">Virtue: <span style="color:var(--gold);font-weight:600">${esc(m.q.en)}</span> · ${r === null ? 'reflect' : esc(OUT[r].label)} <span aria-hidden="true" style="color:var(--gold)">›</span></button>`;
}

// Trends: tap a bar to see its day. Invisible columns over the bars; the chosen one is lightly outlined and a line
// under the chart names the day and the value, with a link to open that day. Day letters sit under 14-day charts.
function tapCols(id, n, gap) {
  const on = S.barSel && S.barSel.id === id ? S.barSel.i : -1;
  return `<div style="position:absolute;inset:-4px -2px -2px;display:grid;grid-template-columns:repeat(${n},minmax(0,1fr));gap:${gap - 4}px;padding:0 2px">${Array.from({ length: n }, (_, i) =>
    `<button class="ghost" data-a="barTap" data-v="${id}:${i}" aria-label="Show this day" aria-pressed="${on === i}" style="border-radius:6px;${on === i ? 'background:rgba(244,227,161,.10);box-shadow:inset 0 0 0 1px rgba(244,227,161,.55)' : ''}"></button>`).join('')}</div>`;
}
function dayLetters() {
  return `<div aria-hidden="true" style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px;margin-top:-6px;text-align:center;font-size:10px;letter-spacing:.02em">${Array.from({ length: 14 }, (_, i) => { const d = dayAt(i - 13);
    return `<span style="color:${i === 13 ? 'var(--gold)' : 'var(--subtle)'};font-weight:${i === 13 ? 700 : 500}">${d.toLocaleDateString([], { weekday: 'narrow' })}</span>`; }).join('')}</div>`;
}
function barInfo(id, at) {
  if (!S.barSel || S.barSel.id !== id) return '';
  const x = at(S.barSel.i);
  return `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin-top:-4px;font-size:13px;color:var(--muted)"><span style="color:var(--pale);font-weight:600">${esc(x.when)}</span><span aria-hidden="true">·</span><span>${esc(x.txt)}</span>${x.off === undefined ? '' : `<button class="ghost" data-a="openDay" data-v="${x.off}${x.page ? '|' + x.page : ''}" style="margin-left:auto;font-size:13px;font-weight:500;color:var(--gold)">Open this day ›</button>`}</div>`;
}

// ---------- views ----------
// a complete day: both sessions saved, with every technique that's switched on done in each
function dayCheck(d) {
  const U = units(shown()), at = p => it => it.daily ? d[it.k] : d[p][it.k];
  const miss = { am: [], pm: [], day: [] };
  U.forEach(u => {
    if (u.kind === 'twice') { if (!u.done(at('am'))) miss.am.push(u.label); if (!u.done(at('pm'))) miss.pm.push(u.label); }
    else if (!u.done(at('am')) && !u.done(at('pm'))) miss.day.push(u.label);
  });
  return { miss, full: !!(U.length && d.am.savedAt && d.pm.savedAt && !miss.am.length && !miss.pm.length && !miss.day.length) };
}
function isFullDay(d) { return dayCheck(d).full; }
// the quiet line under the lotus: how the day stands once a session is saved
function dayHint(d, chk) {
  if (chk.full) return '';
  const am = d.am.savedAt, pm = d.pm.savedAt, L = a => a.join(', ');
  // today reads "this morning"; an earlier day reads "in the morning"
  const T = S.off === 0, mo = T ? 'this morning' : 'in the morning', ev = T ? 'this evening' : 'in the evening', dy = T ? 'today' : 'that day';
  if (am && !pm) return chk.miss.am.length ? `Missed ${mo}: ${L(chk.miss.am)}` : S.off === 0 ? 'Morning complete · evening to go' : 'Morning complete · evening not logged';
  if (!am && pm) return 'Morning not logged';
  if (!am) return '';
  const parts = [chk.miss.am.length && `${mo}: ${L(chk.miss.am)}`, chk.miss.pm.length && `${ev}: ${L(chk.miss.pm)}`, chk.miss.day.length && `${dy}: ${L(chk.miss.day)}`].filter(Boolean);
  return parts.length ? `Not yet a complete day. Missed ${parts.join('; ')}` : '';
}
// the lotus waits, closed, and blooms when it comes into view (after Save it is usually below the screen)
function armBloom() {
  const el = document.querySelector('.lb.wait'); if (!el) return;
  const go = () => { el.classList.remove('wait'); el.classList.add('play'); S.bloomPlayed = S.bloomKey; };
  if (REDUCED || !('IntersectionObserver' in window)) return go();
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); setTimeout(go, 120); } }, { threshold: 0.6 });
  io.observe(el);
}
function celebrate() {
  if (REDUCED) return;
  const el = document.createElement('div');
  el.className = 'celebrate'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = ART.celebration() + '<div class="msg">A complete day of practice</div>';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}
function triumphBurst() {
  const t = $('#outTitle'); if (t) { t.classList.remove('shine'); void t.offsetWidth; t.classList.add('shine'); }
  if (REDUCED) return;
  const btn = $('[data-a="gitaR"][data-v="3"]'); if (!btn) return;
  btn.style.position = 'relative'; btn.style.overflow = 'visible';
  const b = document.createElement('span'); b.className = 'burst'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, r = 34 + (i % 3) * 12; return `<i style="--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r).toFixed(0)}px"></i>`; }).join('');
  btn.appendChild(b); setTimeout(() => b.remove(), 1100);
}
// once a day: how deep meditation felt, and how often the presence was practiced through the day (one's own sense)
const DEPTH = ['Restless', 'Wandering', 'Calm', 'Deep', 'Very deep'], PRESENCE = ['Rarely', 'Sometimes', 'Often', 'Much of the day'];
function reflectHTML(k) {
  const st = S.settings, d = day(k); if (!st.depthOn && !st.presenceOn) return '';
  const chips = (f, labels) => `<div class="chips" style="grid-template-columns:repeat(${labels.length},minmax(0,1fr))">${labels.map((l, i) => `<button class="chip" data-a="setReflect" data-v="${f}:${i + 1}" aria-pressed="${d[f] === i + 1}" style="padding:9px 2px;font-size:12px;line-height:1.2">${l}</button>`).join('')}</div>`;
  const part = (title, sub, f, labels) => `<div style="display:flex;flex-direction:column;gap:8px;padding:14px 16px"><div style="display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500">${title}</span><span style="font-size:12px;color:var(--muted)">${sub}</span></div>${chips(f, labels)}</div>`;
  return `<div class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;align-self:flex-start">Today’s reflection</div><div class="card" style="overflow:hidden">
    ${st.depthOn ? part('Depth of meditation', 'Your own sense of today, not a score', 'depth', DEPTH) : ''}
    ${st.depthOn && st.presenceOn ? '<div style="border-top:1px solid var(--line)"></div>' : ''}
    ${st.presenceOn ? part('Practicing the presence', 'Remembering God through the day', 'presence', PRESENCE) : ''}</div>`;
}
// this week (Sunday to Saturday): long meditation in hours, and fasting; saved as soon as they're tapped
const LONG_HOURS = [3, 4, 5, 6, 8];
const weekKeys = k => { const base = parseKey(k), today = keyOf(dayAt(0)); return Array.from({ length: 7 }, (_, i) => { const x = new Date(base); x.setDate(base.getDate() - base.getDay() + i); return keyOf(x); }).filter(kk => kk <= today); };
const weekReads = rk => weekKeys(curKey()).filter(kk => day(kk)[rk]);
function readSub(rk) {
  if (!isWeeklyRead(ITEM[rk])) return 'Every day';
  const days = weekReads(rk), today = keyOf(dayAt(0)), per = PER_WEEK[readGoal(rk)];
  if (!days.length) return per > 1 ? `${per} times a week · not yet this week` : 'Weekly · not yet this week';
  const when = days.map(kk => kk === today ? 'today' : parseKey(kk).toLocaleDateString([], { weekday: 'short' })).join(', ');
  return per > 1 ? `This week: ${when} · ${Math.min(days.length, per)} of ${per}${days.length >= per ? ' ✓' : ''}` : `This week: ${when} ✓`;
}
function weekHTML(k) {
  const st = S.settings; if (!st.longOn && !st.fastOn && !st.fast3On) return '';
  const today = keyOf(dayAt(0)), d = day(k), keys = weekKeys(k);
  const wd = kk => kk === today ? 'today' : parseKey(kk).toLocaleDateString([], { weekday: 'long' });
  const When = kk => { const w = wd(kk); return w[0].toUpperCase() + w.slice(1); };
  const rows = [];
  if (st.longOn) {
    // one long meditation per day, as many days as you like: the line lists every one this week
    const v = d.long, done = keys.filter(kk => day(kk).long > 0), other = done.filter(kk => kk !== k);
    const short = kk => kk === today ? 'today' : parseKey(kk).toLocaleDateString([], { weekday: 'short' });
    const sub = done.length ? `This week: ${done.length} · ${done.map(kk => `${short(kk)} ${day(kk).long} h`).join(' · ')} ✓` : 'Not yet this week';
    // last week too (weeks run Sunday to Saturday, so early in a week "this week" looks nearly empty)
    const pw = parseKey(keys[0]); pw.setDate(pw.getDate() - 7);
    const prev = weekKeys(keyOf(pw)).filter(kk => day(kk).long > 0);
    const prevLine = prev.length ? `Last week: ${prev.length} · ${prev.map(kk => `${parseKey(kk).toLocaleDateString([], { weekday: 'short' })} ${day(kk).long} h`).join(' · ')}` : '';
    const btns = LONG_HOURS.map(n => `<button class="preset" data-a="setLong" data-v="${n}" aria-pressed="${v === n}" aria-label="Long meditation ${n} hours" style="width:40px;padding:7px 0;font-size:13px">${n}</button>`).join('')
      + `<button class="preset" data-a="longMore" aria-label="One hour more" style="width:40px;padding:7px 0;font-size:13px;opacity:${v ? 1 : .35}" ${v ? '' : 'disabled'}>+1</button>`;
    rows.push(`<div class="row" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px 16px 14px" role="group" aria-label="Long meditation, hours">
      <div style="display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500">Long meditation</span><span style="font-size:12px;color:${v || other.length ? C.gold : 'var(--muted)'}">${esc(sub)}</span>${prevLine ? `<span style="font-size:12px;color:var(--muted)">${esc(prevLine)}</span>` : ''}</div>
      <div style="display:flex;gap:4px;align-items:center">${btns}<span style="font-size:12px;color:var(--muted);margin-left:4px">hours</span></div>
      <button class="ghost" data-a="goLongTrend" style="align-self:flex-start;padding:2px 0 0;font-size:12px;font-weight:500;color:var(--gold)">See more weeks on Trends ›</button></div>`);
  }
  // fasting: one day a week, and/or three days once a month; each tap marks the day being viewed
  const fastRow = (field, act, title, sub, on) => `<div class="row"><button class="ghost" data-a="${act}" style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:10px 0;text-align:left"><span style="font-size:15px;font-weight:500">${title}</span><span style="font-size:12px;color:${sub[1] ? C.gold : 'var(--muted)'}">${esc(sub[0])}</span></button>
      <button data-a="${act}" aria-label="${esc(title)}, ${esc(wd(k))}" aria-pressed="${on}" style="width:30px;height:30px;border-radius:15px;flex:none;display:flex;align-items:center;justify-content:center;border:${on ? 'none' : '1.5px solid #5A6B98'};background:${on ? C.gold : 'transparent'};color:#1A1608;font-size:15px;font-weight:700;margin-right:6px;padding:0">${on ? '✓' : ''}</button></div>`;
  if (st.fastOn) {
    const other = keys.filter(kk => kk !== k && day(kk).fast);
    rows.push(fastRow('fast', 'toggleFast', 'Fasting <span style="font-weight:400;color:var(--muted);font-size:13px">· one day a week</span>',
      d.fast ? [`${When(k)} ✓`, 1] : other.length ? [`Done ${wd(other[0])} ✓`, 1] : ['Not yet this week', 0], d.fast));
  }
  if (st.fast3On) {
    const base = parseKey(k), today = keyOf(dayAt(0)), mk = [];
    for (let x = new Date(base.getFullYear(), base.getMonth(), 1, 12); x.getMonth() === base.getMonth(); x.setDate(x.getDate() + 1)) { const kk = keyOf(x); if (kk <= today && day(kk).fast3) mk.push(kk); }
    const n = mk.length, list = mk.map(kk => parseKey(kk).getDate()).join(', '), mon = base.toLocaleDateString([], { month: 'short' });
    rows.push(fastRow('fast3', 'toggleFast3', 'Fasting <span style="font-weight:400;color:var(--muted);font-size:13px">· 3 days, once a month</span>',
      n ? [`This month: ${mon} ${list} · ${Math.min(n, 3)} of 3${n >= 3 ? ' ✓' : ''}`, 1] : ['Not yet this month', 0], d.fast3));
  }
  return `<div class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;align-self:flex-start">${st.fast3On ? 'This week &amp; month' : 'This week'}</div><div class="card" style="overflow:hidden">${rows.join('')}</div>`;
}
// the day at a glance: both sessions' progress plus kriyas, silence and sleep
function reviewHTML(d, list, k) {
  const U = units(list), get = s => it => it.daily ? d[it.k] : s[it.k];
  const count = s => U.filter(u => u.kind === 'twice' ? u.done(get(s)) : u.done(get(d.am)) || u.done(get(d.pm))).length;
  // under each bar, what that session still lacks (once it's logged); once-a-day items missing from both go under the evening
  const chk = dayCheck(d), missLine = items => items.length ? `<div style="font-size:12px;line-height:1.4;color:#E9D9A8">Missed: ${esc(items.join(', '))}</div>` : '';
  const bar = (label, s, p) => { const n = count(s), miss = s.savedAt ? [...chk.miss[p], ...(p === 'pm' && d.am.savedAt ? chk.miss.day : [])] : [];
    return `<div style="display:flex;flex-direction:column;gap:6px">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted)"><span>${label} · ${s.savedAt ? 'logged' : 'not logged'}</span><span class="tnum">${n} of ${U.length}</span></div>
      <div style="height:4px;border-radius:2px;background:#233663;overflow:hidden"><div style="height:100%;width:${U.length ? n / U.length * 100 : 0}%;background:linear-gradient(90deg,#C9A24A,#F4D98A);border-radius:2px"></div></div>${missLine(miss)}</div>`; };
  const sl = d.sleep, net = netSleepK(k);
  const tile = (label, val, color, extra = '') => `<div ${extra} style="display:flex;flex-direction:column;gap:2px;align-items:center;text-align:center"><span class="kicker">${label}</span>
      <span class="serif tnum" style="font-size:24px;color:${color}">${val}</span></div>`;
  return `<section class="card" aria-label="Review of the day" style="width:100%;padding:16px 18px;display:flex;flex-direction:column;gap:14px">
    ${bar('Morning', d.am, 'am')}${bar('Evening', d.pm, 'pm')}
    <div style="display:grid;grid-template-columns:repeat(${sleepOn() ? 3 : 2},minmax(0,1fr));gap:8px;padding-top:4px;border-top:1px solid var(--line)">
      ${tile('Kriyas', kriyaTotal(d.am) + kriyaTotal(d.pm), C.gold)}
      <div style="display:flex;flex-direction:column;gap:2px;align-items:center;text-align:center"><span class="kicker">Silence</span>
        <span class="serif tnum" style="font-size:24px;color:${C.gold}">${silLabel(d.am.silence)} · ${silLabel(d.pm.silence)}</span>
        <span style="font-size:10px;color:var(--muted)">min · AM · PM</span></div>
      ${sleepOn() ? `<button class="ghost" data-a="tab" data-v="sleep" aria-label="Slept ${sl.savedAt ? fmtHM(net) : 'not logged'}, open Sleep">${tile('Slept', sl.savedAt ? `${Math.floor(net / 60)}:${pad(net % 60)}` : '–', C.moon)}</button>` : ''}
    </div>
  </section>`;
}
// the four times sit on their own line under Hong-Sau; ticks are kept for the day, in either session
function hs4HTML(d) {
  const t = d.hs4 || {};
  // shaped and spaced like the minute buttons above, so the four sit right under 15 · 20 · 25 · 30
  const btn = ([f, label, word, icon]) => `<div style="width:35px;display:flex;flex-direction:column;align-items:center;gap:3px"><button class="preset" data-a="toggleHs4" data-v="${f}" aria-label="Hong-Sau at ${word}" aria-pressed="${!!t[f]}" style="width:35px;height:32px;padding:0;display:flex;align-items:center;justify-content:center">${icon(t[f] ? 'currentColor' : C.gold)}</button><span aria-hidden="true" style="font-size:9.5px;color:var(--muted);white-space:nowrap">${label}</span></div>`;
  return `<div class="row" role="group" aria-label="Hong-Sau throughout the day" style="align-items:flex-start;padding:0 14px 10px 16px;min-height:0;border-top:none"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;padding-top:2px"><span style="font-size:13px">Throughout the day</span><span style="font-size:11px;color:var(--subtle);white-space:nowrap">Toward changelessness</span></div><div style="display:flex;gap:3px;flex:none">${HS4.map(btn).join('')}</div></div>`;
}
function viewToday() {
  const k = keyOf(dayAt(S.off)), d = day(k), cur = d[S.session];
  const list = shown();
  const valOf = it => it.daily ? d[it.k] : cur[it.k];
  const sessionName = S.session === 'am' ? 'Morning' : 'Evening';
  const status = s => s.savedAt ? 'Logged ' + new Date(s.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Not logged';
  const tab = (id, label, st) => `<button data-a="session" data-v="${id}" aria-pressed="${S.session === id}" style="border:none;border-radius:10px;padding:10px 8px;font-size:15px;font-weight:600;letter-spacing:.02em;background:${S.session === id ? '#233663' : 'transparent'};color:${S.session === id ? '#F4E3A1' : C.muted};display:flex;flex-direction:column;align-items:center;gap:2px"><span>${label}</span><span style="font-size:11px;font-weight:400;opacity:.8">${st}</span></button>`;
  const chk = dayCheck(d), full = chk.full, playBloom = full && S.bloomPlayed !== k, hint = dayHint(d, chk);
  if (playBloom) S.bloomKey = k;   // marked played only once it is actually seen (armBloom)
  const check = (it, v, extra = '') => `<button data-a="toggle" data-v="${it.k}" aria-label="${esc(it.name)} done" aria-pressed="${!!v}" style="width:30px;height:30px;border-radius:15px;flex:none;display:flex;align-items:center;justify-content:center;border:${v ? 'none' : '1.5px solid #5A6B98'};background:${v ? C.gold : 'transparent'};color:#1A1608;font-size:15px;font-weight:700;padding:0;${extra}">${v ? '✓' : ''}</button>`;
  const seenGroup = {};
  const rowOf = it => {
    const v = valOf(it), done = isDone(it, v);
    if (it.group) {
      if (seenGroup[it.group]) return '';
      seenGroup[it.group] = true;
      const members = list.filter(x => x.group === it.group);
      const checks = members.map(m => `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:52px">${check(m, valOf(m))}<span aria-hidden="true" style="font-size:10px;color:var(--muted);white-space:nowrap">${esc(m.short)}</span></div>`).join('');
      const G = GROUPS[it.group], gsub = G.sub || members.map(m => m.name.replace(' Breathing', '')).join(' · ');
      const hasPosture = members.some(m => m.k === 'posture');
      const titleEl = `<span style="font-size:15px;font-weight:500">${members.length > 1 || G.any ? esc(G.title) : esc(members[0].name)}</span>`;
      const left = hasPosture
        ? `<button class="ghost" data-a="openPosture" style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:10px 0;text-align:left">${titleEl}<span style="font-size:12px;font-weight:500;color:var(--gold);white-space:nowrap">How to sit ›</span></button>`
        : `<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;padding:10px 0">${titleEl}<span style="font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(gsub)}</span></div>`;
      return `<div class="row" role="group" aria-label="${esc(G.title)}">${left}<div style="display:flex;gap:4px;margin-right:-6px">${checks}</div></div>`;
    }
    if (it.k === 'silence') {
      // the same small buttons as Hong-Sau and Aum, with +5 for longer sittings; the minutes show in the line under the name
      const R = RANGES.silence, sg = silGoal(), reached = sg && v >= sg, onPreset = R.presets.some(([n]) => n === v);
      const btn = ([n, l]) => { const on = v === n, goal = sg && n === sg && !on;
        return `<button class="preset" data-a="setNum" data-v="silence:${n}" aria-pressed="${on}" aria-label="Sitting in silence ${l} minutes${n === sg ? ', your goal' : ''}" style="width:35px;padding:7px 0;font-size:13px;letter-spacing:-.02em;${goal ? 'color:var(--gold);font-weight:800' : ''}">${l}</button>`; };
      const plus = `<button class="preset" data-a="stepNum" data-v="silence:${R.plus}" aria-pressed="${!!v && !onPreset}" aria-label="Sitting in silence: add ${R.plus} minutes" style="width:35px;padding:7px 0;font-size:13px;letter-spacing:-.02em">+${R.plus}</button>`;
      const mins = v ? fmtVal('silence', v) : 'Minutes';
      const sub = sg ? `${mins} · goal ${sg}${reached ? ' ✓' : ''}` : mins;
      return `<div class="row" role="group" aria-label="Sitting in silence, minutes" style="flex-direction:column;align-items:stretch;gap:0;padding:0"><div style="display:flex;align-items:center;gap:12px;padding:10px 14px 10px 16px"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500;line-height:1.25">${esc(it.name)}</span><span id="val-silence" style="font-size:12px;color:${reached ? C.gold : v ? C.pale : 'var(--muted)'};white-space:nowrap">${esc(sub)}</span></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none;align-self:flex-start;margin-top:2px"><div style="display:flex;gap:3px">${R.presets.map(btn).join('')}${plus}</div><button class="ghost" data-a="goSilGoal" style="padding:4px 2px 0;font-size:13px;font-weight:500;color:var(--gold)">${sg ? 'Change goal' : 'Set goal'} ›</button></div></div></div>`;
    }
    if (RANGES[it.k] && RANGES[it.k].band) {
      const label = new Map(RANGES[it.k].presets);
      const btn = n => {
        const on = v === n, l = label.get(n), low = n < 10, goal = n === BAND_GOAL;
        // unselected: <10 faded grey like the Preliminaries labels, 30 in bold gold lettering; selected: the usual gold (or blue for <10)
        const look = on ? (low ? 'background:#3A4E85;color:#FBF5E3;border-color:transparent' : '') : low ? 'color:var(--muted);opacity:.6;font-weight:500' : goal ? 'color:var(--gold);font-weight:800' : '';
        return `<button class="preset" data-a="setNum" data-v="${it.k}:${n}" aria-pressed="${on}" aria-label="${esc(it.name)} ${l} minutes${goal ? ', the goal' : ''}" style="width:35px;padding:7px 0;font-size:13px;letter-spacing:-.02em;${look}">${l}</button>`;
      };
      const grid = BAND_ROWS.map(r => `<div style="display:flex;gap:3px">${r.map(btn).join('')}</div>`).join('');
      // off the buttons (an older entry, e.g. 35), show the minutes in the line under the name
      const sub = v && !label.has(v) ? `${v} min · goal ${BAND_GOAL}` : `Goal ${BAND_GOAL} min`;
      return `<div class="row" role="group" aria-label="${esc(it.name)}, minutes" style="align-items:center;padding:${it.k === 'hongsau' ? '10px 14px 4px' : '10px 14px 10px'} 16px;${it.k === 'hongsau' ? 'min-height:0' : ''}"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500;line-height:1.25">${esc(it.name)}</span><span style="font-size:12px;color:${v >= BAND_GOAL ? C.gold : 'var(--muted)'};white-space:nowrap">${esc(sub)}${v >= BAND_GOAL ? ' ✓' : ''}</span></div><div style="display:flex;flex-direction:column;gap:6px;flex:none">${grid}</div></div>${it.k === 'hongsau' ? hs4HTML(d) : ''}`;
    }
    if (it.k === 'kriya') {
      const total = kriyaTotal(cur), extra = total !== v;
      const sub = extra ? `Total ${total} · ${[v && `${v}`, cur.mm && `${MM_KRIYAS} MM`, cur.jm && `${JM_KRIYAS} JM`].filter(Boolean).join(' + ')}` : 'Count';
      // same small buttons as the other rows: two rows of counts at the right
      const grid = KRIYA_ROWS.map(r => `<div style="display:flex;gap:4px">${r.map(n => !n ? '<span style="width:40px"></span>' : `<button class="preset" data-a="setNum" data-v="kriya:${n}" aria-pressed="${v === n}" aria-label="Kriya ${n}" style="width:40px;padding:7px 0;font-size:13px">${n}</button>`).join('')}</div>`).join('');
      const onPreset = KRIYA_ROWS.some(r => r.includes(v));
      // the name and its line sit centred between the two rows of buttons
      return `<div class="row" role="group" aria-label="Kriya count" style="align-items:center;padding:10px 14px 10px 16px">
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500;line-height:1.25">Kriya<span aria-hidden="true" style="color:var(--gold);font-weight:600;margin-left:1px">*</span></span>
          <span style="font-size:12px;color:${extra ? C.gold : 'var(--muted)'}">${esc(v && !onPreset && !extra ? `Count ${v}` : sub)}</span></div>
        <div style="display:flex;flex-direction:column;gap:6px;flex:none">${grid}</div>
      </div>`;
    }
    if (it.type !== 'bool') {
      const R = RANGES[it.k];
      const total = it.k === 'kriya' ? kriyaTotal(cur) : v;
      const extras = it.k === 'kriya' ? [cur.mm && `${MM_KRIYAS} MM`, cur.jm && `${JM_KRIYAS} JM`].filter(Boolean) : [];
      const shown = it.k === 'kriya' ? String(total) : fmtVal(it.k, v);
      const sg = it.k === 'silence' ? silGoal() : 0, reached = sg && v >= sg;
      const hint = extras.length ? `${v} + ${extras.join(' + ')}` : sg ? `Minutes · goal ${sg}${reached ? ' ✓' : ''}` : R.hint;
      const presets = R.presets.map(([n, l]) => `<button class="preset" data-a="setNum" data-v="${it.k}:${n}" aria-pressed="${v === n}" aria-label="${esc(it.name)} ${l}${it.type === 'mins' ? ' minutes' : ''}" style="padding:8px 0">${l}</button>`).join('')
        + (R.plus ? `<button class="preset" data-a="stepNum" data-v="${it.k}:${R.plus}" aria-pressed="${v > R.presets.at(-1)[0]}" aria-label="${esc(it.name)}: add ${R.plus} minutes" style="padding:8px 0">+${R.plus}</button>` : '');
      return `<div class="row" style="flex-direction:column;align-items:stretch;gap:6px;padding:12px 16px 14px" role="group" aria-label="${esc(it.name)}">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500">${esc(it.name)}</span><span style="font-size:12px;color:${reached ? C.gold : 'var(--muted)'}">${esc(hint)}</span></div>
          ${R.step ? `<button class="preset" data-a="stepNum" data-v="${it.k}:-${R.step}" aria-label="${esc(it.name)} minus ${R.step}" style="padding:6px 10px;font-size:12px;opacity:${v ? 1 : .35}" ${v ? '' : 'disabled'}>−${R.step}</button>` : ''}
          <div id="val-${it.k}" class="serif tnum" style="font-size:26px;line-height:1;min-width:${R.step ? 44 : 0}px;text-align:center;color:${done ? C.gold : total ? C.pale : C.muted}">${shown}</div>
          ${R.step ? `<button class="preset" data-a="stepNum" data-v="${it.k}:${R.step}" aria-label="${esc(it.name)} plus ${R.step}" style="padding:6px 10px;font-size:12px">+${R.step}</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(${R.cols},minmax(0,1fr));gap:6px;margin-top:4px">${presets}</div>
        ${it.k === 'kriya' ? `<button class="ghost" data-a="goTechniques" style="align-self:flex-start;padding:8px 0 0;font-size:13px;font-weight:500;color:var(--gold)">Add practice of Higher Kriya Techniques ›</button>` : ''}
      </div>`;
    }
    const right = `<button data-a="toggle" data-v="${it.k}" aria-label="${esc(it.name)} done" aria-pressed="${!!v}" style="width:30px;height:30px;border-radius:15px;flex:none;display:flex;align-items:center;justify-content:center;border:${v ? 'none' : '1.5px solid #5A6B98'};background:${v ? C.gold : 'transparent'};color:#1A1608;font-size:15px;font-weight:700;margin-right:6px;padding:0">${v ? '✓' : ''}</button>`;
    const line = `<button class="ghost" data-a="toggle" data-v="${it.k}" style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:10px 0;text-align:left"><span style="font-size:15px;font-weight:500">${esc(it.name)}${it.k === 'affirm' ? '<span style="font-size:13px;font-weight:400;color:var(--muted)"> · 3× or more, loud to soft</span>' : ''}</span>${it.k === 'affirm' && (S.settings.affirmation || '').trim()
      ? `<span class="serif" style="font-size:15px;font-style:italic;line-height:1.35;color:#E9D9A8;white-space:pre-wrap">“${esc(S.settings.affirmation.trim())}”</span>`
      : `<span style="font-size:12px;color:${it.reading && isWeeklyRead(it) && weekReads(it.k).length >= PER_WEEK[readGoal(it.k)] ? C.gold : 'var(--muted)'}">${esc(it.reading ? readSub(it.k) : it.sub)}</span>`}</button>${right}`;
    if (it.reading) {
      const pu = lastPickup(it.k);
      const label = pu ? `Pick up at ${pickupLabel(it.k, pu)}` : '';
      return `<div class="row" style="flex-direction:column;align-items:stretch;gap:0;padding:0">
        <div style="display:flex;align-items:center;gap:12px;padding:0 14px 0 16px;min-height:58px">${line}</div>
        <button class="ghost" data-a="openPickup" data-v="${it.k}" style="align-self:flex-start;margin:-6px 0 12px 16px;padding:4px 0;font-size:13px;font-weight:500;color:var(--gold);text-align:left">${pu ? `${esc(label)} <span style="color:var(--muted);font-weight:400">· edit ›</span>` : 'Record pick-up point ›'}</button>
      </div>`;
    }
    return `<div class="row">${line}</div>`;
  };
  // techniques belong to the session; readings count once for the whole day, so they get their own section (as in Settings)
  const rows = list.filter(it => !it.reading).map(rowOf).join(''), readRows = list.filter(it => it.reading).map(rowOf).join('');
  return `<div class="wrap">
    <header style="position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:2px;text-align:center">
      ${ART.stars}
      <button class="ghost" data-a="tab" data-v="settings" aria-label="Settings" style="position:absolute;top:0;right:-6px;width:40px;height:40px;display:flex;align-items:center;justify-content:center;color:var(--muted)">${ART.gear}</button>
      ${full ? ART.meditatorLit : ART.meditator}
      <h1 class="caps" style="margin:0;font-weight:500;font-size:21px;line-height:1.2;letter-spacing:.07em;color:var(--gold)">My Meditation Practice</h1>
      ${ornament}
      <div style="display:flex;align-items:center;gap:2px;font-size:12px;color:var(--subtle);letter-spacing:.02em">${dayNav()}</div>
    </header>
    <div id="sessionCard" class="card" style="display:grid;grid-template-columns:1fr 1fr;border-radius:14px;padding:4px;gap:4px">${tab('am', 'Morning', status(d.am))}${tab('pm', 'Evening', status(d.pm))}</div>
    ${dayBarHTML(sessionName)}
    <div class="card" style="overflow:hidden">${rows}</div>
    <button class="ghost" data-a="goTechniques" style="align-self:flex-start;margin:-8px 0 -4px 4px;padding:6px 0;font-size:13px;font-weight:500;color:var(--gold);text-align:left" aria-label="Add Higher Kriya or change practices"><span aria-hidden="true" style="font-weight:600">* </span>Add Higher Kriya or change practices ›</button>
    <button class="primary" data-a="saveSession">${cur.savedAt ? 'Update' : 'Save'} ${sessionName.toLowerCase()} entry${S.off === 0 ? '' : ` for ${esc(fmtDay(dayAt(S.off)))}`}</button>
    ${S.session === 'pm' ? virtueNudgeHTML() : ''}
    ${readRows ? `<div class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;align-self:flex-start">Reading &amp; study</div><div class="card" style="overflow:hidden">${readRows}</div>
    <p style="margin:-10px 4px 0;font-size:12px;line-height:1.5;color:var(--subtle)">Counted once daily. Saved as you tap.</p>` : ''}
    ${reflectHTML(k)}
    ${weekHTML(k)}
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;margin-top:4px">
      <button class="ghost" data-a="toggleReview" aria-expanded="${S.review}" style="padding:8px 12px;font-size:13px;font-weight:500;color:var(--gold)">${S.review ? 'Hide review ⌃' : 'Review my day ⌄'}</button>
      ${S.review ? reviewHTML(d, list, k) : ''}
      ${full ? `${ART.lotusBloom(230, playBloom)}<div class="caps" style="font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#F4D98A;margin-top:-6px">A complete day</div>` : ART.lotus(190, .74)}
      ${hint ? `<div class="serif" style="font-size:17px;font-style:italic;line-height:1.4;color:#E9D9A8;text-align:center;max-width:320px;margin-top:-4px">${esc(hint)}</div>` : ''}
      ${lineOfTheDay()}
    </div>
  </div>`;
}

function viewSleep() {
  const k = keyOf(dayAt(S.off)), sl = day(k).sleep;
  const nb = nightBed(k), total = nb ? dur(nb, sl.wake) : 0, net = Math.max(0, total - sl.awake);
  const dayName = off => off === 0 ? 'Today' : off === -1 ? 'Yesterday' : dayAt(off).toLocaleDateString([], { weekday: 'long' });
  const pos = t => (((toMin(t) - 1200 + 1440) % 1440) / 960) * 100;
  const left = Math.min(100, pos(nb || sl.wake)), width = Math.min(100 - left, (total / 960) * 100);
  const marks = Array.from({ length: sl.wakeups }, (_, i) => `<div style="position:absolute;top:-3px;bottom:-3px;width:2px;border-radius:1px;background:#0E1A36;left:${left + width * (i + 1) / (sl.wakeups + 1)}%"></div>`).join('');
  const chips = (field, opts) => opts.map(([v, l]) => `<button class="chip" data-a="sleepPick" data-v="${field}:${v}" aria-pressed="${sl[field] === v}">${l}</button>`).join('');
  return `<div class="wrap">
    <header style="display:flex;flex-direction:column;gap:4px">
      <h1 class="title" style="display:flex;align-items:center;gap:10px">Sleep ${ART.moon}</h1>
      <div style="display:flex;align-items:center;gap:2px;font-size:12px;color:var(--subtle);margin-left:-8px">${dayNav()}</div>
      <div style="font-size:12px;color:var(--subtle)">The night of ${esc(dayAt(S.off - 1).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }))} into ${esc(dayAt(S.off).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }))}</div>
    </header>
    <div class="card" style="padding:20px 18px;display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">
        <div class="serif tnum" style="font-size:44px;line-height:1;color:var(--moon)">${nb ? fmtHM(net) : '–'}</div>
        <div style="font-size:12px;color:var(--muted);text-align:right">${fmtHM(total)} in bed<br>${sl.awake} min awake</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <div style="position:relative;height:14px;border-radius:7px;background:#233663"><div style="position:absolute;top:0;bottom:0;left:${left}%;width:${width}%;border-radius:7px;background:var(--moon)"></div>${marks}</div>
        <div class="tnum" style="display:flex;justify-content:space-between;font-size:11px;color:var(--subtle)"><span>8 pm</span><span>12 am</span><span>4 am</span><span>8 am</span><span>12 pm</span></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label class="field"><span class="kicker">Woke up</span><input type="time" data-c="wake" value="${sl.wake}"><span style="font-size:11px;color:var(--subtle)">${S.off === 0 ? 'This morning' : esc(dayName(S.off)) + ' morning'}</span></label>
        <label class="field"><span class="kicker">Going to bed</span><input type="time" data-c="bedT" value="${sl.bedT || ''}"><span style="font-size:11px;color:var(--subtle)">${S.off === 0 ? 'Tonight' : esc(dayName(S.off)) + ' night'} · counts for the next morning</span></label>
      </div>
      <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;color:${nb ? 'var(--muted)' : '#E9D9A8'}">
        <span>${nb ? 'Went to bed the night before' : 'Add the bedtime from the night before'} <span style="color:var(--subtle)">· ${esc(dayAt(S.off - 1).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }))}</span></span>
        <input type="time" data-c="lastBed" value="${nb || ''}" aria-label="Bedtime the night before" style="background:#1F3160;border:1px solid rgba(226,190,98,.25);border-radius:10px;padding:6px 8px;font-size:15px;width:118px">
      </label>
    </div>
    <div class="kicker" style="font-size:12px;margin:4px 0 -8px 4px">Continuity</div>
    <div class="card" style="overflow:hidden">
      <div class="row"><div style="flex:1;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500">Times woke up</span><span style="font-size:12px;color:var(--muted)">During the night</span></div>${stepper('wakeDec', 'wakeInc', sl.wakeups, 'wake-ups')}</div>
      <div class="row"><div style="flex:1;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500">Time awake</span><span style="font-size:12px;color:var(--muted)">Total, in minutes</span></div>${stepper('awakeDec', 'awakeInc', `${sl.awake} min`, 'time awake')}</div>
      <div style="display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-top:1px solid var(--line)"><span style="font-size:15px;font-weight:500">Falling back asleep</span><div class="chips" style="grid-template-columns:repeat(3,minmax(0,1fr))">${chips('back', [['easy', 'Easily'], ['slow', 'Slowly'], ['no', 'Didn’t']])}</div></div>
      <div style="display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-top:1px solid var(--line)"><span style="font-size:15px;font-weight:500">How rested on waking</span><div class="chips" style="grid-template-columns:repeat(4,minmax(0,1fr))">${chips('rest', [['low', 'Low'], ['ok', 'OK'], ['good', 'Good'], ['great', 'Great']])}</div></div>
      <label style="padding:14px 16px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px"><span style="font-size:15px;font-weight:500">Notes</span><textarea data-i="sleepNotes" rows="3" placeholder="Dreams, disturbances, what woke you…">${esc(sl.notes)}</textarea></label>
    </div>
    <div id="sleepSaved" style="text-align:center;font-size:13px;color:${sl.savedAt ? 'var(--moon)' : 'var(--subtle)'};margin-top:-4px">${sl.savedAt ? `Saved · ${new Date(sl.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} ✓` : 'Saves as you go'}</div>
  </div>`;
}

// A night belongs to the day you wake up. Each day's page holds that morning's wake-up and that night's bedtime
// ('bedT'); a night runs from the day before's 'bedT' to this morning's wake-up. Entries saved before this change
// (days up to settings.sleepV2From) stored last night's bedtime on the waking day itself ('bed'), and still count.
const prevKey = k => keyOf(new Date(parseKey(k).getTime() - 864e5));
function nightBed(k) {
  const p = ((S.data[prevKey(k)] || {}).sleep || {}).bedT;
  if (p) return p;
  const s = (S.data[k] || {}).sleep;
  return s && s.savedAt && s.bed && k <= (S.settings.sleepV2From || '9999') ? s.bed : null;
}
function netSleepK(k) { const x = S.data[k], b = nightBed(k); return x && x.sleep && x.sleep.savedAt && b ? Math.max(0, dur(b, x.sleep.wake) - (x.sleep.awake || 0)) : 0; }

function viewHistory() {
  // silence, not sleep: sitting in silence after the techniques is the part most easily cut short
  const D = S.data, so = !(S.settings.hidden || []).includes('silence'), cols = so ? '1.3fr .5fr .5fr .7fr .9fr' : '1.3fr .5fr .5fr .7fr'; let weekSi = 0, weekKriya = 0; const bars = [], rows = [], krs = [];
  for (let i = 0; i < 14; i++) {
    const dd = dayAt(-i), x = D[keyOf(dd)];
    const kr = x ? kriyaTotal(x.am) + kriyaTotal(x.pm) : 0;
    const sm = ((x && x.am && x.am.silence) || 0) + ((x && x.pm && x.pm.silence) || 0);
    rows.push(`<button data-a="openDay" data-v="${-i}" style="width:100%;background:none;border:none;border-top:1px solid var(--line);text-align:left;display:grid;grid-template-columns:${cols};gap:6px;align-items:center;padding:12px 16px;font-size:14px">
      <span style="font-weight:500">${i === 0 ? 'Today' : esc(dd.toLocaleDateString([], { weekday: 'short', day: 'numeric' }))}</span>
      <span aria-label="Morning ${x && x.am && x.am.savedAt ? 'logged' : 'not logged'}" style="width:10px;height:10px;border-radius:5px;background:${x && x.am && x.am.savedAt ? C.gold : C.off}"></span>
      <span aria-label="Evening ${x && x.pm && x.pm.savedAt ? 'logged' : 'not logged'}" style="width:10px;height:10px;border-radius:5px;background:${x && x.pm && x.pm.savedAt ? C.gold : C.off}"></span>
      <span class="tnum gold">${kr || '–'}</span>${so ? `<span class="tnum gold" style="text-align:right">${sm ? `${sm} min` : '–'}</span>` : ''}</button>`);
    if (i < 7) {
      weekKriya += kr; weekSi += sm;
      krs.unshift({ kr, dd, i });
      if (so) bars.unshift(`<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;height:100%"><div class="tnum" style="font-size:10px;color:var(--muted)">${sm || ''}</div><div style="width:100%;max-width:26px;height:${Math.max(4, Math.min(100, sm / 40 * 100)) * .78}%;border-radius:6px;background:#C9A24A;opacity:${i === 0 ? 1 : .55}"></div><div style="font-size:11px;color:var(--muted)">${esc(dd.toLocaleDateString([], { weekday: 'narrow' }))}</div></div>`);
    }
  }
  // with silence switched off, the week's bars show kriyas instead
  if (!so) { const mx = Math.max(1, ...krs.map(o => o.kr)); krs.forEach(({ kr, dd, i }) => bars.push(`<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;height:100%"><div class="tnum" style="font-size:10px;color:var(--muted)">${kr || ''}</div><div style="width:100%;max-width:26px;height:${Math.max(4, kr / mx * 100) * .78}%;border-radius:6px;background:var(--gold);opacity:${i === 0 ? 1 : .55}"></div><div style="font-size:11px;color:var(--muted)">${esc(dd.toLocaleDateString([], { weekday: 'narrow' }))}</div></div>`)); }
  return `<div class="wrap">
    <header><div style="font-size:13px;color:var(--muted)">Last 7 days</div><h1 class="title">History</h1></header>
    <div class="card" style="padding:18px;display:flex;flex-direction:column;gap:14px">
      <div style="display:grid;grid-template-columns:${so ? '1fr 1fr' : '1fr'};gap:12px">
        ${so ? `<div><div class="kicker">Silence this week</div><div class="serif" style="font-size:28px;color:var(--gold)">${weekSi ? `<span style="font-size:15px;color:var(--muted)">about </span>${fmtHM(weekSi)}` : '–'}</div></div>` : ''}
        <div><div class="kicker">Kriyas this week</div><div class="serif" style="font-size:28px;color:var(--gold)">${weekKriya}</div></div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;align-items:end;height:120px">${bars.join('')}</div>
    </div>
    <div class="card" style="overflow:hidden">
      <div style="display:grid;grid-template-columns:${cols};gap:6px;padding:10px 16px;font-size:11px;color:var(--subtle);text-transform:uppercase;letter-spacing:.06em"><span>Day</span><span>AM</span><span>PM</span><span>Kriya</span>${so ? '<span style="text-align:right">Silence</span>' : ''}</div>
      ${rows.join('')}
    </div>
  </div>`;
}

// reflection over the last 14 days; long meditation and weekly fasting over 12 weeks; the 3-day fast over 6 months
function overTimeHTML(block, grid14, barRow, last, only) {
  const st = S.settings, D = S.data, out = [];
  const has = f => Object.values(D).some(x => x && x[f]);
  const word = (labels, a) => { const f = a.filter(Boolean); return f.length ? labels[Math.round(f.reduce((p, c) => p + c, 0) / f.length) - 1] : '–'; };
  if (st.depthOn || has('depth')) { const a = last.map(({ kk }) => day(kk).depth); out.push(block('Depth of meditation', `mostly ${word(DEPTH, a).toLowerCase()}`, grid14(barRow(a, 5, '#B9A6E8'), i => a[i] ? `depth: ${DEPTH[a[i] - 1].toLowerCase()}` : 'not recorded'))); }
  if (st.presenceOn || has('presence')) { const a = last.map(({ kk }) => day(kk).presence); out.push(block('Practicing the presence', `mostly ${word(PRESENCE, a).toLowerCase()}`, grid14(barRow(a, 4, '#8FB3E8'), i => a[i] ? `presence: ${PRESENCE[a[i] - 1].toLowerCase()}` : 'not recorded'))); }
  // weeks run Sunday to Saturday; the latest is this one
  const weeks = Array.from({ length: 12 }, (_, i) => { const t = dayAt(0); t.setDate(t.getDate() - t.getDay() - 7 * (11 - i)); return weekKeys(keyOf(t)); });
  const wkLabel = '<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:-4px"><span>12 weeks ago</span><span>this week</span></div>';
  let wn = 0;
  const grid12 = (inner, txt) => { const id = 'w' + (only ? 's' : '') + wn++; return `<div style="position:relative"><div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:5px;align-items:end;height:64px">${inner}</div>${txt ? tapCols(id, 12, 5) : ''}</div>${txt ? barInfo(id, i => ({ when: 'Week of ' + fmtShort(parseKey(weeks[i][0])), txt: txt(i) })) : ''}`; };
  if (only === 'silence') {
    // the average sitting, week by week: growth over months, not days
    if ((st.hidden || []).includes('silence')) return '';
    const per = weeks.map(w => { let m = 0, n = 0; w.forEach(kk => ['am', 'pm'].forEach(p => { const v = day(kk)[p].silence; if (v) { m += v; n++; } })); return n ? Math.round(m / n) : 0; });
    const sg = silGoal(), top = Math.max(20, sg, ...per), now = per.filter(Boolean).at(-1) || 0;
    const line = sg ? `<div aria-hidden="true" style="position:absolute;left:0;right:0;bottom:${sg / top * 100}%;border-top:1px dashed rgba(244,227,161,.55);pointer-events:none"></div>` : '';
    return block('Silence over 12 weeks', sg ? `goal ${sg} min a sitting` : `about ${now} min a sitting`, grid12(line + per.map(v => `<div style="height:${v ? Math.max(6, v / top * 100) : 3}%;border-radius:3px;background:${v ? (sg && v >= sg ? C.gold : '#C9A24A') : C.off};opacity:${v ? 1 : .6}"></div>`).join(''), i => per[i] ? `about ${per[i]} min a sitting` : 'no silence logged') + wkLabel);
  }
  if (st.longOn || has('long')) {
    // every long meditation counts: bars show each week's total hours; the heading the number of sessions
    const h = weeks.map(w => w.reduce((m, kk) => m + day(kk).long, 0)), c = weeks.map(w => w.filter(kk => day(kk).long > 0).length);
    const n = h.filter(Boolean).length, N = c.reduce((a, b) => a + b, 0), top = Math.max(10, ...h);
    out.push(block('Long meditation', N > n ? `${N} in 12 weeks` : `${n} of 12 weeks`, grid12(h.map(v => `<div title="${v} h" style="height:${v ? Math.max(8, v / top * 100) : 3}%;border-radius:3px;background:${v ? C.gold : C.off}"></div>`).join(''), i => c[i] ? `${c[i]} long meditation${c[i] > 1 ? 's' : ''} · ${h[i]} h` : 'no long meditation') + wkLabel));
  }
  const dots = (arr, on) => `<div style="display:grid;grid-template-columns:repeat(${arr.length},minmax(0,1fr));gap:5px">${arr.map(v => `<div style="aspect-ratio:1;border-radius:50%;background:${on(v) ? C.gold : v ? '#8F7740' : C.off}"></div>`).join('')}</div>`;
  if (st.fastOn || has('fast')) { const f = weeks.map(w => w.some(kk => day(kk).fast)); out.push(block('Fasting · one day a week', `${f.filter(Boolean).length} of 12 weeks`, dots(f, v => v) + wkLabel)); }
  if (st.fast3On || has('fast3')) {
    const ms = Array.from({ length: 6 }, (_, i) => { const t = dayAt(0); t.setDate(1); t.setMonth(t.getMonth() - 5 + i); return t; });
    const cnt = ms.map(m => { let n = 0; for (const x = new Date(m); x.getMonth() === m.getMonth(); x.setDate(x.getDate() + 1)) if (day(keyOf(x)).fast3) n++; return n; });
    out.push(block('Fasting · 3 days, once a month', `${cnt.filter(n => n >= 3).length} of 6 months`, `<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;text-align:center">${ms.map((m, i) => `<div style="display:flex;flex-direction:column;gap:4px;align-items:center"><span class="serif tnum" style="font-size:22px;color:${cnt[i] >= 3 ? C.gold : cnt[i] ? '#C9A24A' : C.muted}">${cnt[i]}</span><span style="font-size:11px;color:var(--muted)">${m.toLocaleDateString([], { month: 'short' })}</span></div>`).join('')}</div><div style="font-size:11px;color:var(--muted);margin-top:-4px;text-align:center">fasting days each month · gold when all 3</div>`));
  }
  return out.join('');
}
// reading & study over the last 14 days: one thin bar per reading that is switched on, filled for the days read
function readingTrendHTML(last) {
  const on = ITEMS.filter(it => it.reading && !(S.settings.hidden || []).includes(it.k)); if (!on.length) return '';
  const rows = on.map(it => { const n = last.filter(({ kk }) => !!day(kk)[it.k]).length, g = readGoal(it.k), wk = g !== 'daily';
    const pct = wk ? Math.min(100, n / (PER_WEEK[g] * 2) * 100) : n / 14 * 100;   // the bar fills toward the goal over two weeks
    return `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span style="font-size:13px;color:var(--ivory)">${esc(it.name)}</span><span style="font-size:12px;color:var(--muted);white-space:nowrap">${n} of 14 days${wk ? ` · goal ${GOAL_WORDS[g]}` : ''}</span></div>
      <div style="height:8px;border-radius:4px;background:${C.off};overflow:hidden"><div style="height:100%;width:${pct}%;border-radius:4px;background:${C.gold}"></div></div></div>`; }).join('');
  return `<div class="card" style="padding:18px;display:flex;flex-direction:column;gap:14px"><span style="font-size:15px;font-weight:500">Reading &amp; study</span>${rows}</div>`;
}
// the virtues over time: the current one and the few before it. For each, the days practiced, one bar split by how
// the evening reflections went (growth shows as the bright gold widening from the right), and the percentages
const VORDER = [0, 1, 2, 3];   // the same order as the Virtues page: No moment on the left, Triumphed on the right
function virtueTrendHTML() {
  const E = S.gita.entries || {}, m = gitaModel(), add = (k, n) => keyOf(new Date(parseKey(k).getTime() + n * 864e5)), today = keyOf(dayAt(0));
  const stretches = [{ q: m.idx, start: keyOf(dayAt(m.startOff)), now: true }];
  const ks = Object.keys(E).filter(k => E[k] && QUALITIES[E[k].q] && typeof E[k].r === 'number' && k < stretches[0].start).sort().reverse();
  for (const k of ks) { const g = stretches[stretches.length - 1];
    if (!g.now && g.q === E[k].q && (parseKey(g.start) - parseKey(k)) / 864e5 < CYCLE) g.start = k;
    else if (stretches.length < 4) stretches.push({ q: E[k].q, start: k }); else break; }
  const rows = stretches.map(g => {
    const keys = Array.from({ length: CYCLE }, (_, i) => add(g.start, i)).filter(k => k <= today);
    const cnt = [0, 0, 0, 0]; keys.forEach(k => { const e = E[k]; if (e && e.q === g.q && typeof e.r === 'number') cnt[e.r]++; });
    const n = cnt.reduce((a, b) => a + b, 0), q = QUALITIES[g.q], pc = r => n ? Math.round(cnt[r] / n * 100) : 0;
    const bar = n ? VORDER.filter(r => cnt[r]).map(r => `<div title="${OUT[r].label} ${pc(r)}%" style="flex:${cnt[r]};background:${OUT[r].bg}"></div>`).join('') : '';
    return `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span style="font-size:13px;color:var(--ivory)">${esc(q.en)}${g.now ? ' <span style="font-size:11px;color:var(--gold)">· now</span>' : ''}</span><span style="font-size:12px;color:var(--muted);white-space:nowrap">${keys.length} ${keys.length === 1 ? 'day' : 'days'}${n < keys.length ? ` · ${n} ${n === 1 ? 'reflection' : 'reflections'}` : ''}</span></div>
      <div style="display:flex;gap:2px;height:12px;border-radius:6px;overflow:hidden;background:${C.off}">${bar}</div>
      ${n ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);font-size:12px;color:var(--muted)">${VORDER.map(r => `<span class="tnum" style="display:flex;align-items:center;gap:5px"><span class="dot" style="background:${OUT[r].bg}"></span><span style="color:${cnt[r] ? 'var(--ivory)' : 'var(--subtle)'}">${pc(r)}%</span></span>`).join('')}</div>` : ''}</div>`; }).join('');
  const key = VORDER.map(r => `<span style="display:flex;align-items:center;gap:5px"><span class="dot" style="background:${OUT[r].bg}"></span>${OUT[r].label}</span>`).join('');
  return `<div class="card" style="padding:18px;display:flex;flex-direction:column;gap:14px"><div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:15px;font-weight:500">Virtues</span><div style="display:grid;grid-template-columns:repeat(4,1fr);font-size:11px;color:var(--muted)">${key}</div></div>${rows}</div>`;
}
function viewTrends() {
  const D = S.data, goal = S.settings.goal;
  const both = kk => !!(D[kk] && D[kk].am && D[kk].am.savedAt && D[kk].pm && D[kk].pm.savedAt);
  const one = kk => !!(D[kk] && ((D[kk].am && D[kk].am.savedAt) || (D[kk].pm && D[kk].pm.savedAt)));
  let streak = 0; for (let i = both(keyOf(dayAt(0))) ? 0 : 1; i < 400 && both(keyOf(dayAt(-i))); i++) streak++;
  let best = 0, run = 0; for (let i = 399; i >= 0; i--) { run = both(keyOf(dayAt(-i))) ? run + 1 : 0; best = Math.max(best, run); }
  const last = Array.from({ length: 14 }, (_, i) => { const kk = keyOf(dayAt(i - 13)); return { kk, x: D[kk] }; });
  const g = (x, p, f) => (x && x[p] && x[p][f]) || 0;
  const kr = last.map(({ x }) => (x ? kriyaTotal(x.am) + kriyaTotal(x.pm) : 0));
  const si = last.map(({ x }) => g(x, 'am', 'silence') + g(x, 'pm', 'silence'));
  const sl = last.map(({ kk }) => netSleepK(kk));
  const avg = a => { const f = a.filter(Boolean); return f.length ? Math.round(f.reduce((p, c) => p + c, 0) / f.length) : 0; };
  const barRow = (arr, max, color) => arr.map(v => `<div style="height:${v ? Math.max(4, v / max * 100) : 2}%;border-radius:3px;background:${color}"></div>`).join('');
  const sMax = Math.max(goal * 1.25, ...sl);
  const block = (title, right, inner) => `<div class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:15px;font-weight:500">${title}</span><span style="font-size:12px;color:var(--muted)">${right}</span></div>${inner}</div>`;
  let cn = 0;
  const grid14 = (inner, txt, page) => { const id = 'd' + cn++; return `<div style="position:relative">
      <div style="position:relative;display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px;align-items:end;height:80px">${inner}</div>
      ${txt ? tapCols(id, 14, 4) : ''}</div>${dayLetters()}${txt ? barInfo(id, i => ({ when: fmtDay(dayAt(i - 13)), txt: txt(i), off: i - 13, page })) : ''}`; };
  return `<div class="wrap">
    <header><div style="font-size:13px;color:var(--muted)">Last 14 days</div><h1 class="title">Trends</h1></header>
    <div class="card" style="padding:18px;display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px">
        <div><div class="kicker">Current streak</div><div class="serif" style="font-size:44px;line-height:1;color:var(--gold)">${streak} <span style="font-size:18px;color:var(--muted)">${streak === 1 ? 'day' : 'days'}</span></div></div>
        <div style="text-align:right"><div class="kicker">Best</div><div class="serif" style="font-size:24px">${best}</div></div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px">${last.map(({ kk }) => `<div style="aspect-ratio:1;border-radius:50%;background:${both(kk) ? C.gold : one(kk) ? '#8F7740' : C.off}"></div>`).join('')}</div>
      <div style="display:flex;gap:14px;font-size:11px;color:var(--muted)"><span style="display:flex;align-items:center;gap:5px"><span class="dot" style="background:var(--gold)"></span>Both sessions</span><span style="display:flex;align-items:center;gap:5px"><span class="dot" style="background:#8F7740"></span>One</span><span style="display:flex;align-items:center;gap:5px"><span class="dot" style="background:${C.off}"></span>None</span></div>
    </div>
    ${block('Kriyas per day', `avg ${avg(kr)}`, grid14(barRow(kr, Math.max(1, ...kr), C.gold), i => kr[i] ? `${kr[i]} Kriyas` : 'no Kriyas logged'))}
    ${block('Silence per day', `about ${avg(si)} min a day`, grid14(barRow(si, Math.max(1, ...si), '#C9A24A'), i => si[i] ? `${si[i]} min of silence` : 'no silence logged'))}
    ${overTimeHTML(block, grid14, barRow, last, 'silence')}
    ${readingTrendHTML(last)}
    ${virtueTrendHTML()}
    ${overTimeHTML(block, grid14, barRow, last)}
    ${!sleepOn() ? '' : `<div class="kicker" style="font-size:12px;margin:8px 0 -8px 4px">Supporting your practice</div>` + block('Sleep', `goal ${fmtHM(goal)}`, grid14(`<div style="position:absolute;left:0;right:0;bottom:${goal / sMax * 100}%;border-top:1px dashed #8C98B8"></div>` + sl.map(v => `<div style="height:${v ? v / sMax * 100 : 2}%;border-radius:3px;background:var(--moon);opacity:${v >= goal ? 1 : .55}"></div>`).join(''), i => sl[i] ? `slept ${fmtHM(sl[i])}` : 'no sleep logged', 'sleep'))}
  </div>`;
}

function affirmLogHTML(st) {
  const log = st.affirmLog || []; if (!log.length) return '';
  const d = k => k ? fmtShort(parseKey(k)) : '';
  return `<div class="kicker" style="font-size:11px;margin:14px 0 4px">Earlier affirmations</div>
    ${log.slice().reverse().map(a => `<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="serif" style="font-size:15px;font-style:italic;line-height:1.35;color:#E9D9A8;white-space:pre-wrap">“${esc(a.text)}”</div><div style="font-size:11px;color:var(--subtle);margin-top:2px">${a.from ? `${esc(d(a.from))} – ` : 'Until '}${esc(d(a.to))}</div></div>`).join('')}`;
}
// called when the affirmation box is left: words practiced on an earlier day go to the list, with their dates
function commitAffirmation() {
  const st = S.settings, now = (st.affirmation || '').trim(), was = (st.affirmCommitted === undefined ? now : st.affirmCommitted).trim(), today = keyOf(dayAt(0));
  if (now === was) { if (st.affirmCommitted === undefined) setSettings({ affirmCommitted: now, affirmFrom: now ? today : null }); return; }
  const log = [...(st.affirmLog || [])];
  if (was && st.affirmFrom !== today) log.push({ text: was, from: st.affirmFrom || null, to: keyOf(dayAt(-1)) });
  setSettings({ affirmLog: log.slice(-20), affirmCommitted: now, affirmFrom: now ? (st.affirmFrom === today && was ? st.affirmFrom : today) : null });
}
function viewSettings() {
  const st = S.settings;
  const row = (title, sub, ctl) => `<div class="row"><div style="flex:1;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;font-weight:500">${title}</span>${sub ? `<span style="font-size:12px;color:var(--muted)">${sub}</span>` : ''}</div>${ctl}</div>`;
  const sw = (a, v, nm, on) => `<button data-a="${a}" data-v="${v}" aria-label="Show ${esc(nm)}" aria-pressed="${on}" style="width:50px;height:30px;border-radius:15px;flex:none;position:relative;border:none;padding:0;background:${on ? C.gold : C.chip};transition:background .2s"><span style="position:absolute;top:3px;left:${on ? 23 : 3}px;width:24px;height:24px;border-radius:12px;background:${on ? '#1A1608' : C.muted};transition:left .2s"></span></button>`;
  const btnRow = (a, label, color) => `<button data-a="${a}" style="width:100%;background:none;border:none;text-align:left;padding:16px;font-size:15px;font-weight:500;color:${color || 'var(--ivory)'}">${label}</button>`;
  return `<div class="wrap">
    ${setBarHTML()}
    <header id="setHead" style="display:flex;align-items:center;gap:8px"><button class="ghost" data-a="tab" data-v="today" aria-label="Back to practice" style="width:32px;height:40px;font-size:22px;color:var(--muted)">‹</button><h1 class="title">Settings</h1></header>
    <div id="techniques" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">Techniques I practice</div>
    <div class="card" style="overflow:hidden">
      ${ITEMS.filter(it => !it.reading).map(it => { const nm = it.name, on = !(st.hidden || []).includes(it.k);
        return row(esc(nm), it.optional ? 'Not needed for a complete day' : '', sw('toggleItem', it.k, nm, on))
          + (it.k === 'silence' && on ? `<div id="silGoalRow" style="border-top:1px solid var(--line);transition:box-shadow .4s">${row('Silence goal', 'Per sitting · optional, raise it when you are ready', stepper('silGoalDec', 'silGoalInc', `<span style="font-size:${silGoal() ? 20 : 15}px">${silGoal() ? `${silGoal()} min` : 'None'}</span>`, 'silence goal'))}${S.fromSil ? `<button class="ghost" data-a="backSil" style="display:block;margin:-6px 0 0 16px;padding:0 0 12px;font-size:13px;font-weight:500;color:var(--gold);text-align:left">‹ Back to Sitting in silence</button>` : ''}</div>` : '')
          + (it.k === 'affirm' && on ? `<div style="padding:0 16px 14px"><textarea data-i="affirmText" rows="3" maxlength="400" placeholder="Type the affirmation you are practicing…" aria-label="Your affirmation" style="width:100%;box-sizing:border-box">${esc(st.affirmation || '')}</textarea><div style="font-size:12px;color:var(--subtle);margin-top:6px">It appears on your Practice page as a reminder.</div>${affirmLogHTML(st)}</div>` : ''); }).join('')}
    </div>
    <p style="margin:-8px 4px 0;font-size:12px;line-height:1.5;color:var(--subtle)">Switched-off techniques are hidden from the Practice screen. Anything already logged for them is kept.</p>
    <div id="sec-reflection" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">Today’s reflection</div>
    <div class="card" style="overflow:hidden">
      ${row('Depth of meditation', 'Once a day · restless to very deep', sw('toggleWeekly', 'depth', 'Depth of meditation', !!st.depthOn))}
      ${row('Practicing the presence', 'Once a day · rarely to much of the day', sw('toggleWeekly', 'presence', 'Practicing the presence', !!st.presenceOn))}
    </div>
    <div id="sec-reading" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">Reading &amp; study</div>
    <div class="card" style="overflow:hidden">
      ${ITEMS.filter(it => it.reading).map(it => { const on = !(st.hidden || []).includes(it.k), g = readGoal(it.k);
        const goal = on ? `<div role="group" aria-label="Goal for ${esc(it.name)}" style="display:flex;gap:6px;padding:0 16px 14px;margin-top:-4px">${[['daily', 'Every day'], ['few', '3 times a week'], ['weekly', 'Once a week']].map(([v, l]) => `<button class="preset" data-a="setReadGoal" data-v="${it.k}:${v}" aria-pressed="${g === v}" style="flex:1;padding:6px 4px;font-size:12px;font-weight:500;white-space:nowrap">${l}</button>`).join('')}</div>` : '';
        const title = it.k === 'sother' && on ? `<div style="padding:0 16px 14px"><input data-i="otherTitle" type="text" maxlength="80" value="${esc(st.otherTitle || '')}" placeholder="What are you reading? e.g. Autobiography of a Yogi" aria-label="Name of the other reading" style="width:100%;box-sizing:border-box;background:#1F3160;border:1px solid rgba(226,190,98,.25);border-radius:10px;padding:10px 12px;font-size:15px"></div>` : '';
        return `<div style="border-top:1px solid var(--line)">${row(esc(it.k === 'sother' ? 'Other reading' : it.name), '', sw('toggleItem', it.k, it.name, on))}${goal}${title}</div>`; }).join('')}
    </div>
    <div class="card" style="overflow:hidden;margin-top:-8px">${row('Show a line from your reading', 'One of the lines you kept, under the lotus each day', sw('toggleReadLines', 'lines', 'a line from your reading', st.readLinesOn !== false))}</div>
    <p style="margin:-8px 4px 0;font-size:12px;line-height:1.5;color:var(--subtle)">Each has its own pick-up point on the Practice page. “Every day” readings are part of a complete day; “3 times a week” and “Once a week” ones show the days read this week.</p>
    <div id="sec-weekly" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">Each week &amp; month</div>
    <div class="card" style="overflow:hidden">
      ${[['long', 'Long meditation', 'Weekly or daily · 3 to 8 hours'], ['fast', 'Fasting', 'One day a week'], ['fast3', 'Fasting', '3 days, once a month']].map(([w, nm, sub]) => row(nm, sub, sw('toggleWeekly', w, nm, !!st[w + 'On']))).join('')}
    </div>
    <p style="margin:-8px 4px 0;font-size:12px;line-height:1.5;color:var(--subtle)">All start switched off. Those switched on appear under “This week” on the Practice page; they don’t affect a complete day.</p>
    <div id="sec-sleep" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">Sleep</div>
    <div class="card" style="overflow:hidden">
      ${row('Track sleep', 'Shows the Sleep page', sw('toggleSleep', 'sleep', 'Sleep', st.sleepOn !== false))}
      ${st.sleepOn !== false ? `<div style="border-top:1px solid var(--line)">${row('Sleep goal', '', stepper('goalDec', 'goalInc', `<span style="font-size:20px">${fmtHM(st.goal)}</span>`, 'sleep goal'))}</div>` : ''}
    </div>
    <div id="sec-data" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">Your data</div>
    <div class="card" style="overflow:hidden">
      ${btnRow('exportData', 'Export a backup file')}
      <div style="border-top:1px solid var(--line)">${btnRow('copyBackup', 'Copy backup <span style="color:var(--muted);font-weight:400">· paste into Notes or email</span>')}</div>
      <div style="border-top:1px solid var(--line)">${btnRow('openRestore', 'Restore from a backup')}</div>
      <div style="border-top:1px solid var(--line)">${btnRow('eraseData', 'Erase all entries', '#F0A58C')}</div>
    </div>
    <p style="margin:0 4px;font-size:12px;line-height:1.55;color:var(--subtle)">Export or copy a backup now and then, and keep it in Notes, Files or an email, so your record is safe if the app is ever removed.</p>
    <div id="sec-about" class="kicker" style="font-size:12px;margin:4px 0 -8px 4px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">About &amp; privacy</div>
    <section class="card" aria-label="About and privacy" style="padding:18px;display:flex;flex-direction:column;gap:14px;font-size:14px;line-height:1.55;color:#D5DBEA">
      <div style="display:flex;flex-direction:column;gap:6px">
        <div class="serif" style="font-size:20px;color:var(--ivory)">Your entries are private</div>
        <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px">
          <li>Everything you enter stays <b style="color:var(--ivory);font-weight:600">only on this phone</b>, inside this app.</li>
          <li>There is no account, and nothing you enter is sent anywhere. <b style="color:var(--ivory);font-weight:600">No one else can see it</b> — not even the person who shared the app with you.</li>
          <li>Like any website, the app is loaded from the internet when you open it (GitHub hosts it; Google supplies the lettering). They can see that the app was opened, never what you enter.</li>
          <li>A backup goes only where you choose to send or save it.</li>
          <li>Deleting the app’s icon also deletes your entries, so keep a backup.</li>
        </ul>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;padding-top:12px;border-top:1px solid var(--line)">
        <div class="serif" style="font-size:20px;color:var(--ivory)">About</div>
        <p style="margin:0">A simple daily record of meditation practice, sleep, and the virtues. The 26 virtues are from Bhagavad Gita chapter 16, verses 1–3; their descriptions and “ways to remember” are plain-language summaries, not quotations from any translation.</p>
        <p style="margin:0;color:var(--subtle);font-size:12px">Shared freely, with care, for fellow practitioners.</p>
      </div>
    </section>
  </div>`;
}

function gitaModel() {
  const g = S.gita, today = dayAt(0);
  const since = Math.max(0, Math.round((today - parseKey(g.anchor)) / 864e5));
  const blockN = Math.floor(since / CYCLE);
  const idx = (g.anchorIdx + blockN) % QUALITIES.length;
  const dayIdx = since - blockN * CYCLE, startOff = -dayIdx;
  const sel = S.gSel >= startOff && S.gSel <= 0 ? S.gSel : 0;
  const rOf = k => { const e = g.entries[k]; return e && e.q === idx && typeof e.r === 'number' ? e.r : null; };
  return { idx, q: QUALITIES[idx], dayIdx, startOff, sel, rOf, selKey: keyOf(dayAt(sel)) };
}

// earliest day (as an offset from today, within the last two weeks) a virtue was already under way:
// from its recorded start, or from the earliest reflection logged for it
function resumeOff(i) {
  let best = 0;
  const st = S.gita.starts && S.gita.starts[i];
  if (st) { const o = Math.round((parseKey(st) - dayAt(0)) / 864e5); if (o <= 0 && o > -CYCLE) best = Math.min(best, o); }
  for (let o = -(CYCLE - 1); o < 0; o++) { const e = S.gita.entries[keyOf(dayAt(o))]; if (e && e.q === i) { best = Math.min(best, o); break; } }
  return best;
}
// repair: if the current virtue was restarted after a switch, carry it back to its true first day
function repairGita() {
  const m = gitaModel(), off = resumeOff(m.idx);
  if (off < m.startOff) { S.gita = { ...S.gita, anchor: keyOf(dayAt(off)), anchorIdx: m.idx }; store(GKEY, S.gita); }
}
function viewGita() {
  const m = gitaModel(), { q, idx, sel, rOf, startOff } = m;
  const tally = [0, 0, 0, 0];
  const strip = Array.from({ length: CYCLE }, (_, i) => {
    const off = startOff + i, date = dayAt(off), r = rOf(keyOf(date)), future = off > 0;
    if (r !== null) tally[r]++;
    return `<button data-a="gSelUp" data-v="${off}" ${future ? 'disabled' : ''} aria-pressed="${off === sel}" aria-label="${esc(fmtLong(date))}: ${r === null ? (future ? 'upcoming' : 'not recorded') : OUT[r].title}" style="aspect-ratio:1;width:100%;border-radius:50%;border:${r === null ? '1px solid #3A4E85' : 'none'};background:${r === null ? 'transparent' : OUT[r].bg};color:${r === null ? C.muted : OUT[r].fg};box-shadow:${off === sel ? '0 0 0 2px #0E1A36, 0 0 0 3.5px #F4E3A1' : 'none'};opacity:${future ? .35 : 1};padding:0;font-size:11px;font-weight:600;font-variant-numeric:tabular-nums">${date.getDate()}</button>`;
  }).join('');
  const r = rOf(m.selKey), e = S.gita.entries[m.selKey], note = e && e.q === idx ? (e.note || '') : '';
  const out = r === null ? null : OUT[r];
  const selLabel = sel === 0 ? 'Today' : sel === -1 ? 'Yesterday' : fmtLong(dayAt(sel));
  const opts = OUT.map((o, i) => `<button data-a="gitaR" data-v="${i}" aria-pressed="${r === i}" style="border:${r === i ? '1px solid transparent' : '1px solid var(--border)'};border-radius:10px;padding:9px 2px;font-size:12px;font-weight:600;line-height:1.2;background:${r === i ? o.bg : '#1C2D58'};color:${r === i ? o.fg : C.ink}">${o.label}</button>`).join('');
  return `<div class="wrap">
    ${virtueBarHTML(q, sel)}
    <header style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
      <div class="caps" style="font-size:11px;letter-spacing:.24em;color:var(--gold);text-transform:uppercase">Bhagavad Gita</div>
      <h1 class="title">The Inner Kurukshetra</h1>${ornament}
    </header>
    ${ART.battlefield}
    <section class="card" style="padding:18px;display:flex;flex-direction:column;gap:10px">
      <p style="margin:0;font-family:var(--serif);font-style:italic;font-weight:500;font-size:19px;line-height:1.35;color:var(--pale)">“Gathered on the holy field of Kurukshetra, eager to fight, my sons and the sons of Pandu — what did they, O Sanjaya?”</p>
      <div style="font-size:11px;color:var(--subtle);letter-spacing:.1em;text-transform:uppercase">Gita 1:1 · Dhritarashtra, the blind king, asks</div>
      <p style="margin:0;font-size:13.5px;line-height:1.55;color:#C9D1E4">Read inwardly, the battlefield is your own body and mind. On one side stand the crooked tendencies of the senses (the Kurus); on the other, the soul’s discriminating qualities (the Pandavas). Arjuna is you, the devotee; Krishna, his charioteer, is the soul, the divine consciousness within. Rest in the soul, and your chariot of perception stands between the two armies, where both sides can be seen clearly. Dhritarashtra, the blind king, is the mind that cannot see for itself; Sanjaya, who answers him, is honest introspection. Each evening, let your inner Sanjaya answer: today, what did they?</p>
    </section>
    <section style="position:relative;overflow:hidden;background:radial-gradient(120% 80% at 50% 0%,#22366B 0%,#15244A 70%);border:1px solid rgba(226,190,98,.45);border-radius:22px;padding:18px 18px 20px;display:flex;flex-direction:column;gap:14px;box-shadow:0 10px 30px rgba(0,0,0,.25)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div class="kicker tnum" style="letter-spacing:.1em">Virtue ${idx + 1} of 26 · Day ${m.dayIdx + 1} of ${CYCLE}</div>
        <button data-a="openPicker" style="border:1px solid rgba(226,190,98,.4);background:transparent;color:var(--gold);border-radius:14px;padding:6px 12px;font-size:12px;font-weight:600">Change</button>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center">
        ${ART.diya}
        <div class="caps" style="font-size:13px;letter-spacing:.16em;color:var(--gold)">${esc(q.sa)}</div>
        <h2 id="vName" class="serif" style="margin:0;font-size:38px;line-height:1.05">${esc(q.en)}</h2>
      </div>
      <p style="margin:0;font-size:15px;line-height:1.55;color:#E3E8F3;text-align:center">${esc(q.desc)}</p>
      <div style="background:rgba(226,190,98,.08);border-left:2px solid var(--gold);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:4px">
        <div class="caps" style="font-size:10.5px;letter-spacing:.16em;color:var(--gold);text-transform:uppercase">A way to remember</div>
        <div style="font-size:14px;line-height:1.5;color:var(--pale)">${esc(q.rem)}</div>
      </div>
    </section>
    <section id="reflCard" class="card" style="padding:18px;display:flex;flex-direction:column;gap:14px;scroll-margin-top:calc(env(safe-area-inset-top) + 50px)">
      <div><div style="display:flex;align-items:center;gap:2px;margin:-6px 0 2px -8px;font-size:12px;color:var(--muted)"><button class="ghost" data-a="gSel" data-v="${sel - 1}" aria-label="Previous day" ${sel <= startOff ? 'disabled' : ''} style="width:30px;height:30px;font-size:17px;color:var(--muted);opacity:${sel <= startOff ? .3 : 1}">‹</button><span>${esc(selLabel)} · Reflection</span><button class="ghost" data-a="gSel" data-v="${sel + 1}" aria-label="Next day" ${sel >= 0 ? 'disabled' : ''} style="width:30px;height:30px;font-size:17px;color:var(--muted);opacity:${sel >= 0 ? .3 : 1}">›</button></div><div class="serif" style="font-size:22px;line-height:1.2">Did the moment come to practice ${esc(q.en.toLowerCase())}?</div></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;padding:4px 0">
        <div id="outTitle" class="serif" style="font-size:30px;line-height:1.1;color:${out ? out.tc : C.muted}">${out ? out.title : 'Not yet recorded'}</div>
        <div id="outSub" style="font-size:13px;color:var(--muted)">${out ? out.sub : 'Slide, or tap a choice below.'}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <input type="range" class="slider" min="0" max="3" step="1" value="${r === null ? 0 : r}" data-c="gitaR" data-i="gitaRLive" aria-label="Reflection for ${esc(selLabel)}" aria-valuetext="${out ? out.title : 'Not yet recorded'}" style="display:block;width:75%;margin:0 auto;--fill:${r === null ? 0 : r / 3 * 100}%;opacity:${r === null ? .5 : 1}">
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">${opts}</div>
      </div>
      <label style="display:flex;flex-direction:column;gap:6px"><span style="font-size:13px;color:var(--muted)">What happened? <span style="color:#8C98B8">(optional)</span></span>
        <textarea data-i="gitaNote" rows="3" placeholder="The situation, the pull of the old habit, what you chose…">${esc(note)}</textarea></label>
    </section>
    <section style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span style="font-size:13px;color:var(--muted)">Your two weeks with ${esc(q.en)}</span><span class="tnum" style="font-size:11px;color:var(--subtle)">${fmtShort(dayAt(startOff))} – ${fmtShort(dayAt(startOff + CYCLE - 1))}</span></div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px">${strip}</div>
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 8px;font-size:11px;color:var(--muted)">${OUT.map((o, i) => `<span class="tnum" style="display:flex;align-items:center;gap:4px;white-space:nowrap"><span aria-hidden="true" style="width:9px;height:9px;border-radius:5px;background:${o.bg}"></span>${o.label} <span style="color:${o.tc};font-weight:600">${tally[i]}</span></span>`).join('')}</div>
    </section>
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:2px">
      <button class="ghost" data-a="tab" data-v="journal" style="padding:8px 12px;font-size:14px;font-weight:500;color:var(--gold)">Past reflections ›</button>
      ${ART.lotus(120, .61)}
    </div>
  </div>`;
}

// most recent pick-up point on or before the day being viewed
function lastPickup(k = 'lessons') {
  const f = puField(k);
  for (let i = S.off; i >= S.off - 365; i--) {
    const kk = keyOf(dayAt(i)), p = k === 'lessons' ? day(kk).pickup : (S.data[kk] || {})[f];
    if (p) return PU[k].some(([x]) => p[x]) ? p : null;
  }
  return null;
}
// the pick-up points saved for a reading, newest first (each is kept on the day it was saved)
function pickupLog(k, n = 8) {
  const out = [];
  for (const kk of Object.keys(S.data).sort().reverse()) {
    const p = k === 'lessons' ? day(kk).pickup : (S.data[kk] || {})[puField(k)];
    const note = p && typeof p.note === 'string' ? p.note.trim() : '';
    if (!p || !(PU[k].some(([x]) => p[x]) || note)) continue;
    const lab = pickupLabel(k, p);
    if (!out.length || out[out.length - 1].lab !== lab || note) out.push({ kk, lab, note });
    if (out.length >= n) break;
  }
  return out;
}
const pickupLabel = (k, p) => PU[k].filter(([x]) => p[x]).map(([x, l], i) => `${i ? l.toLowerCase() : l} ${p[x]}`).join(' · ');
// lines kept from the reading (the optional box in the pick-up sheet), newest first, from every reading
function readingLines() {
  const out = [];
  for (const kk of Object.keys(S.data).sort().reverse()) for (const k of Object.keys(PU)) {
    const p = k === 'lessons' ? day(kk).pickup : (S.data[kk] || {})[puField(k)], note = p && typeof p.note === 'string' ? p.note.trim() : '';
    if (note) out.push({ kk, k, note, lab: pickupLabel(k, p) });
  }
  return out;
}
// one kept line for the Practice page: the same one all day, a different one each day
function lineOfTheDay() {
  if (S.settings.readLinesOn === false) return '';
  const L = readingLines(); if (!L.length) return '';
  const n = Math.floor(parseKey(keyOf(dayAt(0))).getTime() / 864e5), x = L[((n % L.length) + L.length) % L.length], it = ITEM[x.k];
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;max-width:320px;text-align:center;margin-top:6px">
    <div class="kicker" style="font-size:10px">From your reading</div>
    <div class="serif" style="font-size:17px;font-style:italic;line-height:1.4;color:#E9D9A8;white-space:pre-wrap">“${esc(x.note)}”</div>
    <div style="font-size:11px;color:var(--subtle)">${esc(it.tname || it.name)}${x.lab ? ` · ${esc(x.lab)}` : ''} · ${esc(fmtShort(parseKey(x.kk)))}</div></div>`;
}
function pickupHTML() {
  const k = S.pickup, F = PU[k], p = lastPickup(k) || {}, log = pickupLog(k);
  const tp = (S.data[curKey()] || {})[puField(k)], todayNote = tp && typeof tp.note === 'string' ? tp.note : '';
  const f = (id, label, val) => `<label style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0"><span style="font-size:12px;color:var(--muted)">${label}</span><input id="${id}" type="text" inputmode="numeric" autocomplete="off" maxlength="12" value="${esc(val)}" style="background:#1F3160;border:1px solid rgba(226,190,98,.25);border-radius:10px;padding:12px;font-size:18px;width:100%;outline:none;text-align:center"></label>`;
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Record pick-up point">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 20px 6px">
      <div><div class="serif" style="font-size:24px">Pick-up point</div><div style="font-size:12px;color:var(--muted)">${esc(ITEM[S.pickup].name)} · where to begin next time.</div></div>
      <button data-a="closeSheet" aria-label="Close" class="rbtn" style="width:34px;height:34px;font-size:16px">✕</button>
    </div>
    <div style="display:flex;gap:10px;padding:12px 20px">${F.map(([x, l], i) => f('pu' + i, l, p[x] || '')).join('')}</div>
    <label style="display:flex;flex-direction:column;gap:6px;padding:0 20px 6px"><span style="font-size:12px;color:var(--muted)">A thought or line to keep <span style="color:var(--subtle)">(optional)</span></span>
      <textarea id="puNote" rows="2" maxlength="400" placeholder="Something from today’s reading you want to remember…" style="width:100%;box-sizing:border-box;font-size:15px">${esc(todayNote)}</textarea></label>
    <div style="display:flex;gap:10px;padding:8px 20px ${log.length ? '6px' : 'calc(env(safe-area-inset-bottom) + 22px)'}">
      <button class="chip" data-a="clearPickup" style="flex:1;padding:14px">Clear</button>
      <button class="primary" data-a="savePickup" style="flex:2;padding:14px">Save</button>
    </div>
    ${log.length ? `<div style="padding:10px 20px calc(env(safe-area-inset-bottom) + 20px)">
      <div class="kicker" style="font-size:11px;margin-bottom:6px">Your reading so far</div>
      <div style="display:flex;flex-direction:column">${log.map(({ kk, lab, note }) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid var(--line);font-size:13px"><span style="color:var(--muted);white-space:nowrap">${esc(fmtShort(parseKey(kk)))}</span><span style="text-align:right">${esc(lab)}</span></div>${note ? `<div class="serif" style="font-size:15px;font-style:italic;line-height:1.35;color:#E9D9A8;padding:0 0 8px;white-space:pre-wrap">“${esc(note)}”</div>` : ''}`).join('')}</div>
    </div>` : ''}
  </div>`;
}
function backupSheetHTML() {
  const head = (title, sub) => `<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 20px 6px"><div><div class="serif" style="font-size:24px">${title}</div><div style="font-size:12px;color:var(--muted);line-height:1.45">${sub}</div></div><button data-a="closeSheet" aria-label="Close" class="rbtn" style="width:34px;height:34px;font-size:16px">✕</button></div>`;
  if (S.sheet === 'posture') return `<div class="sheet" role="dialog" aria-modal="true" aria-label="How to sit">${head('How to sit', 'A reminder before Tense &amp; Relax and 20-20-20')}
    <ul style="margin:6px 0 0;padding:4px 20px calc(env(safe-area-inset-bottom) + 24px) 40px;display:flex;flex-direction:column;gap:10px;font-size:15px;line-height:1.45">
      ${['Feet flat on the floor', 'Spine straight, held away from the back of the chair', 'Chest out, abdomen in', 'Chin parallel to the floor', 'Hands resting where the thighs meet the abdomen', 'Body relaxed', 'Attention gently at the point between the eyebrows'].map(x => `<li>${x}</li>`).join('')}
    </ul></div>`;
  const box = 'width:100%;height:140px;font-size:12px;font-family:ui-monospace,Menlo,monospace;line-height:1.35';
  if (S.sheet === 'copy') return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Copy backup">${head('Copy backup', 'Tap in the box, choose Select All, then Copy. Paste it into Notes or an email to keep it safe.')}
    <div style="padding:10px 20px calc(env(safe-area-inset-bottom) + 22px)"><textarea id="copyBox" readonly style="${box}">${esc(backupText())}</textarea></div></div>`;
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Restore from a backup">${head('Restore from a backup', 'Choose a backup file, or paste a backup you copied into Notes or an email.')}
    <div style="display:flex;flex-direction:column;gap:10px;padding:10px 20px calc(env(safe-area-inset-bottom) + 22px)">
      <button class="chip" data-a="importData" style="padding:14px;font-size:15px">Choose a backup file</button>
      <textarea id="pasteBox" placeholder="…or paste the backup text here" style="${box}"></textarea>
      <button class="primary" data-a="restorePasted" style="padding:14px">Restore from pasted text</button>
    </div></div>`;
}
// past reflections, newest first, grouped into each stretch spent with one virtue; notes first, no scores
function viewJournal() {
  const ents = Object.entries(S.gita.entries || {})
    .filter(([, e]) => e && QUALITIES[e.q] && (typeof e.r === 'number' || (e.note || '').trim()))
    .sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const groups = [];
  for (const [k, e] of ents) {
    const g = groups[groups.length - 1];
    if (g && g.q === e.q && (parseKey(g.last) - parseKey(k)) / 864e5 < CYCLE) { g.items.push([k, e]); g.last = k; }
    else groups.push({ q: e.q, first: k, last: k, items: [[k, e]] });
  }
  const dayLine = ([k, e]) => {
    const o = typeof e.r === 'number' ? OUT[e.r] : null, note = (e.note || '').trim();
    return `<div style="display:flex;flex-direction:column;gap:4px;padding:12px 0;border-top:1px solid var(--line)">
      <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)"><span>${esc(parseKey(k).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }))}</span>
        ${o ? `<span aria-hidden="true" style="width:8px;height:8px;border-radius:4px;background:${o.bg}"></span><span>${o.label}</span>` : ''}</div>
      ${note ? `<p style="margin:0;font-size:15px;line-height:1.5;color:var(--ivory);white-space:pre-wrap">${esc(note)}</p>` : ''}
    </div>`;
  };
  const body = groups.length ? groups.map(g => { const q = QUALITIES[g.q], range = g.first === g.last ? fmtShort(parseKey(g.first)) : `${fmtShort(parseKey(g.last))} – ${fmtShort(parseKey(g.first))}`;
    return `<section class="card" style="padding:16px 18px 4px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding-bottom:10px">
        <div><div class="caps" style="font-size:11px;letter-spacing:.14em;color:var(--gold)">${esc(q.sa)}</div><h2 class="serif" style="margin:0;font-size:24px;line-height:1.15">${esc(q.en)}</h2></div>
        <span class="tnum" style="font-size:12px;color:var(--subtle);white-space:nowrap">${range}</span></div>
      ${g.items.map(dayLine).join('')}
    </section>`; }).join('')
    : `<p class="card" style="margin:0;padding:22px 18px;font-size:15px;line-height:1.55;color:var(--muted);text-align:center">Your reflections will appear here as you record them on the Virtues screen.</p>`;
  return `<div class="wrap">
    <header style="display:flex;align-items:center;gap:8px"><button class="ghost" data-a="tab" data-v="gita" aria-label="Back to Virtues" style="width:32px;height:40px;font-size:22px;color:var(--muted)">‹</button><h1 class="title">Past reflections</h1></header>
    ${body}
    <p style="margin:0 4px;font-size:12px;line-height:1.5;color:var(--subtle)">To change a reflection from the last two weeks, tap its day on the Virtues screen. These stay on this phone and are included in your backups.</p>
  </div>`;
}
function pickerHTML() {
  const { idx } = gitaModel();
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Choose a virtue">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 20px 10px">
      <div><div class="serif" style="font-size:24px">Choose a virtue</div><div style="font-size:12px;color:var(--muted)">A new two weeks begins today. The rest follow in order.</div></div>
      <button data-a="closePicker" aria-label="Close" class="rbtn" style="width:34px;height:34px;font-size:16px">✕</button>
    </div>
    <div style="overflow-y:auto;padding:0 12px calc(env(safe-area-inset-bottom) + 24px)">
      ${QUALITIES.map((x, i) => `<button class="qitem" data-a="pickQ" data-v="${i}" aria-current="${i === idx}"><span class="tnum" style="font-size:12px;color:var(--subtle);text-align:right">${i + 1}</span><span style="display:flex;flex-direction:column;gap:1px;min-width:0"><span style="font-size:15px;font-weight:500">${esc(x.en)}</span><span class="caps" style="font-size:11px;letter-spacing:.1em;color:var(--gold-deep)">${esc(x.sa)}</span></span><span style="font-size:11px;color:var(--gold)">${i === idx ? 'Current' : ''}</span></button>`).join('')}
    </div>
  </div>`;
}

// ---------- render ----------
const VIEWS = { today: viewToday, sleep: viewSleep, gita: viewGita, journal: viewJournal, trends: viewTrends, history: viewHistory, settings: viewSettings };
const TABS_ALL = [['today', 'Practice'], ['gita', 'Virtues'], ['sleep', 'Sleep'], ['trends', 'Trends'], ['history', 'History']];
const sleepOn = () => S.settings.sleepOn !== false;
function render() {
  const sc = $('#scroll'), top = sc.scrollTop;
  if (S.tab === 'sleep' && !sleepOn()) S.tab = 'today';
  const TABS = TABS_ALL.filter(([id]) => id !== 'sleep' || sleepOn());
  sc.innerHTML = VIEWS[S.tab]();
  sc.scrollTop = top;
  updateDayBar(); updateSetBar(); updateVBar(); armBloom();
  $('#tabs').innerHTML = TABS.map(([id, l]) => `<button class="${id}" data-a="tab" data-v="${id}" ${(S.tab === 'journal' ? 'gita' : S.tab) === id ? 'aria-current="page"' : ''}><span aria-hidden="true"></span><span>${l}</span></button>`).join('');
  const ov = $('#overlay');
  if (S.picker || S.pickup || S.sheet) { ov.innerHTML = S.sheet ? backupSheetHTML() : S.pickup ? pickupHTML() : pickerHTML(); ov.hidden = false; } else { ov.hidden = true; ov.innerHTML = ''; }
}
function goTab(t) { S.fromSil = false; S.tab = t; S.barSel = null; S.picker = false; S.pickup = false; S.sheet = null; render(); $('#scroll').scrollTop = 0; }

// ---------- actions ----------
const curKey = () => keyOf(dayAt(S.off));
const ITEM = Object.fromEntries(ITEMS.map(it => [it.k, it]));
function gitaSet(patch) {
  const { idx, selKey } = gitaModel();
  const prev = S.gita.entries[selKey] && S.gita.entries[selKey].q === idx ? S.gita.entries[selKey] : { note: '' };
  S.gita = { ...S.gita, entries: { ...S.gita.entries, [selKey]: { ...prev, q: idx, ...patch } } };
  store(GKEY, S.gita);
}
const A = {
  tab: v => goTab(v),
  toTop: () => $('#scroll').scrollTo({ top: 0, behavior: 'smooth' }),
  jumpSec: v => { const h = document.getElementById(v); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  openVirtue: v => { S.gSel = Number(v); goTab('gita'); requestAnimationFrame(() => { const c = $('#reflCard'); if (c) c.scrollIntoView({ block: 'start' }); }); },
  session: v => { S.session = v; render(); },
  prevDay: () => { S.off = Math.max(-59, S.off - 1); render(); },
  nextDay: () => { S.off = Math.min(0, S.off + 1); render(); },
  openDay: v => { const [off, page] = String(v).split('|'); S.off = Number(off); goTab(page || 'today'); },   // Trends' sleep chart opens the Sleep page
  toggle: k => { const d = day(curKey()); if (ITEM[k].daily) return setDaily(curKey(), k, !d[k]); update(curKey(), S.session, { [k]: !d[S.session][k] }); },
  inc: k => { const it = ITEM[k], cur = day(curKey())[S.session]; if (it.type === 'bool') return A.toggle(k); update(curKey(), S.session, { [k]: cur[k] + (it.type === 'mins' ? 5 : 1) }); },
  dec: k => { const it = ITEM[k], cur = day(curKey())[S.session]; update(curKey(), S.session, { [k]: Math.max(0, cur[k] - (it.type === 'mins' ? 5 : 1)) }); },
  toggleHs4: f => { const k = curKey(), t = day(k).hs4; setDaily(k, 'hs4', { ...t, [f]: !t[f] }); },
  setNum: v => {
    const [k, n] = v.split(':'), cur = day(curKey())[S.session][k];
    update(curKey(), S.session, { [k]: cur === Number(n) ? 0 : Number(n) });
  },
  saveSession: () => {
    // celebrate the first save that makes the day complete, including an update to a session saved earlier
    const k = curKey(); S.celebrated = S.celebrated || {};
    update(k, S.session, { savedAt: Date.now() });
    if (isFullDay(day(k)) && !S.celebrated[k]) { S.celebrated[k] = true; celebrate(); if (REDUCED) toast('A complete day of practice'); return; } toast(`${S.session === 'am' ? 'Morning' : 'Evening'} practice saved`); },
  wakeInc: () => { const s = day(curKey()).sleep; sleepSet({ wakeups: Math.min(12, s.wakeups + 1) }); },
  wakeDec: () => { const s = day(curKey()).sleep; sleepSet({ wakeups: Math.max(0, s.wakeups - 1) }); },
  awakeInc: () => { const s = day(curKey()).sleep; sleepSet({ awake: s.awake + 5 }); },
  awakeDec: () => { const s = day(curKey()).sleep; sleepSet({ awake: Math.max(0, s.awake - 5) }); },
  sleepPick: v => { const [f, val] = v.split(':'); sleepSet({ [f]: val }); },
  saveSleep: () => { update(curKey(), 'sleep', { savedAt: Date.now() }); toast('Sleep saved'); },
  goalInc: () => setSettings({ goal: Math.min(600, S.settings.goal + 15) }),
  silGoalInc: () => setSettings({ silenceGoal: Math.min(180, silGoal() + 5) }),
  silGoalDec: () => setSettings({ silenceGoal: Math.max(0, silGoal() - 5) }),
  goalDec: () => setSettings({ goal: Math.max(240, S.settings.goal - 15) }),
  // from the Practice page: open Settings at the silence goal and glow it briefly so the eye finds it
  goSilGoal: () => { goTab('settings'); S.fromSil = true; render(); const r = $('#silGoalRow'); if (!r) return; r.scrollIntoView({ block: 'center' }); r.style.boxShadow = 'inset 0 0 0 2px var(--gold)'; setTimeout(() => { r.style.boxShadow = ''; }, 1800); },
  backSil: () => { goTab('today'); const r = document.querySelector('[aria-label="Sitting in silence, minutes"]'); if (!r) return; r.scrollIntoView({ block: 'center' }); r.style.transition = 'box-shadow .4s'; r.style.boxShadow = 'inset 0 0 0 2px var(--gold)'; setTimeout(() => { r.style.boxShadow = ''; }, 1800); },
  goTechniques: () => { goTab('settings'); const t = $('#techniques'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' }); },
  setReadGoal: v => { const [k, g] = v.split(':'); setSettings({ readGoal: { ...(S.settings.readGoal || {}), [k]: g } }); },
  toggleReadLines: () => setSettings({ readLinesOn: S.settings.readLinesOn === false }),
  toggleSleep: () => setSettings({ sleepOn: S.settings.sleepOn === false }),
  toggleWeekly: w => setSettings({ [w + 'On']: !S.settings[w + 'On'] }),
  setLong: n => { const k = curKey(), v = day(k).long; setDaily(k, 'long', v === Number(n) ? 0 : Number(n)); },
  longMore: () => { const k = curKey(), v = day(k).long; if (v) setDaily(k, 'long', Math.min(16, v + 1)); },
  toggleFast: () => { const k = curKey(); setDaily(k, 'fast', !day(k).fast); },
  setReflect: v => { const [f, n] = v.split(':'), k = curKey(); setDaily(k, f, day(k)[f] === Number(n) ? 0 : Number(n)); },
  toggleFast3: () => { const k = curKey(); setDaily(k, 'fast3', !day(k).fast3); },
  toggleItem: k => { const h = S.settings.hidden || [], ks = [k], off = h.includes(ks[0]);
    setSettings({ hidden: off ? h.filter(x => !ks.includes(x)) : [...h.filter(x => !ks.includes(x)), ...ks] }); },
  gSel: v => { S.gSel = Number(v); render(); },
  goLongTrend: () => { goTab('trends'); requestAnimationFrame(() => { const c = [...document.querySelectorAll('.card')].find(x => x.textContent.startsWith('Long meditation')); if (c) c.scrollIntoView({ block: 'center' }); }); },
  barTap: v => { const [id, i] = v.split(':'); S.barSel = S.barSel && S.barSel.id === id && S.barSel.i === +i ? null : { id, i: +i }; render(); },
  gSelUp: v => { S.gSel = Number(v); render(); const c = $('#reflCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  gitaR: v => {
    const { rOf, selKey } = gitaModel(), was = rOf(selKey);
    gitaSet({ r: Number(v) }); render();
    if (Number(v) === 3 && was !== 3) triumphBurst();
  },
  openPicker: () => { S.picker = true; render(); },
  closePicker: () => { S.picker = false; render(); },
  exitDemo: () => { location.href = location.pathname; },
  // opening the review brings it up near the top of the screen, so it isn't left hidden at the bottom edge
  toggleReview: () => { S.review = !S.review; render(); const b = $('[data-a="toggleReview"]'); if (S.review && b && b.scrollIntoView) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  closeSheet: () => { S.picker = false; S.pickup = false; S.sheet = null; render(); },
  openPickup: k => { S.pickup = PU[k] ? k : 'lessons'; render(); const f = $('#pu0'); if (f) f.focus(); },
  savePickup: () => {
    const k = S.pickup, val = id => ($('#' + id) ? $('#' + id).value.trim() : '');
    const p = Object.fromEntries(PU[k].map(([x], i) => [x, val('pu' + i)]));
    const note = $('#puNote') ? $('#puNote').value.trim() : ''; if (note) p.note = note;
    S.pickup = false; setDaily(curKey(), puField(k), p);
    toast('Pick-up point saved');
  },
  clearPickup: () => { const k = S.pickup; S.pickup = false; setDaily(curKey(), puField(k), Object.fromEntries(PU[k].map(([x]) => [x, '']))); toast('Pick-up point cleared'); },
  stepNum: v => { const [k, n] = v.split(':'), cur = day(curKey())[S.session][k]; update(curKey(), S.session, { [k]: Math.max(0, Math.min(999, cur + Number(n))) }); },
  pickQ: v => {
    const i = Number(v), { idx } = gitaModel();
    S.picker = false;
    if (i !== idx) {
      const { startOff } = gitaModel();
      const starts = { ...(S.gita.starts || {}), [idx]: keyOf(dayAt(startOff)) };
      S.gita = { ...S.gita, starts };
      const off = resumeOff(i), startKey = keyOf(dayAt(off));
      S.gita = { ...S.gita, anchor: startKey, anchorIdx: i, starts: { ...starts, [i]: startKey } }; S.gSel = 0; store(GKEY, S.gita);
      toast(off < 0 ? `Back to ${QUALITIES[i].en} · day ${1 - off} of ${CYCLE}` : `${QUALITIES[i].en} begins today`);
    }
    render(); $('#scroll').scrollTop = 0;
  },
  exportData: () => {
    const name = `meditation-backup-${keyOf(new Date())}.txt`;
    const file = new File([backupText()], name, { type: 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'Meditation backup' }).catch(() => {}); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  copyBackup: async () => {
    const txt = backupText();
    try { await navigator.clipboard.writeText(txt); toast('Backup copied — paste it into Notes or an email'); }
    catch (e) { S.sheet = 'copy'; render(); const t = $('#copyBox'); if (t) { t.focus(); t.select(); } }
  },
  openPosture: () => { S.sheet = 'posture'; render(); },
  openRestore: () => { S.sheet = 'restore'; render(); },
  restorePasted: () => { const t = $('#pasteBox'); if (t && t.value.trim()) restoreFrom(t.value); },
  importData: () => { S.sheet = null; render(); $('#importFile').click(); },
  eraseData: () => {
    if (!confirm('Erase all practice, sleep and Gita entries on this phone? This cannot be undone.')) return;
    S.data = {}; S.gita = freshGita(); S.gSel = 0; store(PKEY, S.data); store(GKEY, S.gita); render(); toast('All entries erased');
  },
};

$('#scroll').addEventListener('scroll', () => { updateDayBar(); updateSetBar(); updateVBar(); }, { passive: true });
document.addEventListener('click', e => {
  if (e.target.id === 'overlay') { A.closeSheet(); return; }
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled || !A[el.dataset.a]) return;
  A[el.dataset.a](el.dataset.v, el);
});
document.addEventListener('change', e => {
  const c = e.target.dataset && e.target.dataset.c; if (!c) return;
  if (c === 'wake' || c === 'bedT') { if (e.target.value) sleepSet({ [c]: e.target.value }); }
  else if (c === 'lastBed') { if (e.target.value) { update(prevKey(curKey()), 'sleep', { bedT: e.target.value }, false); sleepSet({}); } }
  else if (c === 'gitaR') A.gitaR(e.target.value);
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.i === 'affirmText') commitAffirmation(); });
document.addEventListener('input', e => {
  const i = e.target.dataset && e.target.dataset.i; if (!i) return;
  if (i === 'sleepNotes') sleepSet({ notes: e.target.value }, false);
  else if (i === 'gitaNote') gitaSet({ note: e.target.value });
  else if (i === 'otherTitle') { S.settings = { ...S.settings, otherTitle: e.target.value }; store(SKEY, S.settings); }
  else if (i === 'affirmText') { S.settings = { ...S.settings, affirmation: e.target.value }; store(SKEY, S.settings); }
  else if (i === 'gitaRLive') { const o = OUT[Number(e.target.value)]; const t = $('#outTitle'), s = $('#outSub'); if (t) { t.textContent = o.title; t.style.color = o.tc; } if (s) s.textContent = o.sub; e.target.style.opacity = 1; e.target.style.setProperty('--fill', `${Number(e.target.value) / 3 * 100}%`); }
});
function backupText() {
  return JSON.stringify({ app: 'my-meditation-progress', v: 1, exportedAt: new Date().toISOString(), practice: S.data, settings: S.settings, gita: S.gita });
}
function restoreFrom(txt) {
  let d;
  try { const start = txt.indexOf('{'); d = JSON.parse(txt.slice(start, txt.lastIndexOf('}') + 1)); } catch (e) { d = null; }
  if (!d || d.app !== 'my-meditation-progress' || typeof d.practice !== 'object' || !d.gita || !d.gita.anchor) { toast('That isn’t a backup from this app'); return; }
  if (!confirm(`Replace everything on this phone with the backup from ${String(d.exportedAt || '').slice(0, 10) || 'that file'}?`)) return;
  S.data = d.practice || {}; S.settings = normalizeSettings({ ...defaultSettings(), ...(d.settings || {}) }); S.gita = d.gita; S.gSel = 0; S.sheet = null;
  store(PKEY, S.data); store(SKEY, S.settings); store(GKEY, S.gita); render(); toast('Backup restored');
}
$('#importFile').setAttribute('accept', '.txt,.json,text/plain,application/json');
$('#importFile').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (f) restoreFrom(await f.text());
});
// a new day while the app sat open in the background
let lastDay = keyOf(new Date());
document.addEventListener('visibilitychange', () => { if (!document.hidden && keyOf(new Date()) !== lastDay) { lastDay = keyOf(new Date()); S.off = 0; S.gSel = 0; render(); } });

repairGita();
if (DEMO) {
  const bar = document.createElement('div');
  bar.setAttribute('role', 'note');
  bar.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:12px;padding:7px 12px;background:#E2BE62;color:#1A1608;font-size:13px;font-weight:600';
  bar.innerHTML = '<span>Demo · sample entries only</span><button data-a="exitDemo" style="border:1px solid rgba(26,22,8,.4);background:transparent;color:#1A1608;border-radius:12px;padding:4px 10px;font-size:12px;font-weight:600;white-space:nowrap">Exit demo</button>';
  $('#app').insertBefore(bar, $('#tabs'));
}
if (PREVIEW) {
  const bar = document.createElement('div');
  bar.setAttribute('role', 'note');
  bar.style.cssText = 'padding:6px 12px;background:#8FB3E8;color:#0E1A36;font-size:12px;font-weight:600;text-align:center';
  bar.textContent = DEMO ? 'Preview of new features · sample entries' : 'Preview of new features · kept apart from your real record';
  $('#app').insertBefore(bar, $('#scroll'));
}
// opened in the browser (not from the Home Screen) on a phone: a small note on how to keep the app; × hides it for good
(() => {
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const force = new URLSearchParams(location.search).has('installnote');   // for testing on a computer
  const OFF = NS + 'installNoteOff';
  if (!force && (standalone || DEMO || !(ios || android) || localStorage.getItem(OFF))) return;
  const b = t => `<b style="color:#F4D98A;font-weight:600;white-space:nowrap">${t}</b>`;
  const steps = android && !ios ? `tap ${b('⋮')} at the top right, then ${b('Add to Home screen')}.`
    : `tap ${b('•••')} at the bottom, then ${b('Share')}, then ${b('Add to Home Screen')}.`;
  const note = document.createElement('div');
  note.setAttribute('role', 'note');
  note.style.cssText = 'display:flex;align-items:center;gap:10px;margin:calc(env(safe-area-inset-top) + 8px) 12px 0;padding:10px 6px 10px 14px;border:1px solid rgba(226,190,98,.55);border-radius:14px;background:rgba(226,190,98,.12);color:#EDE6D3;font-size:14px;line-height:1.45';
  note.innerHTML = `<span aria-hidden="true" style="font-size:20px;color:#F4D98A">✦</span><span style="flex:1">To keep this app on your phone, ${steps}</span>
    <button aria-label="Close this note" style="flex:none;width:40px;height:40px;border:none;background:transparent;color:#ACB2C8;font-size:22px;line-height:1">×</button>`;
  note.querySelector('button').addEventListener('click', () => { try { localStorage.setItem(OFF, '1'); } catch (e) {} note.remove(); });
  $('#app').insertBefore(note, $('#scroll'));
})();
render();
if (!PREVIEW && 'serviceWorker' in navigator && location.protocol === 'https:') {
  // when a new version takes over, show it at once (only when an older one was running, not on the very first visit)
  const hadOld = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadOld && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
}
