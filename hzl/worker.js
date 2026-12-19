/* 손글씨 인식 워커 — HanziLookupJS 엔진을 불러 메시지로 묻고 답합니다.
   이 파일은 GPL-3.0 엔진(hanzilookup.min.js)을 불러 쓰므로 GNU GPL v3 (또는 그 이후 판) 조건으로 배포합니다.
   SPDX-License-Identifier: GPL-3.0-or-later
   엔진: HanziLookupJS (Jordan Kiang 의 HanziLookup 에서 갈라져 나온 것). 원본 소스: https://github.com/gugray/HanziLookupJS (commit b21124f)
   받는 메시지: {id, t:'load', sets:[이름]} → {id, ok:{이름:참/거짓}, chars:{이름:'글자들'}}
               {id, t:'match', sets:[이름], strokes:[[[x,y],…],…], limit} → {id, res:{이름:[[글자, 점수],…]}} */
'use strict';
importScripts('hanzilookup.min.js');
var state = {};   // 이름 → 'ok' | 'fail' | [기다리는 함수들]
var NAMES = { mmah: 1, orig: 1, kvg: 1, kana: 1 };
function load(name, done) {
  if (!NAMES[name]) { done(false); return; }
  if (state[name] === 'ok' || state[name] === 'fail') { done(state[name] === 'ok'); return; }
  if (state[name]) { state[name].push(done); return; }
  state[name] = [done];
  var fin = function (ok) { var q = state[name]; state[name] = ok ? 'ok' : 'fail'; for (var i = 0; i < q.length; i++) q[i](ok); };
  try { HanziLookup.init(name, name + '.json', function (ok) { fin(!!ok); }); } catch (e) { fin(false); }
}
function charsOf(name) { var c = HanziLookup.data[name].chars, s = ''; for (var i = 0; i < c.length; i++) s += c[i][0]; return s; }
self.onmessage = function (ev) {
  var m = ev.data || {};
  if (m.t === 'load') {
    var sets = m.sets || [], ok = {}, chars = {}, left = sets.length;
    if (!left) { self.postMessage({ id: m.id, ok: ok, chars: chars }); return; }
    sets.forEach(function (n) {
      load(n, function (good) {
        ok[n] = good; if (good) { try { chars[n] = charsOf(n); } catch (e) { ok[n] = false; } }
        if (--left === 0) self.postMessage({ id: m.id, ok: ok, chars: chars });
      });
    });
  } else if (m.t === 'match') {
    var res = {};
    try {
      var a = new HanziLookup.AnalyzedCharacter(m.strokes || []);
      (m.sets || []).forEach(function (n) {
        if (state[n] !== 'ok') return;
        new HanziLookup.Matcher(n).match(a, m.limit || 8, function (ms) { res[n] = ms.map(function (x) { return [x.character, x.score]; }); });
      });
    } catch (e) { res = null; }
    self.postMessage({ id: m.id, res: res });
  }
};
