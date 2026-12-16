/* PaceQR · Menüde yasal ürün bilgisi (window.PQ_YASAL)
 * Dayanak: Türk Gıda Kodeksi Gıda Etiketleme ve Tüketicileri Bilgilendirme Yönetmeliği ve
 * Tarım ve Orman Bakanlığı uygulama kılavuzu (rev. 002, 10.03.2026) md. 41 ve 47.
 *  - Toplu tüketim yerleri bileşen (içindekiler) ve enerji (kcal / porsiyon) bilgisini menü, pano,
 *    broşür, dijital ekran ya da karekodla verir. Uyum: bileşen 31.12.2026, enerji 31.12.2027
 *    (ulusal zincir 01.07.2026; aynı ilde 3+ şube ikisi de 31.12.2026).
 *  - 14 alerjen 2020'den beri zorunlu. Alerjen, alkol ve domuz kaynaklı bileşenler içindekiler
 *    listesinin geri kalanından ayırt edilecek şekilde (kalın yazı vb.) vurgulanır.
 *  - Bilgi karekodla veriliyorsa işletmede görünür bir yere duyuru asılır: bilgiye karekodla
 *    ulaşılabildiği ve cihazı olmayanlara istenirse sunulacağı.
 * Menü verisi alanları: ic (bileşenler), kcal, por (porsiyon), a (alerjen kodları), a0 (alerjen içermez
 * onayı), alk (alkol içerir), dom (domuz kaynaklı bileşen). Sunucudaki biçim kuralları: SQL 21.
 * Müşteri menüsü ve panel ortak kullanır; dışa bağımlılığı yoktur.
 */
(function (g) {
  "use strict";
  var ALG = { gl: "Gluten", yu: "Yumurta", su: "Süt", ft: "Yer fıstığı", sk: "Sert kabuklu meyve", su2: "Susam", ba: "Balık",
    ka: "Kabuklular", ym: "Yumuşakçalar", so: "Soya", ke: "Kereviz", ha: "Hardal", sl: "Sülfit", ab: "Acı bakla" };
  // Yönetmelik Ek-1'deki 14 alerjenin açıklaması (basılı menü ve duyuru için)
  var ALG_UZUN = { gl: "Gluten içeren tahıllar (buğday, çavdar, arpa, yulaf)", yu: "Yumurta", su: "Süt ve süt ürünleri (laktoz dahil)",
    ft: "Yer fıstığı", sk: "Sert kabuklu meyveler (badem, fındık, ceviz, kaju, Antep fıstığı vb.)", su2: "Susam", ba: "Balık",
    ka: "Kabuklular (karides, yengeç, ıstakoz vb.)", ym: "Yumuşakçalar (midye, kalamar, ahtapot vb.)", so: "Soya", ke: "Kereviz",
    ha: "Hardal", sl: "Kükürt dioksit ve sülfitler (10 mg/kg üzeri)", ab: "Acı bakla (lupin)" };
  // Bileşen metninde aranan sözcükler. Uzun olanlar ekli halleriyle de eşleşir ("tereyağlı"); 3 harf ve altı tam sözcük olmalı ("un").
  var SOZ = {
    gl: ["un", "buğday", "arpa", "çavdar", "yulaf", "irmik", "bulgur", "ekmek", "galeta", "makarna", "erişte", "yufka", "hamur", "kruton", "simit",
      "bisküvi", "gluten", "malt", "kuskus", "lavaş", "tortilla", "pide", "kadayıf", "spagetti", "penne", "lazanya", "baget", "brioche", "kek", "kraker", "börek", "mantı", "pane"],
    yu: ["yumurta", "mayonez", "beze", "aioli"],
    su: ["süt", "tereyağ", "peynir", "krema", "kaymak", "yoğurt", "ayran", "laktoz", "mozzarella", "parmesan", "lor", "labne", "kefir", "dondurma",
      "beşamel", "çedar", "cheddar", "kaşar", "lorlu", "mascarpone", "ricotta", "tulum", "hellim", "krem şanti", "şanti", "latte", "cappuccino", "whey"],
    ft: ["yer fıstığı", "yerfıstığı", "fıstık ezmesi"],
    sk: ["fındık", "ceviz", "badem", "antep fıstığı", "fıstık", "kaju", "pekan", "makademya", "macadamia", "brezilya cevizi", "pralin", "nutella", "frangipan"],
    su2: ["susam", "tahin"],
    ba: ["balık", "somon", "ton balığı", "hamsi", "levrek", "çipura", "ançüez", "palamut", "sardalya", "uskumru", "lüfer", "alabalık", "morina"],
    ka: ["karides", "yengeç", "ıstakoz", "kerevit"],
    ym: ["midye", "kalamar", "ahtapot", "istiridye", "salyangoz", "mürekkep balığı", "deniz tarağı"],
    so: ["soya", "tofu", "edamame", "miso"],
    ke: ["kereviz"],
    ha: ["hardal"],
    sl: ["sülfit", "kükürt dioksit", "şarap"] /* sirke ve kuru meyvede sülfit olabilir ama her zaman değil: işletme kendisi işaretler */,
    ab: ["acı bakla", "lupin"]
  };
  var ALKOL = ["alkol", "şarap", "bira", "rakı", "votka", "viski", "likör", "rom", "konyak", "cin", "brendi", "şampanya", "tekila", "vermut", "amaretto", "baileys", "kahlua", "marsala", "porto"];
  var DOMUZ = ["domuz", "pancetta", "prosciutto", "guanciale"]; // jambon, bacon, sucuk vb. Türkiye'de çoğu zaman hindi/dana: işletme kendisi işaretler
  // Ekli hali başka bir yiyecek olan sözcükler (beze → bezelye, bira → biraz, arpa → arpacık soğan, tulum → tulumba)
  var HARIC = ["bezelye", "biraz", "arpacık", "tulumba", "kekik", "rakım", "panel"];
  var TARIH = { bilesen: "2026-12-31", enerji: "2027-12-31", alerjen: "2020-01-01" };
  var DUYURU = "Menümüzdeki ürünlerin bileşen (içindekiler), alerjen ve enerji (kalori) bilgilerine masalardaki karekodu okutarak ulaşabilirsiniz. " +
    "Karekod okutacak cihazı olmayan misafirlerimize bu bilgiler talep etmeleri halinde basılı olarak sunulur; lütfen personelimize sorunuz.";
  var DUYURU_KISA = "Bileşen, alerjen ve kalori bilgisi karekodda. Cihazınız yoksa personelimizden basılı listeyi isteyiniz.";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function kucuk(s) { return String(s || "").toLocaleLowerCase("tr"); } // Türkçe küçük harf; harf sayısı değişmez
  var HARF = "a-zA-Z0-9çğıöşüâîûÇĞİÖŞÜÂÎÛ";

  // Tüm sözcükler → [sözcük, tür, alerjen kodu]
  var LISTE = [];
  Object.keys(SOZ).forEach(function (k) { SOZ[k].forEach(function (s) { LISTE.push([s, "a", k]); }); });
  ALKOL.forEach(function (s) { LISTE.push([s, "alk", null]); });
  DOMUZ.forEach(function (s) { LISTE.push([s, "dom", null]); });
  LISTE.sort(function (a, b) { return b[0].length - a[0].length; });
  var RE = new RegExp("(^|[^" + HARF + "])(" + LISTE.map(function (l) { return l[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")([" + HARF + "]*)", "g");
  var BUL = {}; LISTE.forEach(function (l) { (BUL[l[0]] = BUL[l[0]] || []).push(l); }); // "şarap": hem sülfit hem alkol

  // Bileşen metninde eşleşmeler: [{bas, son, soz, tur, kod}]
  function tara(ic) {
    var m, k = kucuk(ic), l = [];
    RE.lastIndex = 0;
    while ((m = RE.exec(k))) {
      var soz = m[2], ek = m[3], bas = m.index + m[1].length, b = BUL[soz];
      var tum = soz + ek;
      if ((soz.length <= 3 && ek) || HARIC.some(function (h) { return tum.indexOf(h) === 0; })) { RE.lastIndex = bas + 1; continue; } // "un" → "unlu" değil, "rom" → "roma" değil
      b.forEach(function (e) { l.push({ bas: bas, son: bas + soz.length + ek.length, soz: soz, tur: e[1], kod: e[2] }); });
      RE.lastIndex = bas + soz.length + ek.length;
    }
    return l;
  }
  // Bileşen metnindeki alerjen, alkol ve domuz kaynaklı sözcükler kalın: <strong class="yv">…</strong>
  function vurgula(ic) {
    ic = String(ic || ""); var l = tara(ic), h = "", i = 0;
    l.forEach(function (e) { if (e.bas < i) return; h += esc(ic.slice(i, e.bas)) + '<strong class="yv">' + esc(ic.slice(e.bas, e.son)) + "</strong>"; i = e.son; });
    return h + esc(ic.slice(i));
  }
  // Bileşen metninden öneri: {a:[kodlar], alk, dom, soz:{kod:[sözcükler]}}
  function oner(ic) {
    var r = { a: [], alk: false, dom: false, soz: {} };
    tara(ic).forEach(function (e) {
      if (e.tur === "alk") r.alk = true; else if (e.tur === "dom") r.dom = true;
      else { if (r.a.indexOf(e.kod) < 0) r.a.push(e.kod); (r.soz[e.kod] = r.soz[e.kod] || []).push(e.soz); }
    });
    if (r.dom) r.soz.dom = ["domuz"]; return r;
  }
  function kcalVar(x) { return x && x.kcal !== undefined && x.kcal !== null && x.kcal !== "" && isFinite(+x.kcal) && +x.kcal >= 0; }
  function algList(x) { return (Array.isArray(x && x.a) ? x.a : []).filter(function (k) { return ALG[k]; }); }
  // Eksik yasal bilgi (SQL 21 menu_yasal_eksik ile aynı kural): "bilesen", "alerjen", "enerji"
  function eksikler(x) {
    var l = [];
    if (!String((x && x.ic) || "").trim()) l.push("bilesen");
    if (!algList(x).length && !(x && x.a0 === true)) l.push("alerjen");
    if (!kcalVar(x)) l.push("enerji");
    return l;
  }
  var EKSIK_AD = { bilesen: "bileşen listesi", alerjen: "alerjen işareti", enerji: "enerji (kcal)" };
  // Bileşen sözcüklerinden çıkıp işaretlenmemiş alerjen/alkol/domuz (uyarı için)
  function celiski(x) {
    var o = oner(x && x.ic), a = algList(x), r = [];
    o.a.forEach(function (k) { if (a.indexOf(k) < 0) r.push(ALG[k]); });
    if (o.alk && x.alk !== true) r.push("Alkol"); if (o.dom && x.dom !== true) r.push("Domuz kaynaklı bileşen");
    return r;
  }
  function enerjiYazi(x) { return kcalVar(x) ? Math.round(+x.kcal) + " kcal / porsiyon" + (x.por ? " (" + x.por + ")" : "") : ""; }

  // ---------- Basılı menü (A4, kategori kategori; panelden yazdır → PDF) ----------
  var BASKI_CSS = ".pqy{font-family:Manrope,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#111;font-size:10.5pt;line-height:1.35}" +
    ".pqy h1{font-family:Fraunces,Georgia,serif;font-size:22pt;margin:0}.pqy .alt{color:#555;font-size:9pt;margin:2px 0 10px}" +
    ".pqy h2{font-size:12.5pt;margin:14px 0 4px;padding-bottom:3px;border-bottom:1.5px solid #111;break-after:avoid}" +
    ".pqy .u{padding:6px 0;border-bottom:1px solid #ddd;break-inside:avoid}.pqy .ub{display:flex;gap:10px;align-items:baseline}" +
    ".pqy .ub b{font-size:11pt}.pqy .ub .f{margin-left:auto;font-weight:700;white-space:nowrap}.pqy .ic,.pqy .al,.pqy .en{margin:2px 0 0;font-size:9.5pt}" +
    ".pqy .yv{font-weight:800;text-decoration:underline}.pqy .al b{font-weight:800}.pqy .yok{color:#a40;font-style:italic}" +
    ".pqy .lej{margin-top:14px;padding:8px 10px;border:1px solid #999;border-radius:6px;font-size:8.5pt;break-inside:avoid}.pqy .lej p{margin:3px 0}" +
    ".pqy .t{color:#555;font-size:8pt;margin-top:8px}";
  function urunBaski(x, fiyat) {
    var a = algList(x), en = enerjiYazi(x);
    var ek = [];
    if (x.alk === true) ek.push("<b>Alkol içerir</b>");
    if (x.dom === true) ek.push("<b>Domuz kaynaklı bileşen içerir</b>");
    return '<div class="u"><div class="ub"><b>' + esc(x.n) + "</b>" + (fiyat ? '<span class="f">' + esc(fiyat(x.p)) + "</span>" : "") + "</div>" +
      (x.d ? '<p class="ic" style="color:#444">' + esc(x.d) + "</p>" : "") +
      '<p class="ic">İçindekiler: ' + (String(x.ic || "").trim() ? vurgula(x.ic) : '<span class="yok">bilgi girilmemiş, personele sorunuz</span>') + "</p>" +
      '<p class="al">Alerjenler: ' + (a.length ? "<b>" + esc(a.map(function (k) { return ALG[k]; }).join(", ")) + "</b>" : x.a0 === true ? "14 alerjenden hiçbirini içermez" : '<span class="yok">bilgi girilmemiş, personele sorunuz</span>') +
      (ek.length ? " · " + ek.join(" · ") : "") + "</p>" +
      (en ? '<p class="en">Enerji: ' + esc(en) + "</p>" : "") + "</div>";
  }
  /* o: {venue, kategoriler:[{id, ad}], menu:[ürünler], fiyat:fn, tarih:"GG.AA.YYYY", kapaliDahil:false} → HTML (stil dahil) */
  function basiliMenu(o) {
    var menu = (o.menu || []).filter(function (x) { return o.kapaliDahil || !x.off; }), ks = o.kategoriler || [], ids = {};
    ks.forEach(function (k) { ids[k.id] = 1; });
    var gr = ks.map(function (k) { return [k.ad, menu.filter(function (x) { return +x.c === +k.id; })]; });
    var diger = menu.filter(function (x) { return !ids[x.c]; }); if (diger.length) gr.push(["Diğer", diger]);
    return "<style>" + BASKI_CSS + '</style><div class="pqy"><h1>' + esc(o.venue || "Menü") + '</h1><p class="alt">Ürün bilgileri: içindekiler, alerjenler ve enerji · ' + esc(o.tarih || "") + "</p>" +
      gr.filter(function (g) { return g[1].length; }).map(function (g) { return "<h2>" + esc(g[0]) + "</h2>" + g[1].map(function (x) { return urunBaski(x, o.fiyat); }).join(""); }).join("") +
      '<div class="lej"><p><b>Kalın ve altı çizili</b> yazılan bileşenler alerjen, alkol ya da domuz kaynaklıdır.</p>' +
      "<p><b>14 alerjen:</b> " + esc(Object.keys(ALG_UZUN).map(function (k) { return ALG_UZUN[k]; }).join("; ")) + ".</p>" +
      "<p>Enerji değerleri bir porsiyon içindir ve yaklaşıktır. Ürünlerimiz aynı mutfakta hazırlandığından iz miktarda alerjen bulunabilir; alerjiniz varsa siparişten önce personelimize bildiriniz.</p></div>" +
      '<p class="t">Bu liste, karekod okutacak cihazı olmayan misafirlerimiz için hazırlanmıştır. Güncel bilgi karekoddaki menüdedir.</p></div>';
  }
  // ---------- Karekod duyurusu (A4 dikey, kasaya / girişe asılır) ----------
  var DUYURU_CSS = ".pqd{font-family:Manrope,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#111;text-align:center;padding:24mm 16mm;min-height:235mm;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;border:2px solid #111;border-radius:10px;break-inside:avoid}" +
    ".pqd .v{font-family:Fraunces,Georgia,serif;font-size:20pt;margin:0 0 10mm}.pqd h1{font-size:32pt;line-height:1.15;margin:0 0 8mm}" +
    ".pqd p{font-size:17pt;line-height:1.5;margin:0 0 6mm}.pqd .k{font-size:11pt;color:#333;margin-top:10mm}.pqd .q{width:46mm;height:46mm;margin:4mm auto 6mm}.pqd .q svg{width:100%;height:100%}";
  /* o: {venue, qrSvg (isteğe bağlı, örn. genel menü karekodu)} */
  function duyuru(o) {
    o = o || {};
    return "<style>" + DUYURU_CSS + '</style><div class="pqd">' + (o.venue ? '<p class="v">' + esc(o.venue) + "</p>" : "") +
      "<h1>Ürün bileşen, alerjen ve<br>kalori bilgileri</h1>" + (o.qrSvg ? '<div class="q">' + o.qrSvg + "</div>" : "") +
      "<p>" + esc(DUYURU) + "</p>" +
      '<p class="k">Türk Gıda Kodeksi Gıda Etiketleme ve Tüketicileri Bilgilendirme Yönetmeliği kapsamında bilgilendirmedir.</p></div>';
  }

  g.PQ_YASAL = { ALG: ALG, ALG_UZUN: ALG_UZUN, SOZ: SOZ, TARIH: TARIH, DUYURU: DUYURU, DUYURU_KISA: DUYURU_KISA, EKSIK_AD: EKSIK_AD,
    tara: tara, vurgula: vurgula, oner: oner, eksikler: eksikler, celiski: celiski, kcalVar: kcalVar, enerjiYazi: enerjiYazi,
    basiliMenu: basiliMenu, duyuru: duyuru, esc: esc };
})(typeof window !== "undefined" ? window : globalThis);
