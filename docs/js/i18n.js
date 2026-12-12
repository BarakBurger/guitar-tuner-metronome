// Translation. One flat catalogue per language, English first and complete; everything else
// falls back to English key by key, so a half finished language is usable rather than broken.
//
// Markup carries data-i18n="key" for text and data-i18n-attr="attr:key,attr:key" for the
// attributes nobody sees but a screen reader reads out. Code asks for t('key').

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'العربية', rtl: true },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'he', name: 'עברית', rtl: true },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'it', name: 'Italiano' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'pt', name: 'Português' },
  { code: 'ru', name: 'Русский' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'uk', name: 'Українська' },
  { code: 'zh', name: '中文' },
];

export const CATALOGUE = { en: {
  // nav and shell
  'nav.tuner': 'Tuner',
  'nav.metronome': 'Metro',
  'nav.riffs': 'Riffs',
  'nav.ear': 'Ear',
  'nav.chords': 'Chords',
  'nav.label': 'Tools',
  'title.tuner': 'Tuner',
  'title.metronome': 'Metronome',
  'title.riffs': 'Riffs and chord changes',
  'title.ear': 'Interval trainer',
  'title.chords': 'Chord book',
  'shell.skip': 'Skip to the tool',
  'shell.about': 'About',
  'shell.language': 'Language',

  // tuner
  'tuner.tuning': 'Tuning',
  'tuner.reference': 'Reference A',
  'tuner.lower': 'Lower the reference pitch by one hertz',
  'tuner.raise': 'Raise the reference pitch by one hertz',
  'tuner.nosignal': 'no signal',
  'tuner.cents': 'cents',
  'tuner.press': 'Press Listen and play one string at a time.',
  'tuner.listen': 'Listen',
  'tuner.stop': 'Stop',
  'tuner.listening': 'Listening. Play one string and let it ring.',
  'tuner.ring': 'Play one string and let it ring.',
  'tuner.stopped': 'Stopped. The microphone is off.',
  'tuner.privacy': 'The microphone is read on your device and never leaves it. Nothing is recorded, stored or sent anywhere.',
  'tuner.meter.idle': 'Tuning meter. Not listening yet.',
  'tuner.meter.none': 'Tuning meter. No note detected.',
  'tuner.meter': 'Tuning meter.',
  'tuner.intune': '{note} is in tune.',
  'tuner.flat': '{note} is {cents} cents flat. Tighten it.',
  'tuner.sharp': '{note} is {cents} cents sharp. Loosen it.',
  'tuner.chromatic': 'Chromatic: it names whatever note it hears.',
  'tuner.blocked': 'The microphone was blocked. Allow it for this page in your browser settings, then press Listen again.',
  'tuner.nomic': 'No microphone was available. Check that one is connected and not in use by another app, then press Listen again.',

  // drone
  'drone.title': 'Drone',
  'drone.lede': 'A steady reference pitch to tune against by ear, or to practise intonation over.',
  'drone.pitch': 'Reference pitch',
  'drone.octave': 'Octave',
  'drone.tone': 'Tone',
  'drone.sine': 'Pure (sine)',
  'drone.triangle': 'Soft (triangle)',
  'drone.saw': 'Rich (saw)',
  'drone.volume': 'Volume',
  'drone.play': 'Play',
  'drone.stop': 'Stop',
  'drone.silent': 'Silent.',
  'drone.playing': 'Playing {note} at {hz} hertz.',

  // metronome
  'metro.bpm': 'BPM',
  'metro.tempo': 'Tempo in beats per minute',
  'metro.slower': 'Slower by one beat per minute',
  'metro.faster': 'Faster by one beat per minute',
  'metro.beats': 'Beats per bar',
  'metro.subdivision': 'Subdivision',
  'metro.quarter': 'Quarter notes',
  'metro.eighth': 'Eighth notes',
  'metro.triplet': 'Triplets',
  'metro.sixteenth': 'Sixteenth notes',
  'metro.start': 'Start',
  'metro.stop': 'Stop',
  'metro.tap': 'Tap tempo',
  'metro.taphint': 'Tap four times in time to set the tempo.',
  'metro.tapmore': 'Keep tapping in time.',
  'metro.tapset': 'Set from {count} taps. Keep going to refine it.',
  'metro.bar': '{count} beats in the bar, the first accented',
  'metro.bar.label': 'Beats in the bar',

  // riffs
  'riff.exercise': 'Exercise',
  'riff.tempo': 'Riff tempo in beats per minute',
  'riff.slower': 'Slower by five beats per minute',
  'riff.faster': 'Faster by five beats per minute',
  'riff.click': 'Metronome click',
  'riff.notes': 'Play the notes',
  'riff.loop': 'Loop',
  'riff.play': 'Play',
  'riff.stop': 'Stop',
  'riff.pick': 'Pick an exercise and press Play.',
  'riff.countin': 'Counting in one bar, then {name} at {bpm} BPM.',
  'riff.playing': 'Playing {name} at {bpm} BPM.',
  'riff.finished': 'Finished.',
  'riff.stopped': 'Stopped.',
  'riff.tab': 'Tablature',
  'riff.own': 'Paste your own tab',
  'riff.ownhint': 'Paste six lines of standard ASCII tab, lowest string last or first, and it will be played at the tempo above. Every note gets the same length, which is what you want for a timing drill. Your tab stays in this browser.',
  'riff.yourtab': 'Your tab',
  'riff.usetab': 'Use this tab',
  'riff.loaded': 'Your tab is loaded. Press Play.',
  'riff.bars': '{count} bars',
  'riff.bar1': '1 bar',
  'riff.group.drill': 'Drills',
  'riff.group.ours': 'Written for this app',
  'riff.group.classical': 'Out of copyright',
  'riff.group.yours': 'Yours',
  'riff.err.sixlines': 'That needs six lines of tab, one per string, each with dashes between the notes.',
  'riff.err.nofrets': 'No fret numbers were found in that tab.',
  'riff.err.toolong': 'That is longer than 256 notes. Paste a section of it instead.',

  // chord changes
  'prog.title': 'Chord changes',
  'prog.lede': 'Type a progression and it counts you through it. The next shape stays on screen the whole time, because the change is the part that needs practising, not the chord.',
  'prog.yours': 'Your chords',
  'prog.presets': 'Common progressions',
  'prog.list': 'The progression',
  'prog.now': 'Now',
  'prog.next': 'Next',
  'prog.barseach': 'Bars on each chord',
  'prog.tempo': 'Chord change tempo in beats per minute',
  'prog.tempo.label': 'Tempo',
  'prog.strum': 'Strum each chord',
  'prog.play': 'Play',
  'prog.stop': 'Stop',
  'prog.changein': 'change in {count}',
  'prog.changenow': 'change now',
  'prog.empty': 'Type some chords first, for example: Am F C G',
  'prog.unknown': 'I could not read "{text}". Try something like Am, F, C, G7 or Dsus4.',

  // ear trainer
  'ear.lede': 'Two notes play. Name the distance between them.',
  'ear.range': 'Range',
  'ear.easy': 'Easy: 5 common intervals',
  'ear.all': 'All 12 intervals',
  'ear.direction': 'Direction',
  'ear.up': 'Upwards',
  'ear.down': 'Downwards',
  'ear.mixed': 'Mixed',
  'ear.new': 'New interval',
  'ear.again': 'Play again',
  'ear.answer': 'Your answer',
  'ear.start': 'Press New interval to start.',
  'ear.playup': 'Playing upwards. Which interval?',
  'ear.playdown': 'Playing downwards. Which interval?',
  'ear.right': 'Right. Press New interval to go again.',
  'ear.wrong': 'No, that was {article} {name}. Press New interval to go again.',
  'ear.score': '{right} right out of {asked}',

  // chord book
  'chord.search': 'Search',
  'chord.searchhint': 'Type a chord name, or pick one below. Sharps and flats both work.',
  'chord.root': 'Root',
  'chord.type': 'Type',
  'chord.hear': 'Hear it',
  'chord.hint': 'Fingerings are the common open and barre shapes. An x means do not play that string, an o means play it open.',
  'chord.notfound': 'No chord called "{text}". Try a root and a type, like Cmaj7, F#m or Bb7.',
  'chord.diagram': '{name} fingering, lowest string first: {frets}',

  // chord type names
  'type.maj': 'Major',
  'type.min': 'Minor',
  'type.dom7': 'Dominant 7th',
  'type.maj7': 'Major 7th',
  'type.min7': 'Minor 7th',
  'type.sus4': 'Suspended 4th',

  // interval names
  'int.1': 'Minor 2nd',  'int.2': 'Major 2nd',  'int.3': 'Minor 3rd',
  'int.4': 'Major 3rd',  'int.5': 'Perfect 4th', 'int.6': 'Tritone',
  'int.7': 'Perfect 5th','int.8': 'Minor 6th',  'int.9': 'Major 6th',
  'int.10': 'Minor 7th', 'int.11': 'Major 7th', 'int.12': 'Octave',

  // tunings
  'tune.standard': 'Guitar, standard (E A D G B E)',
  'tune.dropd': 'Guitar, drop D (D A D G B E)',
  'tune.halfstep': 'Guitar, half step down',
  'tune.fullstep': 'Guitar, full step down',
  'tune.openg': 'Guitar, open G (D G D G B D)',
  'tune.opend': 'Guitar, open D (D A D F♯ A D)',
  'tune.dadgad': 'Guitar, DADGAD',
  'tune.bass': 'Bass, 4 string (E A D G)',
  'tune.bass5': 'Bass, 5 string (B E A D G)',
  'tune.ukulele': 'Ukulele, standard (G C E A)',
  'tune.chromatic': 'Chromatic (any note)',

  // about
  'about.title': 'About this app',
  'about.what': 'Five free tools for practising: a tuner with a drone, a metronome, a riff trainer, an interval trainer and a chord book. Everything runs on your device. There is no account, no tracking and no server, and the microphone is read locally and never leaves it.',
  'about.copyright': 'The riff trainer ships original exercises and traditional tunes that are out of copyright. Tablature of copyrighted songs needs a licence from the music publisher, so none is included. Paste your own instead.',
  'about.made': 'Made by the people behind CMeIn.',
  'about.privacy': 'Privacy',
  'about.source': 'Source on GitHub',
  'about.close': 'Close',
}, he: {
  "nav.tuner": "מצמד",
  "nav.metronome": "מטרונום",
  "nav.riffs": "ריפים",
  "nav.ear": "אוזן",
  "nav.chords": "אקורדים",
  "nav.label": "כלים",
  "title.tuner": "מצמד",
  "title.metronome": "מטרונום",
  "title.riffs": "ריפים ומעברי אקורדים",
  "title.ear": "מאמן אינטרוולים",
  "title.chords": "ספר אקורדים",
  "shell.skip": "דילוג אל הכלי",
  "shell.about": "אודות",
  "shell.language": "שפה",
  "tuner.tuning": "כיוון",
  "tuner.reference": "ייחוס לה",
  "tuner.lower": "הנמכת גובה הייחוס בהרץ אחד",
  "tuner.raise": "הגבהת גובה הייחוס בהרץ אחד",
  "tuner.nosignal": "אין אות",
  "tuner.cents": "סנטים",
  "tuner.press": "לחצו האזן ונגנו מיתר אחד בכל פעם.",
  "tuner.listen": "האזן",
  "tuner.stop": "עצור",
  "tuner.listening": "מאזין. נגנו מיתר אחד ותנו לו לצלצל.",
  "tuner.ring": "נגנו מיתר אחד ותנו לו לצלצל.",
  "tuner.stopped": "נעצר. המיקרופון כבוי.",
  "tuner.privacy": "המיקרופון נקרא במכשיר שלכם ואינו יוצא ממנו. שום דבר לא מוקלט, לא נשמר ולא נשלח לשום מקום.",
  "tuner.meter.idle": "מד כיוון. עדיין לא מאזין.",
  "tuner.meter.none": "מד כיוון. לא זוהה צליל.",
  "tuner.meter": "מד כיוון.",
  "tuner.intune": "{note} מכוון.",
  "tuner.flat": "{note} נמוך ב־{cents} סנטים. הדקו אותו.",
  "tuner.sharp": "{note} גבוה ב־{cents} סנטים. שחררו אותו.",
  "tuner.chromatic": "כרומטי: הוא מזהה כל צליל שהוא שומע.",
  "tuner.blocked": "המיקרופון נחסם. אשרו אותו לדף הזה בהגדרות הדפדפן ולחצו האזן שוב.",
  "tuner.nomic": "לא נמצא מיקרופון. ודאו שהוא מחובר ושאפליקציה אחרת אינה משתמשת בו, ולחצו האזן שוב.",
  "drone.title": "צליל רקע",
  "drone.lede": "גובה ייחוס קבוע לכיוון לפי האוזן, או לתרגול אינטונציה מעליו.",
  "drone.pitch": "גובה ייחוס",
  "drone.octave": "אוקטבה",
  "drone.tone": "גוון",
  "drone.sine": "נקי (סינוס)",
  "drone.triangle": "רך (משולש)",
  "drone.saw": "עשיר (מסור)",
  "drone.volume": "עוצמה",
  "drone.play": "נגן",
  "drone.stop": "עצור",
  "drone.silent": "שקט.",
  "drone.playing": "מנגן {note} ב־{hz} הרץ.",
  "metro.bpm": "פעימות לדקה",
  "metro.tempo": "קצב בפעימות לדקה",
  "metro.slower": "איטי יותר בפעימה אחת לדקה",
  "metro.faster": "מהיר יותר בפעימה אחת לדקה",
  "metro.beats": "פעימות בתיבה",
  "metro.subdivision": "חלוקה",
  "metro.quarter": "רבעים",
  "metro.eighth": "שמיניות",
  "metro.triplet": "טריולות",
  "metro.sixteenth": "שש־עשריות",
  "metro.start": "התחל",
  "metro.stop": "עצור",
  "metro.tap": "הקשת קצב",
  "metro.taphint": "הקישו ארבע פעמים בקצב כדי לקבוע אותו.",
  "metro.tapmore": "המשיכו להקיש בקצב.",
  "metro.tapset": "נקבע לפי {count} הקשות. המשיכו כדי לדייק.",
  "metro.bar": "{count} פעימות בתיבה, הראשונה מודגשת",
  "metro.bar.label": "פעימות בתיבה",
  "riff.exercise": "תרגיל",
  "riff.tempo": "קצב הריף בפעימות לדקה",
  "riff.slower": "איטי יותר בחמש פעימות לדקה",
  "riff.faster": "מהיר יותר בחמש פעימות לדקה",
  "riff.click": "קליק מטרונום",
  "riff.notes": "נגן את התווים",
  "riff.loop": "לולאה",
  "riff.play": "נגן",
  "riff.stop": "עצור",
  "riff.pick": "בחרו תרגיל ולחצו נגן.",
  "riff.countin": "ספירה של תיבה אחת, ואז {name} ב־{bpm} פעימות לדקה.",
  "riff.playing": "מנגן {name} ב־{bpm} פעימות לדקה.",
  "riff.finished": "הסתיים.",
  "riff.stopped": "נעצר.",
  "riff.tab": "טאבים",
  "riff.own": "הדביקו טאב משלכם",
  "riff.ownhint": "הדביקו שש שורות של טאב ASCII רגיל, המיתר הנמוך ראשון או אחרון, והוא ינוגן בקצב שלמעלה. כל תו מקבל אורך זהה, וזה בדיוק מה שצריך לתרגול תזמון. הטאב שלכם נשאר בדפדפן הזה.",
  "riff.yourtab": "הטאב שלכם",
  "riff.usetab": "השתמש בטאב הזה",
  "riff.loaded": "הטאב שלכם נטען. לחצו נגן.",
  "riff.bars": "{count} תיבות",
  "riff.bar1": "תיבה אחת",
  "riff.group.drill": "תרגילים",
  "riff.group.ours": "נכתב לאפליקציה הזאת",
  "riff.group.classical": "ללא זכויות יוצרים",
  "riff.group.yours": "שלכם",
  "riff.err.sixlines": "צריך שש שורות של טאב, אחת לכל מיתר, עם מקפים בין התווים.",
  "riff.err.nofrets": "לא נמצאו מספרי סריגים בטאב הזה.",
  "riff.err.toolong": "זה ארוך מ־256 תווים. הדביקו קטע ממנו במקום.",
  "prog.title": "מעברי אקורדים",
  "prog.lede": "כתבו רצף אקורדים והוא יספור אתכם דרכו. האקורד הבא נשאר על המסך כל הזמן, כי המעבר הוא מה שצריך תרגול ולא האקורד.",
  "prog.yours": "האקורדים שלכם",
  "prog.presets": "רצפים נפוצים",
  "prog.list": "הרצף",
  "prog.now": "עכשיו",
  "prog.next": "הבא",
  "prog.barseach": "תיבות לכל אקורד",
  "prog.tempo": "קצב מעברי האקורדים בפעימות לדקה",
  "prog.tempo.label": "קצב",
  "prog.strum": "פרוט לכל אקורד",
  "prog.play": "נגן",
  "prog.stop": "עצור",
  "prog.changein": "מעבר בעוד {count}",
  "prog.changenow": "מעבר עכשיו",
  "prog.empty": "כתבו קודם אקורדים, למשל: Am F C G",
  "prog.unknown": "לא הצלחתי לקרוא את \"{text}\". נסו משהו כמו Am, F, C, G7 או Dsus4.",
  "ear.lede": "שני צלילים מתנגנים. נקבו במרחק ביניהם.",
  "ear.range": "טווח",
  "ear.easy": "קל: 5 אינטרוולים נפוצים",
  "ear.all": "כל 12 האינטרוולים",
  "ear.direction": "כיוון",
  "ear.up": "כלפי מעלה",
  "ear.down": "כלפי מטה",
  "ear.mixed": "מעורב",
  "ear.new": "אינטרוול חדש",
  "ear.again": "נגן שוב",
  "ear.answer": "התשובה שלכם",
  "ear.start": "לחצו אינטרוול חדש כדי להתחיל.",
  "ear.playup": "מנגן כלפי מעלה. איזה אינטרוול?",
  "ear.playdown": "מנגן כלפי מטה. איזה אינטרוול?",
  "ear.right": "נכון. לחצו אינטרוול חדש לסיבוב נוסף.",
  "ear.wrong": "לא, זה היה {name}. לחצו אינטרוול חדש לסיבוב נוסף.",
  "ear.score": "{right} נכונים מתוך {asked}",
  "chord.search": "חיפוש",
  "chord.searchhint": "הקלידו שם אקורד, או בחרו אחד למטה. דיאזים ובמול שניהם עובדים.",
  "chord.root": "יסוד",
  "chord.type": "סוג",
  "chord.hear": "השמע",
  "chord.hint": "האצבועים הם הצורות הפתוחות והבארה הנפוצות. x פירושו לא לנגן את המיתר, ו־o פירושו לנגן אותו פתוח.",
  "chord.notfound": "אין אקורד בשם \"{text}\". נסו יסוד וסוג, כמו Cmaj7, F#m או Bb7.",
  "chord.diagram": "אצבוע {name}, מהמיתר הנמוך: {frets}",
  "type.maj": "מז׳ור",
  "type.min": "מינור",
  "type.dom7": "דומיננטי 7",
  "type.maj7": "מז׳ור 7",
  "type.min7": "מינור 7",
  "type.sus4": "סוס 4",
  "int.1": "סקונדה קטנה",
  "int.2": "סקונדה גדולה",
  "int.3": "טרצה קטנה",
  "int.4": "טרצה גדולה",
  "int.5": "קוורטה",
  "int.6": "טריטון",
  "int.7": "קווינטה",
  "int.8": "סקסטה קטנה",
  "int.9": "סקסטה גדולה",
  "int.10": "ספטימה קטנה",
  "int.11": "ספטימה גדולה",
  "int.12": "אוקטבה",
  "tune.standard": "גיטרה, רגיל (E A D G B E)",
  "tune.dropd": "גיטרה, דרופ D (D A D G B E)",
  "tune.halfstep": "גיטרה, חצי טון למטה",
  "tune.fullstep": "גיטרה, טון שלם למטה",
  "tune.openg": "גיטרה, אופן G (D G D G B D)",
  "tune.opend": "גיטרה, אופן D (D A D F♯ A D)",
  "tune.dadgad": "גיטרה, DADGAD",
  "tune.bass": "בס, 4 מיתרים (E A D G)",
  "tune.bass5": "בס, 5 מיתרים (B E A D G)",
  "tune.ukulele": "יוקלילי, רגיל (G C E A)",
  "tune.chromatic": "כרומטי (כל צליל)",
  "about.title": "על האפליקציה",
  "about.what": "חמישה כלי תרגול חינמיים: מצמד עם צליל רקע, מטרונום, מאמן ריפים, מאמן אינטרוולים וספר אקורדים. הכול רץ במכשיר שלכם. אין חשבון, אין מעקב ואין שרת, והמיקרופון נקרא מקומית ואינו יוצא מהמכשיר.",
  "about.copyright": "מאמן הריפים כולל תרגילים מקוריים ומנגינות מסורתיות שפג תוקף זכויות היוצרים שלהן. טאבים של שירים מוגנים דורשים רישיון מהמו״ל, ולכן אין כאן אף אחד מהם. הדביקו משלכם במקום.",
  "about.made": "נבנה על ידי האנשים שמאחורי CMeIn.",
  "about.privacy": "פרטיות",
  "about.source": "הקוד בגיטהאב",
  "about.close": "סגור",
} };

let current = 'en';

function detect() {
  if (typeof navigator === 'undefined') return 'en';
  try {
    const saved = JSON.parse(localStorage.getItem('guitar-tuner-metronome') || '{}').lang;
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch { /* storage off */ }
  const tags = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const tag of tags) {
    const base = String(tag).toLowerCase().split('-')[0];
    // Hebrew and Indonesian have each been renamed once; old browsers still send the old tag.
    const code = { iw: 'he', in: 'id', ji: 'yi' }[base] || base;
    if (LANGUAGES.some((l) => l.code === code)) return code;
  }
  return 'en';
}

export function setLanguage(code) {
  current = LANGUAGES.some((l) => l.code === code) ? code : 'en';
  const lang = LANGUAGES.find((l) => l.code === current);
  // Guarded so the catalogue can be loaded and checked outside a browser.
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    document.documentElement.dir = lang && lang.rtl ? 'rtl' : 'ltr';
  }
  return current;
}

export function language() { return current; }
export function isRtl() { const l = LANGUAGES.find((x) => x.code === current); return !!(l && l.rtl); }

/** Look up a key, fill {placeholders}, and fall back to English for anything not translated. */
export function t(key, vars) {
  const table = CATALOGUE[current] || {};
  let out = table[key];
  if (out === undefined) out = CATALOGUE.en[key];
  if (out === undefined) return key;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split('{' + k + '}').join(String(v));
  return out;
}

/** Apply the catalogue to everything in the document that is marked up for it. */
export function translateDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(',').forEach((pair) => {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
    });
  });
}

if (typeof document !== 'undefined') setLanguage(detect());
