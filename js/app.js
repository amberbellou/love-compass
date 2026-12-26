import { makeIndex, search, agesFromText, TOPICS, AGES, FOCUS } from "./search.js?v=ab93e40a";

const cfg = window.COMPASS || {};
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
/* On this computer the site and its helper run together, so the helper is at the same address (add ?online to test the online one). */
const helperUrl = String((local && !location.search.includes("online") ? location.origin : cfg.helperUrl) || "").replace(/\/$/, "");
let SRC = {}, LIST = [], pointIndex, sourceIndex, helperReady = false, fullSearch = false, history = [], COPIES = {};
const $ = s => document.querySelector(s);

/* Build elements with text only: nothing from the data or the helper is ever read as HTML. */
function el(tag, attrs = {}, ...kids){
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)){
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return n;
}
const safeLink = u => /^https:\/\//.test(String(u || "")) ? u : null;
const firstPage = p => { const m = String(p.page || "").match(/\d+/); return m ? +m[0] : 1e9; };
const byPage = pts => pts.slice().sort((a, b) => firstPage(a) - firstPage(b));

async function init(){
  const res = await fetch("data/sources.json?v=ab93e40a");
  const data = await res.json();
  LIST = data.sources;
  for (const s of LIST) SRC[s.id] = s;
  const points = [];
  for (const s of LIST){
    for (const p of s.points) points.push({ ...p, sid: s.id, quote: "" });
    if (s.quote) points.push({ id: s.id + "~q", sid: s.id, text: "", quote: s.quote.text, page: s.quote.page });
  }
  pointIndex = makeIndex(SRC, points);
  sourceIndex = makeIndex(SRC, LIST.map(s => ({ id: s.id, sid: s.id, text: [s.summary, s.forTeachers, s.points.map(p => p.text).join(" ")].join(" "), quote: s.quote ? s.quote.text : "" })));
  $("#lib-count").textContent = `${data.meta.sources} sources and ${data.meta.points} checked notes. Each note gives the page it comes from.`;
  const freeN = data.sources.filter(isFree).length;
  $("#full-count").textContent = `${freeN} of the ${data.sources.length} can be read in full for free, at PubMed Central, a journal, a university or the group that wrote it. The other ${data.sources.length - freeN} show how to get them through a library.`;
  fillFilters();
  renderLibrary();
  route();
  checkHelper();
}

const num = n => Number(n).toLocaleString("en-US");
async function checkHelper(){
  const mode = $("#ask-mode");
  if (!helperUrl){ mode.textContent = "Answers show the matching library notes."; return; }
  try {
    const h = await (await fetch(helperUrl + "/v1/health")).json();
    helperReady = !!h.ready; fullSearch = !!h.search;
    if (fullSearch) $("#lib-count").textContent = `${num(h.sources)} sources. The cards below give the main notes of each one. The Ask page searches all ${num(h.notes)} checked notes and ${num(h.pages)} pages.`;
    if (h.keepsGaps) $("#gaps-note").textContent = "When the library can't answer a question, the question text (with emails, links and phone numbers removed) is kept for up to 90 days so new sources can be found for it.";
  } catch(e){ helperReady = fullSearch = false; }
  if (local) try { COPIES = await (await fetch("/private/pages.json")).json(); if (location.hash.startsWith("#source/")) route(); } catch(e){}
  mode.textContent = helperReady ? "Answers are written by AI from the library, and each sentence is checked against its page." :
    fullSearch ? "Searches every checked note and page. Shows the exact words, the page and the reference." : "Answers show the matching library notes.";
}

/* ---------- routing ---------- */
function route(){
  const h = decodeURIComponent(location.hash.slice(1)) || "ask";
  const [tab, id] = h.split("/");
  const show = tab === "source" && SRC[id] ? "source" : (["ask", "library", "about"].includes(tab) ? tab : "ask");
  for (const s of document.querySelectorAll(".tab")) s.hidden = s.id !== show;
  for (const a of document.querySelectorAll("nav a")) a.toggleAttribute("aria-current", false);
  const navTab = show === "source" ? "library" : show;
  const cur = document.querySelector(`nav a[data-tab="${navTab}"]`);
  if (cur) cur.setAttribute("aria-current", "page");
  if (show === "source") renderSource(id);
  if (tab !== "ask" || !id) window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

/* ---------- ask ---------- */
const form = $("#ask-form"), qBox = $("#q"), out = $("#answer");
form.addEventListener("submit", e => { e.preventDefault(); ask(qBox.value.trim()); });
qBox.addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.requestSubmit(); });
const chosenAges = () => [...document.querySelectorAll('#pick-ages input:checked')].map(i => i.value);
const chosenFocus = () => (document.querySelector('#pick-focus input:checked') || {}).value || "";

/* Suggested questions that follow the ages and area the educator picked. */
const BANDS = { "0-2": [0, 2], "3-5": [3, 5], "6-9": [6, 9], "10-12": [10, 12], "13-18": [13, 18] };
function whoFor(ages){
  const kids = ages.filter(a => BANDS[a]);
  if (!kids.length) return ages.includes("adults") ? null : { who: "children", young: false };
  const lo = Math.min(...kids.map(a => BANDS[a][0])), hi = Math.max(...kids.map(a => BANDS[a][1]));
  const who = hi <= 2 ? "babies and toddlers" : lo >= 13 ? "teens" : hi >= 13 ? `children and teens aged ${lo} to ${hi}` :
    lo === 0 ? `children up to age ${hi}` : `children aged ${lo} to ${hi}`;
  return { who, young: hi <= 2 };
}
function starters(ages, focus){
  const w = whoFor(ages);
  const sets = w ? {
    love: [w.young ? "How do babies and toddlers come to feel loved?" : `How do ${w.who} describe love?`,
      `How do families in different cultures show love to ${w.who}?`,
      "What words for love do other languages have that English lacks?",
      "How can teachers learn about love from Indigenous communities?"],
    learning: [`How can teachers show care and love to ${w.who} in class?`,
      `Why do caring relationships with teachers matter for ${w.who}?`,
      `How can schools and families work together for ${w.who}?`,
      "What is pedagogical love, and what does it look like in a classroom?"],
    sel: [`How can I teach self-kindness to ${w.who}?`,
      `How can I help ${w.who} feel they belong at school?`,
      `How can I help ${w.who} name and talk about their feelings?`,
      `What did studies of kindness and SEL programs for ${w.who} find?`]
  } : {
    love: ["What kinds of love do adults describe?", "How do parents in different cultures show love to their children?",
      "What words for love do other languages have that English lacks?", "How is love different from control?"],
    learning: ["How does a love of teaching connect to teachers' wellbeing?", "How can teachers build caring relationships with families?",
      "What is pedagogical love, and what does it look like in a classroom?", "How can a school feel like a caring family?"],
    sel: ["How can teachers practice self-compassion?", "What does research say about loneliness in adults?",
      "How do social and emotional skills grow when families and teachers work together?", "How can school staff use emotion coaching with students?"]
  };
  return focus ? sets[focus] : [sets.love[0], sets.love[1], sets.learning[0], sets.learning[1], sets.sel[0], sets.sel[1]];
}
const FOCUS_NOTES = {
  "": "",
  love: "Kinds of love, families and caregivers, words for love, and teachings from different peoples.",
  learning: "Caring teacher-student relationships, love at school, schools working with families, and how people learn.",
  sel: "The parts of social and emotional learning that touch love: kindness, empathy, self-love, belonging, friendship and feelings."
};
function showStarters(){
  const focus = chosenFocus();
  $("#focus-note").textContent = FOCUS_NOTES[focus] || "";
  $("#starters").replaceChildren(...starters(chosenAges(), focus).map(t =>
    el("button", { type: "button", class: "ex", onclick: () => { if (asking) return; qBox.value = t; history = []; ask(t); } }, t)));
}
for (const i of document.querySelectorAll("#pick-ages input, #pick-focus input")) i.addEventListener("change", showStarters);
showStarters();

/* One question at a time: a second click while an answer is on its way does nothing. */
let asking = false;
async function ask(question){
  if (!question || asking) return;
  asking = true;
  const btn = $("#ask-btn");
  btn.disabled = true;
  out.replaceChildren(el("p", { class: "thinking" }, helperReady ? "Searching the library, writing an answer and checking each sentence. This can take up to a minute..." : "Searching the library..."));
  const ages = chosenAges(), focus = chosenFocus();
  try {
    if (!helperReady) return await showNotes(question, ages, focus, null);
    const res = await fetch(helperUrl + "/v1/ask", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, filters: { ages, focus }, history }) });
    if (!res.ok){
      const problem = await res.json().catch(() => ({}));
      const why = problem.error === "daily limit" ? "The Compass has written all its AI answers for today. It can write more tomorrow." : res.status === 429 ? "Many questions are coming in right now. Please try again in a few minutes." : "The AI helper isn't answering right now.";
      return await showNotes(question, ages, focus, why);
    }
    showAnswer(question, await res.json());
  } catch(e){
    await showNotes(question, ages, focus, "The AI helper isn't answering right now.");
  } finally {
    asking = false;
    btn.disabled = false;
  }
}

const SPEAKER = { "prior research": "Earlier research that the authors cite, not their own finding.", participants: "What people in the study said.", page: "From a page of the source that has no note yet.", limits: "This sentence is about who was studied and the limits of this source." };
const quoted = n => `“${n.before ? "... " : ""}${n.quote}${n.after ? " ..." : ""}”`;

function copyButton(label, text){
  const b = el("button", { type: "button", class: "mini" }, label);
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch(e){ b.textContent = "Could not copy"; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });
  return b;
}
/* On the owner's computer only: open the saved copy of the source at the page of the note. */
function copyLink(sid, page){
  const c = COPIES[sid];
  if (!c) return null;
  const at = page && c[page] ? `#page=${c[page]}` : "";
  return el("a", { href: `/private/copy/${encodeURIComponent(sid)}${at}`, target: "_blank", rel: "noopener", title: "Works only on this computer" }, at ? "Open my copy at this page" : "Open my copy");
}
/* The way to the whole article or book. The site never holds the file itself. */
const NEW_TAB = { target: "_blank", rel: "noopener" };
const isFree = s => !!(s && s.full && s.full.free && safeLink(s.full.url));
function fullLink(s, cls){
  if (!s || !s.full) return null;
  return isFree(s) ? el("a", { class: cls, href: s.full.url, ...NEW_TAB }, "Read the full text (free)")
    : el("a", { class: cls, href: `#source/${encodeURIComponent(s.id)}` }, "How to get the full text");
}
function fullBox(s){
  const f = s.full;
  if (!f) return null;
  if (isFree(s)) return el("div", { class: "full" }, fullLink(s, "open"),
    el("p", { class: "small" }, [`Opens at ${f.at}.`, f.page ? "On that page, choose the PDF or download button." : "", f.note || "", f.pages === "differ" ? "Its page numbers differ from the ones in these notes." : ""].filter(Boolean).join(" "),
      safeLink(f.backup) ? [" If that page is down, ", el("a", { href: f.backup, ...NEW_TAB }, "try the publisher's page"), "."] : null));
  const find = safeLink(f.find), pub = safeLink(f.url);
  return el("div", { class: "full" }, el("p", {}, el("strong", {}, "Full text: ask a library. "), "This one is under copyright, and we found no free copy shared by its publisher or authors. A school, public or university library can often get it for you at no cost."),
    el("div", { class: "row tight" }, find ? el("a", { class: "open", href: find, ...NEW_TAB }, "Find it in a library") : null, pub ? el("a", { href: pub, ...NEW_TAB }, "See the publisher's page") : null, copyButton("Copy the reference for the librarian", s.apa)));
}
function noteBox(n, sid){
  const s = SRC[sid] || {}, apa = n.apa || s.apa;
  const cite = n.quoteCite || `${n.cite || s.cite}, ${n.page || "no page"}`;
  const limits = n.caution || n.caveat;
  return el("div", { class: "note" },
    el("div", {}, el("span", { class: "src" }, cite), " ", n.kind || s.kind ? el("span", { class: "small" }, `(${[n.kind || s.kind, n.place || s.place].filter(Boolean).join("; ")})`) : null),
    SPEAKER[n.voice] ? el("div", { class: "who" }, SPEAKER[n.voice]) : null,
    n.limits ? el("div", {}, limits) : n.text ? el("div", {}, n.text) : null,
    n.quote ? [el("div", { class: "exact" }, "Exact words on the page"), el("blockquote", {}, quoted(n))] : null,
    limits && !n.limits ? el("div", { class: "caution" }, "Careful: ", limits) : null,
    el("details", {}, el("summary", {}, "Reference"), el("p", { class: "ref" }, apa),
      el("div", { class: "row tight" }, n.quote ? copyButton("Copy quote and reference", `“${n.before ? "... " : ""}${n.quote}${n.after ? " ..." : ""}” (${cite})\n\n${apa}`) : null, copyButton("Copy reference", apa))),
    el("div", { class: "row tight" }, SRC[sid] ? el("a", { href: `#source/${encodeURIComponent(sid)}` }, "About this source") : null, fullLink(SRC[sid]), copyLink(n.part || sid, n.pageKey)));
}

const STATUS = { yes: "Answered from the library", partly: "Partly answered: the library has some of this", no: "The library doesn't cover this yet" };

function showAnswer(question, r){
  const kids = [el("h2", {}, question)];
  if (r.safeguarding) kids.push(el("div", { class: "safe", role: "note" },
    el("strong", {}, "A child may not be safe."),
    " Follow your school's safeguarding or child protection policy today. Tell your safeguarding lead, or the person your school names, and follow your local reporting rules. If the child is in danger right now, call emergency services. Listen calmly, do not promise to keep it a secret, and write down what the child said in their own words."));
  else kids.push(el("span", { class: `status ${r.in_library}` }, STATUS[r.in_library] || STATUS.partly));
  const refs = new Map();
  for (const p of r.answer || []){
    const par = el("p"), holder = el("div");
    for (const s of p.sentences || []){
      const notes = (s.cites || []).map(id => r.notes[id]).filter(Boolean);
      par.append(s.text, " ");
      for (const n of notes){
        refs.set(n.apa, n);
        const b = el("button", { type: "button", class: "cite-btn", "aria-expanded": "false", title: n.limits ? "Show who was studied and the limits" : "Show the exact words" }, n.inText);
        let open = null;
        b.addEventListener("click", () => {
          if (open){ open.remove(); open = null; b.setAttribute("aria-expanded", "false"); return; }
          open = noteBox(n, n.sid); holder.append(open); b.setAttribute("aria-expanded", "true");
        });
        par.append(b, " ");
      }
    }
    kids.push(el("div", { class: "para" }, par, holder));
  }
  if (r.removed) kids.push(el("p", { class: "small" }, r.removed === 1 ? "One sentence was removed because it did not pass the check against its source." : `${r.removed} sentences were removed because they did not pass the check against their sources.`));
  if (r.second_check === "not done") kids.push(el("p", { class: "small" }, "The second check could not run this time. Read the exact words behind each sentence before you rely on it."));
  if (r.gap) kids.push(el("p", { class: "gap" }, "What would help: ", r.gap));
  if (refs.size){
    const list = [...refs.keys()].sort((a, b) => a.localeCompare(b));
    kids.push(el("h3", {}, "References"), el("ul", { class: "refs" }, list.map(t => el("li", { class: "ref" }, t))), copyButton("Copy the references", list.join("\n\n")));
  }
  if ((r.more || []).length) kids.push(el("details", { class: "more" }, el("summary", {}, "More from the library on this question"), r.more.map(n => noteBox(n, n.sid))));
  if ((r.try_next || []).length){
    kids.push(el("p", { class: "small" }, "Ask next:"));
    kids.push(el("div", { class: "next" }, r.try_next.map(t => el("button", { type: "button", class: "ex", onclick: () => { qBox.value = t; ask(t); } }, t))));
  }
  history = history.concat({ q: question, a: (r.answer || []).flatMap(p => (p.sentences || []).map(s => s.text)).join(" ").slice(0, 1200) }).slice(-2);
  kids.push(el("p", { class: "small follow" }, "Your next question will follow on from this one. ",
    el("a", { href: "#ask", onclick: e => { e.preventDefault(); history = []; qBox.value = ""; out.replaceChildren(); qBox.focus(); } }, "Start a new topic")));
  kids.push(el("p", { class: "disclose" }, "Written by AI (Claude) from the library. Quotes, numbers and sources were checked against the pages by a program, and each sentence by a second AI reading. Open the exact words before you quote or teach from an answer."));
  out.replaceChildren(...kids);
  out.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function showNotes(question, ages, focus, why){
  let rows = null, weak = false;
  if (fullSearch){
    try {
      const res = await fetch(helperUrl + "/v1/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, filters: { ages, focus } }) });
      if (res.ok){ const r = await res.json(); weak = !!r.weak; rows = r.results.map(n => [n, n.sid]); }
    } catch(e){}
  }
  rows ||= search(pointIndex, question, { limit: 10, ages: ages.length ? ages : agesFromText(question), topics: focus && FOCUS[focus] ? FOCUS[focus].topics : [], perSource: 2 })
    .map(h => [{ ...h.point, cite: h.source.cite, kind: h.source.kind }, h.point.sid]);
  const kids = [el("h2", {}, question)];
  if (why) kids.push(el("p", { class: "err" }, why, " Here are the library notes that match your question."));
  if (!rows.length){
    kids.push(el("p", {}, "No notes match these words. Try other words, or browse the ", el("a", { href: "#library" }, "library"), "."));
  } else {
    kids.push(weak ? el("p", {}, "Nothing in the library closely matches this question. The Compass covers love, care, families, teaching and social and emotional learning. The nearest notes are below, and they may not help.")
      : el("p", { class: "small" }, `${rows.length} notes from the library that match your question, best first. Nothing new was written for this page.`));
    const seen = new Set();            // the limits of a source are shown once, at its first note
    for (const [n, sid] of rows){ kids.push(noteBox(seen.has(sid) ? { ...n, caveat: "" } : n, sid)); seen.add(sid); }
  }
  out.replaceChildren(...kids);
}

/* ---------- library ---------- */
function fillFilters(){
  const add = (sel, pairs) => { for (const [v, t] of pairs) sel.append(el("option", { value: v }, t)); };
  const used = k => new Set(LIST.flatMap(s => s[k] || []));
  const ages = used("ages"), topics = used("topics");
  add($("#f-age"), Object.entries(AGES).filter(([k]) => k !== "general" && ages.has(k)));
  add($("#f-topic"), Object.entries(TOPICS).filter(([k]) => topics.has(k)).sort((a, b) => a[1].localeCompare(b[1])));
  add($("#f-region"), [...new Set(LIST.map(s => s.region).filter(Boolean))].sort().map(r => [r, r]));
  for (const id of FILTERS) $(id).addEventListener("input", renderLibrary);
}

const FILTERS = ["#lib-q", "#f-age", "#f-topic", "#f-region", "#f-ind", "#f-free"];
function clearFilters(){
  for (const id of FILTERS){ const n = $(id); if (n.type === "checkbox") n.checked = false; else n.value = ""; }
}
/* A tag opens the library with only that filter on. */
function openWith(set){
  clearFilters(); set(); renderLibrary();
  if (location.hash !== "#library") location.hash = "library"; else window.scrollTo(0, 0);
}
function tags(s, withPeoples){
  const tag = (text, set, ind) => el("button", { type: "button", class: ind ? "tag ind" : "tag", title: `Show sources: ${text}`, onclick: () => openWith(set) }, text);
  return el("div", { class: "tags" },
    (s.topics || []).map(t => tag(TOPICS[t] || t, t === "indigenous" ? () => { $("#f-ind").checked = true; } : () => { $("#f-topic").value = t; }, t === "indigenous")),
    (s.ages || []).filter(a => a !== "general").map(a => tag(AGES[a] || a, () => { $("#f-age").value = a; })),
    (s.ages || []).includes("general") ? el("span", { class: "tag plain" }, "Any age") : null,
    withPeoples ? (s.peoples || []).map(p => tag(p, () => { $("#lib-q").value = p; })) : null);
}

function renderLibrary(){
  const q = $("#lib-q").value.trim(), age = $("#f-age").value, topic = $("#f-topic").value, region = $("#f-region").value;
  const ind = $("#f-ind").checked, free = $("#f-free").checked;
  let rows = q ? search(sourceIndex, q, { limit: 500, perSource: 1 }).map(h => SRC[h.point.sid]) : LIST.slice();
  // Sources that are not about one age fit every age, so they stay in the list, after the ones about the age chosen.
  const exact = s => (s.ages || []).includes(age), any = s => (s.ages || []).includes("general");
  rows = rows.filter(s => (!age || exact(s) || any(s)) && (!topic || (s.topics || []).includes(topic)) &&
    (!region || s.region === region) && (!ind || s.indigenous) && (!free || isFree(s)));
  if (age) rows = [...rows.filter(exact), ...rows.filter(s => !exact(s))];
  const on = [q && `“${q}”`, age && AGES[age], topic && TOPICS[topic], region, ind && "Indigenous teachings", free && "Free to read"].filter(Boolean);
  const reset = () => el("button", { type: "button", class: "mini", onclick: () => { clearFilters(); renderLibrary(); } }, on.length > 1 ? "Clear all filters" : "Clear filter");
  let text = rows.length === LIST.length ? `Showing all ${rows.length} sources.` : `Showing ${rows.length} of ${LIST.length} sources for: ${on.join(", ")}.`;
  if (age && rows.length){
    const n = rows.filter(exact).length, rest = rows.length - n, a = AGES[age].replace(/^[ABT]/, c => c.toLowerCase());
    text += !rest ? "" : !n ? ` None is only about ${a}; ${rest === 1 ? "this one fits" : "they fit"} any age.` : ` ${n} ${n === 1 ? "is" : "are"} about ${a}; the other ${rest} ${rest === 1 ? "fits" : "fit"} any age.`;
  }
  $("#lib-shown").replaceChildren(text, " ", ...(on.length ? [reset()] : []));
  if (!rows.length){
    $("#lib-list").replaceChildren(el("li", { class: "none card" }, el("p", {}, el("strong", {}, "No source matches all of these together: "), on.join(", "), "."),
      el("p", {}, "Take one away, or start again. ", reset())));
    return;
  }
  $("#lib-list").replaceChildren(...rows.map(s => el("li", { class: "src-card" },
    el("a", { class: "t", href: `#source/${encodeURIComponent(s.id)}` }, s.title || s.cite),
    el("span", { class: "m" }, [s.cite, s.kind, s.place].filter(Boolean).join(" · ")),
    s.summary ? el("span", { class: "s" }, s.summary) : null,
    tags(s),
    isFree(s) ? fullLink(s, "ft") : el("span", { class: "ft no" }, "Full text: ask a library"))));
}

function renderSource(id){
  const s = SRC[id];
  const pdfPages = [...s.points.map(p => p.page), s.quote ? s.quote.page : ""].some(p => /PDF p/.test(p));
  $("#source").replaceChildren(el("div", { class: "detail" },
    el("a", { class: "back", href: "#library" }, "Back to the library"),
    el("h1", {}, s.title || s.cite),
    el("p", { class: "meta" }, [s.cite, s.kind, s.place].filter(Boolean).join(" · ")),
    tags(s, true),
    fullBox(s),
    s.summary ? [el("h2", {}, "In short"), el("p", {}, s.summary)] : null,
    s.points.length ? [el("h2", {}, "What it says"), el("ul", { class: "points" }, byPage(s.points).map(p => el("li", {}, p.text, " ", el("span", { class: "pg" }, p.page))))] : null,
    pdfPages ? el("p", { class: "small" }, "“PDF p.” counts the pages of the PDF file, because that page has no printed number.") : null,
    s.quote ? [el("h2", {}, "In its own words"), el("blockquote", {}, `“${s.quote.text}”`), el("p", { class: "small" }, s.quote.page)] : null,
    s.forTeachers ? [el("h2", {}, "For teachers"), el("p", {}, s.forTeachers)] : null,
    s.caveat ? [el("h2", {}, "Limits"), el("p", {}, s.caveat)] : null,
    s.indigenous ? el("p", { class: "small" }, "This teaching belongs to its people. Say whose it is, and invite community members to share it in their own words.") : null,
    el("h2", {}, "Reference"), el("p", { class: "ref" }, s.apa),
    el("div", { class: "row tight" }, copyButton("Copy reference", s.apa), copyLink(id)),
    (s.chapters || []).length ? el("details", { class: "chapters" }, el("summary", {}, `Chapters in the library (${s.chapters.length})`),
      el("p", { class: "small" }, "Cite the chapter you use, not only the book."), el("ul", { class: "refs" }, s.chapters.map(c => el("li", { class: "ref" }, c.apa)))) : null));
}

init().catch(() => { $("#lib-count").textContent = "The library could not load. Please refresh the page."; });
