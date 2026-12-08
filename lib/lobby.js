// 게임 첫 화면, 방 만들기·들어가기, 대기실(준비·팀·시작), 결과 화면을 그려 주는 공용 도구.
// Lobby({game, title, desc, rules, panel, modes:[[값, 이름]...], sizes:[2] 또는 [2,4], teams, teamNames, sides, reliable, opts:{모드:[{key,label,choices,def}]},
//        onStart(ctx), onData(자료, 보낸사람), onLeft(id, 선수), onExit()})
// ctx: {local:false, isHost, players, me, opt, round} 또는 {local:true, mode, names, opt, round}
window.Lobby = function(cfg){
  const $p = cfg.panel, modes = cfg.modes || [["online", "온라인 (각자 노트북)"], ["local", "둘이서 (한 대)"]], sizes = cfg.sizes || [2], tn = cfg.teamNames || ["빨강 팀", "파랑 팀"];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const OKEY = "uriban-arcade-opt-" + cfg.game; let mode = modes[0][0], msg = "", size = sizes[sizes.length - 1], round = 0, names = cfg.sides ? cfg.sides.slice() : ["1", "2"], val = {};
  for (const m in (cfg.opts || {})) for (const o of cfg.opts[m]) val[o.key] = o.def;
  try { Object.assign(val, JSON.parse(localStorage.getItem(OKEY)) || {}); } catch (e) {}
  const optList = m => (cfg.opts && cfg.opts[m]) || [];
  const optHTML = (m, on) => optList(m).map(o => `<div class="opt"><div class="lb">${esc(o.label)}</div><div class="seg" role="group">` + o.choices.map(c => `<button type="button" data-lb="opt" data-k="${o.key}" data-v="${c[0]}" aria-pressed="${String(val[o.key]) === String(c[0])}" ${on ? "" : "disabled"}>${esc(c[1])}</button>`).join("") + `</div></div>`).join("");
  const optVals = m => { const r = {}; for (const o of optList(m)){ const c = o.choices.find(x => String(x[0]) === String(val[o.key])); r[o.key] = c ? c[0] : o.def; } return r; };
  function card(html, cls){ $p.innerHTML = `<div class="card${cls ? " " + cls : ""}">${html}</div>`; $p.hidden = false; }
  function menu(m){ if (m !== undefined) msg = m; Room.close(); const on = mode === "online", u = Auth.get() || {name:"", sid:""};
    card(`<div class="headrow"><h1>${cfg.title}</h1>${on ? "" : `<button class="btn" data-lb="local">시작</button>`}</div><p>${esc(cfg.desc)}</p>
    ${modes.length > 1 ? `<div class="opt"><div class="lb">대전 방식</div><div class="seg" role="group">${modes.map(x => `<button type="button" data-lb="mode" data-v="${x[0]}" aria-pressed="${mode === x[0]}">${esc(x[1])}</button>`).join("")}</div></div>` : ""}
    ${on ? `<div class="opt"><div class="lb">${esc(u.name)} (${esc(u.sid)})으로 방을 만든다. 나온 코드를 친구에게 알려 준다</div><button class="btn" data-lb="host" style="width:100%">방 만들기</button></div>
      <div class="opt"><div class="lb">방 들어가기: 친구가 알려 준 코드를 넣는다</div><div class="joinrow"><input id="lb-code" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="방 코드" placeholder="코드"><button class="btn" data-lb="join">들어가기</button></div></div>`
      : (mode === "local" && cfg.sides ? `<div class="opt"><div class="lb">선수 이름</div><div class="names"><input id="lb-n1" maxlength="8" autocomplete="off" aria-label="${esc(cfg.sides[0])} 선수 이름" placeholder="${esc(cfg.sides[0])}"><input id="lb-n2" maxlength="8" autocomplete="off" aria-label="${esc(cfg.sides[1])} 선수 이름" placeholder="${esc(cfg.sides[1])}"></div></div>` : "") + optHTML(mode, true)}
    <ul class="how">${cfg.rules.map(r => `<li>${esc(r)}</li>`).join("")}</ul><p class="msg" role="alert">${esc(msg)}</p>`); }
  const need = () => Math.min(cfg.min || Room.max, Room.max);
  function canStart(){ const ps = Room.players; if (ps.length < need() || ps.length > Room.max || ps.some(p => p.id !== "h" && !p.ready)) return false;
    return !(cfg.teams && Room.max === 4) || ps.filter(p => p.team === 1).length === 2; }
  function waiting(){ const ps = Room.players, host = Room.role === "host", teams = cfg.teams && Room.max === 4, me = Room.mine() || {}; let rows = "";
    for (const p of ps) rows += `<li class="prow${p.id === Room.me ? " me" : ""}"><span class="pn">${esc(p.name)}<small>${esc(p.sid)}</small>${p.id === "h" ? `<small class="tagh">방장</small>` : ""}</span>${teams ? `<span class="team t${p.team}">${esc(tn[p.team - 1])}</span>` : ""}<span class="rd${p.ready ? " y" : ""}">${p.id === "h" ? "" : p.ready ? "준비 완료" : "준비 중"}</span></li>`;
    for (let i = ps.length; i < need(); i++) rows += `<li class="prow empty">빈자리. 친구가 들어오기를 기다린다</li>`;
    const spare = Room.max - Math.max(ps.length, need()); if (spare > 0) rows += `<li class="prow empty">빈자리 ${spare}개 (비어 있어도 시작할 수 있다)</li>`;
    let hint = ""; if (host){ if (ps.length < need()) hint = (need() - ps.length) + "명이 더 들어와야 한다."; else if (teams && ps.filter(p => p.team === 1).length !== 2) hint = "두 팀이 2명씩이 되어야 한다."; else if (!canStart()) hint = "모두 준비 완료를 누르면 시작할 수 있다."; }
    else hint = me.ready ? "방장이 시작하기를 기다린다." : "준비가 되면 '준비 완료'를 누른다.";
    card(`<div class="wgrid"><div><div class="headrow"><h2>대기실</h2><div class="code" style="font-size:2.6rem;margin:0" id="roomcode">${esc(Room.code)}</div></div><p>친구에게 이 방 코드를 알려 준다. ${need() < Room.max ? need() + "~" + Room.max : Room.max}명이 모여 준비하면 시작한다.</p>
    <ul class="plist" id="plist">${rows}</ul>
    ${host && sizes.length > 1 ? `<div class="opt"><div class="lb">인원</div><div class="seg" role="group">${sizes.map(n => `<button type="button" data-lb="size" data-v="${n}" aria-pressed="${Room.max === n}">${n === 4 && cfg.teams ? "4명 (2대2)" : n + "명"}</button>`).join("")}</div></div>` : ""}
    ${host ? optHTML("online", true) : ""}
    <p class="msg" style="color:var(--mist)">${esc(hint)}</p>
    <div class="row actions">${host ? `<button class="btn" data-lb="start" id="lb-start" ${canStart() ? "" : "disabled"}>게임 시작</button>` : `<button class="btn" data-lb="ready" id="lb-ready">${me.ready ? "준비 취소" : "준비 완료"}</button>`}${teams ? `<button class="btn ghost small" data-lb="team">팀 바꾸기</button>` : ""}<button class="btn ghost small" data-lb="leave">방 나가기</button></div></div>
    <aside class="rulebox" aria-label="게임 규칙"><h3>게임 규칙</h3><p>${esc(cfg.desc)}</p><ol>${cfg.rules.map(r => `<li>${esc(r)}</li>`).join("")}</ol></aside></div>`, "wide"); }
  const H = {
    status(s, code){ card(s === "making" ? `<h2>방을 만드는 중</h2><p>잠시만 기다린다.</p><div class="row"><button class="btn ghost" data-lb="leave">취소</button></div>` : `<h2>연결하는 중</h2><p>코드 ${esc(code)} 방을 찾고 있다. 15초 안에 안 되면 처음 화면으로 돌아간다.</p><div class="row"><button class="btn ghost" data-lb="leave">취소</button></div>`); },
    roster(){ if (Room.state === "lobby") waiting(); else if (cfg.onRoster) cfg.onRoster(); },
    start(c){ $p.hidden = true; cfg.onStart({local:false, isHost:Room.role === "host", players:Room.players.slice(), me:Room.me, opt:c.opt || {}, round:c.round}); },
    lobby(){ if (cfg.onLobby) cfg.onLobby(); waiting(); },
    data(d, from){ if (Room.state === "game") cfg.onData(d, from); },
    left(id, p){ if (Room.state === "game" && cfg.onLeft) cfg.onLeft(id, p); },
    fail(m){ if (cfg.onExit) cfg.onExit(); menu(m); } };
  function join(){ const i = $p.querySelector("#lb-code"), code = (i ? i.value : "").trim(); if (!/^\d{4}$/.test(code)) return menu("방 코드는 숫자 네 자리다."); msg = ""; Room.join(cfg.game, code, Auth.get(), {reliable:cfg.reliable}, H); }
  function startLocal(){ cfg.onStart({local:true, mode, names:names.slice(), opt:optVals(mode), round:round++}); }
  $p.addEventListener("click", e => { const b = e.target.closest("[data-lb]"); if (!b || b.disabled) return; const a = b.dataset.lb;
    if (a === "mode"){ mode = b.dataset.v; menu(""); const again = $p.querySelector(`[data-lb="mode"][data-v="${mode}"]`); if (again) again.focus(); }
    else if (a === "opt"){ const k = b.dataset.k, v = b.dataset.v; val[k] = v; try { localStorage.setItem(OKEY, JSON.stringify(val)); } catch (err) {} if (Room.role) waiting(); else menu(); const again = $p.querySelector(`[data-lb="opt"][data-k="${k}"][data-v="${v}"]`); if (again) again.focus(); }
    else if (a === "host"){ msg = ""; round = 0; Room.host(cfg.game, Auth.get(), {max:size, reliable:cfg.reliable}, H); }
    else if (a === "join") join();
    else if (a === "size"){ const n = +b.dataset.v; if (Room.setMax(n)) size = n; else { waiting(); const m2 = $p.querySelector(".msg"); if (m2) m2.textContent = "지금 인원이 더 많아서 줄일 수 없다."; } }
    else if (a === "ready"){ const me = Room.mine(); Room.setReady(!(me && me.ready)); }
    else if (a === "team"){ const me = Room.mine(); Room.setTeam(me && me.team === 1 ? 2 : 1); }
    else if (a === "start"){ if (canStart()) Room.start({opt:optVals("online"), round:round++}); }
    else if (a === "tolobby") Room.toLobby();
    else if (a === "local"){ const v = id => { const el = $p.querySelector(id); return el ? el.value.trim().slice(0, 8) : ""; }; if (cfg.sides) names = [v("#lb-n1") || cfg.sides[0], v("#lb-n2") || cfg.sides[1]]; round = 0; $p.hidden = true; startLocal(); }
    else if (a === "again"){ $p.hidden = true; startLocal(); }
    else if (a === "leave"){ if (cfg.onExit) cfg.onExit(); menu(""); } });
  $p.addEventListener("keydown", e => { if (e.key !== "Enter" || e.isComposing || !e.target.id) return; if (e.target.id === "lb-code"){ e.preventDefault(); join(); } else if (e.target.id === "lb-n1" || e.target.id === "lb-n2"){ e.preventDefault(); const b = $p.querySelector('[data-lb="local"]'); if (b) b.click(); } });
  // 경기가 끝났을 때: 한 대로 하면 '한 판 더', 온라인이면 방장이 모두를 대기실로 데려간다
  function result(title, sub){ const local = !Room.role, host = Room.role === "host";
    card(`<h2>${title}</h2><p>${esc(sub || "")}</p>` + (local ? `<div class="row"><button class="btn" data-lb="again" id="lb-again">한 판 더</button><button class="btn ghost" data-lb="leave">그만하기</button></div>`
      : host ? `<div class="row"><button class="btn" data-lb="tolobby" id="lb-again">대기실로 돌아가기</button><button class="btn ghost" data-lb="leave">방 나가기</button></div>`
      : `<p>방장이 대기실로 돌아가면 다시 준비할 수 있다.</p><div class="row"><button class="btn ghost" data-lb="leave">방 나가기</button></div>`)); const b = $p.querySelector("#lb-again"); if (b) b.focus(); }
  return {menu, card, result, esc, hide(){ $p.hidden = true; }, leave(){ if (cfg.onExit) cfg.onExit(); menu(""); }, online:() => !!Room.role, isHost:() => Room.role === "host",
    pname:id => { const p = Room.players.find(x => x.id === id); return p ? p.name : "?"; } };
};
