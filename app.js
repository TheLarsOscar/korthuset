/* Ett litet skal som läser en inställning ur databasen efter inloggning och visar det den säger. */
(function () {
  'use strict';
  var URL_ = 'https://mpykvctakxnyzlrsuxqw.supabase.co';
  var NYCKEL = 'sb_publishable_XLJJehPeUtd0W6gup1z2zw_gp-BICf9';
  var CFG_ID = ['meta', 'app'];
  var sb = window.supabase.createClient(URL_, NYCKEL, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

  var cfg = null, data = {}, flik = null, hamtar = false, senast = null, oppna = {};
  var $ = function (id) { return document.getElementById(id); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function las(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function spara(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function idag() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function nu() { return new Date().toISOString(); }
  var MAN = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  var DAG = ['sön', 'mån', 'tis', 'ons', 'tors', 'fre', 'lör'];

  // ---------- Mallar ----------
  function varde(x, f) { if (f === 'id') return x.__id; return x[f]; }
  function tom(v) { return v == null || v === '' || (Array.isArray(v) && !v.length); }
  function format(v, fmt, sek, falt) {
    if (tom(v)) return '';
    if (fmt === 'dag') {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v)); if (!m) return String(v);
      var d = new Date(+m[1], +m[2] - 1, +m[3]); return DAG[d.getDay()] + ' ' + (+m[3]) + ' ' + MAN[+m[2] - 1];
    }
    if (fmt === 'tid') {
      var t = new Date(v); if (isNaN(t)) return String(v);
      return t.getDate() + ' ' + MAN[t.getMonth()] + ' ' + p2(t.getHours()) + '.' + p2(t.getMinutes());
    }
    if (fmt === 'start' || fmt === 'slut') {
      var kl = String(v).match(/\d{1,2}[.:]\d{2}/g); if (!kl) return '';
      var k = fmt === 'start' ? kl[0] : kl[1]; if (!k) return '';
      var q = k.split(/[.:]/); return p2(+q[0]) + ':' + q[1];
    }
    if (fmt === 'etikett') { var e = sek && sek.etiketter && sek.etiketter[falt]; return (e && e[v]) || String(v); }
    if (Array.isArray(v)) return v.map(function (z) { return typeof z === 'object' ? (z.namn || z.text || '') : z; }).filter(Boolean).join(', ');
    if (typeof v === 'object') return v.namn || v.text || '';
    return String(v);
  }
  function fyll(mall, x, sek) {
    if (typeof mall !== 'string') return mall;
    if (mall === '$idag') return idag();
    if (mall === '$nu') return nu();
    var hel = /^\{([^}]+)\}$/.exec(mall), platser = 0, fyllda = 0;
    var ut = mall.replace(/\{([^}]+)\}/g, function (_, inre) {
      platser++;
      var delar = inre.split('|'), res = '';
      for (var i = 0; i < delar.length; i++) {
        var d = delar[i], fp = d.split(':'), f = fp[0], fmt = fp[1];
        if (f === '$idag') { res = idag(); break; }
        if (!/^[a-zA-Z_][\w-]*$/.test(f)) { res = d; break; }
        var v = format(varde(x, f), fmt, sek, f);
        if (v) { res = v; break; }
      }
      if (res) fyllda++;
      return res;
    });
    if (hel && !/[:|]/.test(hel[1]) && hel[1] !== 'id') { var r = varde(x, hel[1]); if (typeof r === 'boolean' || typeof r === 'number') return r; }
    if (platser && !fyllda) return '';
    return ut;
  }
  function fyllData(obj, x, sek) {
    if (Array.isArray(obj)) return obj.map(function (o) { return fyllData(o, x, sek); });
    if (obj && typeof obj === 'object') {
      if (obj.om) { var ok = Object.keys(obj.om).every(function (k) { return varde(x, k) === obj.om[k]; }); return fyllData(ok ? obj.da : obj.annars, x, sek); }
      var ut = {}; Object.keys(obj).forEach(function (k) { ut[k] = fyllData(obj[k], x, sek); }); return ut;
    }
    return fyll(obj, x, sek);
  }

  // ---------- Urval ----------
  function passar(x, f) {
    var v = varde(x, f.falt);
    if (f.ar) return f.ar.some(function (a) { return a === null ? tom(v) : v === a; });
    if (f.inteAr) return !f.inteAr.some(function (a) { return v === a; });
    if (f.inte) return v !== true;
    if (f.tom) return tom(v);
    if (f.finns) return !tom(v);
    if (f.fran) { var g = f.fran === '$idag' ? idag() : f.fran; return !tom(v) && String(v).slice(0, 10) >= g; }
    if (f.franEllerTom) { var g2 = f.franEllerTom === '$idag' ? idag() : f.franEllerTom; return tom(v) || !/^\d{4}-\d{2}-\d{2}/.test(String(v)) || String(v).slice(0, 10) >= g2; }
    if (f.till) { var h = f.till === '$idag' ? idag() : f.till; return !tom(v) && String(v).slice(0, 10) <= h; }
    return true;
  }
  function rader(sek) {
    var lista = (data[sek.samling] || []).filter(function (x) { return (sek.filter || []).every(function (f) { return passar(x, f); }); });
    var sort = sek.sort || [];
    lista.sort(function (a, b) {
      for (var i = 0; i < sort.length; i++) {
        var f = sort[i][0], upp = sort[i][1] !== 'desc', va = varde(a, f), vb = varde(b, f);
        if (tom(va) && tom(vb)) continue; if (tom(va)) return 1; if (tom(vb)) return -1;
        if (va < vb) return upp ? -1 : 1; if (va > vb) return upp ? 1 : -1;
      }
      return a.__id < b.__id ? -1 : 1;
    });
    return sek.max ? lista.slice(0, sek.max) : lista;
  }

  // ---------- Databas ----------
  function samlingar() {
    var s = {}; Object.keys(cfg.sektioner).forEach(function (k) { s[cfg.sektioner[k].samling] = 1; }); return Object.keys(s);
  }
  function hamta() {
    if (hamtar || !cfg) return Promise.resolve();
    hamtar = true; $('uppdatera').classList.add('snurrar');
    return sb.from('docs').select('collection,id,data,version').in('collection', samlingar()).then(function (r) {
      if (r.error) throw r.error;
      var ny = {}; samlingar().forEach(function (c) { ny[c] = []; });
      r.data.forEach(function (row) { var x = row.data || {}; x.__id = row.id; x.__v = row.version; ny[row.collection].push(x); });
      data = ny; senast = new Date(); spara('kh-data', { t: senast.toISOString(), d: data });
      $('status').textContent = ''; rita();
    }).catch(function (e) {
      if (e && (e.status === 401 || /JWT/i.test(e.message || ''))) return loggaUt();
      $('status').textContent = 'Kunde inte hämta just nu' + (senast ? '. Visar läget från ' + format(senast.toISOString(), 'tid') + '.' : '.');
    }).then(function () { hamtar = false; $('uppdatera').classList.remove('snurrar'); });
  }
  function andra(samling, x, patch) {
    var nyData = Object.assign({}, x); delete nyData.__id; delete nyData.__v; Object.assign(nyData, patch);
    return sb.from('docs').update({ data: nyData }).eq('collection', samling).eq('id', x.__id).eq('version', x.__v).select('version').then(function (r) {
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { meddelande: 'Någon annan ändrade samtidigt. Hämtar på nytt.' };
      return r.data[0].version;
    });
  }
  function skapa(samling, id, d) {
    return sb.from('docs').upsert({ collection: samling, id: id, data: d }, { onConflict: 'collection,id' }).then(function (r) { if (r.error) throw r.error; });
  }

  // ---------- Ritning ----------
  function antal(sek) { return rader(sek).length; }
  function bricka() {
    var tot = 0;
    Object.keys(cfg.sektioner).forEach(function (k) { if (cfg.sektioner[k].raknas) tot += antal(cfg.sektioner[k]); });
    if ('setAppBadge' in navigator) { try { tot ? navigator.setAppBadge(tot) : navigator.clearAppBadge(); } catch (e) {} }
    return tot;
  }
  function ritaFlikar() {
    var nav = $('flikar'); nav.textContent = '';
    cfg.flikar.forEach(function (f) {
      var b = el('button', null, f.titel); b.type = 'button';
      if (f.id === flik) b.setAttribute('aria-current', 'page');
      var n = 0; f.sektioner.forEach(function (k) { var s = cfg.sektioner[k]; if (s && s.raknas) n += antal(s); });
      if (n) b.appendChild(el('span', 'bricka', String(n)));
      b.addEventListener('click', function () { flik = f.id; spara('kh-flik', flik); rita(); window.scrollTo(0, 0); });
      nav.appendChild(b);
    });
  }
  function kort(sek, x) {
    var k = el('article', 'kort');
    var rub = fyll(sek.rubrik || '{id}', x, sek);
    var lank = sek.lank ? fyll(sek.lank, x, sek) : '';
    var h = el('h3');
    if (lank && /^https:\/\//.test(lank)) { var a = el('a', null, rub); a.href = lank; a.target = '_blank'; a.rel = 'noopener'; h.appendChild(a); } else h.textContent = rub;
    k.appendChild(h);
    (sek.rader || []).forEach(function (m) { var t = fyll(m, x, sek).replace(/^[\s,·]+|[\s,·]+$/g, ''); if (t) k.appendChild(el('p', 'rad', t)); });
    (sek.text || []).forEach(function (m) {
      var t = fyll(m, x, sek); if (!t) return;
      var p = el('p', sek.oppen ? 'text' : 'text stangd', t.replace(/\*\*/g, '').replace(/⟦|⟧/g, ''));
      p.addEventListener('click', function () { p.classList.toggle('stangd'); });
      k.appendChild(p);
    });
    if (sek.lanktext && lank && /^https:\/\//.test(lank)) { var la = el('a', 'lankrad', sek.lanktext); la.href = lank; la.target = '_blank'; la.rel = 'noopener'; k.appendChild(la); }
    if (sek.lista) { var l = varde(x, sek.lista); if (Array.isArray(l) && l.length) { var ul = el('ul'); l.forEach(function (z) { ul.appendChild(el('li', null, typeof z === 'string' ? z : (z.text || z.namn || ''))); }); k.appendChild(ul); } }
    if (sek.knappar && sek.knappar.length) {
      var rad = el('div', 'knappar');
      sek.knappar.filter(function (kn) { return !kn.visas || kn.visas.every(function (f) { return passar(x, f); }); }).forEach(function (kn, i) {
        var b = el('button', i === 0 ? 'forsta' : null, kn.text); b.type = 'button';
        b.addEventListener('click', function () { utfor(sek, x, kn, k, rad); });
        rad.appendChild(b);
      });
      k.appendChild(rad);
    }
    return k;
  }
  function utfor(sek, x, kn, kortEl, rad) {
    Array.prototype.forEach.call(rad.children, function (b) { b.disabled = true; });
    var p;
    if (kn.typ === 'flytta') {
      var id = fyll(kn.id || '{id}', x, sek); if (kn.prefix && id.indexOf(kn.prefix) !== 0) id = kn.prefix + id;
      p = skapa(kn.till, id, fyllData(kn.data || {}, x, sek)).then(function () { return andra(sek.samling, x, fyllData(kn.sedan || {}, x, sek)); });
    } else p = andra(sek.samling, x, fyllData(kn.data || {}, x, sek));
    p.then(function () { kortEl.classList.add('klar'); $('status').textContent = kn.klart || 'Klart.'; return hamta(); })
      .catch(function (e) { $('status').textContent = (e && e.meddelande) || 'Det gick inte att spara. Försök igen.'; Array.prototype.forEach.call(rad.children, function (b) { b.disabled = false; }); hamta(); });
  }
  function rita() {
    if (!cfg) return;
    if (!cfg.flikar.some(function (f) { return f.id === flik; })) flik = cfg.flikar[0].id;
    ritaFlikar(); bricka();
    var f = cfg.flikar.filter(function (z) { return z.id === flik; })[0];
    $('rubrik').textContent = f.rubrik || f.titel;
    var box = $('innehall'); box.textContent = '';
    f.sektioner.forEach(function (key) {
      var sek = cfg.sektioner[key]; if (!sek) return;
      var lista = rader(sek);
      if (!lista.length && sek.dolTom) return;
      var s = el('section', 'sektion'); var h = el('h2', null, sek.titel);
      if (lista.length && sek.raknas) h.appendChild(el('span', 'antal', String(lista.length)));
      s.appendChild(h);
      if (!lista.length) s.appendChild(el('p', 'tomt', sek.tomt || 'Inget just nu.'));
      var forra = null;
      lista.forEach(function (x) {
        if (sek.grupp) { var g = fyll(sek.grupp, x, sek); if (g !== forra) { s.appendChild(el('h3', 'grupp', g)); forra = g; } }
        s.appendChild(kort(sek, x));
      });
      box.appendChild(s);
    });
    if (f.installningar) box.appendChild(installningar());
  }
  function installningar() {
    var d = el('div', 'installning');
    var ut = el('button', null, 'Logga ut'); ut.type = 'button'; ut.addEventListener('click', loggaUt); d.appendChild(ut);
    if (cfg.push && 'serviceWorker' in navigator && 'PushManager' in window) {
      var pb = el('button', null, 'Slå på notiser'); pb.type = 'button';
      pb.addEventListener('click', function () { slaPaPush(pb); }); d.appendChild(pb);
    }
    if (senast) d.appendChild(el('p', null, 'Hämtat ' + format(senast.toISOString(), 'tid') + '.'));
    return d;
  }

  // ---------- Notiser ----------
  function b64(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, '+').replace(/_/g, '/'), r = atob(b), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  function slaPaPush(knapp) {
    knapp.disabled = true;
    Notification.requestPermission().then(function (svar) {
      if (svar !== 'granted') throw { meddelande: 'Notiser är inte tillåtna. Slå på dem under Inställningar, Notiser.' };
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cfg.push) }); });
    }).then(function (s) {
      var j = s.toJSON();
      return sb.from('push_prenumerationer').upsert({ endpoint: j.endpoint, prenumeration: j, enhet: navigator.userAgent.slice(0, 120) });
    }).then(function (r) {
      if (r && r.error) throw r.error;
      knapp.textContent = 'Notiser är på';
    }).catch(function (e) { knapp.disabled = false; $('status').textContent = (e && e.meddelande) || 'Det gick inte att slå på notiser.'; });
  }

  // ---------- Inloggning ----------
  var skapaLage = false;
  function visaInlogg() { $('laddar').hidden = true; $('app').hidden = true; $('inlogg').hidden = false; }
  $('vaxla').addEventListener('click', function () {
    skapaLage = !skapaLage;
    $('inlogg-knapp').textContent = skapaLage ? 'Skapa lösenord' : 'Logga in';
    $('losen').autocomplete = skapaLage ? 'new-password' : 'current-password';
    this.textContent = skapaLage ? 'Har du redan ett lösenord? Logga in' : 'Första gången? Skapa lösenord';
    $('inlogg-medd').textContent = skapaLage ? 'Minst åtta tecken. Du får ett mejl att bekräfta med.' : '';
  });
  $('visa-losen').addEventListener('click', function () {
    var f = $('losen'), syns = f.type === 'text';
    f.type = syns ? 'password' : 'text';
    this.textContent = syns ? 'Visa' : 'Dölj';
    f.focus();
  });
  $('inlogg-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var ep = $('epost').value.trim().toLowerCase(), pw = $('losen').value, m = $('inlogg-medd'), b = $('inlogg-knapp');
    b.disabled = true; m.textContent = '';
    var p = skapaLage
      ? sb.auth.signUp({ email: ep, password: pw, options: { emailRedirectTo: location.origin + location.pathname } })
      : sb.auth.signInWithPassword({ email: ep, password: pw });
    p.then(function (r) {
      b.disabled = false;
      if (r.error) { m.textContent = /confirm/i.test(r.error.message) ? 'Bekräfta först med länken i mejlet.' : 'Det gick inte. Kontrollera e-post och lösenord.'; return; }
      if (skapaLage && !r.data.session) { m.textContent = 'Klart. Öppna länken i mejlet och logga sedan in här.'; $('vaxla').click(); return; }
      start();
    });
  });
  function loggaUt() { sb.auth.signOut().then(function () { localStorage.removeItem('kh-data'); localStorage.removeItem('kh-cfg'); cfg = null; data = {}; visaInlogg(); }); }

  function start() {
    sb.auth.getSession().then(function (r) {
      if (!r.data.session) return visaInlogg();
      var c = las('kh-cfg'), d = las('kh-data');
      if (c) { cfg = c; if (d) { data = d.d || {}; senast = new Date(d.t); } visaApp(); }
      return sb.from('docs').select('data').eq('collection', CFG_ID[0]).eq('id', CFG_ID[1]).maybeSingle().then(function (q) {
        if (q.error || !q.data) {
          if (!cfg) { $('laddar').hidden = true; $('inlogg').hidden = false; $('inlogg-medd').textContent = 'Inloggad, men kontot har ingen åtkomst.'; sb.auth.signOut(); }
          return;
        }
        cfg = q.data.data; spara('kh-cfg', cfg); visaApp(); return hamta();
      });
    });
  }
  function visaApp() {
    $('laddar').hidden = true; $('inlogg').hidden = true; $('app').hidden = false;
    if (!flik) flik = las('kh-flik');
    rita();
  }

  $('uppdatera').addEventListener('click', hamta);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && cfg) hamta(); });
  setInterval(function () { if (!document.hidden && cfg) hamta(); }, 120000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  start();
})();
