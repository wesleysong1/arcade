// 학번과 이름으로 들어오는 간단한 로그인. 비밀번호 확인은 없고, 정보는 이 브라우저에만 저장된다.
// Auth.ensure(다음에 할 일) / Auth.get() / Auth.clear()
window.Auth = (function(){
  const KEY = "uriban-arcade-user"; let mem = null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function get(){ if (mem) return mem; try { const u = JSON.parse(localStorage.getItem(KEY)); if (u && u.name && u.sid) return (mem = {name:String(u.name).slice(0, 8), sid:String(u.sid).slice(0, 5)}); } catch (e) {} return null; }
  function check(name, sid){ if (!/^\d{4,5}$/.test(sid)) return "학번은 숫자 네다섯 자리다."; if (!name) return "이름을 적는다."; if (name.length > 8) return "이름은 8자까지다."; return ""; }
  function set(name, sid){ mem = {name, sid}; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} return mem; }
  function clear(){ mem = null; try { localStorage.removeItem(KEY); } catch (e) {} }
  function ensure(next){ const u = get(); if (u) return next(u);
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<form class="card" id="auth-form" style="max-width:420px"><h1>오락실 <em>입장</em></h1><p>학번과 이름을 적으면 방에서 친구들이 나를 알아볼 수 있다.</p>
      <label class="field" for="auth-sid">학번<input id="auth-sid" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="0000"></label>
      <label class="field" for="auth-name">이름<input id="auth-name" maxlength="8" autocomplete="off" placeholder="송우현"></label>
      <p class="msg" id="auth-msg" role="alert"></p><div class="row"><button class="btn" type="submit">들어가기</button></div>
      <p style="font-size:.84rem;color:var(--mist)">학번과 이름은 이 노트북에만 저장되고, 같은 방에 들어온 친구에게만 보인다.</p></form>`;
    document.body.appendChild(m); const nameEl = m.querySelector("#auth-name"); m.querySelector("#auth-sid").focus();
    m.querySelector("#auth-form").addEventListener("submit", e => { e.preventDefault(); const name = nameEl.value.trim(), sid = m.querySelector("#auth-sid").value.trim(), err = check(name, sid);
      if (err){ m.querySelector("#auth-msg").textContent = err; return; } set(name, sid); m.remove(); next(get()); }); }
  // 화면 구석에 "학번 이름"과 로그아웃 단추를 넣는다
  function badge(el){ const u = get(); if (!el || !u) return; el.innerHTML = `<span class="chip"><small style="color:var(--mist)">${esc(u.sid)}</small> ${esc(u.name)}</span><button class="chip" type="button" id="auth-out">로그아웃</button>`;
    el.querySelector("#auth-out").addEventListener("click", () => { clear(); location.reload(); }); }
  return {get, set, clear, check, ensure, badge};
})();
