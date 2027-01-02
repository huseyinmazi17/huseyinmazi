/* Küresel İstihbarat Masası — statik panel uygulaması (veri: veri/endeks.js + veri/gun-*.js) */
(function () {
  'use strict';

  var IM = window.IM = {};
  var D = { endeks: null, gunler: {}, kaynak: {}, tema: {}, bolge: {}, tur: {}, bekleyen: {} };
  var S = {
    gorunum: 'brifing', gun: null, arama: '', sayfa: 1, secili: -1, acikOge: null,
    filtre: { seviye: [], tema: '', bolge: '', tur: '', kademe: '', turkiye: false, okunmamis: false, medyaGizle: false, kaynak: '' },
    siralama: 'puan',
    kaynakFiltre: { metin: '', bolge: '', durum: '', yontem: '', kademe: '' }, kaynakSira: ['n30', -1]
  };
  var SAYFA = 60;
  var SEVIYE_AD = { kritik: 'Kritik', yuksek: 'Yüksek', orta: 'Orta', dusuk: 'Düşük' };
  var SEVIYE_RENK = { kritik: 'var(--kritik)', yuksek: 'var(--yuksek)', orta: 'var(--orta)', dusuk: 'var(--dusuk)' };
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  var GUN_AD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  /* ------------------------------------------------------------ yerel depo */
  function oku(k, v) { try { var x = localStorage.getItem(k); return x ? JSON.parse(x) : v; } catch (e) { return v; } }
  var Depo = {
    okundu: new Set(oku('im_okundu', [])),
    kayitli: oku('im_kayitli', {}),
    notlar: oku('im_notlar', {}),
    yaz: function () {
      var dizi = Array.from(this.okundu); if (dizi.length > 15000) dizi = dizi.slice(-15000);
      try {
        localStorage.setItem('im_okundu', JSON.stringify(dizi));
        localStorage.setItem('im_kayitli', JSON.stringify(this.kayitli));
        localStorage.setItem('im_notlar', JSON.stringify(this.notlar));
      } catch (e) { bildir('Tarayıcı deposu dolu; bazı işaretler kaydedilemedi.'); }
    }
  };

  /* ------------------------------------------------------------ yardımcılar */
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { return /^https?:\/\//i.test(u || '') ? u : '#'; }
  function sayi(n) { return (n || 0).toLocaleString('tr-TR'); }
  function trBuyuk(s) { return String(s || '').replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase(); }
  function tarihNesne(t) { return t ? new Date(t.length === 10 ? t + 'T12:00:00' : t) : null; }
  function uzunTarih(t) { var d = tarihNesne(t); return d ? d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + d.getFullYear() + ' ' + GUN_AD[d.getDay()] : ''; }
  function kisaTarih(t) { var d = tarihNesne(t); return d ? d.getDate() + ' ' + AY_KISA[d.getMonth()] : ''; }
  function saat(t) { var d = tarihNesne(t); return d ? ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) : ''; }
  function once(t) {
    var d = tarihNesne(t); if (!d) return '';
    var dk = (Date.now() - d.getTime()) / 60000;
    if (dk < 1) return 'şimdi';
    if (dk < 60) return Math.max(1, Math.floor(dk)) + ' dk önce';
    if (dk < 60 * 24) return Math.max(1, Math.round(dk / 60)) + ' sa önce';
    if (dk < 60 * 24 * 7) return Math.round(dk / 1440) + ' gün önce';
    return kisaTarih(t);
  }
  function okumaSuresi(w) { return w ? Math.max(1, Math.round(w / 220)) + ' dk okuma' : ''; }
  function kaynak(id) { return D.kaynak[id] || { ad: id, ul: '', bo: '' }; }
  function temaAd(id) { return (D.tema[id] || {}).ad || id; }
  function temaRenk(id) { return (D.tema[id] || {}).renk || '#888'; }
  function bolgeAd(id) { return (D.bolge[id] || {}).ad || id; }
  function turAd(id) { return (D.tur[id] || {}).ad || id; }
  function gun() { return D.gunler[S.gun]; }
  function bildir(m) { var t = $('#toast'); t.textContent = m; t.classList.add('acik'); clearTimeout(bildir._z); bildir._z = setTimeout(function () { t.classList.remove('acik'); }, 2200); }

  var SIMGE = {
    brifing: '<svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    akis: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    gundem: '<svg viewBox="0 0 24 24"><circle cx="7" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 9.8 11 14.2M14.5 9.8 13 14.2M10 8h4" stroke="currentColor" stroke-width="1.6"/></svg>',
    turkiye: '<svg viewBox="0 0 24 24"><circle cx="10" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.6" fill="currentColor" opacity=".18"/><path d="m17.2 9.6.7 1.6 1.7.1-1.3 1.1.4 1.7-1.5-.9-1.5.9.4-1.7-1.3-1.1 1.7-.1z" fill="currentColor"/></svg>',
    temalar: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="13" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="13" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    bolgeler: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.4 3.6 8.5s-1 5.9-3.6 8.5M12 3.5C9.4 6.1 8.4 8.9 8.4 12s1 5.9 3.6 8.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    kaynaklar: '<svg viewBox="0 0 24 24"><path d="M4 20V9l8-5 8 5v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 20v-6M12 20v-6M16 20v-6M3 20h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    okuma: '<svg viewBox="0 0 24 24"><path d="M7 4h10v16l-5-3.5L7 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    arsiv: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    yer: '<svg viewBox="0 0 24 24"><path d="M7 4h10v16l-5-3.5L7 20z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    yerDolu: '<svg viewBox="0 0 24 24"><path d="M7 4h10v16l-5-3.5L7 20z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    dis: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cevir: '<svg viewBox="0 0 24 24"><path d="M4 5h9M8.5 3v2M6 5c.5 3 3 6 6 7M11 5c-.6 3.4-3.4 6.6-7 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="m12 20 4-9 4 9M13.4 17h5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    kapat: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    goz: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    neden: '<svg viewBox="0 0 24 24"><path d="M12 3 4 7v5c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    daha: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="18.5" cy="12" r="1.8" fill="currentColor"/></svg>',
    indir: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ------------------------------------------------------------ küçük bileşenler */
  function rozet(o) { return '<span class="rozet ' + o.s + '">' + SEVIYE_AD[o.s] + ' <b>' + o.p + '</b></span>'; }
  function temaCip(id) { return '<span class="cip" data-filtre="tema" data-deger="' + esc(id) + '"><i style="background:' + temaRenk(id) + '"></i>' + esc(temaAd(id)) + '</span>'; }
  function bolgeCip(id) { return '<span class="cip bolge" data-filtre="bolge" data-deger="' + esc(id) + '">' + esc(bolgeAd(id)) + '</span>'; }
  function cipler(o, az) {
    var h = (o.te || []).slice(0, az ? 2 : 3).map(temaCip).join('');
    h += (o.bl || []).filter(function (b) { return b !== 'turkiye'; }).slice(0, az ? 1 : 2).map(bolgeCip).join('');
    if (o.tr) h = '<span class="cip turk" data-filtre="turkiye" data-deger="1">Türkiye</span>' + h;
    return '<div class="cipler">' + h + '</div>';
  }
  function baslik(o) { return o.b || o.bo || ''; }
  function kayitliMi(id) { return !!Depo.kayitli[id]; }
  function kaydetDugme(o, sinif) {
    var dolu = kayitliMi(o.id);
    return '<button class="' + (sinif || 'kaydet') + (dolu ? ' dolu' : '') + '" data-kaydet="' + esc(o.id) + '" title="' + (dolu ? 'Okuma listesinden çıkar' : 'Okuma listesine ekle') + ' (s)" aria-label="Okuma listesi">' + (dolu ? SIMGE.yerDolu : SIMGE.yer) + '</button>';
  }
  function spark(degerler, renk, g, y, dolgu) {
    g = g || 74; y = y || 22;
    if (!degerler || degerler.length < 2) return '<svg class="spark" viewBox="0 0 ' + g + ' ' + y + '"></svg>';
    var max = Math.max.apply(null, degerler.concat([1]));
    var adim = g / (degerler.length - 1);
    var nok = degerler.map(function (v, i) { return [i * adim, y - 2 - (v / max) * (y - 5)]; });
    var yol = nok.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var son = nok[nok.length - 1];
    var alan = dolgu ? '<path d="' + yol + ' L' + g + ' ' + y + ' L0 ' + y + ' Z" fill="' + renk + '" opacity=".12"/>' : '';
    return '<svg class="spark" viewBox="0 0 ' + g + ' ' + y + '" preserveAspectRatio="none">' + alan + '<path d="' + yol + '" fill="none" stroke="' + renk + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="' + son[0].toFixed(1) + '" cy="' + son[1].toFixed(1) + '" r="2.2" fill="' + renk + '"/></svg>';
  }
  function trendDizisi(tur, id) {
    var t = D.endeks && D.endeks.trend; if (!t) return [];
    var dizi = (t[tur] || {})[id] || []; var gunler = t.gunler || [];
    var i = gunler.indexOf(S.gun); return i >= 0 ? dizi.slice(0, i + 1).slice(-14) : dizi.slice(-14);
  }
  // Bugünkü payın (konu içerik sayısı / günün toplamı) önceki 7 günün payına göre % değişimi.
  // Sayı yerine pay kullanılır: hafta sonu ya da ilk kurulum gibi hacim dalgalanmaları yanıltmasın.
  function degisim(tur, id, n) {
    var t = D.endeks && D.endeks.trend; var g = gun(); if (!t || !g) return null;
    var dizi = (t[tur] || {})[id] || [], adet = t.adet || []; var i = (t.gunler || []).indexOf(S.gun); if (i < 1) return null;
    var bas = Math.max(0, i - 7), pay = 0, top = 0;
    for (var j = bas; j < i; j++) { pay += dizi[j] || 0; top += adet[j] || 0; }
    if (top < 30 || pay < 3) return null;
    var bugun = n / Math.max(1, g.ozet.adet), once = pay / top;
    return Math.round((bugun - once) / once * 100);
  }

  /* ------------------------------------------------------------ içerik kartları */
  function kart(o, buyuk) {
    var k = kaynak(o.k);
    // görsel yalnızca manşet kartında: küçük kartlar eşit yükseklikte, gazete düzeninde kalsın
    var gorsel = (buyuk && o.r) ? '<div class="gorsel" style="background-image:url(&quot;' + esc(url(o.r)) + '&quot;)"></div>' : '';
    var ozet = o.o || o.oo || '';
    return '<article class="kart' + (buyuk ? ' buyuk' : '') + (Depo.okundu.has(o.id) ? ' okundu' : '') + '" data-oge="' + esc(o.id) + '">' +
      kaydetDugme(o) + gorsel +
      '<div class="govde"><div class="ust-satir">' + rozet(o) + '<span class="kurum">' + esc(k.ad) + '</span><span>' + esc(k.ul || '') + '</span><span style="margin-left:auto">' + esc(once(o.t)) + '</span></div>' +
      '<h4>' + esc(baslik(o)) + (o.cv === 0 ? ' <span class="bekliyor">çeviri bekliyor</span>' : '') + '</h4>' +
      (ozet ? '<p>' + esc(ozet) + '</p>' : '') + cipler(o, !buyuk) +
      (o.g && o.g.length ? '<div class="neden">' + SIMGE.neden + '<span>' + esc(o.g.join(' · ')) + '</span></div>' : '') +
      '</div></article>';
  }
  function miniSatir(o, ekBilgi) {
    var k = kaynak(o.k);
    return '<li data-oge="' + esc(o.id) + '" class="' + (Depo.okundu.has(o.id) ? 'okundu' : '') + '"><span class="puan ' + o.s + '">' + o.p + '</span><div><b>' + esc(baslik(o)) + '</b><small>' + esc(k.ad) + ' · ' + esc(turAd(o.tu)) + (ekBilgi ? ' · ' + esc(ekBilgi) : '') + ' · ' + esc(once(o.t)) + '</small></div></li>';
  }
  function satir(o, i) {
    var k = kaynak(o.k);
    var ozet = o.o || o.oo || '';
    var meta = '<span class="kurum">' + esc(k.ad) + '</span><span class="nokta">' + esc(k.ul || k.bo || '') + '</span><span class="nokta">' + esc(turAd(o.tu)) + '</span><span class="nokta" title="' + esc(uzunTarih(o.t) + ' ' + saat(o.t)) + '">' + esc(once(o.t)) + '</span>' + (o.w ? '<span class="nokta">' + esc(okumaSuresi(o.w)) + '</span>' : '') + (o.at === 'gn-site' ? '<span class="nokta" title="Bu içerik kurumun sitesinden Google Haberler aracılığıyla bulundu">Google Haberler</span>' : '');
    return '<div class="satir' + (Depo.okundu.has(o.id) ? ' okundu' : '') + (i === S.secili ? ' secili' : '') + '" data-oge="' + esc(o.id) + '" data-sira="' + i + '">' +
      '<div class="puan-kutu ' + o.s + '">' + o.p + '<small>' + SEVIYE_AD[o.s] + '</small></div>' +
      '<div><div class="meta">' + meta + '</div><h4>' + esc(baslik(o)) + (o.cv === 0 ? ' <span class="bekliyor">çeviri bekliyor</span>' : '') + '</h4>' +
      (o.bo ? '<div class="orijinal">' + esc(o.bo) + '</div>' : '') + (ozet ? '<p>' + esc(ozet) + '</p>' : '') + cipler(o) + '</div>' +
      '<div class="sag-eylem">' + kaydetDugme(o, 'kucuk-dugme') + '<a class="kucuk-dugme" href="' + esc(url(o.l)) + '" target="_blank" rel="noopener" data-dis="' + esc(o.id) + '" title="Kaynağı aç">' + SIMGE.dis + '</a></div></div>';
  }

  /* ------------------------------------------------------------ menü ve kenar */
  function menuCiz() {
    var g = gun(); var oz = g ? g.ozet : {};
    var kayitSay = Object.keys(Depo.kayitli).length;
    var ogeler = [
      ['grup', 'Bugün'],
      ['brifing', 'Sabah Brifingi', ''],
      ['akis', 'Tüm İçerikler', oz.adet],
      ['gundem', 'Gündem Kümeleri', g ? g.kumeler.length : ''],
      ['turkiye', 'Türkiye Radarı', oz.turkiye],
      ['grup', 'Keşfet'],
      ['temalar', 'Temalar', ''],
      ['bolgeler', 'Bölgeler', ''],
      ['kaynaklar', 'Kaynaklar', D.endeks ? D.endeks.kaynaklar.length : ''],
      ['grup', 'Kişisel'],
      ['okuma', 'Okuma Listem', kayitSay || ''],
      ['arsiv', 'Arşiv', D.endeks ? D.endeks.gunler.length : '']
    ];
    $('#menu').innerHTML = ogeler.map(function (m) {
      if (m[0] === 'grup') return '<div class="menu-grup">' + m[1] + '</div>';
      return '<a href="#/' + m[0] + '" class="' + (S.gorunum === m[0] ? 'aktif' : '') + '">' + SIMGE[m[0]] + '<span>' + m[1] + '</span><span class="rakam">' + (m[2] === '' || m[2] == null ? '' : sayi(m[2])) + '</span></a>';
    }).join('');
    // Telefon: başparmakla ulaşılan alt sekme çubuğu
    var altOgeler = [['brifing', 'Brifing', ''], ['akis', 'Akış', oz.adet], ['gundem', 'Gündem', g ? g.kumeler.length : ''], ['turkiye', 'Türkiye', oz.turkiye]];
    var digerAktif = ['brifing', 'akis', 'gundem', 'turkiye'].indexOf(S.gorunum) < 0;
    $('#alt-menu').innerHTML = altOgeler.map(function (m) {
      return '<a href="#/' + m[0] + '" class="' + (S.gorunum === m[0] ? 'aktif' : '') + '">' + SIMGE[m[0]] + '<span>' + m[1] + '</span></a>';
    }).join('') + '<button type="button" data-daha="1" class="' + (digerAktif ? 'aktif' : '') + '">' + SIMGE.daha + '<span>Daha</span></button>';
    if (!D.endeks) return;
    var ks = D.endeks.kaynaklar, iyi = 0, hata = 0, yok = 0;
    ks.forEach(function (k) { if (k.sa === 'iyi') iyi++; else if (k.sa === 'hata') hata++; else yok++; });
    var top = ks.length || 1;
    $('#kenar-alt').innerHTML =
      '<div class="satir"><span>Son tarama</span><b>' + esc(D.endeks.son_tarama ? kisaTarih(D.endeks.son_tarama) + ' ' + saat(D.endeks.son_tarama) : '—') + '</b></div>' +
      '<div class="satir"><span>Kaynak sağlığı</span><b>' + sayi(iyi) + ' / ' + sayi(top) + '</b></div>' +
      '<div class="saglik" title="Yeşil: çalışıyor · Kırmızı: hata · Gri: akış yok"><i style="width:' + (iyi / top * 100) + '%;background:#2f9e5b"></i><i style="width:' + (hata / top * 100) + '%;background:#c2412f"></i><i style="width:' + (yok / top * 100) + '%;background:rgba(255,255,255,.18)"></i></div>' +
      '<div class="ipucu"><kbd>/</kbd> ara &nbsp; <kbd>j</kbd> <kbd>k</kbd> gez &nbsp; <kbd>o</kbd> aç &nbsp; <kbd>s</kbd> kaydet</div>';
  }

  function gunSeciciCiz() {
    var sec = $('#gun-sec'); if (!D.endeks) return;
    var dar = window.matchMedia && matchMedia('(max-width: 720px)').matches;
    sec.innerHTML = D.endeks.gunler.map(function (g, i) {
      var etiket = dar ? (i === 0 ? 'Bugün' : kisaTarih(g.tarih)) : (i === 0 ? 'Bugün · ' : '') + kisaTarih(g.tarih) + ' · ' + sayi(g.adet) + ' içerik';
      return '<option value="' + g.tarih + '"' + (g.tarih === S.gun ? ' selected' : '') + '>' + esc(etiket) + '</option>';
    }).join('');
  }

  /* ------------------------------------------------------------ görünümler */
  var BASLIK = {
    brifing: ['Sabah Brifingi', 'Küresel Strateji ve İstihbarat Taraması'], akis: ['Tüm İçerikler', 'Filtrele · sırala · oku'],
    gundem: ['Gündem Kümeleri', 'Birden çok kurumun aynı anda işlediği konular'], turkiye: ['Türkiye Radarı', "Türkiye'ye atıf yapan içerikler"],
    temalar: ['Temalar', 'Konu bazında günlük yoğunluk'], bolgeler: ['Bölgeler', 'Coğrafi odak ve eğilim'],
    kaynaklar: ['Kaynaklar', '518 kurumun izlenme durumu'], okuma: ['Okuma Listem', 'Kaydettiklerin ve notların'],
    arsiv: ['Arşiv', 'Geçmiş sabah bültenleri']
  };

  function ciz() {
    var b = BASLIK[S.gorunum] || BASLIK.brifing;
    $('#gorunum-baslik').textContent = b[0];
    $('#ust-ust').textContent = b[1];
    document.title = b[0] + ' — İstihbarat Masası';
    menuCiz(); gunSeciciCiz();
    var el = $('#icerik');
    var g = gun();
    if (!D.endeks) return;
    if (!g && ['kaynaklar', 'okuma', 'arsiv'].indexOf(S.gorunum) < 0) { el.innerHTML = '<div class="yukleniyor">Bülten yükleniyor…</div>'; return; }
    var f = { brifing: brifingCiz, akis: akisCiz, gundem: gundemCiz, turkiye: turkiyeCiz, temalar: temalarCiz, bolgeler: bolgelerCiz, kaynaklar: kaynaklarCiz, okuma: okumaCiz, arsiv: arsivCiz }[S.gorunum] || brifingCiz;
    el.innerHTML = f(g);
  }

  function okunabilir(o) { return o.tu !== 'ilan' && o.tu !== 'etkinlik' && o.tu !== 'medyada'; }

  function brifingCiz(g) {
    var oz = g.ozet, h = '';
    var sira = D.endeks.gunler.length - D.endeks.gunler.findIndex(function (x) { return x.tarih === g.tarih; });
    h += '<header class="manset"><div><div class="kicker">Sabah Brifingi · Sayı ' + sira + '</div><h2>' + esc(g.uzun_tarih || uzunTarih(g.tarih)) + '</h2>' +
      '<div class="alt">' + sayi(oz.kurum) + ' kurumdan ' + sayi(oz.adet) + ' içerik · Son güncelleme ' + esc(saat(g.olusturma)) + '</div></div>' +
      '<div class="sayaclar"><div class="sayac kritik"><b>' + sayi(oz.kritik) + '</b><span>Kritik</span></div><div class="sayac yuksek"><b>' + sayi(oz.yuksek) + '</b><span>Yüksek</span></div>' +
      '<div class="sayac turk"><b>' + sayi(oz.turkiye) + '</b><span>Türkiye</span></div><div class="sayac"><b>' + sayi(g.kumeler.length) + '</b><span>Gündem</span></div></div></header>';

    // brifing metni + dağılım
    var top = oz.adet || 1;
    var dagilim = ['kritik', 'yuksek', 'orta', 'dusuk'].map(function (s) { return '<i style="width:' + ((oz[s] || 0) / top * 100) + '%;background:' + SEVIYE_RENK[s] + '"></i>'; }).join('');
    var lejant = ['kritik', 'yuksek', 'orta', 'dusuk'].map(function (s) { return '<span><i style="background:' + SEVIYE_RENK[s] + '"></i>' + SEVIYE_AD[s] + ' ' + sayi(oz[s]) + '</span>'; }).join('');
    var turler = Object.keys(oz.turler || {}).sort(function (a, b) { return oz.turler[b] - oz.turler[a]; });
    var turMax = Math.max.apply(null, turler.map(function (t) { return oz.turler[t]; }).concat([1]));
    var turHtml = turler.map(function (t) { return '<div class="nabiz-satir" data-filtre="tur" data-deger="' + esc(t) + '" style="grid-template-columns:150px minmax(0,1fr) 40px"><span class="ad">' + esc(turAd(t)) + '</span><div class="cubuk"><i style="width:' + (oz.turler[t] / turMax * 100) + '%;background:var(--vurgu-2)"></i></div><span class="n">' + sayi(oz.turler[t]) + '</span></div>'; }).join('');
    h += '<div class="brifing"><div class="yazi-kart"><div class="kart-baslik">Günün özeti</div><div class="brifing-metin">' + g.brifing.map(function (c) { return '<p>' + esc(c) + '</p>'; }).join('') + '</div></div>' +
      '<div class="panel"><div class="kart-baslik">Öncelik dağılımı</div><div class="seviye-dagilim">' + dagilim + '</div><div class="lejant">' + lejant + '</div>' +
      '<div class="kart-baslik" style="margin-top:22px">İçerik türleri</div><div class="nabiz">' + turHtml + '</div></div></div>';

    // öne çıkanlar (kaynak çeşitliliği gözetilerek)
    var secilen = [], sayac = {};
    g.ogeler.filter(okunabilir).forEach(function (o) {
      if (secilen.length >= 9) return;
      if ((sayac[o.k] || 0) >= 2) return;
      sayac[o.k] = (sayac[o.k] || 0) + 1; secilen.push(o);
    });
    var buyukIndeks = secilen.findIndex(function (o) { return o.r; });
    if (buyukIndeks > 0) { var b0 = secilen.splice(buyukIndeks, 1)[0]; secilen.unshift(b0); }
    h += '<div class="bolum"><h3>Öncelikli okumalar</h3><span class="aciklama">Puan, kaynak gücü, Türkiye ilgisi ve gündem yoğunluğuna göre</span><span class="sag"><a href="#/akis">Tümü →</a></span></div>';
    h += '<div class="one-cikan">' + secilen.map(function (o, i) { return kart(o, i === 0 && !!o.r); }).join('') + '</div>';

    // gündem kümeleri
    if (g.kumeler.length) {
      h += '<div class="bolum"><h3>Gündem kümeleri</h3><span class="aciklama">Aynı konuyu işleyen farklı kurumlar</span><span class="sag"><a href="#/gundem">Tümü (' + g.kumeler.length + ') →</a></span></div>';
      h += '<div class="kumeler">' + g.kumeler.slice(0, 4).map(kumeKart).join('') + '</div>';
    }

    // Türkiye radarı + tema nabzı
    var tr = g.ogeler.filter(function (o) { return o.tr && okunabilir(o); }).slice(0, 7);
    var temalar = D.endeks.sozluk.temalar.filter(function (t) { return t.id !== 'genel'; }).map(function (t) { return [t, (oz.temalar || {})[t.id] || 0]; }).sort(function (a, b) { return b[1] - a[1]; });
    var temaMax = Math.max.apply(null, temalar.map(function (x) { return x[1]; }).concat([1]));
    h += '<div class="ikili" style="margin-top:34px"><div class="panel turk-panel"><div class="kart-baslik" style="color:var(--turk)">Türkiye radarı <span style="margin-left:auto"><a href="#/turkiye" style="color:var(--soluk)">Tümü (' + sayi(oz.turkiye) + ') →</a></span></div>' +
      (tr.length ? '<ul class="mini-liste">' + tr.map(function (o) { return miniSatir(o); }).join('') + '</ul>' : '<p style="color:var(--soluk)">Bugün Türkiye\'ye atıf yapan içerik bulunamadı.</p>') + '</div>' +
      '<div class="panel"><div class="kart-baslik">Tema nabzı <span style="margin-left:auto;font-weight:500;letter-spacing:0;text-transform:none">bugün · 14 gün</span></div><div class="nabiz">' +
      temalar.slice(0, 12).map(function (x) {
        var t = x[0];
        return '<div class="nabiz-satir" data-filtre="tema" data-deger="' + t.id + '"><span class="ad"><i style="background:' + t.renk + '"></i>' + esc(t.ad) + '</span><div class="cubuk"><i style="width:' + (x[1] / temaMax * 100) + '%;background:' + t.renk + '"></i></div><span class="n">' + sayi(x[1]) + '</span>' + spark(trendDizisi('temalar', t.id), t.renk) + '</div>';
      }).join('') + '</div></div></div>';

    // bölge panoraması
    h += '<div class="bolum"><h3>Bölge panoraması</h3><span class="aciklama">Bugünkü içerik sayısı · ok: gündemdeki payın son 7 güne göre değişimi</span><span class="sag"><a href="#/bolgeler">Ayrıntı →</a></span></div>';
    h += '<div class="karolar">' + bolgeKarolari(oz) + '</div>';

    // derin okuma rafları
    var gosterilen = {}; secilen.forEach(function (o) { gosterilen[o.id] = 1; });
    var raf = function (filtre, n) { return g.ogeler.filter(function (o) { return !gosterilen[o.id] && filtre(o); }).slice(0, n); };
    var raporlar = raf(function (o) { return o.tu === 'rapor' || (o.w || 0) >= 1800; }, 6);
    var analizler = raf(function (o) { return o.tu === 'analiz' && o.at !== 'gn-ad'; }, 6);
    var brifingler = raf(function (o) { return o.tu === 'brifing'; }, 6);
    var rafHtml = function (ad, liste, tur) {
      return '<div class="panel"><div class="kart-baslik">' + ad + '<span style="margin-left:auto"><a data-filtre="tur" data-deger="' + tur + '" style="color:var(--soluk);cursor:pointer">Tümü →</a></span></div>' +
        (liste.length ? '<ul class="mini-liste">' + liste.map(function (o) { return miniSatir(o, o.w ? okumaSuresi(o.w) : ''); }).join('') + '</ul>' : '<p style="color:var(--soluk);margin:0">Bu türde içerik yok.</p>') + '</div>';
    };
    h += '<div class="bolum"><h3>Derin okuma rafı</h3><span class="aciklama">Öğrenmek için: raporlar, analizler ve durum değerlendirmeleri</span></div>';
    h += '<div class="uclu">' + rafHtml('Rapor & araştırma', raporlar, 'rapor') + rafHtml('Analiz & yorum', analizler, 'analiz') + rafHtml('Brifing & değerlendirme', brifingler, 'brifing') + '</div>';
    h += '<div class="not-kutu">Bu panel her sabah otomatik üretilir; sınıflandırma ve puanlama kural tabanlıdır (yapay zekâ servisi kullanılmaz). Çeviriler macOS\'un cihaz içi çeviri motoruyla yapılır. Puan gerekçesini görmek için herhangi bir içeriğe tıklayın.</div>';
    return h;
  }

  function bolgeKarolari(oz) {
    return D.endeks.sozluk.bolgeler.map(function (b) {
      var n = (oz.bolgeler || {})[b.id] || 0;
      var oran = degisim('bolgeler', b.id, n);
      var fark = oran == null ? '<span class="fark ayni">&nbsp;</span>' :
        (Math.abs(oran) < 15 ? '<span class="fark ayni">≈ olağan</span>' : (oran > 0 ? '<span class="fark art">▲ %' + oran + '</span>' : '<span class="fark az">▼ %' + (-oran) + '</span>'));
      var renk = b.id === 'turkiye' ? 'var(--turk)' : 'var(--vurgu-2)';
      return '<div class="karo' + (b.id === 'turkiye' ? ' turk-karo' : '') + '" data-filtre="bolge" data-deger="' + b.id + '"><div class="ad">' + esc(b.ad) + '</div><div class="n">' + sayi(n) + '</div>' + fark + spark(trendDizisi('bolgeler', b.id), renk, 70, 26, true) + '</div>';
    }).join('');
  }

  function kumeKart(km, tam) {
    var g = gun(); var harita = g._harita;
    var uyeler = km.uyeler.map(function (id) { return harita[id]; }).filter(Boolean);
    var gorunur = tam ? uyeler : uyeler.slice(0, 4);
    return '<div class="kume"><div class="kume-ust"><span class="etiket">' + esc(km.etiket || 'Ortak konu') + '</span><span class="kac">' + km.kaynak_sayisi + ' kurum · ' + uyeler.length + ' içerik</span></div><ol>' +
      gorunur.map(function (o) { return '<li data-oge="' + esc(o.id) + '"><div>' + esc(baslik(o)) + '<span>' + esc(kaynak(o.k).ad) + ' · ' + esc(once(o.t)) + '</span></div></li>'; }).join('') + '</ol>' +
      (!tam && uyeler.length > 4 ? '<div class="devami" data-git="gundem">+' + (uyeler.length - 4) + ' içerik daha</div>' : '') + '</div>';
  }

  function gundemCiz(g) {
    if (!g.kumeler.length) return '<div class="bos"><h3>Bugün belirgin bir ortak gündem yok</h3>Birden çok kurumun aynı konuyu işlediği içerik bulunamadı.</div>';
    return '<div class="not-kutu" style="margin:0 0 16px">Başlıkları birbirine benzeyen ve en az iki farklı kurumdan gelen içerikler aynı kümede toplanır. Çok kurumun aynı anda yazdığı konu, gündemin nabzıdır.</div><div class="kumeler">' + g.kumeler.map(function (k) { return kumeKart(k, true); }).join('') + '</div>';
  }

  /* --- akış (filtreli liste) */
  function filtreli(g) {
    var f = S.filtre, q = S.arama.trim().toLocaleLowerCase('tr');
    var liste = g.ogeler.filter(function (o) {
      if (f.seviye.length && f.seviye.indexOf(o.s) < 0) return false;
      if (f.tema && (o.te || []).indexOf(f.tema) < 0) return false;
      if (f.bolge && (o.bl || []).indexOf(f.bolge) < 0) return false;
      if (f.tur && o.tu !== f.tur) return false;
      if (f.kademe && kaynak(o.k).kd !== f.kademe) return false;
      if (f.kaynak && o.k !== f.kaynak) return false;
      if (f.turkiye && !o.tr) return false;
      if (f.okunmamis && Depo.okundu.has(o.id)) return false;
      if (f.medyaGizle && (o.tu === 'medyada' || o.tu === 'ilan' || o.tu === 'etkinlik')) return false;
      if (q) {
        var k = kaynak(o.k);
        var metin = (baslik(o) + ' ' + (o.bo || '') + ' ' + (o.o || '') + ' ' + (o.oo || '') + ' ' + k.ad + ' ' + (k.ul || '')).toLocaleLowerCase('tr');
        if (metin.indexOf(q) < 0) return false;
      }
      return true;
    });
    if (S.siralama === 'yeni') liste = liste.slice().sort(function (a, b) { return (b.t || '').localeCompare(a.t || ''); });
    return liste;
  }

  function secenekler(liste, secili, bos) {
    return '<option value="">' + bos + '</option>' + liste.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === secili ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join('');
  }

  function akisCiz(g) {
    var f = S.filtre, liste = filtreli(g);
    S._liste = liste;
    var sz = D.endeks.sozluk;
    var seviyeBtn = ['kritik', 'yuksek', 'orta', 'dusuk'].map(function (s) { return '<button data-seviye="' + s + '" class="' + (f.seviye.indexOf(s) >= 0 ? 'aktif' : '') + '"><i style="background:' + SEVIYE_RENK[s] + '"></i>' + SEVIYE_AD[s] + '</button>'; }).join('');
    var aktifFiltre = f.seviye.length || f.tema || f.bolge || f.tur || f.kademe || f.kaynak || f.turkiye || f.okunmamis || f.medyaGizle || S.arama;
    var h = '<div class="filtreler"><div class="secim">' + seviyeBtn + '</div><span class="ayrac"></span>' +
      '<select data-sec="tema" aria-label="Tema">' + secenekler(sz.temalar, f.tema, 'Tüm temalar') + '</select>' +
      '<select data-sec="bolge" aria-label="Bölge">' + secenekler(sz.bolgeler, f.bolge, 'Tüm bölgeler') + '</select>' +
      '<select data-sec="tur" aria-label="Tür">' + secenekler(sz.turler, f.tur, 'Tüm türler') + '</select>' +
      '<select data-sec="kademe" aria-label="Kaynak kademesi">' + secenekler([{ id: 'A', ad: 'Çekirdek kaynaklar (A)' }, { id: 'B', ad: 'Standart kaynaklar (B)' }, { id: 'C', ad: 'Kurumsal / akademik (C)' }], f.kademe, 'Tüm kaynaklar') + '</select>' +
      '<span class="ayrac"></span>' +
      '<label class="anahtar"><input type="checkbox" data-anahtar="turkiye"' + (f.turkiye ? ' checked' : '') + '>Türkiye</label>' +
      '<label class="anahtar"><input type="checkbox" data-anahtar="okunmamis"' + (f.okunmamis ? ' checked' : '') + '>Okunmamış</label>' +
      '<label class="anahtar"><input type="checkbox" data-anahtar="medyaGizle"' + (f.medyaGizle ? ' checked' : '') + '>Etkinlik/ilan/medyayı gizle</label>' +
      '<span class="ayrac"></span><div class="secim"><button data-sirala="puan" class="' + (S.siralama === 'puan' ? 'aktif' : '') + '">Öncelik</button><button data-sirala="yeni" class="' + (S.siralama === 'yeni' ? 'aktif' : '') + '">En yeni</button></div>' +
      (f.kaynak ? '<span class="cip aktif" data-kaynak-temizle="1">' + esc(kaynak(f.kaynak).ad) + ' ✕</span>' : '') +
      '<span class="sonuc-sayisi">' + sayi(liste.length) + ' içerik' + (aktifFiltre ? ' · <button class="temizle" data-temizle="1">Filtreleri temizle</button>' : '') + '</span></div>';
    if (!liste.length) return h + '<div class="bos"><h3>Sonuç yok</h3>Bu filtrelere uyan içerik bulunamadı.</div>';
    var gosterilen = liste.slice(0, S.sayfa * SAYFA);
    h += '<div class="liste">' + gosterilen.map(satir).join('') + '</div>';
    if (liste.length > gosterilen.length) h += '<div class="devam"><button class="dugme" data-dahafazla="1">Daha fazla göster (' + sayi(liste.length - gosterilen.length) + ' kaldı)</button></div>';
    return h;
  }

  function turkiyeCiz(g) {
    var liste = g.ogeler.filter(function (o) { return o.tr; });
    if (!liste.length) return '<div class="bos"><h3>Bugün Türkiye\'ye atıf yapan içerik yok</h3></div>';
    var temalar = {};
    liste.forEach(function (o) { (o.te || []).forEach(function (t) { temalar[t] = (temalar[t] || 0) + 1; }); });
    var sirali = Object.keys(temalar).sort(function (a, b) { return temalar[b] - temalar[a]; });
    var turkKaynak = liste.filter(function (o) { return kaynak(o.k).bo === 'Türkiye'; }).length;
    var h = '<div class="ozet-seritler">' +
      seritKart('Türkiye atfı', liste.length, 'var(--turk)') + seritKart('Kritik / yüksek', liste.filter(function (o) { return o.s === 'kritik' || o.s === 'yuksek'; }).length, 'var(--kritik)') +
      seritKart('Türk kurumlarından', turkKaynak, 'var(--murekkep)') + seritKart('Yabancı kurumlardan', liste.length - turkKaynak, 'var(--vurgu-2)') +
      seritKart('Farklı kurum', new Set(liste.map(function (o) { return o.k; })).size, 'var(--murekkep)') + '</div>';
    h += '<div class="cipler" style="margin-bottom:16px">' + sirali.map(function (t) { return '<span class="cip" data-filtre="tema" data-deger="' + t + '" data-ek-turkiye="1"><i style="background:' + temaRenk(t) + '"></i>' + esc(temaAd(t)) + ' · ' + temalar[t] + '</span>'; }).join('') + '</div>';
    var yabanci = liste.filter(function (o) { return kaynak(o.k).bo !== 'Türkiye'; });
    if (yabanci.length) {
      h += '<div class="bolum" style="margin-top:6px"><h3>Dünya Türkiye\'yi nasıl okuyor?</h3><span class="aciklama">Yabancı kurumların Türkiye\'ye değinen içerikleri</span></div>';
      h += '<div class="liste">' + yabanci.slice(0, 40).map(satir).join('') + '</div>';
    }
    var yerli = liste.filter(function (o) { return kaynak(o.k).bo === 'Türkiye'; });
    if (yerli.length) {
      h += '<div class="bolum"><h3>Türk düşünce kuruluşları</h3><span class="aciklama">SETA, ORSAM, EDAM, TEPAV ve diğerleri</span></div>';
      h += '<div class="liste">' + yerli.slice(0, 40).map(satir).join('') + '</div>';
    }
    return h;
  }

  function seritKart(ad, n, renk) { return '<div class="karo" style="cursor:default"><div class="ad">' + esc(ad) + '</div><div class="n" style="color:' + renk + '">' + sayi(n) + '</div></div>'; }

  function temalarCiz(g) {
    var oz = g.ozet;
    return '<div class="tema-izgara">' + D.endeks.sozluk.temalar.map(function (t) {
      var n = (oz.temalar || {})[t.id] || 0;
      var liste = g.ogeler.filter(function (o) { return (o.te || [])[0] === t.id && okunabilir(o); }).slice(0, 3);
      if (!liste.length) liste = g.ogeler.filter(function (o) { return (o.te || []).indexOf(t.id) >= 0 && okunabilir(o); }).slice(0, 3);
      var fark = degisim('temalar', t.id, n);
      return '<div class="tema-kart"><div class="bas" data-filtre="tema" data-deger="' + t.id + '"><span class="simge" style="background:' + t.renk + '">' + esc(t.simge) + '</span><div><b>' + esc(t.ad) + '</b><small>' + (fark == null ? 'bugün' : (Math.abs(fark) < 15 ? '≈ olağan' : (fark >= 0 ? '▲ %' + fark : '▼ %' + (-fark))) + ' · 7 güne göre pay') + '</small></div><span class="n">' + sayi(n) + '</span></div>' +
        spark(trendDizisi('temalar', t.id), t.renk, 300, 34, true) +
        '<ul>' + liste.map(function (o) { return '<li data-oge="' + esc(o.id) + '">' + esc(baslik(o)) + ' <span>— ' + esc(kaynak(o.k).ad) + '</span></li>'; }).join('') + '</ul>' +
        '<span class="tumu" data-filtre="tema" data-deger="' + t.id + '">Tümünü gör →</span></div>';
    }).join('') + '</div>';
  }

  function bolgelerCiz(g) {
    var oz = g.ozet;
    var h = '<div class="karolar" style="margin-bottom:22px">' + bolgeKarolari(oz) + '</div>';
    h += '<div class="tema-izgara">' + D.endeks.sozluk.bolgeler.map(function (b) {
      var n = (oz.bolgeler || {})[b.id] || 0;
      var liste = g.ogeler.filter(function (o) { return (o.bl || []).indexOf(b.id) >= 0 && okunabilir(o); }).slice(0, 4);
      var temalar = {};
      g.ogeler.forEach(function (o) { if ((o.bl || []).indexOf(b.id) >= 0) (o.te || []).forEach(function (t) { if (t !== 'genel') temalar[t] = (temalar[t] || 0) + 1; }); });
      var ust = Object.keys(temalar).sort(function (a, c) { return temalar[c] - temalar[a]; }).slice(0, 3);
      return '<div class="tema-kart"><div class="bas" data-filtre="bolge" data-deger="' + b.id + '"><span class="simge" style="background:' + (b.id === 'turkiye' ? 'var(--turk)' : 'var(--vurgu-2)') + '">◉</span><div><b>' + esc(b.ad) + '</b><small>' + (ust.length ? ust.map(temaAd).map(esc).join(' · ') : 'bugün') + '</small></div><span class="n">' + sayi(n) + '</span></div>' +
        spark(trendDizisi('bolgeler', b.id), b.id === 'turkiye' ? '#c8102e' : '#3b6aa0', 300, 34, true) +
        '<ul>' + liste.map(function (o) { return '<li data-oge="' + esc(o.id) + '">' + esc(baslik(o)) + ' <span>— ' + esc(kaynak(o.k).ad) + '</span></li>'; }).join('') + '</ul>' +
        '<span class="tumu" data-filtre="bolge" data-deger="' + b.id + '">Tümünü gör →</span></div>';
    }).join('') + '</div>';
    return h;
  }

  /* --- kaynaklar */
  var DURUM_AD = { aktif: 'Aktif', sessiz: 'Sessiz', 'akis-yok': 'Akış yok', erisilemiyor: 'Erişilemiyor' };
  function kaynaklarCiz() {
    var ks = D.endeks.kaynaklar, kf = S.kaynakFiltre;
    var say = function (fn) { return ks.filter(fn).length; };
    var h = '<div class="ozet-seritler">' +
      seritKart('İzlenen kurum', ks.length, 'var(--murekkep)') +
      seritKart('Doğrudan RSS', say(function (k) { return k.y.indexOf('RSS') >= 0; }), '#2f9e5b') +
      seritKart('Google Haberler ile', say(function (k) { return k.y.indexOf('Google Haberler') >= 0 && k.y.indexOf('RSS') < 0; }), 'var(--vurgu-2)') +
      seritKart('Medya taraması', say(function (k) { return k.y.length === 1 && k.y[0] === 'Medya taraması'; }), 'var(--yuksek)') +
      seritKart('Akışı bulunamayan', say(function (k) { return !k.y.length; }), 'var(--soluk)') + '</div>';
    var bolgeler = Array.from(new Set(ks.map(function (k) { return k.bo; }))).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    h += '<div class="filtreler" style="position:static"><label class="arama" style="box-shadow:none;width:280px;height:32px"><input data-kf="metin" placeholder="Kurum, ülke ya da kategori…" value="' + esc(kf.metin) + '"></label>' +
      '<select data-kf="bolge"><option value="">Tüm bölgeler</option>' + bolgeler.map(function (b) { return '<option' + (kf.bolge === b ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select>' +
      '<select data-kf="yontem"><option value="">Tüm yöntemler</option>' + ['RSS', 'Google Haberler', 'Medya taraması', 'yok'].map(function (y) { return '<option value="' + y + '"' + (kf.yontem === y ? ' selected' : '') + '>' + (y === 'yok' ? 'Akış yok' : y) + '</option>'; }).join('') + '</select>' +
      '<select data-kf="kademe"><option value="">Tüm kademeler</option>' + ['A', 'B', 'C'].map(function (y) { return '<option' + (kf.kademe === y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<span class="sonuc-sayisi" id="kaynak-sayi"></span></div>';
    h += '<div class="tablo-kap"><table class="tablo"><thead><tr>' +
      [['ad', 'Kurum'], ['ul', 'Ülke / bölge'], ['ka', 'Uzmanlık'], ['kd', 'Kademe'], ['y', 'Yöntem'], ['sa', 'Durum'], ['n30', '30 günde'], ['son', 'Son yayın']].map(function (c) {
        var aktif = S.kaynakSira[0] === c[0];
        return '<th data-kaynak-sirala="' + c[0] + '" class="' + (aktif ? 'sirali' + (S.kaynakSira[1] > 0 ? ' ters' : '') : '') + '">' + c[1] + '</th>';
      }).join('') + '</tr></thead><tbody id="kaynak-govde"></tbody></table></div>';
    var dz = D.endeks.dizinler || [];
    if (dz.length) {
      h += '<div class="bolum"><h3>Yeni kurum keşfi için dizinler</h3><span class="aciklama">Excel rehberindeki dizin ve ağlar</span></div><div class="uclu">' +
        dz.map(function (d) { return '<a class="panel" href="' + esc(url(d.web)) + '" target="_blank" rel="noopener" style="display:block"><b style="font-family:var(--serif);font-size:16px">' + esc(d.ad) + '</b><div style="color:var(--soluk);font-size:13px">' + esc(d.kapsam) + '</div></a>'; }).join('') + '</div>';
    }
    setTimeout(kaynakTablosu, 0);
    return h;
  }
  function kaynakTablosu() {
    var govde = $('#kaynak-govde'); if (!govde) return;
    var kf = S.kaynakFiltre, q = kf.metin.trim().toLocaleLowerCase('tr');
    var liste = D.endeks.kaynaklar.filter(function (k) {
      if (kf.bolge && k.bo !== kf.bolge) return false;
      if (kf.kademe && k.kd !== kf.kademe) return false;
      if (kf.yontem === 'yok' && k.y.length) return false;
      if (kf.yontem && kf.yontem !== 'yok' && k.y.indexOf(kf.yontem) < 0) return false;
      if (q && (k.ad + ' ' + k.ul + ' ' + k.bo + ' ' + k.ka).toLocaleLowerCase('tr').indexOf(q) < 0) return false;
      return true;
    });
    var a = S.kaynakSira[0], yon = S.kaynakSira[1];
    liste.sort(function (x, y) {
      var u = x[a], v = y[a];
      if (Array.isArray(u)) { u = u.join(','); v = v.join(','); }
      if (typeof u === 'number' || typeof v === 'number') return ((u || 0) - (v || 0)) * yon;
      return String(u || '').localeCompare(String(v || ''), 'tr') * yon;
    });
    $('#kaynak-sayi').textContent = sayi(liste.length) + ' kurum';
    var durumAd = { iyi: 'Çalışıyor', hata: 'Hata', yok: 'Akış yok', bekliyor: 'Bekliyor' };
    govde.innerHTML = liste.map(function (k) {
      return '<tr><td class="ad"><a href="' + esc(url(k.w)) + '" target="_blank" rel="noopener">' + esc(k.ad) + '</a>' + (k.is ? ' <span class="cip" style="height:19px;font-size:10.5px;cursor:default">İstihbarat/OSINT</span>' : '') + '</td>' +
        '<td>' + esc(k.ul) + '<small style="display:block;color:var(--soluk)">' + esc(k.bo) + '</small></td><td style="color:var(--soluk)">' + esc(k.ka) + '</td>' +
        '<td><span class="kademe ' + k.kd + '">' + k.kd + '</span></td><td class="yontem">' + esc(k.y.join(' + ') || '—') + '</td>' +
        '<td><span class="durum ' + k.sa + '">' + (durumAd[k.sa] || k.sa) + '</span></td>' +
        '<td class="sayi">' + (k.n30 ? '<a data-kaynak-ac="' + esc(k.id) + '" style="cursor:pointer;font-weight:600;color:var(--vurgu-2)">' + k.n30 + '</a>' : '0') + '</td>' +
        '<td style="color:var(--soluk);white-space:nowrap">' + esc(k.son ? kisaTarih(k.son) : '—') + '</td></tr>';
    }).join('');
  }

  /* --- okuma listesi */
  function okumaCiz() {
    var kayit = Object.keys(Depo.kayitli).map(function (id) { return Depo.kayitli[id]; }).sort(function (a, b) { return (b.eklenme || '').localeCompare(a.eklenme || ''); });
    if (!kayit.length) return '<div class="bos"><h3>Okuma listen boş</h3>Herhangi bir içerikteki <b>kaydet</b> simgesine (ya da seçiliyken <kbd>s</kbd> tuşuna) basarak buraya ekleyebilirsin. Notların da burada saklanır.</div>';
    var h = '<div style="display:flex;gap:10px;margin-bottom:16px;align-items:center"><span style="color:var(--soluk)">' + kayit.length + ' kayıtlı içerik · notlar bu tarayıcıda saklanır</span><button class="dugme" data-disa-aktar="1" style="margin-left:auto">' + SIMGE.indir + 'Notları Markdown olarak indir</button></div>';
    h += '<div class="liste">' + kayit.map(function (x, i) {
      var o = x.o; var not = Depo.notlar[o.id];
      return satir(o, i).replace('</h4>', '</h4>' + (not ? '<div class="orijinal" style="font-style:normal;color:var(--murekkep-2)">📝 ' + esc(not) + '</div>' : '') + '<div class="orijinal" style="font-style:normal">Bülten: ' + esc(kisaTarih(x.gun)) + '</div>');
    }).join('') + '</div>';
    return h;
  }

  /* --- arşiv */
  function arsivCiz() {
    var gunler = D.endeks.gunler;
    var max = Math.max.apply(null, gunler.map(function (g) { return g.adet; }).concat([1]));
    return '<div class="takvim">' + gunler.map(function (g) {
      var d = tarihNesne(g.tarih);
      return '<div class="gun' + (g.tarih === S.gun ? ' secili' : '') + '" data-gun-sec="' + g.tarih + '"><span class="t">' + esc(kisaTarih(g.tarih)) + ' · ' + GUN_AD[d.getDay()] + '</span><span class="n">' + sayi(g.adet) + '</span><small><span style="color:var(--kritik)">' + g.kritik + ' kritik</span> · ' + g.yuksek + ' yüksek · ' + g.turkiye + ' TR</small><i class="isi" style="background:var(--vurgu-2);opacity:' + (0.15 + 0.85 * g.adet / max).toFixed(2) + '"></i></div>';
    }).join('') + '</div><div class="not-kutu">Arşiv son ' + gunler.length + ' günü kapsar (ayarlar.json → arsiv_gun). Bir güne tıklayınca o sabahın brifingi açılır.</div>';
  }

  /* ------------------------------------------------------------ ayrıntı çekmecesi */
  function ogeBul(id) {
    var g = gun(); if (g && g._harita[id]) return g._harita[id];
    for (var t in D.gunler) { if (D.gunler[t]._harita[id]) return D.gunler[t]._harita[id]; }
    return Depo.kayitli[id] ? Depo.kayitli[id].o : null;
  }
  function puanHalkasi(o) {
    var r = 26, c = 2 * Math.PI * r, oran = Math.min(1, o.p / 100);
    return '<svg class="puan-halka" viewBox="0 0 64 64"><circle cx="32" cy="32" r="' + r + '" fill="none" stroke="var(--cizgi)" stroke-width="6"/><circle cx="32" cy="32" r="' + r + '" fill="none" stroke="' + SEVIYE_RENK[o.s] + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (c * oran).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-size="19" font-weight="600" fill="var(--murekkep)">' + o.p + '</text></svg>';
  }
  function cekmeceAc(id) {
    var o = ogeBul(id); if (!o) return;
    S.acikOge = id;
    Depo.okundu.add(id); Depo.yaz();
    var k = kaynak(o.k);
    var g = gun();
    var ilgili = [];
    if (o.ku && g) {
      var km = g.kumeler.find(function (x) { return x.id === o.ku; });
      if (km) ilgili = km.uyeler.filter(function (x) { return x !== o.id; }).map(function (x) { return g._harita[x]; }).filter(Boolean).slice(0, 8);
    }
    var ayniKaynak = g ? g.ogeler.filter(function (x) { return x.k === o.k && x.id !== o.id; }).slice(0, 5) : [];
    var cevirLink = (o.at === 'rss' && o.d && o.d !== 'tr') ? '<a class="dugme" target="_blank" rel="noopener" href="https://translate.google.com/translate?sl=auto&tl=tr&u=' + encodeURIComponent(url(o.l)) + '">' + SIMGE.cevir + 'Türkçe çeviriyle aç</a>' : '';
    var ozetTr = o.o || '';
    var orijinalOzet = o.oo || '';
    var h = '<div class="cek-ust">' + rozet(o) + '<span style="color:var(--soluk);font-size:13px">' + esc(turAd(o.tu)) + '</span><span class="bosluk"></span>' + kaydetDugme(o, 'ikon-dugme') +
      '<button class="ikon-dugme" data-kapat="1" aria-label="Kapat (Esc)">' + SIMGE.kapat + '</button></div>' +
      '<div class="cek-govde">' + (o.r ? '<div class="gorsel" style="background-image:url(&quot;' + esc(url(o.r)) + '&quot;)"></div>' : '') +
      '<div class="kurum-satir"><b>' + esc(k.ad) + '</b><span>' + esc([k.ul, k.ka].filter(Boolean).join(' · ')) + '</span>' + (k.kd ? '<span class="kademe ' + k.kd + '" title="Kaynak kademesi">' + k.kd + '</span>' : '') + '</div>' +
      '<h2>' + esc(baslik(o)) + '</h2>' + (o.bo ? '<div class="orijinal">' + esc(o.bo) + '</div>' : '') +
      '<div class="kurum-satir"><span>' + esc(uzunTarih(o.t)) + ' · ' + esc(saat(o.t)) + '</span>' + (o.w ? '<span>· ' + esc(okumaSuresi(o.w)) + '</span>' : '') + (o.d ? '<span>· Dil: ' + esc(o.d.toUpperCase()) + '</span>' : '') + (o.y ? '<span>· ' + esc(o.y) + '</span>' : '') + '</div>' +
      cipler(o) +
      '<div class="puan-dokum">' + puanHalkasi(o) + '<div><div class="baslik">Neden bu öncelikte?</div><ul>' + ((o.g && o.g.length) ? o.g : ['Standart kaynak']).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' +
      (ozetTr ? '<div class="ozet">' + esc(ozetTr) + '</div>' : (orijinalOzet ? '' : '<p style="color:var(--soluk)">' + (o.at === 'rss' ? 'Bu kaynak akışında özet paylaşmıyor' : 'Bu içerik kurumun sitesinden Google Haberler aracılığıyla bulundu; yalnızca başlık bilgisi var') + '. Ayrıntı için kaynağı açın.</p>')) +
      (orijinalOzet ? (ozetTr ? '<details><summary>Özgün metin (' + esc((o.d || '').toUpperCase() || 'özgün dil') + ')</summary><p>' + esc(orijinalOzet) + '</p></details>' : '<div class="ozet">' + esc(orijinalOzet) + '</div>') : '') +
      '<div class="cek-eylemler"><a class="dugme ana-dugme" target="_blank" rel="noopener" href="' + esc(url(o.l)) + '">' + SIMGE.dis + 'Kaynağı aç</a>' + cevirLink +
      '<button class="dugme" data-okunmadi="' + esc(o.id) + '">' + SIMGE.goz + 'Okunmadı say</button></div>' +
      '<div class="cek-bolum">Notlarım</div><textarea class="not-alani" data-not="' + esc(o.id) + '" placeholder="Bu içerikten çıkardığın notlar, sorular, bağlantılar… (otomatik kaydedilir)">' + esc(Depo.notlar[o.id] || '') + '</textarea>' +
      (ilgili.length ? '<div class="cek-bolum">Aynı gündem kümesindeki diğer kurumlar</div><ul class="mini-liste ilgili">' + ilgili.map(function (x) { return miniSatir(x, kaynak(x.k).ul); }).join('') + '</ul>' : '') +
      (ayniKaynak.length ? '<div class="cek-bolum">' + esc(k.ad) + ' — bugünkü diğer içerikler</div><ul class="mini-liste ilgili">' + ayniKaynak.map(function (x) { return miniSatir(x); }).join('') + '</ul>' : '') +
      '</div>';
    var c = $('#cekmece'); c.innerHTML = h; c.classList.add('acik'); c.setAttribute('aria-hidden', 'false');
    $('#perde').classList.add('acik');
    c.querySelector('.cek-govde').scrollTop = 0;
    document.querySelectorAll('[data-oge="' + CSS.escape(id) + '"]').forEach(function (el) { if (!el.closest('#cekmece')) el.classList.add('okundu'); });
  }
  function kenarAc() { $('#kenar').classList.add('acik'); $('#perde').classList.add('acik'); }
  function kenarKapat() { $('#kenar').classList.remove('acik'); if (!S.acikOge) $('#perde').classList.remove('acik'); }
  function cekmeceKapat() {
    var c = $('#cekmece'); c.classList.remove('acik'); c.setAttribute('aria-hidden', 'true'); $('#perde').classList.remove('acik'); S.acikOge = null;
  }

  function kaydetDegistir(id) {
    if (Depo.kayitli[id]) { delete Depo.kayitli[id]; bildir('Okuma listesinden çıkarıldı'); }
    else { var o = ogeBul(id); if (!o) return; Depo.kayitli[id] = { o: o, gun: S.gun, eklenme: new Date().toISOString() }; bildir('Okuma listesine eklendi'); }
    Depo.yaz();
    document.querySelectorAll('[data-kaydet="' + CSS.escape(id) + '"]').forEach(function (b) {
      var dolu = !!Depo.kayitli[id]; b.classList.toggle('dolu', dolu); b.innerHTML = dolu ? SIMGE.yerDolu : SIMGE.yer;
    });
    menuCiz();
    if (S.gorunum === 'okuma') ciz();
  }

  function disaAktar() {
    var satirlar = ['# Okuma Listem — İstihbarat Masası', '', '_Dışa aktarma: ' + uzunTarih(new Date().toISOString()) + '_', ''];
    Object.keys(Depo.kayitli).forEach(function (id) {
      var x = Depo.kayitli[id], o = x.o, k = kaynak(o.k);
      satirlar.push('## ' + baslik(o));
      if (o.bo) satirlar.push('_' + o.bo + '_');
      satirlar.push('', '- Kurum: ' + k.ad + (k.ul ? ' (' + k.ul + ')' : ''), '- Tarih: ' + uzunTarih(o.t), '- Öncelik: ' + SEVIYE_AD[o.s] + ' (' + o.p + ')', '- Bağlantı: ' + o.l);
      if (o.o) satirlar.push('', '> ' + o.o);
      if (Depo.notlar[id]) satirlar.push('', '**Notlarım:** ' + Depo.notlar[id]);
      satirlar.push('');
    });
    var blob = new Blob([satirlar.join('\n')], { type: 'text/markdown;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'okuma-listem.md'; a.click();
  }

  /* ------------------------------------------------------------ yönlendirme ve olaylar */
  function git(gorunum) { if (location.hash !== '#/' + gorunum) location.hash = '#/' + gorunum; else { S.gorunum = gorunum; ciz(); } }
  function hashOku() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var parca = h.split('?')[0] || 'brifing';
    S.gorunum = BASLIK[parca] ? parca : 'brifing';
    S.secili = -1;
    ciz();
    window.scrollTo(0, 0);
    kenarKapat();
  }
  function filtreUygula(tur, deger, el) {
    var f = S.filtre;
    f.seviye = []; f.tema = ''; f.bolge = ''; f.tur = ''; f.kademe = ''; f.kaynak = ''; f.turkiye = false;
    if (tur === 'turkiye') f.turkiye = true; else f[tur] = deger;
    if (el && el.getAttribute('data-ek-turkiye')) f.turkiye = true;
    S.sayfa = 1; S.arama = ''; $('#arama').value = '';
    git('akis');
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var el;
    if ((el = t.closest('[data-kaydet]'))) { e.preventDefault(); e.stopPropagation(); kaydetDegistir(el.getAttribute('data-kaydet')); return; }
    if ((el = t.closest('[data-kapat]')) || t.id === 'perde') { cekmeceKapat(); kenarKapat(); return; }
    if ((el = t.closest('[data-daha]'))) { kenarAc(); return; }
    if ((el = t.closest('[data-dis]'))) { Depo.okundu.add(el.getAttribute('data-dis')); Depo.yaz(); return; }
    if ((el = t.closest('[data-filtre]'))) { e.preventDefault(); e.stopPropagation(); cekmeceKapat(); filtreUygula(el.getAttribute('data-filtre'), el.getAttribute('data-deger'), el); return; }
    if ((el = t.closest('[data-oge]'))) { if (t.closest('a[href]') && !t.closest('#cekmece .mini-liste')) return; cekmeceAc(el.getAttribute('data-oge')); return; }
    if ((el = t.closest('[data-seviye]'))) { var s = el.getAttribute('data-seviye'), i = S.filtre.seviye.indexOf(s); if (i >= 0) S.filtre.seviye.splice(i, 1); else S.filtre.seviye.push(s); S.sayfa = 1; ciz(); return; }
    if ((el = t.closest('[data-sirala]'))) { S.siralama = el.getAttribute('data-sirala'); S.sayfa = 1; ciz(); return; }
    if ((el = t.closest('[data-temizle]'))) { S.filtre = { seviye: [], tema: '', bolge: '', tur: '', kademe: '', turkiye: false, okunmamis: false, medyaGizle: false, kaynak: '' }; S.arama = ''; $('#arama').value = ''; S.sayfa = 1; ciz(); return; }
    if ((el = t.closest('[data-kaynak-temizle]'))) { S.filtre.kaynak = ''; ciz(); return; }
    if ((el = t.closest('[data-dahafazla]'))) { S.sayfa++; ciz(); return; }
    if ((el = t.closest('[data-git]'))) { git(el.getAttribute('data-git')); return; }
    if ((el = t.closest('[data-gun-sec]'))) { gunDegistir(el.getAttribute('data-gun-sec'), 'brifing'); return; }
    if ((el = t.closest('[data-kaynak-sirala]'))) { var a = el.getAttribute('data-kaynak-sirala'); S.kaynakSira = [a, S.kaynakSira[0] === a ? -S.kaynakSira[1] : (a === 'n30' || a === 'son' ? -1 : 1)]; ciz(); return; }
    if ((el = t.closest('[data-kaynak-ac]'))) { S.filtre = { seviye: [], tema: '', bolge: '', tur: '', kademe: '', turkiye: false, okunmamis: false, medyaGizle: false, kaynak: el.getAttribute('data-kaynak-ac') }; S.sayfa = 1; S.siralama = 'yeni'; git('akis'); return; }
    if ((el = t.closest('[data-okunmadi]'))) { Depo.okundu.delete(el.getAttribute('data-okunmadi')); Depo.yaz(); bildir('Okunmadı olarak işaretlendi'); return; }
    if ((el = t.closest('[data-disa-aktar]'))) { disaAktar(); return; }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('[data-sec]')) { S.filtre[t.getAttribute('data-sec')] = t.value; S.sayfa = 1; ciz(); }
    else if (t.matches('[data-anahtar]')) { S.filtre[t.getAttribute('data-anahtar')] = t.checked; S.sayfa = 1; ciz(); }
    else if (t.matches('[data-kf]')) { S.kaynakFiltre[t.getAttribute('data-kf')] = t.value; kaynakTablosu(); }
    else if (t.id === 'gun-sec') { gunDegistir(t.value); }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'arama') {
      S.arama = t.value; S.sayfa = 1;
      clearTimeout(S._aramaZ);
      S._aramaZ = setTimeout(function () { if (S.gorunum !== 'akis') git('akis'); else ciz(); var a = $('#arama'); a.focus(); }, 160);
    } else if (t.matches('[data-kf="metin"]')) { S.kaynakFiltre.metin = t.value; kaynakTablosu(); }
    else if (t.matches('[data-not]')) {
      var id = t.getAttribute('data-not');
      if (t.value.trim()) Depo.notlar[id] = t.value; else delete Depo.notlar[id];
      clearTimeout(S._notZ); S._notZ = setTimeout(function () { Depo.yaz(); }, 400);
    }
  });
  document.addEventListener('keydown', function (e) {
    var yaziyor = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === 'Escape') { if (S.acikOge) cekmeceKapat(); else if (yaziyor) document.activeElement.blur(); return; }
    if (yaziyor || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); $('#arama').focus(); return; }
    var satirlar = Array.from(document.querySelectorAll('#icerik .satir'));
    if (e.key === 'j' || e.key === 'k') {
      if (!satirlar.length) return;
      S.secili = Math.max(0, Math.min(satirlar.length - 1, S.secili + (e.key === 'j' ? 1 : -1)));
      satirlar.forEach(function (s, i) { s.classList.toggle('secili', i === S.secili); });
      satirlar[S.secili].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (S.acikOge) cekmeceAc(satirlar[S.secili].getAttribute('data-oge'));
      return;
    }
    var secili = S.acikOge || (satirlar[S.secili] && satirlar[S.secili].getAttribute('data-oge'));
    if ((e.key === 'o' || e.key === 'Enter') && secili) { cekmeceAc(secili); return; }
    if (e.key === 's' && secili) { kaydetDegistir(secili); return; }
  });
  window.addEventListener('hashchange', hashOku);
  $('#tema-dugme').addEventListener('click', function () {
    var yeni = document.documentElement.getAttribute('data-tema') === 'koyu' ? 'acik' : 'koyu';
    document.documentElement.setAttribute('data-tema', yeni);
    try { localStorage.setItem('im_tema', yeni); } catch (err) { /* depo kapalı */ }
  });
  $('#menu-ac').addEventListener('click', function () { if ($('#kenar').classList.contains('acik')) kenarKapat(); else kenarAc(); });
  window.addEventListener('resize', function () { clearTimeout(S._boyutZ); S._boyutZ = setTimeout(gunSeciciCiz, 200); });

  /* ------------------------------------------------------------ telefon uygulaması (PWA) */
  // Çevrimdışı okuma: yalnızca https üzerinden (GitHub Pages) yayınlandığında etkin
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* yok say */ });
  }
  // Uygulama arka plandan öne gelince yeni bülten yayınlandıysa sayfayı tazele
  S._sonKontrol = Date.now();
  IM.surum = function (v) {
    if (!v || !v.olusturma || !D.endeks || v.olusturma === D.endeks.olusturma) return;
    var yaziyor = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (yaziyor || S.acikOge) { bildir('Yeni bülten hazır — görmek için sayfayı yenileyin'); return; }
    try {
      if (sessionStorage.getItem('im_tazelendi') === v.olusturma) return;  // aynı sürüm için bir kez yenile
      sessionStorage.setItem('im_tazelendi', v.olusturma);
      sessionStorage.removeItem('im_gun');
    } catch (e) { return; }
    location.reload();
  };
  function surumBak() {
    if (document.visibilityState !== 'visible' || !D.endeks) return;
    if (Date.now() - S._sonKontrol < 60000) return;
    S._sonKontrol = Date.now();
    if (/^https?:/.test(location.protocol)) {
      fetch('veri/surum.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(IM.surum).catch(function () { /* çevrimdışı */ });
    } else {  // Mac'te dosyadan açılan sayfa fetch kullanamaz
      var s = document.createElement('script');
      s.src = 'veri/surum.js?t=' + Date.now();
      s.onload = s.onerror = function () { s.remove(); };
      document.head.appendChild(s);
    }
  }
  document.addEventListener('visibilitychange', surumBak);
  window.addEventListener('focus', surumBak);
  setInterval(surumBak, 120000);

  /* ------------------------------------------------------------ veri yükleme */
  function gunYukle(tarih, geri) {
    if (D.gunler[tarih]) return geri(D.gunler[tarih]);
    D.bekleyen[tarih] = geri;
    var s = document.createElement('script');
    s.src = 'veri/gun-' + tarih + '.js?v=' + encodeURIComponent((D.endeks && D.endeks.olusturma) || '');
    s.onerror = function () { $('#icerik').innerHTML = '<div class="bos"><h3>Bülten dosyası bulunamadı</h3>veri/gun-' + esc(tarih) + '.js yüklenemedi.</div>'; };
    document.head.appendChild(s);
  }
  function gunDegistir(tarih, gorunum) {
    S.gun = tarih; S.sayfa = 1; S.secili = -1;
    try { sessionStorage.setItem('im_gun', tarih); } catch (e) { /* yok say */ }
    gunYukle(tarih, function () { if (gorunum) git(gorunum); else ciz(); });
  }

  IM.endeks = function (veri) {
    D.endeks = veri;
    veri.kaynaklar.forEach(function (k) { D.kaynak[k.id] = k; });
    veri.sozluk.temalar.forEach(function (t) { D.tema[t.id] = t; });
    veri.sozluk.bolgeler.forEach(function (b) { D.bolge[b.id] = b; });
    veri.sozluk.turler.forEach(function (t) { D.tur[t.id] = t; });
  };
  IM.gun = function (veri) {
    veri._harita = {};
    veri.ogeler.forEach(function (o) { veri._harita[o.id] = o; });
    D.gunler[veri.tarih] = veri;
    var geri = D.bekleyen[veri.tarih]; delete D.bekleyen[veri.tarih];
    if (geri) geri(veri);
  };
  IM.veriYok = function () { D.yok = true; };
  IM.baslat = function () {
    if (D.yok || !D.endeks || !D.endeks.gunler.length) {
      menuCiz();
      $('#icerik').innerHTML = '<div class="bos"><h3>Henüz tarama yapılmadı</h3>İlk brifing için Terminal\'de klasörde <code>python3 calistir.py</code> komutunu çalıştırın ya da <b>Şimdi Güncelle</b> dosyasına çift tıklayın.</div>';
      return;
    }
    var onceki = null;
    try { onceki = sessionStorage.getItem('im_gun'); } catch (e) { /* yok say */ }
    var var_mi = D.endeks.gunler.some(function (g) { return g.tarih === onceki; });
    S.gun = var_mi ? onceki : D.endeks.gunler[0].tarih;
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    S.gorunum = BASLIK[h] ? h : 'brifing';
    menuCiz(); gunSeciciCiz();
    $('#icerik').innerHTML = '<div class="yukleniyor">Bülten yükleniyor…</div>';
    gunYukle(S.gun, function () { ciz(); });
  };
})();
