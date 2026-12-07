// 모든 화면 위쪽의 메뉴 줄: 홈, 이전, 빠른 토글, 설정. 설정 창과 '정말 나갈까?' 확인 창도 여기서 만든다.
// 화면에는 id가 nav-home(a), nav-back(button), nav-quick(span), nav-who(span), nav-set(button)인 요소를 미리 둔다. 없는 것은 건너뛴다.
// Nav.init({back(), busy(), rules:{desc, rules}, items:[{key, label, choices:[[값, 이름, 짧은 이름]], get(), set(값), quick, hint}], changed(key)})
// Nav.refresh(): 토글과 설정 창을 다시 그린다 / Nav.ask(제목, 설명, 예 단추 글자): Promise<boolean>
window.Nav = (function(){
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {home:svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>'), back:svg('<path d="M10 5 3.5 12 10 19"/><path d="M4 12h16.5"/>'),
    set:svg('<path d="M4 7h8M19 7h1M4 17h1M12 17h8"/><circle cx="15.5" cy="7" r="2.6"/><circle cx="8.5" cy="17" r="2.6"/>')};
  const cfg = {items:[], back:null, busy:null, rules:null, changed:null}; let sheet = null, asking = null, wired = false;
  const deco = (id, icon) => { const el = $(id); if (el && !el.dataset.deco){ el.dataset.deco = "1"; el.insertAdjacentHTML("afterbegin", icon); } };
  const seg = (it, quick) => it.choices.map(c => `<button type="button" data-nav="set" data-k="${esc(it.key)}" data-v="${esc(c[0])}" aria-pressed="${String(it.get()) === String(c[0])}">${esc(quick ? c[2] || c[1] : c[1])}</button>`).join("");
  const full = () => !!document.fullscreenElement;
  function sheetHTML(){ const u = window.Auth && Auth.get(), r = cfg.rules;
    return `<div class="headrow"><h2>설정</h2><button type="button" class="nbtn" data-nav="close">닫기</button></div>` +
      cfg.items.map(it => `<div class="opt"><div class="lb">${esc(it.label)}</div><div class="seg" role="group" aria-label="${esc(it.label)}">${seg(it)}</div>${it.hint ? `<p class="hint">${esc(it.hint)}</p>` : ""}</div>`).join("") +
      `<div class="opt"><div class="lb">전체 화면</div><div class="seg" role="group" aria-label="전체 화면"><button type="button" data-nav="full" data-v="0" aria-pressed="${!full()}">끄기</button><button type="button" data-nav="full" data-v="1" aria-pressed="${full()}">켜기</button></div></div>` +
      (u ? `<div class="opt"><div class="lb">내 정보</div><div class="merow"><span><small>${esc(u.sid)}</small> ${esc(u.name)}</span><button type="button" class="nbtn" data-nav="relog">학번·이름 바꾸기</button></div></div>` : "") +
      (r ? `<details class="opt"><summary>게임 규칙 보기</summary><p>${esc(r.desc || "")}</p><ol>${(r.rules || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol></details>` : ""); }
  function place(){ const b = $("nav-set"); if (!sheet || !b) return; const r = b.getBoundingClientRect(); sheet.style.top = Math.round(r.bottom + 10) + "px"; sheet.style.right = Math.max(8, Math.round(innerWidth - r.right)) + "px"; }
  function show(on){ const b = $("nav-set"); if (on && !sheet){ sheet = document.createElement("div"); sheet.className = "sheet"; sheet.id = "nav-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "설정"); document.body.appendChild(sheet);
      sheet.addEventListener("click", click); }
    if (!sheet) return; if (on){ const keep = sheet.querySelector("details"), was = keep && keep.open; sheet.innerHTML = sheetHTML(); const d = sheet.querySelector("details"); if (d && was) d.open = true; place(); }
    sheet.hidden = !on; if (b) b.setAttribute("aria-expanded", on); }
  const isOpen = () => !!sheet && !sheet.hidden;
  function refresh(){ const q = $("nav-quick"); if (q) q.innerHTML = cfg.items.filter(it => it.quick).map(it => `<div class="qtgl" role="group" aria-label="${esc(it.label)}"><span class="ql">${esc(it.qlabel || it.label)}</span>${seg(it, true)}</div>`).join("");
    const w = $("nav-who"), u = window.Auth && Auth.get(); if (w) w.innerHTML = u ? `<small>${esc(u.sid)}</small> ${esc(u.name)}` : ""; if (w) w.hidden = !u;
    if (isOpen()){ const f = document.activeElement, sel = f && sheet.contains(f) && f.dataset.nav === "set" ? `[data-nav="set"][data-k="${f.dataset.k}"][data-v="${f.dataset.v}"]` : ""; show(true); const again = sel && sheet.querySelector(sel); if (again) again.focus(); } }
  function click(e){ const b = e.target.closest("[data-nav]"); if (!b) return; const a = b.dataset.nav;
    if (a === "set"){ const it = cfg.items.find(x => x.key === b.dataset.k); if (!it) return; const c = it.choices.find(x => String(x[0]) === b.dataset.v); if (!c) return; it.set(c[0]); refresh(); if (cfg.changed) cfg.changed(it.key); }
    else if (a === "close") show(false);
    else if (a === "full"){ try { if (b.dataset.v === "1" && !full()) document.documentElement.requestFullscreen().catch(() => {}); else if (b.dataset.v === "0" && full()) document.exitFullscreen(); } catch (err) {} }
    else if (a === "relog"){ const go = () => { Auth.clear(); location.reload(); }, why = cfg.busy ? cfg.busy() : ""; show(false); if (why) ask("학번과 이름을 바꿀까?", why, "바꾸기").then(ok => { if (ok) go(); }); else go(); } }
  // 확인 창. 실수로 누르지 않게 '계속하기'에 먼저 초점을 둔다
  function ask(title, text, yes){ if (asking) return Promise.resolve(false); return new Promise(done => { const m = document.createElement("div"); m.className = "modal"; m.id = "nav-ask";
    m.innerHTML = `<div class="card" role="alertdialog" aria-label="${esc(title)}" style="max-width:440px"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button type="button" class="btn" data-a="1" id="nav-yes">${esc(yes || "나가기")}</button><button type="button" class="btn ghost" data-a="0" id="nav-no">계속하기</button></div></div>`;
    asking = v => { asking = null; m.remove(); done(v); }; m.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b) asking(b.dataset.a === "1"); else if (e.target === m) asking(false); });
    document.body.appendChild(m); m.querySelector("#nav-no").focus(); }); }
  function init(c){ Object.assign(cfg, c || {}); deco("nav-home", ICON.home); deco("nav-back", ICON.back); deco("nav-set", ICON.set);
    if (!wired){ wired = true; const h = $("nav-home"), b = $("nav-back"), s = $("nav-set"), q = $("nav-quick");
      if (h) h.addEventListener("click", e => { const why = cfg.busy ? cfg.busy() : ""; if (!why) return; e.preventDefault(); ask("홈으로 나갈까?", why, "나가기").then(ok => { if (ok) location.href = h.href; }); });
      if (b) b.addEventListener("click", () => { show(false); if (cfg.back) cfg.back(); else history.back(); });
      if (s){ s.setAttribute("aria-haspopup", "dialog"); s.addEventListener("click", () => show(!isOpen())); }
      if (q) q.addEventListener("click", click);
      // 설정 창 바깥을 누르거나 Esc를 누르면 닫는다. 게임이 같은 키를 쓰더라도 창이 열려 있을 때는 창이 먼저 받는다
      addEventListener("pointerdown", e => { if (isOpen() && !sheet.contains(e.target) && !(e.target.closest && e.target.closest("#nav-set"))) show(false); }, true);
      addEventListener("keydown", e => { if (e.key !== "Escape") return; if (asking){ e.preventDefault(); e.stopImmediatePropagation(); asking(false); } else if (isOpen()){ e.preventDefault(); e.stopImmediatePropagation(); show(false); const s2 = $("nav-set"); if (s2) s2.focus(); } }, true);
      addEventListener("resize", place); document.addEventListener("fullscreenchange", refresh); }
    refresh(); }
  return {init, refresh, ask, close:() => show(false), isOpen};
})();
