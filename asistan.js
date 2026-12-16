/* PaceQR · Menü asistanı (müşteri menüsü, musteri-menu.html)
   1) Yerel motor: Türkçe soruyu kurallarla anlar; ürünleri misafir puanı, yorum özeti, en çok sipariş edilenler,
      işletmenin panelden girdiği notlar (vurgu, yeni, şefin önerisi, asistan için ayrıntı), içerik, alerjen,
      seçenekler (boy, şeker…) ve "Yanına iyi gider" eşleşmelerine göre seçip gerekçesiyle önerir.
   2) Yapay zekâ (isteğe bağlı): canlıda Supabase'deki "menu-asistan" fonksiyonu yapay zekâ anahtarıyla
      kuruluysa soru oraya gider. Kurulu değilse, cevap gelmezse ya da geç kalırsa yerel motor cevaplar.
   Menü verisindeki alanlar (panel > Menü > ürün formu):
     vurgu  kısa öne çıkan not (en fazla 60 karakter), kartta görünür
     yeni   "YYYY-AA-GG": o günden itibaren 30 gün "Yeni" rozeti
     sef    true: "Şefin önerisi" rozeti
     ai     asistanın bildiği ayrıntı (en fazla 600 karakter), ör. "Gerçek Antep fıstığıyla yapıyoruz"
   Sunucu özeti (SQL 17, asistan_ozet): u[id] = {pop: 1-5 (son 30 günde en çok sipariş sırası),
     y: [[kelime, adet]] (son 90 günün olumlu yorumlarından), p30, n30 (son 30 günün puan ortalaması, sayısı)}. */
(function () {
  "use strict";
  var YENI_GUN = 30;
  var HARF = { "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u" };
  var kucuk = function (s) { return String(s == null ? "" : s).toLocaleLowerCase("tr"); };
  // Türkçe harfleri sadeleştirir ("Fıstıklı" -> "fistikli"), noktalama boşluk olur
  var sade = function (s) { return kucuk(s).replace(/[çğıöşüâîû]/g, function (c) { return HARF[c]; }).replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var kelimeler = function (s) { var x = sade(s); return x ? x.split(" ") : []; };
  var buyukBas = function (s) { s = String(s || ""); return s ? s.charAt(0).toLocaleUpperCase("tr") + s.slice(1) : s; };
  var puanYaz = function (r) { return (+r || 0).toFixed(1).replace(".", ","); };

  // ---------- Rozetler (müşteri kartı ve ürün ayrıntısı da kullanır) ----------
  function yeniMi(x) {
    if (!x || !x.yeni) return false;
    var t = Date.parse(String(x.yeni).slice(0, 10) + "T00:00:00");
    if (!isFinite(t)) return false;
    var gun = (Date.now() - t) / 864e5;
    return gun > -2 && gun < YENI_GUN;
  }
  function rozetler(x) {
    var r = [];
    if (yeniMi(x)) r.push({ tip: "yeni", yazi: "Yeni" });
    if (x && x.sef) r.push({ tip: "sef", yazi: "Şefin önerisi" });
    return r;
  }

  // ---------- Kelime kökleri ----------
  var EKLER = ["lerinden", "larindan", "lerinde", "larinda", "lerine", "larina", "lerini", "larini", "leri", "lari", "ler", "lar",
    "sinden", "sindan", "sinde", "sinda", "siz", "suz", "li", "lu", "dan", "den", "tan", "ten", "nin", "nun", "in", "un",
    "yla", "yle", "la", "le", "yi", "yu", "ya", "ye", "da", "de", "ta", "te", "si", "su", "i", "u", "e", "a"];
  var EK_SET = new Set(EKLER);
  function kokler(t) {
    var out = [t], x = t;
    for (var tur = 0; tur < 2; tur++) {
      var e = null;
      for (var i = 0; i < EKLER.length; i++) {
        var L = x.length - EKLER[i].length;
        if (L >= 3 && x.slice(-EKLER[i].length) === EKLER[i] && (EKLER[i].length > 1 || L >= 5 || L === 3)) { e = EKLER[i]; break; }
      }
      if (!e) break;
      x = x.slice(0, -e.length); out.push(x);
    }
    return out.filter(function (k, i) { return k.length >= 3 && out.indexOf(k) === i; });
  }
  function eslesir(kok, w) {
    if (kok.length >= 4) return w.indexOf(kok) === 0;
    if (kok.length === 3) return w === kok || (w.indexOf(kok) === 0 && EK_SET.has(w.slice(3)));
    return false;
  }
  var icerir = function (ws, kl) { return ws.some(function (w) { return kl.some(function (k) { return eslesir(k, w); }); }); };

  // Soruda terim sayılmayan kelimeler
  var DUR = new Set(("bir ve veya ile icin bana ben biz bize sana size siz ne neler nedir var yok mi mu misiniz musunuz miyim muyum misin musun " +
    "olan olsun olur olurmu oner onerir onerirsin onerebilir onerebilirsin onerin onerisi oneriniz onerim oneri oneriler tavsiye tavsiyen tavsiyeniz " +
    "istiyorum isterim ister istiyoruz isteriz alabilir alabilirim alayim alalim alsam yiyebilir yiyebilirim yiyelim yesem yiyeyim yerim yeriz " +
    "cok az en daha gibi sey seyler seyi birsey bisey bi lutfen acaba hangi hangisi nasil peki simdi bugun burada sizde sizin menu menude menunuzde menunuz " +
    "guzel iyi tl lira liralik liramiz liram kisi kisiyiz kisilik kisiye tane adet porsiyon olarak de da ki ya ama fakat ancak bunu bunlar sunlar su bu o " +
    "yemek yemekler yemegi yiyecek icecek icecekler icmek icsem icelim icilir icmeli ic ne icsem merhaba selam tesekkurler tesekkur sagol sag ol " +
    "yanina yaninda yaninca gider gitmek uyar uygun eslik yakisir canim cekti istedi kaldi hic bile hem sadece tam biraz biraz baska farkli daha " +
    "var mi varmi neyiniz neniz kac kadar alti altinda ustu uzeri civari civarinda butce butcem butcemiz gore sizce sence olabilir mumkun " +
    "verir verirsiniz getir getirir getirebilir lazim gerek hangileri neyi zaman hep ayri onerirsiniz isteyen isteyenler icin olsa olurdu " +
    "kacta kapaniyorsunuz kapaniyor kapanir aciliyor aciliyorsunuz cagir cagirir cagirin cagirabilir misiniz yapar yaparsiniz yapabilir yapiyor yapiyorsunuz").split(" "));
  // Niyet kelimeleri: menüde geçmese de "bulamadım" demeyiz
  var NIYET_K = new Set(("yeni yenilik yeniler sef sefin imza ozel spesiyal meshur populer satan sevilen begenilen favori favorisi yorum yorumlar " +
    "puan puani puanli hafif diyet light saglikli fit doyurucu ac acim aciktim bol tatli tatlilar kahvalti ana ucuz ekonomik pahali hesapli " +
    "kalori icerik icindekiler alerji alerjim alerjen vegan vejetaryen etsiz glutensiz laktozsuz sekersiz secenek secenekler boy buyuk kucuk " +
    "ekstra sicak soguk serinletici ferah wifi sifre internet saat garson hesap odeme aci acili acisiz ikram oneri onerir sevilir iyisi " +
    "yemek yiyecek ana begeni degerlendirme yildiz kahvaltilik sabah tatlici icmelik").split(" "));

  // Alerjen sözcükleri (sadeleştirilmiş kök -> alerjen kodları)
  var ALG_SOZ = [["yer fistig", ["ft"]], ["yerfistig", ["ft"]], ["gluten", ["gl"]], ["bugday", ["gl"]], ["colyak", ["gl"]], ["laktoz", ["su"]], ["sut", ["su"]],
    ["yumurta", ["yu"]], ["fistik", ["ft", "sk"]], ["fistig", ["ft", "sk"]], ["ceviz", ["sk"]], ["findik", ["sk"]], ["badem", ["sk"]], ["kaju", ["sk"]],
    ["kuruyemis", ["sk", "ft"]], ["sert kabuklu", ["sk"]], ["susam", ["su2"]], ["balik", ["ba"]], ["karides", ["ka"]], ["istakoz", ["ka"]], ["yengec", ["ka"]],
    ["kabuklu", ["ka"]], ["midye", ["ym"]], ["kalamar", ["ym"]], ["ahtapot", ["ym"]], ["yumusakca", ["ym"]], ["soya", ["so"]], ["kereviz", ["ke"]],
    ["hardal", ["ha"]], ["sulfit", ["sl"]], ["aci bakla", ["ab"]], ["lupin", ["ab"]]];
  var KACIN_TIBBI = /^(alerji|alerjim|alerjimiz|alerjisi|alerjik|hassasiyet|hassasiyetim|intolerans|intoleransim|yiyemiyorum|yiyemem|yiyemiyoruz|dokunuyor|dokunur)$/;
  var KACIN_TERCIH = /^(sevmem|sevmiyorum|sevmeyiz|sevmiyoruz|istemem|istemiyorum|istemiyoruz|yemem|yemiyorum|yemiyoruz|icmem|icmiyorum|olmasin|olmayan|haric|disinda|icermeyen|icermesin|katmayin|koymayin)$/;
  var DUR_KACIN = /^(ama|fakat|ancak|istiyorum|isterim|olsun|seviyorum|severim|ve|bir|cok)$/;
  var ET_SOZ = ["et", "etli", "kofte", "tavuk", "sis", "kebap", "kebab", "doner", "kuzu", "dana", "sucuk", "salam", "jambon", "pastirma", "kavurma", "biftek",
    "burger", "hamburger", "kanat", "but", "pirzola", "antrikot", "bonfile", "kiyma", "kiymali", "lahmacun", "iskender", "levrek", "cupra", "somon", "ton",
    "hamsi", "balik", "karides", "kalamar", "midye", "ahtapot", "hindi", "ciger", "kokorec", "sosis", "bacon", "pepperoni"];
  var ACI_SOZ = ["aci", "acili", "pul", "isot", "jalapeno", "chili", "sriracha", "harissa", "ezme"];
  var SAYI = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
  // Seçenek eş anlamlıları: misafirin sözcüğü -> seçenek adında aranacak kökler
  var SEC_ES = [[/sekersiz|sade/, ["sade", "sekersiz"]], [/az sekerli|orta sekerli|orta/, ["orta", "az sekerli"]], [/sekerli/, ["sekerli"]],
    [/laktozsuz|bitkisel|badem sutu|yulaf sutu|soya sutu|sutsuz/, ["laktozsuz", "badem", "yulaf", "soya", "bitkisel", "sutsuz"]],
    [/buyuk|large|bol/, ["buyuk", "large", "duble", "bol"]], [/kucuk|small|tek/, ["kucuk", "small", "tek"]], [/duble|double|cift/, ["duble", "cift", "double"]],
    [/ekstra|ilave|fazladan|ek /, ["ekstra", "ilave", "ek"]], [/buzlu|soguk/, ["buzlu", "soguk", "ice"]], [/sicak/, ["sicak"]]];
  // Yorumlarda olumlu sözcük eşleşmesi (sunucu özeti y alanı)

  // ---------- Köprü (musteri-menu.html PQ_ASISTAN.kur ile verir) ----------
  var B = null, ozet = { u: {} }, ozetZaman = 0, ozetSoz = null;
  var gecmis = [], son = null, yzDurum = "?", yzHata = 0, kurulu = false;

  function katAdi(x) { var k = B.kat().find(function (k) { return k.id === x.c; }); return k ? k.ad || "" : ""; }
  function oz(x) { return (ozet.u && ozet.u[x.id]) || {}; }
  function icecek(x) { return B.icecekMi(x); }
  function tatli(x) { return B.tatliMi(x); }
  function yemek(x) { return !icecek(x) && !tatli(x); }
  function metin(x) {
    if (x.__m && x.__m.k === x) return x.__m;
    var sec = (x.sec || []).map(function (g) { return g.ad + " " + g.ops.map(function (o) { return o.ad; }).join(" "); }).join(" ");
    var m = { k: x, ad: kelimeler(x.n), diger: kelimeler([x.d, x.ic, x.vurgu, x.ai, (x.t || []).join(" "), katAdi(x), sec].join(" ")), sec: kelimeler(sec) };
    try { Object.defineProperty(x, "__m", { value: m, enumerable: false, configurable: true, writable: true }); } catch (e) {}
    return m;
  }
  function tumKelime(x) { var m = metin(x); return m.ad.concat(m.diger); }
  function etliMi(x) {
    if ((x.t || []).some(function (t) { return /vejetaryen|vegan/i.test(t); })) return false;
    if ((x.t || []).some(function (t) { return sade(t) === "et" || /deniz|balik|tavuk/.test(sade(t)); })) return true;
    if ((x.a || []).some(function (k) { return k === "ba" || k === "ka" || k === "ym"; })) return true;
    var ws = tumKelime(x).filter(function (w) { return true; });
    return ws.some(function (w) { return ET_SOZ.indexOf(w) >= 0; });
  }
  function vejMi(x) { return (x.t || []).some(function (t) { return /vejetaryen|vegan/i.test(t); }); }
  function aciMi(x) { return (x.t || []).some(function (t) { return sade(t) === "aci" || sade(t) === "acili"; }) || tumKelime(x).some(function (w) { return ACI_SOZ.indexOf(w) >= 0; }); }
  function hafifMi(x) { return (x.t || []).some(function (t) { return sade(t) === "hafif"; }) || (x.kcal > 0 && x.kcal <= 400); }
  function doyurucuMu(x) { return (x.t || []).some(function (t) { return sade(t) === "doyurucu"; }) || (x.kcal >= 700); }
  function paylasimlik(x) {
    var s = sade([x.n, x.d, x.ai].join(" ")), m = s.match(/(\d)\s*kisilik/);
    if (m) return +m[1];
    return /paylas|iki kisi|2 kisi/.test(s) ? 2 : 1;
  }
  // Satışta, stokta ve misafirin (menüdeki ve sohbetteki) alerjilerine uygun mu
  function uygun(x, k) {
    if (!B.ok(x)) return false;
    if (k && k.alerjen.size && (x.a || []).some(function (a) { return k.alerjen.has(a); })) return false;
    return true;
  }

  // ---------- Soruyu çözümle ----------
  var katla = function (w) { return w.replace(/[çğıöşüâîû]/g, function (c) { return HARF[c]; }); };
  function coz(q) {
    // Kelimeler: asıl yazım (ham, "fıstıklı") ve sadeleştirilmiş (t, "fistikli") birebir aynı sırada
    var ham = kucuk(q).replace(/['’`]/g, "").replace(/[^a-z0-9çğıöşüâîû]+/g, " ").trim();
    ham = ham ? ham.split(" ") : [];
    var t = ham.map(katla), s = " " + t.join(" ") + " ";
    var k = { soru: q, s: s, t: t, ham: ham, terim: [], terimHam: [], terimYazi: [], olumsuz: [], olumsuzYazi: [], alerjen: new Set(), tibbi: false,
      niyet: new Set(), kat: null, katAd: "", butce: null, kisiBasi: false, kisi: null, urun: [], urunKelime: [], secSoz: [],
      soruMu: /\?/.test(q) || / (mi|mu|misiniz|musunuz|miyim|muyum|midir|mudur|varmi) /.test(s),
      varMi: / (var mi|varmi|var midir|bulunur mu|olur mu|yok mu|istiyorum|isterim|alabilir miyim|yiyebilir miyim|var$)/.test(s) || / var $/.test(s) || t.length <= 2 };
    var has = function (re) { return re.test(s); };
    // Kaçınma: "X alerjim var", "X sevmem", "X olmasın", "-sız/-siz"
    var negKelime = new Set(), kacinKelime = new Set();
    t.forEach(function (w, i) {
      var tibbi = KACIN_TIBBI.test(w), tercih = KACIN_TERCIH.test(w);
      if (tibbi || tercih) {
        kacinKelime.add(i);
        if (tibbi) k.tibbi = true;
        for (var j = i - 1, n = 0; j >= 0 && n < 4; j--, n++) {
          var o = t[j];
          if (o === "ve" || o === "var" || o === "bir" || o === "cok" || o === "hic") continue;
          if (DUR_KACIN.test(o) || KACIN_TERCIH.test(o) || KACIN_TIBBI.test(o) || /^\d+$/.test(o) || DUR.has(o)) break;
          if (!negKelime.has(j)) { negKelime.add(j); k.olumsuz.push(o); k.olumsuzYazi.push(ham[j]); }
        }
      }
      var sz = ham[i].match(/^(.{2,})(sız|siz|suz|süz)$/);
      if (sz && !negKelime.has(i)) { negKelime.add(i); k.olumsuz.push(katla(sz[1])); k.olumsuzYazi.push(sz[1]); }
    });
    // Alerjen kodları: olumsuzlanan sözcüklerden ve "yer fıstığı alerjim" gibi iki kelimelik kalıplardan
    k.olumsuz.forEach(function (o) {
      ALG_SOZ.forEach(function (p) { if (p[0].indexOf(" ") < 0 && o.indexOf(p[0]) === 0) p[1].forEach(function (a) { k.alerjen.add(a); }); });
    });
    ALG_SOZ.forEach(function (p) {
      if (p[0].indexOf(" ") > 0 && has(new RegExp(" " + p[0] + "[a-z]* (alerji|hassas|olmasin|yiyemiyorum|yiyemem|icermesin|icermeyen|sevmem|istemiyorum)"))) {
        if (p[1][0] === "ft") { k.alerjen.delete("sk"); }
        p[1].forEach(function (a) { k.alerjen.add(a); });
      }
    });
    if (has(/ vegan/)) { ["su", "yu", "ba", "ka", "ym"].forEach(function (a) { k.alerjen.add(a); }); }
    // Niyetler (sadeleştirilmiş metinde)
    var N = function (ad, re) { if (has(re)) k.niyet.add(ad); };
    N("selam", /^ (merhaba|selam|selamlar|iyi aksamlar|iyi gunler|gunaydin|hey|slm|mrb)( |$)/);
    N("tesekkur", / (tesekkur|sagol|sag ol|eyvallah|cok iyi oldu|super oldu|harika oldu)/);
    N("yeni", / (yeni|yenilik|yeniler|son eklenen)/);
    N("sef", / (sef|imza|spesiyal|meshur|en iyi|ozel lezzet|ozel bir|favoriniz|favorisi|ne tavsiye|tavsiyeniz|tavsiye eder)/);
    N("populer", / (populer|cok satan|en cok satan|en cok siparis|en cok tercih|en cok ne|en sevilen|en cok sevilen|sevilir|herkes ne|favori|en begenilen|en cok begenilen|meshur|en cok yenen|ne cok)/);
    N("yorum", / (yorum|begeni|begenilen|puan|degerlendirme|yildiz)/);
    N("hafif", / (hafif|diyet|light|az kalori|dusuk kalori|kalorisi az|saglikli|fit )/);
    N("doyurucu", / (doyurucu|doyurur|cok ac |acim|aciktim|acikmis|acikti|karnim ac|kurt gibi|bol porsiyon|doyacak|doysun|doyayim)/);
    N("eslesme", / (yanina|yaninda|yanindan|uyar|uyan |uyumlu|eslik|ne gider|iyi gider|yakisir|ne icilir|ne icsem|ne icelim)/);
    N("tatli", / (tatli|dessert|tatlici)/);
    N("icecek", / (icecek|icmek|icilir|ne icsem|ne icelim|serinletici|ferahlatici|mesrubat|icmelik)/);
    N("kahvalti", / (kahvalti|sabah )/);
    N("vej", / (vejetaryen|vejeteryan|vegan|etsiz|et yemiyorum|et yemem|et yemiyoruz|et yemeyen|et yemeyiz)/);
    N("acili", / (acili|aci seven|aci severim|aci bir|aci olsun|aci istiyorum|bol aci|baharatli)/);
    N("ucuz", / (ucuz|uygun fiyat|ekonomik|hesapli|cebe uygun|butce dostu)/);
    N("kalori", / (kalori|kcal|enerji )/);
    N("icerik", / (icinde ne|icerik|icindekiler|ne var icinde|nelerden|malzeme|nasil yapiliyor|nasil hazirlaniyor|nedir|anlat|ne var( |$)|neler var)/);
    N("alerji", / (alerji|alerjen|hassasiyet|intolerans|colyak)/);
    N("secenek", / (secenek|boy |boyu|boyut|buyuk|kucuk|ekstra|ilave|duble|sekersiz|az sekerli|sekerli|sade |laktozsuz|bitkisel sut|badem sutu|yulaf sutu|buzlu)/);
    N("wifi", / (wifi|wi fi|kablosuz|internet|sifre)/);
    N("saat", / (kacta kapan|kapanis|kacta acil|acilis|calisma saat|kaca kadar acik|ne zaman kapan|kac saat|saat kaca)/);
    N("garson", / (garson|personel|biri gelsin|yardim)/);
    N("hesap", / (hesap|hesabi|odeme|kart gecer|kartla|nakit|bolusmek|bolus)/);
    N("baska", /^ (baska|daha|farkli|baskasi|diger|digerleri|sonraki|bir tane daha)( |$)|^ (daha|biraz daha) (ucuz|uygun|hafif|doyurucu|farkli)|(baska|farkli) (bir sey|bisey|bir oneri|oneri|secenek|ne)/);
    N("sepet", / (sepet|siparisime|siparisim|ne eksik|tamamla)/);
    N("genel", / (ne onerirsin|ne onerirsiniz|ne yesem|ne yiyelim|ne yesek|ne alsam|ne alalim|onerin var|bana bir sey oner|bir sey oner|oneri|ne tavsiye|karar veremedim|kararsizim|bana ne)/);
    N("yemek", / (yemek|yiyecek|yiyebilir|yiyelim|yesem|yesek|yiyeyim|ne yenir|doyurucu)/);
    if (k.olumsuz.some(function (o) { return o === "et" || o === "etli" || o === "et yemek"; })) k.niyet.add("vej");
    if (k.olumsuz.some(function (o) { return /^aci/.test(o); })) { k.niyet.add("acisiz"); k.niyet.delete("acili"); }
    // Bütçe ve kişi sayısı
    var bm = s.match(/ (\d{2,5}) ?(?:tl|lira|liralik|liraya|liramiz|liram)? ?(?:ye|ya|a|e)? ?(?:ve )?(?:alti|altinda|altina|kadar|civari|civarinda|max|maksimum|en fazla|gecmesin|gecmeyen|ile |la |le |var|butcem|butcemiz)/) ||
      s.match(/ butce(?:m|miz)? ?\D{0,12}?(\d{2,5})/) || s.match(/ (?:en fazla|max|maksimum) (\d{2,5})/) || s.match(/ (\d{2,5}) (?:tl|lira)/);
    if (bm) { k.butce = +bm[1]; if (k.butce < 20) k.butce = null; }
    if (has(/ (kisi basi|kisi basina|adam basi)/)) k.kisiBasi = true;
    var km = s.match(/ (\d{1,2}|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (?:kisi|arkadas)/);
    if (km) k.kisi = SAYI[km[1]] || +km[1];
    else if (has(/ (esimle|arkadasimla|sevgilimle|annemle|babamla|kardesimle|ikimiz|biz iki)/)) k.kisi = 2;
    if (k.kisi && (k.kisi < 1 || k.kisi > 30)) k.kisi = null;
    if (k.kisi && k.butce && k.kisi === k.butce) k.butce = null;
    // Kategori (adıyla)
    B.kat().forEach(function (c) {
      if (k.kat != null) return;
      var cw = kelimeler(c.ad).filter(function (w) { return w.length >= 4 && !/^(diger|ozel|gunun)$/.test(w); });
      var hit = t.some(function (w, i) { return !negKelime.has(i) && cw.some(function (c2) { return kokler(w).some(function (kk) { return kk.length >= 4 && (eslesir(kk, c2) || (c2.length >= 6 && eslesir(c2.slice(0, c2.length - 3), w))); }); }); });
      if (hit) { k.kat = c.id; k.katAd = c.ad; }
    });
    // Ürün adları ("köftede ne var", "türk kahvesi şekersiz olur mu"); "fıstıklı bir şey" gibi aramalar ürün sorusu sayılmaz
    var urunPuan = [];
    B.M.forEach(function (x) {
      var aw = metin(x).ad.filter(function (w) { return w.length >= 3 && !/^(kisilik|ev|yapimi|ozel|usulu|bol|tabagi|tabak|porsiyon|buyuk|kucuk|sicak|soguk|taze|gunun|cesit|cesitleri)$/.test(w); });
      if (!aw.length) return;
      var kelime = [];
      var es = aw.filter(function (w) { return t.some(function (q2, i) { var e = !negKelime.has(i) && !DUR.has(q2) && kokler(q2).some(function (kk) { return eslesir(kk, w); }); if (e) kelime.push(i); return e; }); });
      if (!es.length) return;
      var ayirt = es.some(function (w) { return w.length >= 5; });
      var oran = es.length / aw.length;
      if (oran >= 0.5 || (ayirt && oran > 0)) urunPuan.push([x, oran + (es.length > 1 ? 0.5 : 0) + (s.indexOf(" " + sade(x.n) + " ") >= 0 ? 2 : 0), kelime]);
    });
    urunPuan.sort(function (a, b) { return b[1] - a[1]; });
    var ilk = urunPuan[0];
    k.urun = urunPuan.filter(function (p) { return p[1] >= ilk[1] - 0.01; }).map(function (p) { return p[0]; }).slice(0, 3);
    k.urunKelime = ilk ? ilk[2] : [];
    // "köftede ne var" ürün sorusudur (ek bitişik), "tatlı olarak ne var" aramadır
    k.arama = / (bir sey|bisey|birsey|seyler|ne var|neler var|olan |cesit|tur )/.test(s) && !/[a-z](de|da|te|ta) (ne|neler) var/.test(s);
    // İçerik terimleri (ürün adı, açıklama, işletme notu, etiket, içindekiler, seçenek ve kategoride aranır)
    t.forEach(function (w, i) {
      if (negKelime.has(i) || kacinKelime.has(i) || w.length < 3 || /^\d+$/.test(w) || DUR.has(w)) return;
      var kl = kokler(w);
      if (!kl.length) return;
      k.terim.push(kl); k.terimHam.push(w); k.terimYazi.push(ham[i]);
    });
    // Seçenek sözcükleri
    SEC_ES.forEach(function (p) { if (p[0].test(s)) k.secSoz.push(p[1]); });
    return k;
  }
  // Niyet kelimesi olmayan (ürün arayan) terimler
  // Niyet sözcüğü mü ("yorumlara", "tavsiyeniz" gibi çekimli halleri de)
  function niyetKelime(w) {
    if (NIYET_K.has(w) || /^(yorum|degerlendir|puan|begen|oner|tavsiye|favori|populer|sevil|meshur|kalori|alerj|vegan|vejetaryen)/.test(w)) return true;
    return kokler(w).some(function (kk) { return NIYET_K.has(kk); });
  }
  function icerikTerimleri(k) { return k.terim.map(function (kl, i) { return i; }).filter(function (i) { return !niyetKelime(k.terimHam[i]); }); }

  // ---------- Puanlama ----------
  function terimEslesme(x, k) {
    var m = metin(x), s = 0, es = [];
    k.terim.forEach(function (kl, i) {
      if (icerir(m.ad, kl)) { s += 3; es.push(i); }
      else if (icerir(m.diger, kl)) { s += 1.6; es.push(i); }
    });
    return { s: s, es: es };
  }
  function temelPuan(x) {
    var rc = +x.rc || 0, r = rc ? (x.r * rc + 4.2 * 3) / (rc + 3) : 4.2, o = oz(x), p = 0;
    p += (r - 4) * 2.2;
    p += Math.min(1, Math.log(1 + rc) / Math.log(10) / 2.5);
    if (o.pop) p += (6 - o.pop) * 0.25;
    if (o.n30 >= 3 && o.p30) p += (o.p30 - 4) * 0.8;
    if (x.sef) p += 0.7;
    if (yeniMi(x)) p += 0.5;
    if (x.vurgu) p += 0.25;
    if (x.ai) p += 0.15;
    if (o.y && o.y.length) p += Math.min(0.6, o.y.reduce(function (t, y) { return t + (+y[1] || 0); }, 0) * 0.15);
    return p;
  }
  // Olumsuzlanan sözcük (soğansız, acı sevmem…) üründe geçiyor mu
  function olumsuzVar(x, k) {
    if (!k.olumsuz.length) return false;
    var ws = tumKelime(x);
    return k.olumsuz.some(function (o) { var kl = kokler(sade(o)); return kl.length && icerir(ws, kl); });
  }
  function adaylar(k, haric) {
    haric = haric || new Set();
    return B.M.filter(function (x) { return uygun(x, k) && !haric.has(x.id); });
  }
  function sirala(list, k) {
    return list.map(function (x) {
      var p = temelPuan(x), te = k.terim.length ? terimEslesme(x, k) : { s: 0, es: [] }, o = oz(x);
      p += te.s;
      if (k.niyet.has("yeni") && yeniMi(x)) p += 4;
      if (k.niyet.has("sef")) p += (x.sef ? 3 : 0) + (x.vurgu ? 0.8 : 0);
      if (k.niyet.has("populer")) p += (o.pop ? (6 - o.pop) * 0.9 : 0) + Math.min(2, Math.log(1 + (+x.rc || 0)) / 2.5);
      if (k.niyet.has("yorum")) p += (o.y ? Math.min(2, o.y.length * 0.6) : 0) + ((+x.rc || 0) >= 10 ? (x.r - 4) * 2 : 0);
      if (k.niyet.has("hafif")) p += hafifMi(x) ? 2 : -1.5;
      if (k.niyet.has("doyurucu")) p += (doyurucuMu(x) ? 2 : 0) + (yemek(x) ? 0.5 : -3);
      if (k.niyet.has("acili")) p += aciMi(x) ? 2.5 : -1;
      if (k.kisi >= 2 && paylasimlik(x) >= 2) p += 1.2;
      if (k.niyet.has("ucuz")) p -= (+x.p || 0) / 90;
      if (k.niyet.has("vej") && vejMi(x)) p += 2;
      return { x: x, p: p, es: te.es };
    }).sort(function (a, b) { return b.p - a.p || a.x.p - b.x.p; });
  }
  // Aynı kategoriden ikiden fazla seçmeden en iyi n ürün
  function cesitli(sirali, n, katSerbest) {
    if (katSerbest) return sirali.slice(0, n).map(function (s) { return s.x; });
    var out = [], say = {};
    sirali.forEach(function (s) { if (out.length < n && (say[s.x.c] || 0) < 2) { out.push(s.x); say[s.x.c] = (say[s.x.c] || 0) + 1; } });
    if (out.length < n) sirali.forEach(function (s) { if (out.length < n && out.indexOf(s.x) < 0) out.push(s.x); });
    return out;
  }

  // ---------- Gerekçe ----------
  function ilkCumle(s, n) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    var m = s.match(/^(.+?[.!?])(\s|$)/);
    var c = m ? m[1] : s;
    if (c.length > (n || 110)) c = c.slice(0, (n || 110) - 1).replace(/\s+\S*$/, "") + "…";
    return c;
  }
  function neden(x, k) {
    var p = [], o = oz(x);
    if (x.vurgu) p.push(x.vurgu);
    if (yeniMi(x)) p.push("menüye yeni girdi");
    if (x.sef) p.push("şefin önerisi");
    if (k && k.secSoz.length && x.sec && x.sec.length) { var so = secBul(x, k.secSoz); if (so.length) p.push(so[0].ad + " seçilebilir"); }
    if (o.pop === 1) p.push("en çok sipariş edilen"); else if (o.pop && o.pop <= 3) p.push("en çok sipariş edilenlerden");
    // Genel puan kartta zaten yıldızla görünür; burada yalnızca son 30 günün puanı ya da "çok beğeniliyor"
    if (o.p30 && (o.n30 || 0) >= 3) p.push("son 30 günde " + puanYaz(o.p30) + " puan");
    else if ((+x.rc || 0) >= 20 && x.r >= 4.7) p.push("çok beğeniliyor");
    if (o.y && o.y.length && o.y[0][1] >= 2) p.push("yorumlarda “" + o.y[0][0] + "” deniyor");
    if (!p.length && x.ai) p.push(ilkCumle(x.ai, 70));
    if (!p.length && hafifMi(x) && k && k.niyet.has("hafif")) p.push("hafif");
    return buyukBas(p.slice(0, 3).join(" · "));
  }
  // Öne çıkan ürün için tek cümle: işletmenin kendi sözü, yoksa misafirlerin
  function oneCikar(x) {
    var o = oz(x), parca = [];
    if (x.ai) {
      var c1 = ilkCumle(x.ai, 150), geri = String(x.ai).replace(/\s+/g, " ").trim().slice(c1.length).trim(), c2 = geri ? ilkCumle(geri, 150) : "";
      var not = c1.length < 60 && c2 ? c1 + " " + c2 : c1;
      return "Özellikle " + x.n + (x.vurgu && sade(x.ai).indexOf(sade(x.vurgu)) < 0 ? " (" + kucuk(x.vurgu.charAt(0)) + x.vurgu.slice(1) + ")" : "") + ": işletmenin notu “" + not + "”";
    }
    if (x.vurgu) parca.push(kucuk(x.vurgu.charAt(0)) + x.vurgu.slice(1));
    if (x.sef) parca.push("şefin önerisi");
    if (yeniMi(x)) parca.push("menüye yeni girdi");
    if ((+x.rc || 0) >= 5) parca.push("misafirler " + puanYaz(x.r) + " puan veriyor");
    if (o.y && o.y.length && o.y[0][1] >= 2) parca.push("yorumlarda en çok “" + o.y[0][0] + "” deniyor");
    if (!parca.length) return "";
    return "Özellikle " + x.n + ": " + parca.slice(0, 3).join(", ") + ".";
  }
  function alerjiNotu(k) {
    var ad = [];
    B.alerjiler().forEach(function (a) { if (B.ALG[a]) ad.push(B.ALG[a][0]); });
    if (k) k.alerjen.forEach(function (a) { if (B.ALG[a] && ad.indexOf(B.ALG[a][0]) < 0) ad.push(B.ALG[a][0]); });
    return ad.length ? " Alerjilerinizi (" + ad.join(", ") + ") dikkate aldım." : "";
  }

  // ---------- Seçenekler ----------
  function secBul(x, secSoz) {
    var out = [];
    (x.sec || []).forEach(function (g) {
      g.ops.forEach(function (op) {
        var ow = kelimeler(op.ad);
        if (secSoz.some(function (kl) { return kl.some(function (kk) { return ow.some(function (w) { return w.indexOf(kk) === 0; }); }); })) out.push({ grup: g.ad, ad: op.ad, f: op.f });
      });
    });
    return out;
  }
  function secOzet(x) {
    return (x.sec || []).filter(function (g) { return g.ops.length; }).map(function (g) {
      return g.ad + ": " + g.ops.map(function (o) { return o.ad + (o.f > 0 ? " (+" + B.tl(o.f) + ")" : ""); }).join(", ");
    }).join("; ");
  }

  // ---------- Cevaplar ----------
  function cevap(txt, list, ek) { return Object.assign({ txt: txt, list: list || [] }, ek || {}); }
  function eslesmeCevap(k, ana) {
    var cart = B.sepet(), alg = alerjiNotu(k), sp = new Set(cart.map(function (l) { return l.id; }));
    var esY = ana ? [ana] : cart.slice().reverse().map(function (l) { return B.byId(l.id); });
    var bul = esY.find(function (x) { return B.yanina(x.yi, [x.id]).filter(function (y) { return uygun(y, k); }).length; });
    if (bul) return cevap(bul.n + " yanına işletmenin önerileri:" + alg, B.yanina(bul.yi, [bul.id]).filter(function (y) { return uygun(y, k); }));
    var icecekler = function (n) { return cesitli(sirala(adaylar(k, sp).filter(icecek), k), n, true); };
    if (!ana && cart.some(function (l) { return (B.byId(l.id).yi || []).length; })) {
      var l1 = icecekler(3);
      return cevap("İşletmenin önerdiği eşleşmeler zaten sepetinizde." + (l1.length ? " Başka bir içecek isterseniz en sevilenler:" : "") + alg, l1);
    }
    var son = ana || (cart.length ? B.byId(cart[cart.length - 1].id) : null);
    if (son) {
      var tg = (son.t || []).map(sade);
      if (tg.indexOf("deniz") >= 0 || (son.a || []).indexOf("ba") >= 0) {
        var l2 = sirala(adaylar(k, sp).filter(function (x) { return (x.t || []).map(sade).indexOf("balik yani") >= 0; }), k).slice(0, 2).map(function (s) { return s.x; });
        if (!l2.length) l2 = icecekler(2);
        return cevap(son.n + " için ferah bir içecek iyi gider." + alg, l2);
      }
      if (tg.indexOf("et") >= 0) {
        var l3 = sirala(adaylar(k, sp).filter(function (x) { return (x.t || []).map(sade).indexOf("et yani") >= 0; }), k).slice(0, 2).map(function (s) { return s.x; });
        if (!l3.length) l3 = icecekler(2);
        return cevap(son.n + " yanında ayran ya da şalgam klasik bir uyumdur." + alg, l3);
      }
      if (tatli(son)) {
        var l4 = sirala(adaylar(k, sp).filter(function (x) { return icecek(x) && /kahve|cay|tatli yani/.test(sade((x.t || []).join(" ") + " " + x.n)); }), k).slice(0, 2).map(function (s) { return s.x; });
        if (l4.length) return cevap(son.n + " yanına sıcak bir içecek yakışır:" + alg, l4);
      }
      return cevap("En sevilen içecekler:" + alg, icecekler(3));
    }
    return cevap("Sepetinize göre öneri yapabilmem için önce bir yemek ekleyebilirsiniz. Şimdilik en sevilen içecekler:", icecekler(3));
  }
  function urunBilgi(x, k) {
    var o = oz(x), parca = [], ws = tumKelime(x), alg = (x.a || []).filter(function (a) { return B.ALG[a]; }).map(function (a) { return B.ALG[a][0]; });
    var bitti = x.st <= 0 || x.off, bad = B.bad(x), list = !bitti ? [x] : [], s = k.s;
    // Sorulan şey: ürünü tanıtan kelimeler dışındaki terimler ("katmerde süt var mı" -> süt)
    var ozne = new Set(k.urunKelime.filter(function (i) { return /(de|da|te|ta|nin|nun|in|un|si|su|sinde|sinda|ndan|nden)$/.test(k.t[i]) || k.urunKelime.length === 1; }));
    if (!ozne.size) k.urunKelime.forEach(function (i) { if (!ALG_SOZ.some(function (p) { return k.t[i].indexOf(p[0].split(" ")[0]) === 0; })) ozne.add(i); });
    var sorulan = [];
    k.t.forEach(function (w, i) { if (!ozne.has(i) && w.length >= 3 && !DUR.has(w) && !niyetKelime(w) && !KACIN_TIBBI.test(w) && !KACIN_TERCIH.test(w)) sorulan.push(i); });
    var algSor = [];
    sorulan.forEach(function (i) { ALG_SOZ.forEach(function (p) { if (p[0].indexOf(" ") < 0 && k.t[i].indexOf(p[0]) === 0) p[1].forEach(function (a) { if (algSor.indexOf(a) < 0) algSor.push(a); }); }); });
    if (/ (aci|acili) (mi|mu|midir|olur mu)/.test(s)) {
      parca.push(aciMi(x) ? "Evet, " + x.n + " acılı." : "Menüdeki bilgilere göre " + x.n + " acılı değil.");
    } else if (/ (vejetaryen|vegan|etsiz) (mi|mu|midir)/.test(s)) {
      parca.push(vejMi(x) ? "Evet, " + x.n + " vejetaryen olarak işaretli." : etliMi(x) ? "Hayır, " + x.n + " et ya da deniz ürünü içeriyor." : x.n + " için vejetaryen etiketi girilmemiş; emin olmak için garsona sorabilirsiniz.");
    } else if (/ (\S+)(siz|suz) (mi|mu|midir)/.test(s) && algSor.length) {
      var yok = algSor.filter(function (a) { return (x.a || []).indexOf(a) < 0; }).length === algSor.length;
      if (yok && x.a0 === false && !(x.a || []).length) parca.push(x.n + " için işletme alerjen bilgisi girmemiş; emin olmak için lütfen personele sorun.");
      else parca.push(yok ? "Menüdeki alerjen bilgisine göre " + x.n + " " + algSor.map(function (a) { return B.ALG[a][0]; }).join(", ").toLocaleLowerCase("tr") + " içermiyor." : "Hayır, " + x.n + " " + algSor.filter(function (a) { return (x.a || []).indexOf(a) >= 0; }).map(function (a) { return B.ALG[a][0]; }).join(", ").toLocaleLowerCase("tr") + " içeriyor.");
      parca.push("Ciddi bir alerjiniz varsa lütfen personele de söyleyin; mutfakta bulaşma riski olabilir.");
    } else if (k.niyet.has("kalori")) {
      parca.push(x.kcal ? x.n + " bir porsiyon yaklaşık " + x.kcal + " kcal." : x.n + " için kalori bilgisi girilmemiş.");
    } else if (k.niyet.has("secenek") && (x.sec || []).length) {
      var sb = k.secSoz.length ? secBul(x, k.secSoz) : [];
      if (sb.length) parca.push("Evet, " + x.n + " için “" + sb[0].ad + "” seçilebilir" + (sb[0].f > 0 ? " (+" + B.tl(sb[0].f) + ")" : "") + ". Sepete eklerken seçersiniz.");
      else parca.push(x.n + " için seçenekler: " + secOzet(x) + ".");
    } else if (k.niyet.has("secenek")) {
      parca.push(x.n + " için menüde seçenek tanımlı değil. Özel bir isteğiniz varsa sepette ürün notuna yazabilirsiniz.");
    } else if (k.soruMu && sorulan.length && / (var|varmi|iceriyor|icerir|koyuyor|koyuyorsunuz|katiyor)/.test(s)) {
      var i0 = sorulan[0], kl = kokler(k.t[i0]), yazi = k.ham[i0].replace(/(lı|li|lu|lü)$/, "");
      var algVar = algSor.filter(function (a) { return (x.a || []).indexOf(a) >= 0; });
      if (icerir(ws, kl) || algVar.length) parca.push("Evet, " + x.n + " içinde " + yazi + " var" + (algVar.length ? " (alerjen: " + algVar.map(function (a) { return B.ALG[a][0]; }).join(", ") + ")." : "."));
      else parca.push("Menüdeki bilgilere göre " + x.n + " içinde " + yazi + " yok.");
      if (algSor.length) parca.push("Alerjiniz varsa lütfen siparişten önce personele de söyleyin; mutfakta bulaşma riski olabilir.");
    } else if (/ (kac kisilik|kac kisi|doyurur mu|paylas)/.test(s)) {
      var pk = paylasimlik(x);
      parca.push(pk >= 2 ? x.n + " " + pk + " kişilik; paylaşabilirsiniz." : x.n + " için kişi sayısı belirtilmemiş; genelde tek kişiliktir, garsona sorabilirsiniz.");
    }
    // Genel bilgi
    var bilgi = [];
    bilgi.push(x.n + ": " + B.tl(x.p) + ((+x.rc || 0) > 0 ? ", misafir puanı " + puanYaz(x.r) + " (" + x.rc + " puan)" : "") + ".");
    if (x.vurgu) bilgi.push(buyukBas(x.vurgu) + (/[.!?]$/.test(x.vurgu) ? "" : "."));
    if (x.ai) bilgi.push("İşletmenin notu: “" + String(x.ai).replace(/\s+/g, " ").trim().slice(0, 600) + "”");
    if (x.d && (!x.ai || k.niyet.has("icerik"))) bilgi.push(buyukBas(x.d) + (/[.!?]$/.test(x.d) ? "" : "."));
    if (x.ic && (k.niyet.has("icerik") || k.niyet.has("alerji"))) bilgi.push("İçindekiler: " + x.ic + (/[.!?]$/.test(x.ic) ? "" : "."));
    if (k.niyet.has("icerik") || k.niyet.has("alerji")) bilgi.push(alg.length ? "Alerjenler: " + alg.join(", ") + "." : x.a0 === true || x.a0 === undefined ? "Bilinen alerjen içermiyor." : "İşletme alerjen bilgisi girmemiş; lütfen personele sorun.");
    if ((k.niyet.has("icerik") || k.niyet.has("alerji")) && x.alk === true) bilgi.push("Alkol içerir.");
    if ((k.niyet.has("icerik") || k.niyet.has("alerji")) && x.dom === true) bilgi.push("Domuz kaynaklı bileşen içerir.");
    if (yeniMi(x)) bilgi.push("Menüye yeni girdi.");
    if (x.sef) bilgi.push("Şefin önerisi.");
    if (o.pop && o.pop <= 3) bilgi.push(o.pop === 1 ? "Son günlerde en çok sipariş edilen ürün." : "Son günlerde en çok sipariş edilenlerden.");
    if (o.y && o.y.length) bilgi.push("Misafir yorumlarında “" + o.y.slice(0, 2).map(function (y) { return y[0]; }).join("”, “") + "” deniyor.");
    if ((x.sec || []).length && !k.niyet.has("secenek")) bilgi.push("Seçenekler: " + secOzet(x) + ".");
    var durum = [];
    if (bitti) durum.push("Şu an maalesef tükendi.");
    else if (x.st <= 5) durum.push("Son " + x.st + " porsiyon.");
    if (bad.length) durum.push("Dikkat: seçtiğiniz alerjilere uymuyor (" + bad.map(function (a) { return B.ALG[a][0]; }).join(", ") + ").");
    var txt = (parca.length ? parca.concat(bilgi.slice(0, 1)) : bilgi).concat(durum).join(" ");
    if (bad.length) list = [];
    return cevap(txt, list, { urun: x.id });
  }
  function bilgiCevap(k) {
    var a = B.ayar() || {}, p = [];
    if (k.niyet.has("wifi")) p.push(a.wifi_ad ? "Wi-Fi ağı: " + a.wifi_ad + (a.wifi_sifre ? ", şifresi: " + a.wifi_sifre + "." : ". Şifre gerekmiyor ya da girilmemiş; garsona sorabilirsiniz.") : "Wi-Fi bilgisi menüde girilmemiş; garsona sorabilirsiniz.");
    if (k.niyet.has("saat")) {
      var st = a.saatler || {}, g = String(new Date().getDay()), x = st[g];
      p.push(x ? (x.acik ? "Bugün " + x.bas + "–" + (x.bit === "00:00" ? "24:00" : x.bit) + " arası açığız." : "Bugün kapalı görünüyoruz.") + " Haftalık saatler menünün altındaki bilgi kısmında." : "Çalışma saatleri menüde girilmemiş; garsona sorabilirsiniz.");
    }
    if (k.niyet.has("hesap")) p.push("Hesap için menüdeki “Hesabım” düğmesini kullanabilirsiniz; oradan hesabı isteyebilir ya da kendi payınızı seçebilirsiniz.");
    if (k.niyet.has("garson")) p.push("Garsonu çağırmak için aşağıdaki düğmeye dokunabilirsiniz.");
    return cevap(p.join(" "), [], { aksiyon: k.niyet.has("garson") ? [{ ad: "Garson çağır", eylem: "garson" }] : null });
  }
  function kombin(k) {
    var kisi = k.kisi || 1, toplam = k.kisiBasi ? k.butce * kisi : k.butce, kalan = toplam, sec = [];
    var ad = sirala(adaylar(k), k), ana = ad.filter(function (s) { return yemek(s.x); });
    var doyan = 0;
    ana.forEach(function (s) {
      if (doyan >= kisi) return;
      var x = s.x, kap = Math.min(paylasimlik(x), kisi - doyan);
      if (x.p <= kalan && sec.every(function (y) { return y.x !== x; })) { sec.push({ x: x, q: 1 }); kalan -= x.p; doyan += kap; }
    });
    if (!sec.length) {
      var ucuz = adaylar(k).filter(yemek).sort(function (a, b) { return a.p - b.p; }).slice(0, 3);
      return cevap("Bu bütçeye (" + B.tl(toplam) + ") uyan bir yemek bulamadım. En uygun fiyatlı yemekler:" + alerjiNotu(k), ucuz);
    }
    // Kalan kişiler için en iyi yemeği tekrar
    while (doyan < kisi && sec[0].x.p <= kalan) { sec[0].q++; kalan -= sec[0].x.p; doyan += Math.min(paylasimlik(sec[0].x), kisi - doyan); }
    var ic = ad.filter(function (s) { return icecek(s.x); });
    for (var i = 0; i < ic.length && kalan > 0; i++) {
      var adet = Math.min(kisi, Math.floor(kalan / ic[i].x.p));
      if (adet > 0) { sec.push({ x: ic[i].x, q: adet }); kalan -= adet * ic[i].x.p; break; }
    }
    var tt = ad.filter(function (s) { return tatli(s.x) && s.x.p <= kalan; })[0];
    if (tt) { sec.push({ x: tt.x, q: 1 }); kalan -= tt.x.p; }
    var tut = toplam - kalan;
    var txt = kisi + " kişi" + (kisi > 1 ? "" : "") + ", " + B.tl(toplam) + " için örnek bir sipariş: " + sec.map(function (s) { return s.q + "× " + s.x.n; }).join(", ") + ". Toplam " + B.tl(tut) + "." + (kalan >= 50 ? " " + B.tl(kalan) + " artıyor." : "") + alerjiNotu(k);
    var oc = oneCikar(sec[0].x);
    return cevap(txt + (oc ? " " + oc : ""), sec.map(function (s) { return s.x; }));
  }

  // Asıl öneri: kategori, diyet, bütçe, terim ve kaçınmalara göre süzer, puanla sıralar
  function oner(k, haric) {
    var alg = alerjiNotu(k), tumu = adaylar(k, haric), aday = tumu.slice(), not = [], n = 3;
    var ic = icerikTerimleri(k);
    // Kategori / tür
    var katSerbest = true;
    if (k.kat != null) aday = aday.filter(function (x) { return x.c === k.kat; });
    else if (k.niyet.has("tatli")) aday = aday.filter(tatli);
    else if (k.niyet.has("icecek")) aday = aday.filter(icecek);
    else if (k.niyet.has("kahvalti")) aday = aday.filter(function (x) { return /kahvalt/.test(sade(katAdi(x) + " " + x.n)); });
    else {
      katSerbest = false;
      if (k.niyet.has("yemek") || k.niyet.has("doyurucu") || k.niyet.has("vej") || k.niyet.has("acisiz") || k.niyet.has("acili") || k.niyet.has("hafif") ||
        (k.butce && !k.niyet.has("yeni") && !k.niyet.has("sef") && !k.niyet.has("populer") && !ic.length)) aday = aday.filter(yemek);
    }
    // Diyet ve kaçınmalar
    var vejNot = "";
    if (k.niyet.has("vej")) {
      var etk = aday.filter(vejMi);
      if (etk.length) aday = etk.length >= 3 ? etk : etk.concat(aday.filter(function (x) { return !vejMi(x) && !etliMi(x); }));
      else { aday = aday.filter(function (x) { return !etliMi(x); }); if (aday.length) vejNot = " Menüde vejetaryen etiketi olan ürün yok; içeriğine göre et içermiyor görünenler bunlar, emin olmak için garsona sorun."; }
    }
    if (k.niyet.has("acisiz")) aday = aday.filter(function (x) { return !aciMi(x); });
    if (k.niyet.has("acili")) { var ac = aday.filter(aciMi); if (ac.length) aday = ac; else not.push("Menüde acılı olarak işaretli ürün bulamadım."); }
    if (k.niyet.has("hafif")) { var hf = aday.filter(hafifMi); if (hf.length) aday = hf; }
    if (k.olumsuz.length) aday = aday.filter(function (x) { return !olumsuzVar(x, k); });
    // Bütçe
    var lim = k.butce || null;
    if (lim) aday = aday.filter(function (x) { return x.p <= lim; });
    // İçerik terimleri: eşleşen varsa yalnızca onlar; menüde hiç geçmeyen ya da yalnızca tükenmiş üründe geçenler not edilir
    var bulunamayan = [], tukenen = [], esYazi = [];
    if (ic.length) {
      var es = aday.filter(function (x) { return terimEslesme(x, { terim: ic.map(function (i) { return k.terim[i]; }) }).s > 0; });
      ic.forEach(function (i) {
        var kl = k.terim[i];
        var menude = B.M.some(function (x) { return icerir(tumKelime(x), kl); }) || B.kat().some(function (c) { return icerir(kelimeler(c.ad), kl); });
        if (!menude) { bulunamayan.push(k.terimYazi[i]); return; }
        if (es.some(function (x) { return icerir(tumKelime(x), kl); })) { esYazi.push(k.terimYazi[i]); return; }
        B.M.forEach(function (x) { if ((x.st <= 0 || x.off) && icerir(metin(x).ad, kl) && tukenen.indexOf(x) < 0) tukenen.push(x); });
      });
      if (es.length) { aday = es; katSerbest = true; }
    }
    var sirali = sirala(aday, k);
    var list = cesitli(sirali, n, katSerbest);
    // Niyete göre giriş cümlesi
    var bas;
    if (k.niyet.has("yeni") && !esYazi.length) {
      var yeniler = sirali.filter(function (s2) { return yeniMi(s2.x); }).map(function (s2) { return s2.x; });
      if (yeniler.length) { list = yeniler.slice(0, n); bas = yeniler.length === 1 ? "Menüye yeni giren ürün:" : "Menüye yeni girenler:"; }
      else bas = "Şu an menüde yeni olarak işaretli ürün yok. En beğenilenlerden:";
    } else if (k.niyet.has("yorum")) bas = "Misafir puanları ve yorumlarına göre en beğenilenler:";
    else if (k.niyet.has("sef") && !esYazi.length) {
      var sefler = sirali.filter(function (s2) { return s2.x.sef; }).map(function (s2) { return s2.x; });
      if (sefler.length) { list = sefler.slice(0, n); bas = sefler.length === 1 ? "Şefin önerisi:" : "Şefin önerdikleri:"; }
      else bas = "İşletme şefin önerisi olarak bir ürün işaretlememiş. En beğenilenler:";
    } else if (k.niyet.has("populer")) bas = list.some(function (x) { return oz(x).pop; }) ? "Misafirlerin en çok tercih ettikleri:" : "Misafirlerin en çok beğendikleri:";
    else if (lim && !k.kisi) bas = B.tl(lim) + " ve altında en beğenilenler:";
    else if (esYazi.length) bas = "“" + esYazi.slice(0, 2).join(", ") + "” için bulduklarım:";
    else if (k.niyet.has("tatli") && k.kat == null) bas = "Tatlı için en çok beğenilenler bunlar.";
    else if (k.kat != null) bas = k.katAd + " için en beğenilenler:";
    else if (k.niyet.has("hafif")) bas = "Hafif bir şey isterseniz şunları öneririm.";
    else if (k.niyet.has("vej")) bas = "Et içermeyen seçenekler:";
    else if (k.niyet.has("acisiz")) bas = "Acısız seçenekler:";
    else if (k.niyet.has("acili")) bas = "Acı sevenler için:";
    else if (k.niyet.has("icecek")) bas = "En sevilen içecekler:";
    else if (k.niyet.has("kahvalti")) bas = "Kahvaltı için en beğenilenler:";
    else if (k.niyet.has("doyurucu")) bas = "Doyurucu bir şey için şunları öneririm:";
    else if (k.niyet.has("ucuz")) bas = "En uygun fiyatlı ve beğenilenler:";
    else if (haric && haric.size) bas = "Başka seçenekler:";
    else if (k.alerjen.size) bas = Array.from(k.alerjen).filter(function (a) { return B.ALG[a]; }).map(function (a) { return B.ALG[a][0]; }).join(", ") + " içermeyen seçenekler:";
    else bas = "Bugün sizin için seçtiklerim:";
    if (!esYazi.length && tukenen.length) bas = tukenen[0].n + " şu an maalesef tükendi. " + (list.length ? "Yerine şunları önerebilirim:" : "");
    else if (!esYazi.length && bulunamayan.length && (k.varMi || ic.length === bulunamayan.length)) bas = "Menüde “" + bulunamayan.slice(0, 2).join(", ") + "” geçen bir ürün bulamadım. " + (list.length ? (/beğenil|öneri|seçenek|için/.test(bas) && !/sizin için seçtiklerim/.test(bas) ? bas : "En beğenilenlerden:") : "");
    if (k.kisi >= 2 && list.some(function (x) { return paylasimlik(x) >= 2; })) not.push(k.kisi + " kişi için paylaşmalık olanları öne aldım.");
    var tercihOlumsuz = k.olumsuzYazi.filter(function (o, i) { var f = k.olumsuz[i]; return f !== "et" && f !== "etli" && !/^aci/.test(f) && !ALG_SOZ.some(function (p) { return f.indexOf(p[0].split(" ")[0]) === 0; }); });
    if (tercihOlumsuz.length) not.push("“" + tercihOlumsuz.slice(0, 2).join(", ") + "” içerenleri çıkardım; özel isteğinizi sepette ürün notuna da yazabilirsiniz.");
    if (!list.length) {
      var neden2 = k.alerjen.size || B.alerjiler().size ? "alerjilerinize uygun" : "";
      return cevap(((bulunamayan.length || tukenen.length) && !esYazi.length ? bas : "") + "Şu an bu isteğe uyan, stokta olan" + (neden2 ? " ve " + neden2 : "") + " ürün bulamadım." + (lim ? " Bütçeyi biraz artırırsanız tekrar bakabilirim." : "") + alg, []);
    }
    var oc = oneCikar(list[0]);
    var txt = bas + (oc ? " " + oc : "") + (not.length ? " " + not.join(" ") : "") + vejNot + alg;
    if (k.tibbi || k.alerjen.size) txt += " Ciddi bir alerjiniz varsa lütfen siparişten önce personele de söyleyin.";
    return cevap(txt.replace(/\s+/g, " ").trim(), list, { k: k });
  }

  // Ana giriş: soruya yerel cevap (yapay zekâ yoksa ya da cevap vermezse)
  var MOD_NIYET = ["ucuz", "hafif", "doyurucu"];
  var ANA_NIYET = ["yeni", "sef", "populer", "yorum", "hafif", "doyurucu", "tatli", "icecek", "vej", "acisiz", "acili", "ucuz", "genel", "kahvalti", "yemek"];
  function cevapla(q) {
    var k = coz(q), c, ic = icerikTerimleri(k);
    var ana = ANA_NIYET.filter(function (n) { return k.niyet.has(n); });
    var urunSoru = k.urun.length && !k.arama && (k.soruMu || k.niyet.has("icerik") || k.niyet.has("kalori") || k.niyet.has("secenek") || k.niyet.has("alerji") ||
      / (nasil|nedir|anlat|hakkinda|bilgi|tavsiye eder misin|guzel mi|iyi mi|ne kadar|kac |fiyat|kac kisilik)/.test(k.s) || k.t.length <= 3);
    if (!k.t.length) c = cevap("Ne yemek istediğinizi ya da neyi sevmediğinizi yazabilirsiniz.", []);
    else if (k.niyet.has("selam") && k.t.length <= 3) c = cevap("Merhaba! Ne yemek istersiniz? Hafif, doyurucu, tatlı ya da bütçenize göre öneri yapabilirim.", []);
    else if (k.niyet.has("tesekkur") && !ana.length && !ic.length) c = cevap("Rica ederim, afiyet olsun! Başka bir şey isterseniz buradayım.", []);
    else if ((k.niyet.has("wifi") || k.niyet.has("saat") || k.niyet.has("garson") || (k.niyet.has("hesap") && !k.butce)) && !ana.length && !k.urun.length) c = bilgiCevap(k);
    else if (k.niyet.has("eslesme") && (k.urun.length || B.sepet().length || / (ne icilir|ne icsem|ne icelim|yanina ne|yaninda ne|ne gider)/.test(k.s)))
      c = eslesmeCevap(k, k.urun[0] && !k.niyet.has("sepet") ? k.urun[0] : null);
    else if (urunSoru) c = urunBilgi(k.urun[0], k);
    else if (k.niyet.has("baska") && son && son.k && ana.every(function (n) { return MOD_NIYET.indexOf(n) >= 0; }) && !k.butce && !ic.length) {
      var y = Object.assign({}, son.k, { niyet: new Set(son.k.niyet), alerjen: new Set([].concat(Array.from(son.k.alerjen), Array.from(k.alerjen))) });
      if (k.niyet.has("ucuz")) { y.butce = Math.max(20, Math.min.apply(null, son.list.map(function (x) { return x.p; })) - 1); y.niyet.add("ucuz"); }
      if (k.niyet.has("hafif")) y.niyet.add("hafif");
      if (k.niyet.has("doyurucu")) y.niyet.add("doyurucu");
      c = oner(y, k.niyet.has("ucuz") ? null : son.gosterilen);
      if (!c.list.length) c = cevap(k.niyet.has("ucuz") ? "Bundan daha uygun fiyatlı bir seçenek bulamadım." : "Bu isteğe uyan başka bir ürün kalmadı. Farklı bir şey sormak ister misiniz?", []);
      else if (k.niyet.has("ucuz")) c.txt = c.txt.replace(/^[^:]*:/, "Daha uygun fiyatlı seçenekler:");
    } else if (k.niyet.has("alerji") && !k.alerjen.size && !ana.length && !ic.length) {
      c = cevap("Alerjenleri her ürünün altında görebilirsiniz. Üstteki “Alerjilerim” kısmından seçim yaparsanız uygun olmayanları işaretlerim, ben de önerirken dikkate alırım. Ciddi bir alerjiniz varsa lütfen garsona da söyleyin; mutfakta bulaşma riski olabilir.", []);
    } else if (k.butce && k.kisi >= 2) c = kombin(k);
    else if (k.niyet.has("sepet") && B.sepet().length) c = sepetTamamla(k);
    else if (!ana.length && !k.butce && !ic.length && !k.olumsuz.length && !k.alerjen.size && !k.kisi) {
      c = cevap((k.t.length > 2 ? "Bunu tam anlayamadım ama size en sevilenlerden iki öneri:" : "Size en sevilenlerden iki öneri:") + alerjiNotu(k), cesitli(sirala(adaylar(k), k), 2));
    } else c = oner(k);
    // Sohbette söylenen alerji menüdeki seçimde yoksa ekleme düğmesi
    if (k.tibbi && k.alerjen.size) {
      var eksik = Array.from(k.alerjen).filter(function (a) { return B.ALG[a] && !B.alerjiler().has(a); });
      if (eksik.length) c.aksiyon = (c.aksiyon || []).concat([{ ad: "“Alerjilerim”e ekle: " + eksik.map(function (a) { return B.ALG[a][0]; }).join(", "), eylem: "alerji", deger: eksik.join(",") }]);
    }
    if (c.list.length) {
      var gs = new Set(c.list.map(function (x) { return x.id; }));
      if (son && k.niyet.has("baska")) son.gosterilen.forEach(function (id) { gs.add(id); });
      son = { k: c.k || k, list: c.list, gosterilen: gs };
    }
    return c;
  }
  function sepetTamamla(k) {
    var cart = B.sepet().map(function (l) { return B.byId(l.id); }), sp = new Set(cart.map(function (x) { return x.id; }));
    var varYemek = cart.some(yemek), varIcecek = cart.some(icecek), varTatli = cart.some(tatli), list = [], p = [];
    var en = function (f) { var s = sirala(adaylar(k, sp).filter(f), k)[0]; return s ? s.x : null; };
    var yi = cart.reduce(function (a, x) { return a.concat(B.yanina(x.yi, [x.id]).filter(function (y) { return uygun(y, k); })); }, []);
    if (yi.length) { list.push(yi[0]); p.push("işletmenin eşleştirdiği " + yi[0].n); }
    if (!varYemek) { var a = en(yemek); if (a && list.indexOf(a) < 0) { list.push(a); p.push("bir ana yemek"); } }
    if (!varIcecek) { var b = en(icecek); if (b && list.indexOf(b) < 0) { list.push(b); p.push("bir içecek"); } }
    if (!varTatli) { var c = en(tatli); if (c && list.indexOf(c) < 0) { list.push(c); p.push("bir tatlı"); } }
    if (!list.length) return cevap("Sepetiniz gayet tamam görünüyor. Afiyet olsun!", []);
    p = p.slice(0, 3);
    var liste = p.length > 1 ? p.slice(0, -1).join(", ") + " ve " + p[p.length - 1] : p[0];
    return cevap("Sepetinizi tamamlamak için " + liste + " önerebilirim:" + alerjiNotu(k), list.slice(0, 3));
  }

  // ---------- Yapay zekâ (sunucu fonksiyonu) ----------
  function yzAcik() {
    var C = window.AMCanli;
    return !!(B.canli && !B.onizleme && yzDurum !== "yok" && C && C.sb && C.sb.functions && typeof C.sb.functions.invoke === "function" && C.isletmeId && (B.ayar() || {}).asistan_yz !== false);
  }
  function yapayZeka(q) {
    var C = window.AMCanli;
    var govde = {
      isletme: C.isletmeId, soru: q,
      gecmis: gecmis.slice(-9, -1).map(function (g) { return { rol: g.r, metin: g.t.slice(0, 600) }; }),
      sepet: B.sepet().map(function (l) { return { id: l.id, q: l.q }; }),
      alerjiler: Array.from(B.alerjiler())
    };
    var zaman = new Promise(function (r) { setTimeout(function () { r({ zamanAsimi: true }); }, 25000); });
    return Promise.race([C.sb.functions.invoke("menu-asistan", { body: govde }), zaman]).then(function (r) {
      if (!r || r.zamanAsimi) { if (++yzHata >= 2) yzDurum = "yok"; return null; }
      if (r.error) {
        var st = r.error.context && r.error.context.status;
        if (st === 404 || st === 401 || st === 403 || st === 501) yzDurum = "yok"; else if (++yzHata >= 2) yzDurum = "yok";
        return null;
      }
      var d = r.data || {};
      if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = {}; } }
      if (d.ai !== true || typeof d.metin !== "string" || !d.metin.trim()) { if (d.kapali) yzDurum = "yok"; return null; }
      yzDurum = "var"; yzHata = 0;
      // Öneriler yerelde yeniden süzülür: menüde olmayan, tükenen, satış dışı ya da sorudaki/seçili alerjilere uymayan çıkar
      var k = coz(q);
      var list = (Array.isArray(d.oneriler) ? d.oneriler : []).map(Number).map(function (id) { return B.M.find(function (x) { return x.id === id; }); })
        .filter(function (x, i, a) { return x && uygun(x, k) && a.indexOf(x) === i; }).slice(0, 4);
      var c = cevap(d.metin.trim().slice(0, 1500), list, { ai: true, k: k });
      var eksik = Array.from(k.alerjen).filter(function (a) { return B.ALG[a] && !B.alerjiler().has(a); });
      if (eksik.length) c.aksiyon = [{ ad: "“Alerjilerim”e ekle: " + eksik.map(function (a) { return B.ALG[a][0]; }).join(", "), eylem: "alerji", deger: eksik.join(",") }];
      return c;
    }, function () { if (++yzHata >= 2) yzDurum = "yok"; return null; });
  }

  // ---------- Sunucu özeti ----------
  function ozetYukle() {
    var C = window.AMCanli;
    if (!B.canli) { if (!ozetZaman) { ozet = demoOzet(); ozetZaman = Date.now(); } return Promise.resolve(); }
    if (!C || !C.sb || !C.isletmeId) return Promise.resolve();
    if (ozetSoz) return ozetSoz;
    if (Date.now() - ozetZaman < 600000) return Promise.resolve();
    ozetSoz = Promise.resolve(C.sb.rpc("asistan_ozet", { p_isletme: C.isletmeId })).then(function (r) {
      if (r && !r.error && r.data && typeof r.data === "object" && r.data.u) ozet = r.data;
      ozetZaman = Date.now();
    }, function () { ozetZaman = Date.now(); }).then(function () { ozetSoz = null; });
    return ozetSoz;
  }
  // Demo: yerel siparişlerden en çok sipariş edilenler ve puan yorumları
  function demoOzet() {
    var u = {}, say = {};
    try {
      (B.siparisler() || []).forEach(function (o) { (o.items || []).forEach(function (i) { if (!i.x) say[i.id] = (say[i.id] || 0) + (+i.q || 1); }); });
      Object.keys(say).sort(function (a, b) { return say[b] - say[a]; }).slice(0, 5).forEach(function (id, i) { u[id] = { pop: i + 1 }; });
    } catch (e) {}
    return { u: u };
  }

  // ---------- Görünüm ----------
  var CSS = "#sh-ai .m{white-space:pre-line}" +
    "#sh-ai .m .sug{align-items:center}" +
    "#sh-ai .m .sug .sg-tx{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1 1 auto;white-space:normal}" +
    "#sh-ai .m .sug button{flex:none}" +
    "#sh-ai .m .sug .neden{display:block;font-size:12.5px;line-height:1.35;color:var(--mute,#6b5f56);white-space:normal}" +
    "#sh-ai .m.yaziyor{display:inline-flex;gap:5px;align-items:center;padding:12px 14px;min-height:40px}" +
    "#sh-ai .m.yaziyor i{width:7px;height:7px;border-radius:50%;background:var(--mute,#6b5f56);opacity:.35;animation:pqYaz 1.1s infinite ease-in-out}" +
    "#sh-ai .m.yaziyor i:nth-child(2){animation-delay:.18s}#sh-ai .m.yaziyor i:nth-child(3){animation-delay:.36s}" +
    "@keyframes pqYaz{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:.9;transform:translateY(-3px)}}" +
    "@media (prefers-reduced-motion:reduce){#sh-ai .m.yaziyor i{animation:none;opacity:.6}}" +
    "#sh-ai .m .aksiyon{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}" +
    "#sh-ai .m .aksiyon button{border:1px solid var(--line,#eadfd4);background:var(--card,#fff);color:var(--ink,#1f1915);border-radius:99px;padding:7px 12px;font-size:13.5px;font-weight:600;min-height:36px}" +
    "#sh-ai .m.yz .imza{display:block;margin-top:6px;font-size:11.5px;color:var(--mute,#6b5f56);letter-spacing:.01em}";
  function stilEkle() {
    if (document.getElementById("asistan-css")) return;
    var st = document.createElement("style"); st.id = "asistan-css"; st.textContent = CSS;
    document.head.appendChild(st);
  }
  function mesaj(kim, c) {
    var kutu = document.getElementById("msgs"); if (!kutu) return null;
    var d = document.createElement("div");
    d.className = "m " + kim + (c && c.ai ? " yz" : "");
    d.textContent = c.txt;
    (c.list || []).forEach(function (x) {
      var s = document.createElement("div"), ne = neden(x, c.k);
      s.className = "sug";
      s.innerHTML = '<span class="sg-tx"><span>' + B.esc(x.n) + " · " + B.tl(x.p) + " · " + ((+x.rc || 0) > 0 ? "★" + (+x.r).toFixed(1).replace(".", ",") : "Yeni") + "</span>" +
        (ne ? '<small class="neden">' + B.esc(ne) + "</small>" : "") + '</span><button data-add="' + B.esc(x.id) + '" data-kaynak="asistan"' + (B.onizleme ? " disabled" : "") +
        ' aria-label="' + B.esc(x.n) + ' sepete ekle">Sepete ekle</button>';
      d.appendChild(s);
    });
    if (c.aksiyon && c.aksiyon.length) {
      var a = document.createElement("div"); a.className = "aksiyon";
      a.innerHTML = c.aksiyon.map(function (e) { return '<button type="button" data-asi="' + B.esc(e.eylem) + '" data-deger="' + B.esc(e.deger || "") + '">' + B.esc(e.ad) + "</button>"; }).join("");
      d.appendChild(a);
    }
    if (c.ai) { var im = document.createElement("small"); im.className = "imza"; im.textContent = "Yapay zekâ ile hazırlandı · menü ve işletmenin bilgilerine dayanır"; d.appendChild(im); }
    kutu.appendChild(d);
    try { d.scrollIntoView({ block: "end" }); } catch (e) {}
    return d;
  }
  function yaziyor() {
    var kutu = document.getElementById("msgs"); if (!kutu) return { remove: function () {} };
    var d = document.createElement("div"); d.className = "m a yaziyor"; d.setAttribute("aria-label", "Asistan yazıyor");
    d.innerHTML = "<i></i><i></i><i></i>"; kutu.appendChild(d);
    try { d.scrollIntoView({ block: "end" }); } catch (e) {}
    return d;
  }
  // Hızlı sorular: menüye ve sepete göre
  function hizliSorular() {
    var M = B.M.filter(function (x) { return B.ok(x); }), q = ["Bana ne önerirsin?"];
    if (M.some(yeniMi)) q.push("Yeni ne var?");
    if (M.some(function (x) { return x.sef; })) q.push("Şefin önerisi ne?");
    q.push(B.sepet().length ? "Yanına ne içilir?" : "En çok ne sevilir?");
    q.push("Hafif bir şey", "Tatlı öner", "Et yemiyorum", "Acı sevmem");
    return q;
  }
  function hizliCiz() {
    var el = document.getElementById("quick"); if (!el) return;
    el.innerHTML = hizliSorular().map(function (q) { return '<button type="button" data-q="' + B.esc(q) + '">' + B.esc(q) + "</button>"; }).join("");
  }
  function selam() {
    var M = B.M.filter(function (x) { return B.ok(x); }), y = M.filter(yeniMi), s = M.filter(function (x) { return x.sef; });
    var t = "Merhaba! Ne yemek istediğinizi, neyi sevmediğinizi ya da bütçenizi yazın; menüden size uygun olanları gerekçesiyle önereyim. Yalnızca stokta olanları öneririm.";
    if (y.length) t += " Bu arada menüde yeni: " + y.slice(0, 2).map(function (x) { return x.n; }).join(", ") + ".";
    else if (s.length) t += " Şefin önerisi: " + s[0].n + ".";
    return t;
  }

  var bekliyor = false, selamlandi = false;
  function selamla() { if (selamlandi || !B) return; selamlandi = true; mesaj("a", { txt: selam() }); }
  // İşletme bilgisi, garson, hesap, selam ve teşekkür yerelde cevaplanır (yapay zekâya gitmez)
  function yerelYeter(q) {
    var k = coz(q), bilgi = ["wifi", "saat", "garson", "hesap", "selam", "tesekkur"];
    var n = Array.from(k.niyet);
    return n.length > 0 && n.every(function (x) { return bilgi.indexOf(x) >= 0; }) && !k.urun.length && !icerikTerimleri(k).length;
  }
  function sor(q) {
    q = String(q == null ? "" : q).replace(/\s+/g, " ").trim().slice(0, 300);
    if (!q || !B) return Promise.resolve();
    selamla();
    mesaj("u", { txt: q });
    gecmis.push({ r: "u", t: q });
    var gosterSon = function (c) {
      mesaj("a", c); gecmis.push({ r: "a", t: c.txt + (c.list.length ? " [" + c.list.map(function (x) { return x.n; }).join(", ") + "]" : "") });
      if (gecmis.length > 20) gecmis = gecmis.slice(-20);
      hizliCiz();
    };
    var bekle = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    if (yzAcik() && !bekliyor && !yerelYeter(q)) {
      bekliyor = true;
      var yz = yaziyor();
      return Promise.race([ozetYukle(), bekle(1200)]).then(function () { return yapayZeka(q); }).then(function (c) {
        yz.remove(); bekliyor = false;
        if (c) { son = c.list.length ? { k: coz(q), list: c.list, gosterilen: new Set(c.list.map(function (x) { return x.id; })) } : son; gosterSon(c); }
        else gosterSon(cevapla(q));
      }, function () { yz.remove(); bekliyor = false; gosterSon(cevapla(q)); });
    }
    return Promise.race([ozetYukle(), bekle(600)]).then(function () { return bekle(250); }).then(function () { gosterSon(cevapla(q)); });
  }

  function kur(bag) {
    B = bag;
    if (!B.siparisler) B.siparisler = function () { return []; };
    stilEkle();
    var not = document.querySelector("#sh-ai .sf .small");
    if (not) not.textContent = "Öneriler menüye, misafir puanlarına ve işletmenin notlarına dayanır. Alerjiniz varsa lütfen personele de danışın.";
    hizliCiz();
    if (!kurulu) {
      kurulu = true;
      // Karşılama ilk açılışta (canlıda menü o zamana kadar yüklenmiş olur; yeni ürünleri anabilir)
      var ai = document.getElementById("aiBtn");
      if (ai) ai.addEventListener("click", function () { selamla(); hizliCiz(); ozetYukle(); setTimeout(function () { var i = document.getElementById("askIn"); if (i && window.matchMedia && matchMedia("(pointer:fine)").matches) i.focus(); }, 60); });
      var kutu = document.getElementById("msgs");
      if (kutu) kutu.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-asi]"); if (!b) return;
        if (b.dataset.asi === "garson" && B.garson) B.garson();
        else if (b.dataset.asi === "alerji" && B.alerjiEkle) { B.alerjiEkle(b.dataset.deger.split(",").filter(Boolean)); b.disabled = true; b.textContent = "Alerjilerime eklendi"; }
      });
    }
    return { sor: sor, cevapla: cevapla, hizliCiz: hizliCiz };
  }

  window.PQ_ASISTAN = {
    kur: kur, rozetler: rozetler, yeniMi: yeniMi,
    // testler ve panel için
    _coz: function (q) { return coz(q); },
    _cevapla: function (q) { var c = cevapla(q); return { txt: c.txt, ids: c.list.map(function (x) { return x.id; }), aksiyon: c.aksiyon || null }; },
    _ozet: function (o) { if (o) { ozet = o; ozetZaman = Date.now(); } return ozet; },
    _sifirla: function () { son = null; gecmis = []; yzDurum = "?"; yzHata = 0; },
    _yz: function () { return yzDurum; },
    sade: sade
  };
})();
