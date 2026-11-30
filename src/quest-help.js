/**
 * Help with the two choices a player cannot look up: how challenging a quest is for them,
 * and which attribute it trains. Pure, unit tested. The player always has the last word.
 */

/* ---------- difficulty: it is relative to the player, so it is asked, then checked against data ---------- */

/** How often it already happens, how much effort it takes, how sure they are on a tired day. */
export const DIFF_QUESTIONS = ['often', 'effort', 'sure'];

/**
 * Each answer is 0 (easier), 1 or 2 (harder). Returns null until all are answered.
 * `shrink` is set when everything points to "too much": a smaller target is the better start.
 */
export function suggestDiff(answers) {
  const values = DIFF_QUESTIONS.map((q) => (answers[q] === '' || answers[q] == null ? NaN : Number(answers[q])));
  if (!values.every((v) => [0, 1, 2].includes(v))) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return { diff: sum <= 1 ? 1 : sum <= 4 ? 2 : 3, shrink: sum === 6 };
}

/** Days looked back at once a quest has been on the list long enough. */
export const LOOKBACK = 14;

/** What the last two weeks say: done on 12 days or more is easy by now, on 6 or fewer it is too big. */
export const observed = (done) => (done >= 12 ? 'easy' : done <= 6 ? 'big' : 'right');

/* ---------- attribute: guessed from the name, in English and Indonesian ---------- */

const WORDS = {
  vit: `olahraga lari berlari jogging joging push-up pushup sit-up squat plank gym renang berenang sepeda bersepeda jalan_kaki senam
    peregangan stretching tidur begadang bangun_pagi minum_air air_putih minum makan sayur buah vitamin mandi sehat gula soda rokok merokok
    camilan ngemil gorengan workout exercise run running walk swim sleep water drink healthy diet snack smoke smoking sugar yoga`,
  ilm: `baca membaca buku belajar kursus kuliah pelajaran bahasa kosakata riset hafalan latihan_soal
    read reading book study learn learning course lesson vocabulary research duolingo`,
  fok: `fokus deep_work pomodoro scroll scrolling ponsel handphone notifikasi sosmed medsos media_sosial tiktok instagram youtube netflix
    main_game game kerja bekerja rencana prioritas tunda menunda multitasking
    focus phone notification social_media procrastinate procrastinating planning to-do`,
  jiw: `meditasi ibadah sholat salat shalat doa berdoa ngaji mengaji quran al-quran alkitab dzikir zikir syukur bersyukur jurnal muhasabah
    keluarga orang_tua ortu telepon_ibu napas pernapasan marah mengeluh
    meditate meditation pray prayer bible gratitude journal journaling family parents breathe breathing complain anger`,
  kar: `menulis nulis tulis tulisan gambar menggambar melukis desain design ngoding koding coding code konten content posting upload
    portofolio portfolio nabung menabung tabung investasi pengeluaran belanja jualan bisnis usaha gitar piano musik masak memasak
    write writing draw drawing paint create build ship save_money saving spending shopping guitar cooking`,
};

const escape = (word) => word.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&').replace(/_/g, '[\\s-]+');
/* short words must stand alone; longer ones may carry an ending, as in "membacakan" */
const PATTERNS = Object.entries(WORDS).flatMap(([attr, list]) => list.trim().split(/\s+/).map((word) => ({
  attr,
  length: word.length,
  test: new RegExp(`(?:^|[^a-z])${escape(word)}${word.length <= 3 ? '(?![a-z])' : ''}`),
})));

/**
 * The attribute that the words in a name point to, or null when none do.
 * More matching words win; between equals, the longer (more specific) match.
 */
export function suggestAttr(name) {
  const text = String(name || '').toLowerCase();
  const score = {};
  for (const { attr, length, test } of PATTERNS) {
    if (test.test(text)) score[attr] = (score[attr] || 0) + 100 + length;
  }
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}
