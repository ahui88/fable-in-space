// ─────────────────────────────────────────────────────────────────────────────
// FEELING DATA — how every line is meant, for the actor who says it.
//
// One feeling, or several with > between them: spread over the sentences, in order.
// "happy > worried > dry" on a line with three sentences is one each. New lines without
// an entry still work: `guess` reads the words. But a joke lands better when somebody
// has decided whether the person telling it knows it's one.
// The feelings themselves: config/faceData.ts. Hear and see a line: faces.html.
// ─────────────────────────────────────────────────────────────────────────────

import type { Feeling } from "./faceData";

const LINES: Record<string, string> = {
  // ── Vesper ──
  "vesper early": "proud > smug", "vesper hello": "proud > smug", "vesper pay": "smug > dry > smug", "vesper exit": "proud > dry", "vesper lou": "proud > dry",
  "vesper house": "dry > smug > warm > smug", "vesper wait": "dry", "vesper pit": "dry > proud", "vesper choice": "shocked > smug > warm > smug", "vesper deal": "happy > annoyed > smug",
  "vesper nudge": "annoyed", "vesper after open": "sad > dry", "vesper after": "thinking > puzzled > sad",
  "wrap partner": "proud > smug", "wrap partner end": "warm > dry > smug",
  "vesper join": "dry > worried > warm", "vesper join partner": "happy > sad > smug", "vesper joins": "proud > annoyed > dry", "vesper ship": "proud > smug",
  "vesper heart 0": "smug > dry", "vesper heart 1": "shocked > dry", "vesper heart 2": "fond > smug > fond", "vesper heart 3": "fond > proud", "vesper heart 4": "dry > annoyed", "vesper heart 5": "annoyed > smug",
  "vesper chat 0": "thinking > fond", "vesper chat 0 yes": "happy > fond", "vesper chat 0 no": "dry > smug", "vesper chat 1": "smug", "vesper chat 1 yes": "happy > proud", "vesper chat 1 no": "warm > smug",
  "vesper chat 2": "smug", "vesper chat 2 yes": "proud", "vesper chat 2 no": "puzzled > dry", "vesper chat 3": "thinking > warm", "vesper chat 3 yes": "happy > proud", "vesper chat 3 no": "proud > dry",
  "vesper gifts": "shocked", "vesper gift loved": "happy > sad > dry > fond", "vesper gift liked": "warm > proud", "vesper gift hated": "dry > annoyed",
  "vesper date0 0": "shocked > sad > worried", "vesper date0 0 yes": "shocked > fond", "vesper date0 0 no": "puzzled > shocked", "vesper date0 1": "worried > dry", "vesper date0 1 yes": "proud > happy", "vesper date0 1 no": "worried > dry",
  "vesper date0 2": "smug", "vesper date0 2 yes": "happy > fond", "vesper date0 2 no": "smug > fond", "vesper date0 end": "thinking > fond > worried > proud",
  "vesper date1 0": "worried > puzzled", "vesper date1 0 yes": "shocked > fond", "vesper date1 0 no": "sad", "vesper date1 1": "worried > sad > worried", "vesper date1 1 yes": "warm > sad > proud", "vesper date1 1 no": "warm > sad > proud",
  "vesper date1 2": "thinking", "vesper date1 2 yes": "fond > thinking", "vesper date1 2 no": "sad > thinking", "vesper date1 end": "dry > fond > shocked", "vesper evening": "fond > laugh",
  "vesper yes": "shocked > thinking > fond > worried", "vesper not yet": "annoyed > worried > smug", "vesper vow": "proud > puzzled > fond > worried", "vesper doubt": "sad > annoyed", "vesper goodbye": "sad > dry > annoyed",
  "vesper home close": "sad > worried > puzzled", "vesper home chair": "proud > dry > warm", "vesper home loop": "shocked > fond", "vesper home nan": "proud > sad > fond",

  // ── Lou ──
  "lou early": "annoyed > smug", "lou hello": "happy > warm > dry", "lou home": "warm > dry", "lou years": "warm > sad", "lou voucher": "annoyed > laugh", "lou plan": "worried > angry", "lou code": "warm > worried > smug", "lou pit": "warm > dry",
  "lou choice": "shocked > happy > sad", "lou free": "effort > shocked > worried", "lou nudge": "worried > laugh", "lou nudge swindle": "shocked > laugh > worried", "lou nudge partner": "sad > annoyed", "lou after partner": "dry > sad",
  "wrap open": "happy > fond", "wrap open debt": "smug > warm", "wrap open end": "happy > sad > worried", "wrap partner lou": "dry > sad",
  "lou join": "warm > laugh > worried", "lou joins": "happy > laugh", "lou ship": "smug", "lou home close": "shocked > sad > dry", "lou home chair": "dry > sad", "lou home loop": "puzzled > laugh", "lou home nan": "proud > laugh",

  // ── Ferris, Flo, Moss, Odette ──
  "ferris hello": "dry", "ferris number": "dry", "ferris form": "dry", "flo hello": "laugh > happy", "flo normal": "happy > puzzled > sad", "flo machine": "laugh", "moss hello": "thinking > warm > puzzled",
  "odette hello": "proud > warm", "odette bye": "happy > worried", "odette poor": "warm > smug", "odette wear": "proud > dry", "odette presents": "happy > warm",
  "ferris heart 0": "puzzled > shocked", "ferris heart 1": "dry > fond", "ferris heart 2": "thinking > fond", "ferris heart 3": "fond > warm", "ferris heart 4": "sad", "ferris heart 5": "dry > sad",
  "ferris chat 0": "puzzled > warm", "ferris chat 0 yes": "shocked > fond", "ferris chat 0 no": "dry", "ferris chat 1": "thinking", "ferris chat 1 yes": "shocked > fond", "ferris chat 1 no": "dry > fond", "ferris chat 2": "thinking", "ferris chat 2 yes": "warm > happy", "ferris chat 2 no": "dry > warm",
  "ferris chat 3": "thinking > warm", "ferris chat 3 yes": "shocked > fond", "ferris chat 3 no": "thinking > fond", "ferris gifts": "shocked", "ferris gift loved": "shocked > happy > fond", "ferris gift liked": "warm > fond", "ferris gift hated": "puzzled > worried",
  "ferris date0 0": "worried", "ferris date0 0 yes": "warm > proud", "ferris date0 0 no": "dry > puzzled", "ferris date0 1": "thinking > worried", "ferris date0 1 yes": "shocked > fond", "ferris date0 1 no": "thinking", "ferris date0 2": "worried > puzzled", "ferris date0 2 yes": "shocked > happy", "ferris date0 2 no": "dry > warm", "ferris date0 end": "thinking > fond > sad",
  "ferris date1 0": "fond > worried", "ferris date1 0 yes": "shocked > sad > fond", "ferris date1 0 no": "worried > fond", "ferris date1 1": "worried", "ferris date1 1 yes": "dry > sad > fond", "ferris date1 1 no": "thinking > sad", "ferris date1 2": "sad > worried", "ferris date1 2 yes": "dry > fond > happy", "ferris date1 2 no": "sad > fond", "ferris date1 end": "fond > worried > fond", "ferris evening": "fond",
  "ferris yes": "fond > worried", "ferris not yet": "sad > warm", "ferris vow": "thinking > fond", "ferris doubt": "sad > dry", "ferris goodbye": "dry > sad",

  // ── Nan ──
  "nan hello": "warm > annoyed > warm", "nan food": "dry > warm", "nan looks plain": "dry > warm", "nan looks old": "shocked > annoyed > dry", "nan looks good": "puzzled > annoyed > fond", "nan looks evil": "shocked > dry > worried", "nan dog": "puzzled > warm",
  "nan mail": "worried > dry > annoyed", "nan mail lou": "dry > sad", "nan mail years": "sad > dry", "nan mail home": "fond > dry", "nan mail shrimp": "dry > worried", "nan mail go": "warm > annoyed > laugh", "nan go": "warm", "nan there": "dry > warm > worried",
  "nan after open waiting": "happy > fond > dry", "nan after open": "happy > annoyed > fond", "nan after partner": "sad > annoyed", "nan after swindle": "shocked > proud",
  "sky first": "shocked > angry", "sky repo": "annoyed", "sky pirates": "shocked > dry", "sky escort": "worried > annoyed", "sky late": "puzzled > dry", "sky paid": "warm > puzzled > laugh",
  "nan review": "warm > worried", "nan review 2": "dry > angry", "nan review 3": "worried > annoyed > warm", "nan review go": "dry > fond", "nan review there": "worried > warm", "sky blockade": "shocked > annoyed > angry",
  "nan home close": "sad > fond > warm", "nan home chair": "sad > annoyed", "nan home loop": "sad > puzzled > fond", "nan home nan": "smug > dry > warm", "verdict nan": "annoyed > angry > proud > puzzled",

  // ── Weddings: Nan reads the vows ──
  "nessa wedding": "proud > dry > fond", "vesper wedding": "proud > dry > fond", "doc wedding": "proud > dry > fond", "ferris wedding": "proud > dry > fond",
  "nessa quirks": "smug > warm", "vesper quirks": "smug > warm", "doc quirks": "smug > warm", "ferris quirks": "smug > warm",
  "nessa wed": "fond > sad", "vesper wed": "fond > sad", "doc wed": "fond > sad", "ferris wed": "fond > sad",

  // ── Tilly, Pip ──
  "tilly hello": "shocked > happy", "tilly wow": "shocked > laugh", "tilly sad": "sad", "tilly join": "happy > puzzled > worried > laugh", "tilly joins": "happy", "tilly ship": "happy > laugh > puzzled",
  "tilly home close": "shocked > happy > worried", "tilly home chair": "shocked > worried", "tilly home loop": "happy", "tilly home nan": "shocked > annoyed > laugh",
  "pip hello": "happy > worried > warm > worried", "pip what": "proud > worried", "pip sign": "worried", "pip strike": "worried > dry", "pip agree": "happy > proud", "pip hurt": "sad", "pip money": "proud", "pip task": "dry > worried", "pip wait": "annoyed > dry", "pip yard": "worried > happy",
  "pip choice": "shocked > happy > worried", "pip gets it": "proud > worried", "pip conned": "happy > puzzled > worried > shocked", "finale nudge pip": "worried > sad", "wrap company": "happy > laugh > worried", "wrap company doubt": "shocked > proud > worried", "wrap company end": "happy > worried", "wrap both pip": "shocked > angry",
  "pip after miners": "happy > shocked", "pip after company": "proud > laugh > worried", "pip after both": "sad > dry", "pip after freed": "shocked > worried > sad", "pip join": "worried > dry > worried", "pip join both": "shocked > worried", "pip joins": "happy > proud > worried", "pip ship": "proud > shocked > proud",
  "pip home close": "sad > happy", "pip home chair": "worried > sad", "pip home loop": "worried > dry > worried", "pip home nan": "proud > fond",

  // ── Overtime ──
  "gus chat": "dry > smug", "gus rumor": "dry", "gus shift": "puzzled > dry", "bar offer": "thinking > dry", "bar sold": "dry", "bar business 0": "puzzled > dry", "bar business 1": "dry", "bar business 2": "dry > smug", "gus hello": "dry", "gus brown": "dry", "gus strike": "sad > dry", "gus boss": "worried > dry",
  "clinic offer": "happy > worried", "clinic sold": "happy > worried", "clinic business 0": "happy > shocked", "clinic business 1": "proud", "clinic business 2": "puzzled > happy",
  "store offer": "smug > warm", "store sold": "happy > laugh > warm", "store business 0": "shocked > sad", "store business 1": "dry", "store business 2": "laugh > smug", "gifts offer": "warm > dry", "gifts sold": "happy", "gifts business 0": "puzzled > sad", "gifts business 1": "warm", "gifts business 2": "shocked > sad > proud",
  "cargo dice happy": "forced", "cargo carpet happy": "forced", "cargo soup": "proud > dry", "cargo rocks": "happy > puzzled", "cargo forms": "shocked > worried > dry", "cargo shrimp": "dry", "cargo carpet": "warm > worried", "cargo dice": "warm > proud",
  "dot early": "dry > warm > annoyed", "dot hello": "proud > dry", "dot side": "annoyed > angry", "dot lazy": "angry", "dot opinions": "proud > dry", "dot parcel": "worried > angry > dry", "dot pay": "proud > smug", "dot code": "dry > warm", "dot yard": "dry > worried > laugh",
  "dot choice": "angry > sad > dry", "dot gets it": "proud > effort > dry > worried", "dot conned": "puzzled > annoyed > sad > worried", "finale nudge": "annoyed > dry", "wrap miners": "laugh > proud > warm", "wrap miners end": "laugh > dry", "wrap both dot": "dry > annoyed", "dot after miners": "happy > puzzled", "dot after company": "forced", "dot after both": "annoyed > smug", "dot after freed": "annoyed > angry > thinking > dry",
  "marl hello": "proud > dry", "bo hello": "dry > warm",

  // ── Nessa ──
  "nessa hello": "happy > warm", "nessa wear": "proud > dry", "nessa health": "smug > dry", "nessa bye": "dry > laugh > smug", "nessa poor": "sad > smug", "nessa presents": "happy > smug",
  "bought hardHat": "happy > dry", "bought moustache": "smug", "bought shades": "dry", "bought tuxedo": "dry > worried", "bought warranty": "proud > dry", "bought lunch": "worried", "bought soupGun": "happy > worried > dry", "bought topHat": "happy > dry", "bought monocle": "smug", "bought goldSuit": "proud > worried", "bought dogBow": "fond",
  "got flowers": "dry", "got chocolates": "proud > dry", "got form27": "happy > puzzled", "got bell": "warm > dry", "got xray": "dry > warm", "got chandelier": "proud > dry", "got ring": "shocked > happy > smug",
  "nessa heart 0": "shocked > warm", "nessa heart 1": "happy > fond", "nessa heart 2": "fond > smug > laugh", "nessa heart 3": "fond > proud", "nessa heart 4": "dry > annoyed", "nessa heart 5": "annoyed > angry > sad",
  "nessa chat 0": "smug", "nessa chat 0 yes": "shocked > fond", "nessa chat 0 no": "sad > laugh", "nessa chat 1": "smug", "nessa chat 1 yes": "happy > smug", "nessa chat 1 no": "shocked > worried", "nessa chat 2": "thinking > smug", "nessa chat 2 yes": "angry > fond", "nessa chat 2 no": "laugh > warm",
  "nessa chat 3": "thinking > warm", "nessa chat 3 yes": "shocked > fond > laugh", "nessa chat 3 no": "dry > sad", "nessa gifts": "shocked", "nessa gift loved": "shocked > laugh > sad > happy", "nessa gift liked": "shocked > laugh > fond", "nessa gift hated": "dry > annoyed > laugh",
  "nessa date0 0": "smug", "nessa date0 0 yes": "happy > annoyed > fond", "nessa date0 0 no": "proud", "nessa date0 1": "puzzled", "nessa date0 1 yes": "shocked > happy", "nessa date0 1 no": "annoyed > proud", "nessa date0 2": "thinking", "nessa date0 2 yes": "thinking > fond", "nessa date0 2 no": "puzzled > warm", "nessa date0 end": "worried > fond",
  "nessa date1 0": "smug > fond", "nessa date1 0 yes": "sad > fond", "nessa date1 0 no": "fond", "nessa date1 1": "worried", "nessa date1 1 yes": "laugh > warm", "nessa date1 1 no": "laugh > fond", "nessa date1 2": "thinking", "nessa date1 2 yes": "shocked > laugh", "nessa date1 2 no": "smug > fond", "nessa date1 end": "thinking > fond > dry", "nessa evening": "laugh > fond",
  "nessa yes": "puzzled > shocked > fond > happy", "nessa not yet": "fond > sad > smug", "nessa vow": "proud > fond > smug", "nessa doubt": "shocked > angry", "nessa goodbye": "angry > sad",

  // ── Doc ──
  "doc hello": "happy > dry", "doc how": "happy > proud > smug", "doc real": "puzzled > dry", "doc scarred": "happy > worried",
  "doc heart 0": "puzzled > shocked > worried", "doc heart 1": "shocked > fond", "doc heart 2": "happy > laugh", "doc heart 3": "happy > fond", "doc heart 4": "annoyed > sad", "doc heart 5": "annoyed",
  "doc chat 0": "happy > puzzled", "doc chat 0 yes": "laugh > proud", "doc chat 0 no": "warm > smug", "doc chat 1": "puzzled > worried", "doc chat 1 yes": "happy > fond", "doc chat 1 no": "worried", "doc chat 2": "proud > smug", "doc chat 2 yes": "laugh > dry", "doc chat 2 no": "proud", "doc chat 3": "happy", "doc chat 3 yes": "shocked > fond", "doc chat 3 no": "warm > proud",
  "doc gifts": "shocked", "doc gift loved": "shocked > laugh > happy", "doc gift liked": "happy > shocked", "doc gift hated": "puzzled > angry > worried",
  "doc date0 0": "happy > worried", "doc date0 0 yes": "shocked > fond > worried", "doc date0 0 no": "happy > thinking > warm", "doc date0 1": "shocked > worried", "doc date0 1 yes": "shocked > fond", "doc date0 1 no": "proud > warm", "doc date0 2": "puzzled", "doc date0 2 yes": "shocked > fond", "doc date0 2 no": "warm > laugh", "doc date0 end": "happy > fond",
  "doc date1 0": "worried > sad", "doc date1 0 yes": "shocked > fond", "doc date1 0 no": "shocked > worried", "doc date1 1": "happy", "doc date1 1 yes": "shocked > worried > fond", "doc date1 1 no": "thinking > proud > fond", "doc date1 2": "sad", "doc date1 2 yes": "fond", "doc date1 2 no": "sad > fond", "doc date1 end": "proud > worried > fond", "doc evening": "laugh > fond",
  "doc yes": "shocked > laugh > fond > puzzled", "doc not yet": "sad > annoyed > happy", "doc vow": "fond > laugh > worried", "doc doubt": "shocked > sad", "doc goodbye": "sad > dry",

  // ── Still Life ──
  stove: "puzzled > dry",
  "ida hello": "annoyed > puzzled > warm > dry > proud", "ida planet": "dry > proud", "ida stops": "sad > thinking > dry", "ida pay": "dry > worried > sad", "ida ask": "puzzled > warm > thinking > warm",
  "ida nudge sky": "sad > dry", "ida nudge lake": "sad > dry", "ida nudge sitter": "worried > warm",
  "ida on dawn": "shocked > fond", "ida on storm": "shocked > worried > proud", "ida on moons": "puzzled > fond", "ida on boat": "happy > thinking > sad", "ida on swans": "shocked > laugh", "ida on bridge": "puzzled > thinking > happy", "ida on brave": "proud > smug", "ida on menace": "worried > annoyed", "ida on dance": "shocked > laugh > fond",
  "ida choice": "thinking > shocked > worried > sad", "ida open": "puzzled > shocked > laugh > fond", "ida sold": "sad > dry > sad", "ida signed": "shocked > puzzled > laugh > happy", "ida after open": "happy > proud", "ida after sold": "dry > sad", "ida after signed": "dry > laugh",
  "bertram hello": "proud > dry > sad", "bertram long": "dry > sad", "bertram move": "shocked > thinking > dry", "bertram done": "shocked > puzzled > shocked > fond", "bertram after open": "happy > proud > shocked", "bertram after sold": "dry > sad", "bertram after signed": "warm > dry",

  // ── Head Office ──
  "wren hello": "proud", "wren shot": "dry > thinking > dry", "wren charge": "warm > dry", "wren review": "dry > warm > dry", "wren wait": "dry", "wren back": "dry > worried",
  "barnaby early": "worried > sad", "barnaby hello": "happy > laugh > worried", "barnaby say": "proud > worried", "barnaby sea": "happy > dry", "barnaby first": "puzzled > thinking > worried > shocked", "barnaby key": "warm > worried > sad", "barnaby wait": "dry > worried", "barnaby told": "shocked > sad > fond",
  "ottoline hello": "proud > happy > worried", "ottoline problem": "proud > worried > sad", "ottoline sold": "happy > dry > worried > sad", "ottoline jokes": "shocked > annoyed > worried",
  "hollis hello": "annoyed > dry", "hollis who": "dry > sad", "hollis top": "thinking > dry", "hollis portrait": "warm > thinking", "wrap close": "thinking > sad", "wrap chair": "dry > sad", "wrap loop": "puzzled > fond", "wrap nan": "warm > thinking", "wrap hollis end": "sad > fond",
};

const table = new Map(Object.entries(LINES).map(([key, f]) => [key, f.split(" > ") as Feeling[]]));

/** Every line with an entry, for the tests. */
export const feltLines = (): string[] => [...table.keys()];

export const feelingsOf = (key: string, text: string): Feeling[] => table.get(key) ?? guess(text);

/** For everything said in passing: one feeling per sentence, from the words themselves. */
export function guess(text: string): Feeling[] {
  return text.split(/(?<=[.!?])\s+/).map((s): Feeling => {
    if (/\b(ha|haha|ha ha|lovely|love|wonderful|hooray|happy|great)\b/i.test(s) && /!/.test(s)) return "happy";
    if (/\b(sorry|sad|miss|lost|cried|alone|never mind)\b/i.test(s)) return "sad";
    if (/\b(careful|worried|afraid|please don't|eep|help|trouble)\b/i.test(s)) return "worried";
    if (/\b(hate|angry|how dare|shut|mind your)\b/i.test(s) || (/[A-Z]{4}/.test(s) && /!/.test(s))) return "annoyed";
    if (/\?\s*$/.test(s)) return "puzzled";
    if (/^(oi|stop|no|hey|put|get|out)\b/i.test(s) && /!/.test(s)) return "annoyed";
    if (/!\s*$/.test(s)) return "happy";
    if (/\.\.\.|…/.test(s)) return "thinking";
    return "dry";
  });
}
