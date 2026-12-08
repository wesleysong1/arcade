// 방 코드로 2~4명의 브라우저를 잇는 공용 도구. 방을 만든 사람(방장)의 브라우저가 가운데에서 모두와 연결된다.
// Room.host(게임, 사용자, {max, reliable}, 처리기) / Room.join(게임, 코드, 사용자, {reliable}, 처리기)
// 처리기: status(상태, 코드), roster(), start(설정), lobby(), data(자료, 보낸사람id), left(id, 선수), fail(안내문)
(function(){
  const PREFIX = "uriban-arcade2-";
  const R = {role:null, up:false, code:"", game:"", peer:null, conns:{}, players:[], me:"", max:2, state:"lobby", info:{}, h:{}, last:{}, reliable:true, timer:0, n:0};
  let cq = 0, lastCq = 0;
  function opts(){ const ps = new URLSearchParams(location.search).get("ps"); if (ps){ const a = ps.split(":"); return {host:a[0], port:+a[1], path:"/", secure:false, debug:1}; } return {debug:1}; }
  function emit(name, a, b){ try { if (R.h[name]) R.h[name](a, b); } catch (e) { console.error(e); } }
  R.close = function(){ clearTimeout(R.timer); for (const id in R.conns){ try { R.conns[id].close(); } catch (e) {} } try { if (R.peer) R.peer.destroy(); } catch (e) {}
    R.role = null; R.up = false; R.peer = null; R.conns = {}; R.players = []; R.me = ""; R.state = "lobby"; R.info = {}; R.last = {}; lastCq = 0; };
  function fail(msg){ R.close(); emit("fail", msg); }
  const pub = () => R.players.map(p => ({id:p.id, name:p.name, sid:p.sid, ready:p.ready, team:p.team}));
  function roster(){ if (R.role !== "host") return; R.broadcast({t:"_roster", cq:++cq, players:pub(), max:R.max, state:R.state, info:R.info}); emit("roster"); }
  function autoTeam(){ return R.players.filter(p => p.team === 1).length <= R.players.filter(p => p.team === 2).length ? 1 : 2; }
  function missing(){ return typeof Peer === "undefined"; }
  function keep(peer){ peer.on("disconnected", () => { try { if (R.peer === peer && !peer.destroyed) peer.reconnect(); } catch (e) {} }); }

  R.host = function(game, user, o, handlers){ R.close(); R.h = handlers || {}; if (missing()) return fail("온라인 연결 도구를 불러오지 못했다. 페이지를 새로 고친다.");
    R.role = "host"; R.game = game; R.max = (o && o.max) || 2; R.reliable = !(o && o.reliable === false); R.code = String(1000 + Math.floor(Math.random() * 9000)); R.me = "h"; R.n = 0;
    R.players = [{id:"h", name:user.name, sid:user.sid, ready:false, team:1}]; emit("status", "making", R.code);
    const peer = R.peer = new Peer(PREFIX + game + "-" + R.code, opts()); keep(peer);
    peer.on("open", () => { if (R.peer !== peer) return; R.up = true; emit("roster"); });
    peer.on("connection", c => { if (R.peer === peer) hostBind(c); });
    peer.on("error", e => { if (R.peer !== peer) return; if (e.type === "unavailable-id") R.host(game, user, o, handlers); else if (!R.up) fail("방을 만들지 못했다. 인터넷 연결을 확인한다. (" + e.type + ")"); }); };
  function hostBind(c){ let id = null;
    c.on("data", d => { if (!d || R.role !== "host") return;
      if (!id){ if (d.t !== "_hello") return;
        if (R.state !== "lobby" || R.players.length >= R.max){ try { c.send({t:"_full"}); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 400); return; }
        id = "g" + (++R.n); R.conns[id] = c; R.last[id] = Date.now();
        R.players.push({id, name:String(d.name || "").slice(0, 8) || "손님", sid:String(d.sid || "").slice(0, 5), ready:false, team:autoTeam()}); try { c.send({t:"_welcome", id}); } catch (e) {} roster(); return; }
      R.last[id] = Date.now(); const p = R.players.find(x => x.id === id); if (!p || d.t === "k") return;
      if (d.t === "_ready"){ p.ready = !!d.v; roster(); } else if (d.t === "_team"){ if (R.state === "lobby"){ p.team = d.v === 2 ? 2 : 1; p.ready = false; roster(); } } else emit("data", d, id); });
    c.on("close", () => { if (id) drop(id); }); c.on("error", () => {}); }
  function drop(id){ if (!R.conns[id]) return; const c = R.conns[id]; delete R.conns[id]; delete R.last[id]; try { c.close(); } catch (e) {}
    const p = R.players.find(x => x.id === id); R.players = R.players.filter(x => x.id !== id); roster(); emit("left", id, p); }

  R.join = function(game, code, user, o, handlers){ R.close(); R.h = handlers || {}; if (missing()) return fail("온라인 연결 도구를 불러오지 못했다. 페이지를 새로 고친다.");
    R.role = "guest"; R.game = game; R.code = code; R.reliable = !(o && o.reliable === false); emit("status", "joining", code);
    const peer = R.peer = new Peer(undefined, opts()); keep(peer);
    peer.on("open", () => { if (R.peer !== peer) return; const c = peer.connect(PREFIX + game + "-" + code, {serialization:"json", reliable:R.reliable}); R.conns.h = c;
      c.on("open", () => { if (R.conns.h !== c) return; R.last.h = Date.now(); try { c.send({t:"_hello", name:user.name, sid:user.sid}); } catch (e) {} });
      c.on("data", d => { if (R.conns.h !== c || !d) return; R.last.h = Date.now(); if (d.t === "k") return;
        if (d.cq){ if (d.cq < lastCq) return; lastCq = d.cq; }
        if (d.t === "_welcome"){ clearTimeout(R.timer); R.me = d.id; R.up = true; if (R.players.length) emit("roster"); }
        else if (d.t === "_full") fail("방이 가득 찼거나 이미 게임을 시작했다.");
        else if (d.t === "_roster"){ R.players = d.players; R.max = d.max; R.state = d.state; R.info = d.info || {}; emit("roster"); }
        else if (d.t === "_start"){ R.players = d.players; R.state = "game"; emit("start", d.cfg); }
        else if (d.t === "_lobby"){ R.players = d.players; R.state = "lobby"; emit("lobby"); }
        else emit("data", d, "h"); });
      c.on("close", () => { if (R.conns.h === c) fail(R.up ? "방장과의 연결이 끊겼다." : "연결하지 못했다."); }); c.on("error", () => {}); });
    peer.on("error", e => { if (R.peer !== peer || R.up) return; fail(e.type === "peer-unavailable" ? "코드 " + code + " 방을 찾지 못했다. 코드와 게임 종류를 다시 확인한다." : "연결하지 못했다. 인터넷 연결을 확인한다. (" + e.type + ")"); });
    R.timer = setTimeout(() => { if (R.peer === peer && !R.up) fail("연결하지 못했다. 학교 와이파이가 기기끼리의 연결을 막고 있을 수 있다."); }, 15000); };

  R.broadcast = function(o){ for (const id in R.conns){ if (id === "h") continue; try { const c = R.conns[id]; if (c.open) c.send(o); } catch (e) {} } };
  R.sendTo = function(id, o){ try { const c = R.conns[id]; if (c && c.open) c.send(o); } catch (e) {} };
  R.toHost = function(o){ R.sendTo("h", o); };
  R.mine = () => R.players.find(p => p.id === R.me);
  R.setReady = function(v){ const me = R.mine(); if (!me) return; me.ready = !!v; if (R.role === "host") roster(); else { R.toHost({t:"_ready", v:!!v}); emit("roster"); } };
  R.setTeam = function(t){ const me = R.mine(); if (!me || R.state !== "lobby") return; me.team = t; me.ready = false; if (R.role === "host") roster(); else { R.toHost({t:"_team", v:t}); emit("roster"); } };
  // 방장이 고른 방 설정(규칙, 목표 점수 등)을 대기실의 모두에게 알린다
  R.setInfo = function(o){ if (R.role !== "host") return; R.info = o || {}; roster(); };
  R.setMax = function(n){ if (R.role !== "host" || R.state !== "lobby" || R.players.length > n) return false; R.max = n; roster(); return true; };
  R.start = function(cfg){ if (R.role !== "host") return; R.state = "game"; R.broadcast({t:"_start", cq:++cq, cfg, players:pub()}); emit("start", cfg); };
  R.toLobby = function(){ if (R.role !== "host") return; R.state = "lobby"; R.players.forEach(p => { p.ready = false; }); R.broadcast({t:"_lobby", cq:++cq, players:pub()}); emit("lobby"); };
  setInterval(() => { if (!R.role || !R.up) return; const now = Date.now();
    if (R.role === "host"){ R.broadcast({t:"k"}); for (const id in R.last) if (now - R.last[id] > 10000) drop(id); }
    else { R.toHost({t:"k"}); if (now - (R.last.h || now) > 10000) fail("방장과의 연결이 끊겼다."); } }, 1000);
  addEventListener("beforeunload", () => { try { if (R.peer) R.peer.destroy(); } catch (e) {} });
  window.Room = R;
})();
