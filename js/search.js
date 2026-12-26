/* Love Compass search words: used by the helper (Worker) and copied into the site by tools/build_library.py,
   so the library page and the helper understand words the same way. The site searches its own small set of notes
   with makeIndex() and search(); the helper searches the full library in library.js. */

const STOP = new Set(("a an and are as at be been but by can could did do does for from had has have how i if in into is it its " +
  "me my no not of on or our she he so than that the their them then there these they this to too was we were what when where " +
  "which who whom why will with would you your about after all also any because before between both each few more most other " +
  "some such only own same just should now very s t don ve ll d m o re y let us").split(" "));

export const TOPICS = {
  kinds: "Kinds of love", families: "Families and caregivers", school: "Love at school", teaching: "Teaching about love",
  partnerships: "Schools with families and communities", indigenous: "Indigenous teachings", words: "Words for love",
  body: "Love in the body", origins: "Where love comes from", healthy: "Healthy and unhealthy love", loss: "Love and loss",
  self: "Self-love and wellbeing", ai: "AI, screens and love", children: "Children's ideas about love",
  learning: "How people learn", denied: "When love is left out", sel: "SEL: kindness, empathy, belonging"
};
/* The three areas an educator can pick on the Ask page, and the topics each one prefers. */
export const FOCUS = {
  love: { label: "Love across cultures and families", topics: ["kinds", "families", "words", "origins", "indigenous", "children", "body", "healthy", "loss"] },
  learning: { label: "Love in teaching and learning", topics: ["school", "teaching", "partnerships", "learning"] },
  sel: { label: "SEL and love: kindness, self-love, belonging", topics: ["sel", "self"] }
};
export const AGES = { "0-2": "Babies (0-2)", "3-5": "Ages 3-5", "6-9": "Ages 6-9", "10-12": "Ages 10-12", "13-18": "Teens", adults: "Adults", general: "Any age" };

export function fold(s){
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ʻ’'`]/g, "").toLowerCase();
}
export function stem(w){
  if (w === "loving" || w === "loved" || w === "loves") return "love";
  if (w.length > 5 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith("es") && !w.endsWith("ses")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}
/* Folded words of a question, without the small ones. */
export function words(s){
  return [...new Set(fold(s).split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w)))];
}
/* Words educators use, and the words the sources use for the same thing. They count for less than the words typed. */
const SAME = [["kid", "child"], ["kids", "children"], ["teen", "adolescent"], ["teens", "adolescents"], ["teenager", "adolescent"], ["teenagers", "adolescents"],
  ["mom", "mother"], ["moms", "mothers"], ["mum", "mother"], ["mums", "mothers"], ["dad", "father"], ["dads", "fathers"], ["grandma", "grandmother grandparents"],
  ["grandpa", "grandfather grandparents"], ["grandparents", "elders grandmother"], ["grandparent", "elders grandmother"], ["elders", "grandparents"], ["pupil", "student"], ["pupils", "students"],
  ["learners", "students"], ["educator", "teacher"], ["educators", "teachers"], ["sel", "social emotional"], ["hug", "touch affection"], ["hugs", "touch affection"], ["hugging", "touch affection"],
  ["lonely", "loneliness"], ["sad", "sadness"], ["death", "loss grief"], ["died", "loss grief"], ["grief", "loss"], ["native", "indigenous lakota dakota anishinabe"], ["indigenous", "aboriginal nations maori lakota"],
  ["aboriginal", "indigenous"], ["hawaii", "hawaiian"], ["pasifika", "pacific samoan"], ["latino", "mexico latin"], ["latina", "mexico latin"], ["hispanic", "mexico latin"],
  ["discipline", "punishment control"], ["strict", "control"], ["friends", "friendship peers"], ["friend", "friendship peer"], ["chatbot", "ai companion"], ["chatbots", "ai companions"], ["robot", "ai"], ["robots", "ai"],
  ["parent", "caregiver"], ["parents", "caregivers"], ["family", "caregivers"], ["families", "caregivers"], ["belong", "belonging"], ["marks", "achievement"], ["grades", "achievement"], ["achievement", "grades"],
  ["selflove", "compassion"], ["kind", "kindness"], ["kinds", "types forms"], ["types", "kinds forms"], ["wellbeing", "happiness satisfaction burnout"], ["unhealthy", "abusive controlling coercive"], ["adopted", "adoption adoptive"], ["refugees", "refugee displaced"], ["immigrants", "immigrant migrant"], ["compliments", "praise"], ["brain", "neural"], ["bullying", "aggression"]];
const ALSO = new Map(SAME);
export function sameWords(list){
  const out = new Set();
  for (const w of list) for (const x of (ALSO.get(w) || "").split(" ")) if (x && !list.includes(x)) out.add(x);
  return [...out];
}
export function tokens(s){
  return fold(s).split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w)).map(stem);
}

/* Questions in French, Spanish or Portuguese: the search without AI looks for the English words. Only common words on this subject;
   the original words are kept too, because a few sources are in Spanish or Portuguese. */
const ASK_WORDS = new Set(("comment pourquoi quels quelles quel quelle est ce que qu les des une dans aux sur avec leur leurs sont pour entre chez du et disent dit y ou le la un de en au montrer montrent faire peut peuvent on nous vous ils elles quoi signifie veut dire aider parler " +
  "como cuales cual los las una con sus son del por para es el y e a sobre entre hacia dicen dice hay muestran mostrar hacer puede pueden significa ayudar hablar porque " +
  "quais qual os das dos uma com seus sao mostram fazer pode podem ajudar falar nas nos").split(" "));
const FOREIGN_SIGNS = /[¿¡]|\b(?:comment|pourquoi|quels?|quelles?|est-ce|les|des|dans|avec|leurs?|chez|como|cuales?|los|las|del|con|sus|muestran|quais|qual|dos|das|uma|os|sao|para|por|mostram)\b/;
const ENGLISH = new Map(Object.entries({
  amour: "love", amours: "love", aimer: "love", aime: "love", aiment: "love", amor: "love", amar: "love", tendresse: "tenderness affection", ternura: "tenderness affection", affection: "affection", affectif: "affection", afecto: "affection", afeto: "affection", carinho: "affection care", carino: "affection care",
  soin: "care", soins: "care", cuidado: "care", cuidar: "care", bienveillance: "kindness care", gentillesse: "kindness", bondad: "kindness", amabilidad: "kindness", bondade: "kindness", gentileza: "kindness", empathie: "empathy", empatia: "empathy", compassion: "compassion", compasion: "compassion", compaixao: "compassion",
  enfant: "child", enfants: "children", nino: "child", ninos: "children", ninas: "children", nina: "child", crianca: "child", criancas: "children", bebe: "baby", bebes: "babies", adolescents: "adolescents", adolescentes: "adolescents", ados: "adolescents",
  parents: "parents", padres: "parents", pais: "parents", mere: "mother", meres: "mothers", madre: "mother", madres: "mothers", mae: "mother", maes: "mothers", pere: "father", peres: "fathers", padre: "father", pai: "father", famille: "family", familles: "families", familia: "family", familias: "families",
  grandsparents: "grandparents", grands: "grandparents", abuelos: "grandparents", abuelas: "grandparents", avos: "grandparents", freres: "siblings", soeurs: "siblings", hermanos: "siblings", irmaos: "siblings",
  enseignant: "teacher", enseignants: "teachers", enseignante: "teacher", enseignantes: "teachers", professeur: "teacher", professeurs: "teachers", maitre: "teacher", maitresse: "teacher", maestro: "teacher", maestros: "teachers", maestra: "teacher", maestras: "teachers", profesor: "teacher", profesores: "teachers", docente: "teacher", docentes: "teachers", professor: "teacher", professores: "teachers",
  eleve: "student", eleves: "students", alumno: "student", alumnos: "students", estudiantes: "students", estudiante: "student", aluno: "student", alunos: "students", ecole: "school", ecoles: "schools", escuela: "school", escuelas: "schools", escola: "school", escolas: "schools", classe: "classroom", aula: "classroom", clase: "classroom",
  decrivent: "describe", culture: "culture", cultures: "cultures", cultura: "culture", culturas: "cultures", monde: "world", mundo: "world", langue: "language", langues: "languages", idioma: "language", idiomas: "languages", mots: "words", mot: "word", palabras: "words", palabra: "word", palavras: "words",
  autochtone: "indigenous", autochtones: "indigenous", indigena: "indigenous", indigenas: "indigenous", refugies: "refugee", refugie: "refugee", refugiados: "refugee", amitie: "friendship", amis: "friends", amistad: "friendship", amigos: "friends", amizade: "friendship",
  corps: "body", cuerpo: "body", corpo: "body", cerveau: "brain", cerebro: "brain", apprentissage: "learning", apprendre: "learning", aprendizaje: "learning", aprender: "learning", aprendizagem: "learning", enseigner: "teaching", ensenar: "teaching", ensinar: "teaching", emotions: "emotions", emociones: "emotions", emocoes: "emotions", sentiments: "feelings", sentimientos: "feelings",
  appartenance: "belonging", pertenencia: "belonging", pertencimento: "belonging", deuil: "grief loss", duelo: "grief loss", luto: "grief loss", perte: "loss", perdida: "loss", solitude: "loneliness", soledad: "loneliness", attachement: "attachment", apego: "attachment", confiance: "trust", confianza: "trust", confianca: "trust",
  pedagogique: "pedagogical", pedagogico: "pedagogical", pedagogica: "pedagogical", soi: "self", propio: "self", proprio: "self", japon: "Japan", chine: "China", bresil: "Brazil", brasil: "Brazil", mexique: "Mexico", afrique: "Africa", arabe: "Arab", arabes: "Arab", algerie: "Algeria"
}));
export function toEnglish(text){
  const t = fold(String(text || "").replace(/\b(?:l|d|s|qu|n|j|c)['’]/gi, " "));
  if (!FOREIGN_SIGNS.test(t) && !/[¿¡]/.test(text)) return String(text || "");
  const list = t.split(/[^a-z0-9]+/).filter(w => w && !ASK_WORDS.has(w)), out = list.map(w => ENGLISH.get(w) || w);
  return list.some(w => ENGLISH.has(w)) ? out.join(" ") : String(text || "");
}

/* Age bands named in a question ("aged 6 to 9", "10-12 year olds", "teens", "preschool"), used as a soft preference. */
const BANDS = [["0-2", 0, 2], ["3-5", 3, 5], ["6-9", 6, 9], ["10-12", 10, 12], ["13-18", 13, 18]];
export function agesFromText(text){
  let t = fold(text); const out = new Set();
  const span = (a, b) => { for (const [k, lo, hi] of BANDS) if (a <= hi && b >= lo) out.add(k); };
  /* US grades: grade 1 is about age 6 */
  t = t.replace(/\b(?:grades?|year)\s+(\d{1,2})(?:\s*(?:to|-|–|and|or)\s*(\d{1,2}))?\b/g, (_, a, b) => { span(+a + 5, +(b || a) + 6); return " "; });
  for (const m of t.matchAll(/\b(\d{1,2})\s*(?:to|-|–|and|or)\s*(\d{1,2})\b/g)){ const a = +m[1], b = +m[2]; if (a <= b && b <= 18) span(a, b); }
  for (const m of t.matchAll(/\b(?:age|aged|ages)\s+(\d{1,2})\b|\b(\d{1,2})[ -]?(?:year|yr)s?[ -]?olds?\b/g)){ const a = +(m[1] || m[2]); if (a <= 18) span(a, a); }
  if (/\b(bab(y|ies)|infants?|toddlers?)\b/.test(t)) out.add("0-2");
  if (/\b(preschool|pre-k|kindergarten|nursery)\b/.test(t)) out.add("3-5");
  if (!out.size && /\b(young(?:er|est)? children|little ones|early childhood|early years)\b/.test(t)){ out.add("0-2"); out.add("3-5"); out.add("6-9"); }
  if (/\b(teens?|teenagers?|adolescents?|high school|secondary)\b/.test(t)) out.add("13-18");
  if (/\b(elementary|primary)\b/.test(t)){ out.add("6-9"); out.add("10-12"); }
  if (/\b(adults?|parents|teachers|caregivers)\b/.test(t) && !out.size) out.add("adults");
  return [...out];
}

/* sources: {id: {cite,title,kind,place,peoples,topics,ages,...}}; points: [{id,sid,text,quote,page,...}] */
export function makeIndex(sources, points){
  const docs = points.map(p => {
    const s = sources[p.sid] || {};
    const words = tokens([p.text, p.quote, p.caution, s.cite, s.title, s.place, (s.peoples || []).join(" "),
      (s.topics || []).map(t => TOPICS[t] || t).join(" "), s.kind].join(" "));
    const tf = new Map();
    for (const w of words) tf.set(w, (tf.get(w) || 0) + 1);
    return { p, s, tf, len: words.length };
  });
  const df = new Map();
  for (const d of docs) for (const w of d.tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const avg = docs.reduce((a, d) => a + d.len, 0) / Math.max(1, docs.length);
  return { docs, df, avg, n: docs.length };
}

/* opts: {limit, exclude:Set of point ids, ages:[], topics:[], peoples:[], hard:false, perSource:3} */
export function search(index, query, opts = {}){
  const q = [...new Set(tokens(query))];
  /* A word also finds longer words that start with it (control: controlling; child: children, childhood). */
  const vocab = index.vocab || (index.vocab = [...index.df.keys()].sort());
  const terms = new Map(q.map(w => [w, 1]));
  for (const w of q){
    if (w.length < 4) continue;
    let lo = 0, hi = vocab.length;
    while (lo < hi){ const mid = (lo + hi) >> 1; if (vocab[mid] < w) lo = mid + 1; else hi = mid; }
    for (let i = lo; i < vocab.length && vocab[i].startsWith(w); i++) if (!terms.has(vocab[i])) terms.set(vocab[i], 0.7);
  }
  for (const w of sameWords(words(query)).map(stem)) if (!terms.has(w)) terms.set(w, 0.5);
  const limit = opts.limit || 15, perSource = opts.perSource || 3;
  const want = (arr, have) => !arr || !arr.length || (have || []).some(x => arr.includes(x));
  const peopleWant = (opts.peoples || []).map(fold);
  const scored = [];
  for (const d of index.docs){
    if (opts.exclude && opts.exclude.has(d.p.id)) continue;
    const ageOk = want(opts.ages, (d.s.ages || []).concat("general"));
    const topicOk = want(opts.topics, d.s.topics);
    const peopleOk = !peopleWant.length || (d.s.peoples || []).some(x => peopleWant.includes(fold(x)));
    if (opts.hard && !(ageOk && topicOk && peopleOk)) continue;
    let score = 0;
    for (const [w, weight] of terms){
      const f = d.tf.get(w);
      if (!f) continue;
      const idf = Math.log(1 + (index.n - index.df.get(w) + 0.5) / (index.df.get(w) + 0.5));
      score += weight * idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / index.avg));
    }
    if (!q.length) score = 0.01;
    if (score <= 0) continue;
    if (!opts.hard){ if (ageOk && opts.ages && opts.ages.length) score *= 1.4; if (topicOk && opts.topics && opts.topics.length) score *= 1.3; if (peopleOk && peopleWant.length) score *= 1.5; }
    scored.push([score, d]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const out = [], per = new Map();
  for (const [score, d] of scored){
    const c = per.get(d.p.sid) || 0;
    if (c >= perSource) continue;
    per.set(d.p.sid, c + 1);
    out.push({ score, point: d.p, source: d.s });
    if (out.length >= limit) break;
  }
  return out;
}
