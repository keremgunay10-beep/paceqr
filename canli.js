// =====================================================================
// PaceQR · Canlı bağlantı katmanı (Supabase)
//
// Ekranlardaki "ORTAK DEMO VERİSİ" bloğu (AM) veriyi localStorage'a yazar.
// ayarlar.js'te Supabase adresi ve anahtarı varsa bu dosya AM'nin
// get / set / onChange / init işlevlerini Supabase'e bağlar:
//   - AM.get  : bellekteki son veriyi verir (anında, beklemeden)
//   - AM.set  : önceki hâliyle karşılaştırır, yalnızca değişen kayıtları gönderir
//   - Realtime: başka cihazdaki değişiklik gelince belleği günceller ve
//               ekranın onChange dinleyicisini çağırır
// Ayar boşsa hiçbir şeye dokunmaz; demo modu aynen çalışır.
//
// Kullanım (HTML'de, ana <script>'ten ÖNCE):
//   <script src="ayarlar.js"></script>
//   <script src="canli.js" data-rol="musteri"></script>   (ya da data-rol="personel")
// =====================================================================
// Ürün seçenekleri (SQL 15): kalemdeki "o" sunucuda [{g:"Boy",a:"Büyük",f:20}], müşteri gönderirken [[grup, seçenek]].
// Tüm ekranlar seçimin yazısını buradan alır (demo modunda da tanımlıdır).
window.PQ_SEC = function (it, urun) {
  var o = it && Array.isArray(it.o) ? it.o : [];
  return o.map(function (x) {
    if (Array.isArray(x)) {
      var g = urun && Array.isArray(urun.sec) ? urun.sec[x[0]] : null, op = g && Array.isArray(g.ops) ? g.ops[x[1]] : null;
      return op ? String(op.ad || "") : "";
    }
    return x && x.a ? String(x.a) : "";
  }).filter(Boolean).join(", ");
};
(function () {
  "use strict";
  var AYAR = window.AKILLIMASA_AYAR || {};
  var betik = document.currentScript;
  var rol = (betik && betik.dataset.rol) || "musteri";
  // Bazı uygulamalar bağlantıdaki "&" işaretini "&amp;" olarak kopyalar; adresi düzelt
  if (/&amp;|%26amp%3B/i.test(location.search)) {
    try { history.replaceState(null, "", location.pathname + location.search.replace(/&amp;|%26amp%3B/gi, "&") + location.hash); } catch (e) {}
  }
  var q = new URLSearchParams(location.search.replace(/&amp;|%26amp%3B/gi, "&"));
  // Güvenlik: Supabase kütüphanesi sabit sürüm olarak sitenin kendisinden yüklenir (dış CDN'e bağımlılık yok).
  // Yalnızca dosyadan açılan yerel testlerde (file://) CDN adresi kullanılır; testler onu sahte istemciyle yanıtlar.
  var SUPABASE_JS = location.protocol === "file:"
    ? "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"
    : "vendor/supabase-js-2.120.1.js";
  var TABLO = { menu: "menu_urunleri", orders: "siparisler", events: "olaylar" };
  var OLAY_SINIRI = 1000; // yoğun günde de açık masaların ödeme/çağrı olayları bellekte kalsın

  var C = (window.AMCanli = {
    aktif: !!(AYAR.supabaseUrl && AYAR.anahtar),
    rol: rol,
    isletmeSlug: q.get("isletme") || AYAR.isletme || "",
    masa: +q.get("masa") || null,
    // Kopyalarken eklenen tırnak, boşluk vb. temizlenir (anahtar yalnızca harf/rakam)
    masaAnahtari: (q.get("k") || "").replace(/[^0-9a-z]/gi, "").toLowerCase(),
    // Panelden açılan salt okunur menü önizlemesi (sipariş verilemez, masaya oturulmaz)
    onizleme: rol === "musteri" && q.get("onizleme") === "1",
    durum: "kapali", // kapali | baglaniyor | canli | hata
    bagla: function () {}
  });

  // ---------- Yetki matrisi (sunucuda SQL 11; varsayılanlar ikisinde aynı olmalı) ----------
  // [anahtar, grup, ad, açıklama, kasa, garson, mutfak]. Yönetici her şeyi yapar.
  // Şubenin yöneticisi kasa / garson / mutfak için açıp kapatır (isletmeler.ayarlar.yetkiler).
  C.YETKILER = [
    ["hazirla", "Sipariş ve mutfak", "Siparişi hazırlama", "Mutfak ekranında Başla, Hazır ve kalem işaretleme", 1, 1, 1],
    ["servis", "Sipariş ve mutfak", "Servis edildi", "Siparişi masaya teslim edildi olarak işaretleme", 1, 1, 1],
    ["iptal", "Sipariş ve mutfak", "Kalem ve sipariş iptali", "İptal edilen kalem adisyondan düşer, stoğu geri eklenir", 1, 0, 1],
    ["onay", "Sipariş ve mutfak", "Sipariş onayı", "Onay bekleyen siparişi kabul ya da ret, masayı onaylı açma", 1, 1, 0],
    ["cagri", "Salon ve kasa", "Çağrılar", "Garson çağrısını ve hesap isteğini üstlenme, kapatma", 1, 1, 1],
    ["masa", "Salon ve kasa", "Masa yönetimi", "Masayı siparişe kapatma ya da açma, masayı boşaltma", 1, 1, 0],
    ["odeme", "Salon ve kasa", "Ödeme ve adisyon", "Ödeme alma (nakit, kart, yemek kartı) ve adisyonu kapatma", 1, 1, 0],
    ["tukendi", "Stok", "Tükendi işareti", "Ürünü menüde tükendi yapma ya da yeniden satışa açma", 1, 1, 1],
    ["stok", "Stok", "Stok girişi ve sayım", "Stok girişi, sayım, fire ve günü başlatma", 1, 0, 1],
    ["rapor", "Raporlar", "Satış raporları", "Satış ve ürün raporları, doluluk ve hizmet hızı", 0, 0, 0]
  ];
  var YETKI_SUTUN = { kasa: 4, garson: 5, mutfak: 6 };
  C.yetkiVarsayilan = function (r, k) {
    if (r === "yonetici") return true;
    for (var i = 0; i < C.YETKILER.length; i++) if (C.YETKILER[i][0] === k) return !!(YETKI_SUTUN[r] && C.YETKILER[i][YETKI_SUTUN[r]]);
    return false;
  };
  C.yetkiAdi = function (k) {
    for (var i = 0; i < C.YETKILER.length; i++) if (C.YETKILER[i][0] === k) return C.YETKILER[i][2];
    return "";
  };
  // Bu ekrandaki kişinin, aktif şubedeki rolüne göre bu yetkisi var mı? Demo modunda her şey açık.
  // Rol henüz bilinmiyorsa (giriş sürüyor) hayır; sunucu da aynı kuralı uygular.
  C.yetki = function (k, r) {
    if (!C.aktif) return true;
    r = r || C.rol;
    if (r === "yonetici") return true;
    if (!YETKI_SUTUN[r]) return false;
    var m = C.isletme && C.isletme.ayarlar && C.isletme.ayarlar.yetkiler, v = m && m[r] && m[r][k];
    return typeof v === "boolean" ? v : C.yetkiVarsayilan(r, k);
  };

  if (!C.aktif) return; // DEMO modu
  if (AYAR.ortam === "test") (function (fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn();
  })(function () {
    var r = document.createElement("div");
    r.textContent = "TEST ORTAMI";
    r.style.cssText = "position:fixed;top:0;right:0;z-index:9998;padding:2px 8px;font:600 11px/1.6 sans-serif;background:#f59e0b;color:#000;pointer-events:none";
    document.body.appendChild(r);
  });

  // ---------- küçük yardımcılar ----------
  var kopya = function (x) { return JSON.parse(JSON.stringify(x)); };
  var ayni = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var hazirDom = function (fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn();
  };

  // Ekranın altında ince bir durum satırı (yalnızca sorun olduğunda görünür)
  var serit = null;
  function durumYaz(metin) {
    hazirDom(function () {
      if (!serit) {
        serit = document.createElement("div");
        serit.setAttribute("aria-live", "polite");
        serit.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9999;padding:6px 12px;font:300 13px/1.4 inherit;" +
          "background:var(--ink,#111);color:var(--bg,#fff);text-align:center;border-radius:0";
        document.body.appendChild(serit);
      }
      serit.textContent = metin || "";
      serit.hidden = !metin;
    });
  }

  function betikYukle(src) {
    return new Promise(function (ok, hata) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = function () { hata(new Error("Supabase kütüphanesi yüklenemedi")); };
      document.head.appendChild(s);
    });
  }

  // ---------- sunucu hata kodlarını Türkçe mesaja çevir ----------
  var HATALAR = [
    ["stok_yetersiz", "Bir ürün az önce tükendi, sipariş alınamadı. Lütfen sepeti kontrol edin."],
    ["masa_oturumu_kapali", "Bu masanın hesabı kapandı. Yeni sipariş için masadaki QR'ı tekrar okutun (ya da sayfayı yenileyin)."],
    ["masa_siparise_kapali", "Bu masa şu an siparişe kapalı. Lütfen garsondan yardım isteyin."],
    ["isletme_askida", "PaceQR aboneliği askıda olduğu için yeni sipariş alınamıyor. PaceQR ekibiyle iletişime geçin."],
    ["adisyon_kapali", "Bu masanın hesabı kapanmış."],
    ["cok_hizli", "Çok kısa sürede çok fazla istek gönderildi. Lütfen bir dakika sonra tekrar deneyin."],
    ["adet_gecersiz", "Sepetteki adetleri kontrol edin."],
    ["cok_fazla_kalem", "Sepette çok fazla kalem var; siparişi ikiye bölün."],
    ["yalnizca_yonetici", "Bu işlemi yalnızca yönetici yapabilir."],
    ["yetki_yok", "Bu işlem için yetkiniz yok."],
    ["kullanici_yok", "Bu e-postayla kayıtlı bir hesap yok. Kişi önce giriş ekranında \"Hesap oluştur\" ile kaydolmalı."],
    ["baska_isletmede", "Bu hesap başka bir işletmeye bağlı."],
    ["son_yonetici", "İşletmede en az bir yönetici kalmalı."],
    ["acik_adisyon_var", "Bu masada kapanmamış adisyon var. Önce hesabı kapatın."],
    ["kategori_gecersiz", "Kategori listesi geçersiz."],
    ["rol_gecersiz", "Geçersiz rol."],
    ["masa_yok", "Masa bulunamadı."],
    ["eposta_gecersiz", "E-posta adresini kontrol edin."],
    ["eposta_onayli_degil", "Önce e-postanıza gelen onay bağlantısına tıklayın, sonra tekrar giriş yapın."],
    ["zaten_isletmede", "Bu hesap zaten bir işletmeye bağlı."],
    ["sube_yetkisi_yok", "Bu şubede çalışmıyorsunuz. Şube listesini yenileyip tekrar deneyin."],
    ["sube_siniri", "Bir hesapla en fazla 50 şube yönetilebilir."],
    ["sube_gunluk_sinir", "Bir günde en fazla 5 şube açılabilir. Yarın tekrar deneyin."],
    ["slug_kullanimda", "Bu bağlantı adı kullanılıyor; başka bir ad deneyin."],
    ["slug_gecersiz", "Bağlantı adı 3-40 karakter olmalı; yalnızca küçük harf, rakam ve tire kullanın."],
    ["masa_sayisi_gecersiz", "Masa sayısı 1 ile 300 arasında olmalı."],
    ["renk_gecersiz", "Renk kodu geçersiz."],
    ["kdv_gecersiz", "KDV oranı 0 ile 50 arasında olmalı."],
    ["logo_gecersiz", "Logo yüklenemedi."],
    ["saat_gecersiz", "Çalışma saatlerini SS:DD biçiminde yazın."],
    ["ayar_cok_uzun", "Ayarlar çok uzun."],
    ["neden_gecersiz", "Geçersiz stok hareketi."],
    ["urun_yok", "Ürün bulunamadı."],
    ["plan_yok", "Bu plan artık sunulmuyor."],
    ["calisan_yok", "Çalışan bulunamadı."],
    ["tarih_araligi_gecersiz", "Tarih aralığını kontrol edin (en fazla 400 gün)."],
    ["ad_bos", "Ad boş olamaz."],
    ["giris_gerekli", "Önce giriş yapın."],
    ["onay_beklemiyor", "Bu sipariş artık onay beklemiyor; başka biri işlem yapmış olabilir."],
    ["onay_bekliyor", "Bu sipariş garson onayı bekliyor. Önce garson ekranından ya da panelden onaylayın."],
    ["siparis_yok", "Sipariş bulunamadı."],
    ["kapasite_gecersiz", "Kapasite 1 ile 60 kişi arasında olmalı."],
    ["bolge_cok_uzun", "Bölge adı en fazla 40 karakter olabilir."],
    ["masa_sec", "Önce masa seçin."],
    ["cok_fazla_masa", "Tek seferde en fazla 500 masa değiştirilebilir."],
    ["liste_bos", "Değiştirilecek ürün yok."],
    ["liste_cok_uzun", "Tek seferde en fazla 500 ürün girilebilir."],
    ["onay_tutar_gecersiz", "Onay tutarı 0 ile 1.000.000 ₺ arasında olmalı."],
    ["onay_gecersiz", "Sipariş onayı ayarı geçersiz."],
    ["cagri_ustlenildi", "Bu çağrıyı başka biri üstlendi."],
    ["cagri_baskasinda", "Bu çağrı başka birinde; yalnızca üstlenen kişi ya da yönetici bırakabilir."],
    ["cagri_kapali", "Bu çağrı kapanmış."],
    ["cagri_yok", "Çağrı bulunamadı."],
    ["hedef_gecersiz", "Hazırlık hedefi 1-240 dk, çağrı yanıtı hedefi 1-60 dk olmalı."],
    ["kalem_degistirilemez", "Sipariş kalemlerini (ürün, adet, fiyat) ve masayı yalnızca yönetici düzeltebilir."],
    ["durum_gecersiz", "Sipariş bu duruma getirilemez."],
    ["yetki_gecersiz", "Yetki tablosu kaydedilemedi. Sayfayı yenileyip tekrar deneyin."],
    ["yedek_baska_isletme", "Bu yedek başka bir işletmeye ya da şubeye ait. Yalnızca bu şubeden indirilen yedek geri yüklenebilir."],
    ["yedek_menu_bos", "Yedekte menü yok; menü geri yüklenemez."],
    ["yedek_ayar_yok", "Bu yedekte işletme ayarları yok (eski biçim). Menü ve masalar geri yüklenebilir."],
    ["yedek_maliyet_yok", "Bu yedekte ürün maliyetleri yok."],
    ["yedek_masa_yok", "Bu yedekte masa listesi yok."],
    ["yedek_kayit_yok", "Bu yedekte çalışan, maaş ya da gelir-gider kaydı yok."],
    ["yedek_cok_buyuk", "Yedek dosyası çok büyük."],
    ["bolum_secilmedi", "Geri yüklenecek en az bir bölüm seçin."],
    ["yedek_gecersiz", "Yedek dosyası okunamadı ya da bozuk. PaceQR panelinden indirilen dosyayı seçin."],
    ["secenek_eksik", "Bu üründe zorunlu bir seçim eksik (ör. boy). Ürünü sepetten çıkarıp seçimle yeniden ekleyin."],
    ["secenek_gecersiz", "Ürün seçenekleri değişmiş. Ürünü sepetten çıkarıp yeniden ekleyin."],
    ["odenecek_kalem_yok", "Bu masada ödenecek kalem kalmadı; hesap başka bir cihazdan az önce alınmış olabilir."],
    ["odenmemis_kalem_var", "Önce kalan tutarı ödendi işaretleyin."],
    ["kalem_listesi_gecersiz", "Ödenecek kalem listesi geçersiz. Sayfayı yenileyip tekrar deneyin."],
    ["deadlock detected", "Aynı anda çok işlem geldi. Lütfen tekrar deneyin."],
    ["Invalid login credentials", "E-posta ya da şifre hatalı."],
    ["Email not confirmed", "E-posta adresiniz henüz onaylanmamış. Gelen kutunuzdaki bağlantıya tıklayın."],
    ["User already registered", "Bu e-postayla zaten bir hesap var. Giriş yapın ya da şifrenizi sıfırlayın."],
    ["Password should be", "Şifre en az 8 karakter olmalı."],
    ["rate limit", "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin."],
    ["row-level security", "Bu işlem için yetkiniz yok."],
    ["duplicate key", "Bu numara zaten kullanılıyor."],
    ["Failed to fetch", "İnternet bağlantısı yok gibi görünüyor."]
  ];
  // Şube değiştir (personel): sunucuda bu cihazın şubesi değişir, aynı tarayıcıdaki diğer PaceQR sekmeleri de yenilenir
  var SUBE_ANAHTAR = "paceqr.sube";
  C.subeler = [];
  C.subeSec = function (id) {
    return C.rpc("isletme_sec", { p_isletme: id }).then(function () {
      try { localStorage.setItem(SUBE_ANAHTAR, id + "|" + Date.now()); } catch (e) {}
      location.reload();
    });
  };
  window.addEventListener("storage", function (e) {
    if (e.key !== SUBE_ANAHTAR || !e.newValue || rol !== "personel" || !C.isletmeId) return;
    if (e.newValue.split("|")[0] !== C.isletmeId) location.reload();
  });

  C.hataMesaji = function (h) {
    var m = String((h && (h.message || h.details)) || h || "");
    var y = /yetki_yok:([a-z_]+)/.exec(m);
    if (y) return "Bu işlem için yetkiniz yok" + (C.yetkiAdi(y[1]) ? " (" + C.yetkiAdi(y[1]) + ")" : "") +
      ". Yönetici, panelde Kullanıcılar ve yetkiler sayfasından açabilir.";
    for (var i = 0; i < HATALAR.length; i++) if (m.indexOf(HATALAR[i][0]) >= 0) return HATALAR[i][1];
    return "İşlem kaydedilemedi. (" + m.slice(0, 80) + ")";
  };

  // ---------- personel girişi (mutfak / panel) ----------
  function girisFormu(sb, mesaj) {
    return new Promise(function (bitti) {
      hazirDom(function () {
        var d = document.createElement("div");
        d.style.cssText = "position:fixed;inset:0;z-index:10000;display:grid;place-items:center;background:var(--bg,#000);color:var(--ink,#fff)";
        var alan = "display:block;width:100%;margin:6px 0 14px;padding:10px 12px;font:300 16px inherit;background:transparent;" +
          "color:inherit;border:1px solid var(--line,#444);border-radius:0";
        d.innerHTML =
          '<form style="width:min(340px,90vw);font-weight:300">' +
          '<h2 style="margin:0 0 4px;font-weight:400;font-size:22px">PaceQR · Personel girişi</h2>' +
          '<p style="margin:0 0 18px;color:var(--mute,#999);font-size:14px">' + (mesaj || "Mutfak ekranını açmak için giriş yapın.") + "</p>" +
          '<label style="font-size:13px">E-posta<input name="e" type="email" autocomplete="username" required style="' + alan + '"></label>' +
          '<label style="font-size:13px">Şifre<input name="s" type="password" autocomplete="current-password" required style="' + alan + '"></label>' +
          '<button style="width:100%;padding:12px;font:400 16px inherit;background:var(--ink,#fff);color:var(--bg,#000);border:0;border-radius:0">Giriş yap</button>' +
          '<button type="button" class="kayit" style="width:100%;margin-top:8px;padding:10px;font:400 14px inherit;background:transparent;color:inherit;border:1px solid var(--line,#444);border-radius:0">Hesabım yok, hesap oluştur</button>' +
          '<p class="h" style="min-height:20px;margin:10px 0 0;font-size:13px;color:var(--red,#d33)"></p></form>';
        document.body.appendChild(d);
        var f = d.querySelector("form"), kayit = false;
        var yaz = function (t) { f.querySelector(".h").textContent = t; };
        f.querySelector(".kayit").onclick = function () {
          kayit = !kayit; yaz("");
          f.querySelector("h2").textContent = kayit ? "PaceQR · Personel hesabı oluştur" : "PaceQR · Personel girişi";
          f.querySelector("button:not(.kayit)").textContent = kayit ? "Hesap oluştur" : "Giriş yap";
          this.textContent = kayit ? "Hesabım var, giriş yap" : "Hesabım yok, hesap oluştur";
          f.s.setAttribute("autocomplete", kayit ? "new-password" : "current-password");
        };
        f.onsubmit = function (e) {
          e.preventDefault(); yaz("");
          var email = f.e.value.trim(), sifre = f.s.value;
          if (kayit) {
            if (sifre.length < 8) { yaz("Şifre en az 8 karakter olmalı."); return; }
            sb.auth.signUp({ email: email, password: sifre, options: { emailRedirectTo: location.href.split("#")[0] } }).then(function (r) {
              if (r.error) { yaz("Hesap oluşturulamadı: " + r.error.message); return; }
              if (!r.data.session) { yaz("Hesap oluşturuldu. E-postanıza gelen onay bağlantısına tıklayın, sonra yöneticinize e-postanızı iletin."); return; }
              d.remove(); bitti();
            });
            return;
          }
          sb.auth.signInWithPassword({ email: email, password: sifre }).then(function (r) {
            if (r.error) { yaz("E-posta ya da şifre hatalı."); return; }
            d.remove(); bitti();
          });
        };
      });
    });
  }

  // ---------- AM'yi Supabase'e bağla ----------
  C.bagla = function (AM) {
    var bellek = { menu: [], orders: [], events: [] };
    var dinleyiciler = [];
    var sb = null, isletmeId = null, kanal = null;
    var sira = Promise.resolve(); // yazmaları sırayla gönder
    var hazirBekle, hazir = new Promise(function (r) { hazirBekle = r; });

    function bildir(k) { dinleyiciler.forEach(function (fn) { try { fn(k); } catch (e) { console.error(e); } }); }
    function sirala(k) {
      if (k === "orders") bellek.orders.sort(function (a, b) { return a.at - b.at; });
      if (k === "events") { bellek.events.sort(function (a, b) { return a.at - b.at; }); bellek.events = bellek.events.slice(-OLAY_SINIRI); }
      if (k === "menu") bellek.menu.sort(function (a, b) { return a.id - b.id; });
    }

    // Ekranların kullandığı arayüz aynen korunur
    AM.get = function (k) { return kopya(bellek[k] || []); };
    AM.set = function (k, v) { var once = bellek[k]; bellek[k] = kopya(v); gonder(k, once, bellek[k]); };
    AM.onChange = function (fn) { dinleyiciler.push(fn); };
    AM.init = function () { /* canlı modda örnek veri yazılmaz; menü Supabase'ten gelir */ };
    // Sunucu fonksiyonunun döndürdüğü güncel kaydı yerel belleğe yaz (gerçek zamanlı bildirimi beklemeden;
    // sunucuya geri gönderilmez). Örn. mutfakta stok düğmesi: stok_hareketi yeni sayıyı döndürür.
    C.yereleYaz = function (k, x) {
      if (!x || x.id == null || !bellek[k]) return;
      var i = bellek[k].findIndex(function (y) { return String(y.id) === String(x.id); });
      if (i >= 0) { if (ayni(bellek[k][i], x)) return; bellek[k][i] = kopya(x); } else bellek[k].push(kopya(x));
      sirala(k); bildir(k);
    };
    C.yenile = yenile;
    // Yedek (yalnızca personel): işletmenin verisi tek bir dosyada. Yönetici dosyası ayarları, maliyetleri,
    // çalışanları ve gelir-gideri de içerir (diğer roller bu tabloları okuyamaz, boş geçilir).
    // Panel > Ayarlar > "Yedekten geri yükle" bu dosyayı aynı şubeye geri yükler (SQL 12).
    C.yedekVerisi = function () {
      function hepsi(T, sira) {
        var sonuc = [];
        function sayfa(i) {
          return sb.from(T).select("*").eq("isletme_id", isletmeId).order(sira).range(i, i + 999).then(function (r) {
            if (r.error) throw r.error;
            sonuc = sonuc.concat(r.data);
            return r.data.length === 1000 ? sayfa(i + 1000) : sonuc;
          });
        }
        return sayfa(0);
      }
      function belki(T, sira) { return hepsi(T, sira).catch(function () { return null; }); }
      return hazir.then(function () {
        return Promise.all([hepsi("menu_urunleri", "id"), hepsi("masalar", "no"), hepsi("siparisler", "id"), hepsi("olaylar", "id"),
          sb.from("isletmeler").select("id,slug,ad,alt_baslik,kategoriler,google_place_id,ayarlar,saat_dilimi").eq("id", isletmeId).maybeSingle()
            .then(function (r) { return r.error ? null : r.data; }),
          belki("urun_maliyetleri", "urun_id"), belki("calisanlar", "id"), belki("maas_odemeleri", "id"), belki("finans_kayitlari", "id")]);
      }).then(function (r) {
        var veri = { uygulama: "PaceQR", surum: 2, tarih: new Date().toISOString(), isletme_id: isletmeId, isletme: AM.VENUE,
          isletme_kaydi: r[4] || undefined,
          menu_urunleri: r[0], masalar: r[1], siparisler: r[2], olaylar: r[3] };
        if (C.rol === "yonetici") {
          if (r[5]) veri.urun_maliyetleri = r[5];
          if (r[6]) veri.calisanlar = r[6];
          if (r[7]) veri.maas_odemeleri = r[7];
          if (r[8]) veri.finans_kayitlari = r[8];
        }
        return veri;
      });
    };
    C.yedekIndir = function (onEk) {
      return C.yedekVerisi().then(function (veri) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(veri, null, 1)], { type: "application/json" }));
        a.download = "paceqr-yedek-" + (onEk ? onEk + "-" : "") + new Date().toISOString().slice(0, 10) + ".json";
        document.body.appendChild(a); a.click(); a.remove();
        return { menu: veri.menu_urunleri.length, masa: veri.masalar.length, siparis: veri.siparisler.length, olay: veri.olaylar.length };
      });
    };
    // Yemek resmi yükleme (yalnızca personel): Supabase Storage "menu-resimleri" kovası
    C.resimYukle = function (blob, urunId) {
      return hazir.then(function () {
        var yol = isletmeId + "/" + urunId + "-" + Date.now() + ".jpg";
        return sb.storage.from("menu-resimleri").upload(yol, blob, { contentType: "image/jpeg", upsert: false }).then(function (r) {
          if (r.error) throw r.error;
          return sb.storage.from("menu-resimleri").getPublicUrl(yol).data.publicUrl;
        });
      });
    };

    // İşletme bilgisi: ad, alt başlık, kategoriler (istasyon: mutfak / bar)
    function isletmeUygula(isl) {
      if (!isl) return;
      C.isletme = isl;
      AM.AYAR = isl.ayarlar || {};
      if (isl.ad) AM.VENUE = isl.ad;
      if (isl.alt_baslik != null) AM.ALT = isl.alt_baslik;
      var k = Array.isArray(isl.kategoriler) && isl.kategoriler.length ? isl.kategoriler : null;
      if (k) {
        AM.KAT = k.map(function (x) { return { id: +x.id, ad: String(x.ad || ""), istasyon: x.istasyon === "bar" ? "bar" : "mutfak" }; });
        AM.station = function (c) {
          for (var i = 0; i < AM.KAT.length; i++) if (AM.KAT[i].id === +c) return AM.KAT[i].istasyon;
          return "mutfak";
        };
      }
    }
    // Müşteri ve önizleme işletme bilgisini sunucu fonksiyonundan alır: iç ayarlar (yetki tablosu, onay eşiği vb.)
    // gelmez, Wi-Fi yalnızca masaya oturmuş misafire gelir (SQL 22). Sunucuda fonksiyon yoksa eski yola düşer.
    function isletmeGenel(alan, anahtar) {
      return sb.rpc("isletme_genel", { p_isletme: String(anahtar) }).then(function (r) {
        if (!r.error) return { data: r.data };
        return sb.from("isletmeler").select("*").eq(alan, anahtar).maybeSingle();
      });
    }
    C.isletmeYenile = function () {
      var p = rol === "musteri" ? isletmeGenel("id", isletmeId) : sb.from("isletmeler").select("*").eq("id", isletmeId).maybeSingle();
      return p.then(function (i) {
        if (i && i.data) isletmeUygula(i.data);
        return C.isletme;
      });
    };
    // Panel / garson ekranı için: sunucu fonksiyonu çağır, hatayı Türkçe mesajla fırlat
    C.rpc = function (ad, arg) {
      return hazir.then(function () { return sb.rpc(ad, arg || {}); }).then(function (r) {
        if (r.error) { var e = new Error(C.hataMesaji(r.error)); e.kod = r.error.message; throw e; }
        return r.data;
      });
    };
    C.hazir = hazir;
    // Not: Misafirin "online ödedim" bildirimini personelin onaylayıp hesabı kapattığı eski deneme akışı kaldırıldı
    // (para gelmeden hesap kapanabiliyordu). Kartla ödeme yalnızca sunucuda, ödeme kuruluşunun onayıyla işlenir (SQL 18).

    // Güvenlik: müşterinin yazdığı sipariş/olay verisi ekranlara girmeden önce beklenen türe çevrilir.
    // (Müşteri id, alg, venue gibi alanlara HTML ya da yanlış tür koyarak mutfak/garson/panel ekranını bozamasın.)
    var GUVENLI_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
    function temizKayit(k, x) {
      if (!x || typeof x !== "object") return x;
      if (k === "menu") {
        if (x.r != null && !isFinite(+x.r)) delete x.r;
        if (x.rc != null && !isFinite(+x.rc)) delete x.rc;
        return x;
      }
      if (x.id != null && !GUVENLI_ID.test(String(x.id))) x.id = "x" + String(x.id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) + "_" + String(x.id).length;
      if (x.table != null && typeof x.table !== "number") x.table = String(x.table).replace(/[<>"'&`]/g, "").slice(0, 20);
      ["who", "note", "text", "reason", "mode"].forEach(function (a) { if (x[a] != null && typeof x[a] !== "string") x[a] = String(x[a]); });
      if (k === "orders") {
        x.alg = Array.isArray(x.alg) ? x.alg.map(String) : [];
        if (!Array.isArray(x.items)) x.items = [];
      } else {
        if (x.venue != null) x.venue = Math.max(0, Math.min(5, Math.round(+x.venue || 0)));
        if (x.amount != null && !isFinite(+x.amount)) x.amount = 0;
        if (x.type === "rating") {
          if (!x.items || typeof x.items !== "object" || Array.isArray(x.items)) x.items = {};
          Object.keys(x.items).forEach(function (i) { x.items[i] = Math.max(0, Math.min(5, Math.round(+x.items[i] || 0))); });
        }
      }
      return x;
    }
    function satir(k, x) {
      return { isletme_id: isletmeId, id: k === "menu" ? +x.id : String(x.id), veri: x };
    }

    function gonder(k, once, simdi) {
      var eski = new Map(once.map(function (x) { return [String(x.id), x]; }));
      var yeni = new Map(simdi.map(function (x) { return [String(x.id), x]; }));
      var eklenen = [], degisen = [], silinen = [];
      yeni.forEach(function (x, id) { if (!eski.has(id)) eklenen.push(x); else if (!ayni(x, eski.get(id))) degisen.push([eski.get(id), x]); });
      eski.forEach(function (x, id) { if (!yeni.has(id)) silinen.push(id); });
      if (!eklenen.length && !degisen.length && !silinen.length) return;
      if (C.onizleme) return; // önizleme salt okunur

      sira = sira.then(function () { return hazir; }).then(function () {
        var T = TABLO[k], isler = [];
        if (rol === "personel" && k === "menu") {
          // Menü: var olan ürün güncellenir (tükendi, resim; ad/fiyat yalnızca yönetici), yeni ürün eklenir.
          // Stok sayısı burada değişmez (SQL 13: sunucu yok sayar); stok_hareketi / stok_toplu ile değişir.
          degisen.forEach(function (p) { isler.push(sb.from(T).update({ veri: p[1] }).eq("isletme_id", isletmeId).eq("id", +p[1].id)); });
          if (eklenen.length) isler.push(sb.from(T).insert(eklenen.map(function (x) { return satir(k, x); })));
          if (silinen.length) isler.push(sb.from(T).delete().eq("isletme_id", isletmeId).in("id", silinen.map(Number)));
        } else if (rol === "personel") {
          var hepsi = eklenen.concat(degisen.map(function (p) { return p[1]; }));
          if (hepsi.length) isler.push(sb.from(T).upsert(hepsi.map(function (x) { return satir(k, x); }), { onConflict: "isletme_id,id" }));
          // Sipariş ve bildirimler veritabanından silinmez (ekranlar yalnızca son 150 bildirimi tutar; eskiler kayıtta kalır)
        } else if (k === "menu") {
          // Müşteri menüye yazamaz. Stok, sipariş kaydında sunucuda düşer; puan ayrı fonksiyonla gider.
          degisen.forEach(function (p) {
            var o = p[0], x = p[1];
            if (x.rc === o.rc + 1) {
              var puan = Math.max(1, Math.min(5, Math.round(x.r * x.rc - o.r * o.rc)));
              isler.push(sb.rpc("puan_ver", { p_isletme: isletmeId, p_urun: +x.id, p_puan: puan }));
            }
          });
        } else {
          // Müşteri yalnızca yeni kayıt ekler (sipariş, garson çağrısı, puan bildirimi).
          // Fiyat, "ödendi" ve hesap kapatma sunucuda / personelde; müşteri bunları değiştiremez.
          if (eklenen.length) isler.push(sb.from(T).insert(eklenen.map(function (x) { return satir(k, x); })));
        }
        return Promise.all(isler).then(function (sonuclar) {
          var hata = sonuclar.map(function (r) { return r && r.error; }).filter(Boolean)[0];
          if (hata) {
            console.warn("Supabase yazma hatası", hata);
            var m = String(hata.message || "");
            durumYaz(C.hataMesaji(hata) + (m.indexOf("masa_oturumu_kapali") >= 0 ? "" : " Ekran yenileniyor."));
            if (m.indexOf("masa_") >= 0 && C.masamYenile) C.masamYenile();
            setTimeout(function () { durumYaz(""); }, 8000);
            return yenile();
          }
        });
      }).catch(function (e) { console.error(e); });
    }

    function yenile() {
      var gun = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      // Önizlemede yalnızca menü okunur (sipariş ve olaylar personele ve masaya özel)
      if (C.onizleme) return sb.from(TABLO.menu).select("veri").eq("isletme_id", isletmeId).order("id").then(function (r) {
        if (r.error) throw r.error;
        bellek.menu = r.data.map(function (x) { return x.veri; });
        bildir("menu");
      });
      return Promise.all([
        sb.from(TABLO.menu).select("veri").eq("isletme_id", isletmeId).order("id"),
        sb.from(TABLO.orders).select("veri").eq("isletme_id", isletmeId).or("kapali.eq.false,olusturma.gte." + gun).order("olusturma"),
        sb.from(TABLO.events).select("veri").eq("isletme_id", isletmeId).order("zaman", { ascending: false }).limit(OLAY_SINIRI)
      ]).then(function (r) {
        var hata = r.map(function (x) { return x.error; }).filter(Boolean)[0];
        if (hata) throw hata;
        bellek.menu = r[0].data.map(function (x) { return temizKayit("menu", x.veri); });
        bellek.orders = r[1].data.map(function (x) { return temizKayit("orders", x.veri); });
        bellek.events = r[2].data.map(function (x) { return temizKayit("events", x.veri); }).reverse();
        ["menu", "orders", "events"].forEach(bildir);
      });
    }

    function canliDinle() {
      kanal = sb.channel("isletme-" + isletmeId);
      Object.keys(TABLO).forEach(function (k) {
        if (C.onizleme && k !== "menu") return;
        kanal.on("postgres_changes", { event: "*", schema: "public", table: TABLO[k], filter: "isletme_id=eq." + isletmeId }, function (p) {
          if (p.eventType === "DELETE") {
            var id = p.old && String(p.old.id);
            bellek[k] = bellek[k].filter(function (x) { return String(x.id) !== id; });
          } else {
            var x = temizKayit(k, p.new.veri), i = bellek[k].findIndex(function (y) { return String(y.id) === String(x.id); });
            if (i >= 0) { if (ayni(bellek[k][i], x)) return; bellek[k][i] = x; } else bellek[k].push(x);
            sirala(k);
          }
          bildir(k);
        });
      });
      // İşletme adı, kategoriler, renk, logo, saatler değişince ekranlar anında güncellenir
      kanal.on("postgres_changes", { event: "UPDATE", schema: "public", table: "isletmeler", filter: "id=eq." + isletmeId }, function (p) {
        if (p.new && p.new.id) { isletmeUygula(p.new); bildir("isletme"); }
      });
      var ilk = true;
      kanal.subscribe(function (s) {
        if (s === "SUBSCRIBED") {
          C.durum = "canli"; durumYaz("");
          if (!ilk) yenile(); // bağlantı koptuysa arada kaçanları al
          ilk = false;
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
          C.durum = "hata"; durumYaz("Bağlantı koptu, yeniden bağlanılıyor…");
        }
      });
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") yenile(); });
    }

    // ---------- başlat ----------
    C.durum = "baglaniyor";
    if (rol === "personel") hazirDom(function () {
      // Canlı modda gerçek veriye zarar verecek demo düğmeleri gizlenir
      ["simBtn", "rstBtn"].forEach(function (id) { var b = document.getElementById(id); if (b) b.hidden = true; });
      var alt = document.querySelector(".ven span"); if (alt) alt.textContent = "PaceQR · Mutfak ekranı" + (AYAR.ortam === "test" ? " · TEST" : "");
      // "Yedek indir" düğmesi (Ayarlar'ın yanına)
      var yer = document.getElementById("setBtn");
      if (yer) {
        var yb = document.createElement("button");
        yb.className = "tbtn dim"; yb.id = "yedekBtn"; yb.textContent = "Yedek indir";
        yb.onclick = function () {
          yb.disabled = true; yb.textContent = "Hazırlanıyor…";
          C.yedekIndir().then(function (n) {
            durumYaz("Yedek indirildi: " + n.siparis + " sipariş, " + n.menu + " ürün, " + n.masa + " masa.");
          }).catch(function (e) {
            console.error(e); durumYaz("Yedek alınamadı, internet bağlantısını kontrol edin.");
          }).then(function () {
            yb.disabled = false; yb.textContent = "Yedek indir"; setTimeout(function () { durumYaz(""); }, 6000);
          });
        };
        yer.parentNode.insertBefore(yb, yer.nextSibling);
      }
    });

    betikYukle(SUPABASE_JS).then(function () {
      // Müşteri ve personel oturumları ayrı saklanır; aynı cihazda iki ekran birbirini bozmasın
      sb = window.supabase.createClient(AYAR.supabaseUrl, AYAR.anahtar, { auth: { storageKey: "akillimasa-" + rol + (AYAR.ortam === "test" ? "-test" : "") } });
      C.sb = sb;
      return sb.auth.getSession();
    }).then(function (r) {
      var oturum = r.data && r.data.session;
      if (rol === "personel") {
        // Sayfa kendi giriş ekranını verebilir (panel): window.PaceQRGiris(sb, mesaj) -> Promise
        var giris = window.PaceQRGiris || girisFormu;
        var dene = function (mesaj) {
          return (oturum ? Promise.resolve() : giris(sb, mesaj)).then(function () {
            return sb.rpc("benim_isletmem");
          }).then(function (x) {
            if (!x.error && x.data && x.data.length) return x;
            // İşletmesi yoksa: bekleyen personel davetini kabul et; o da yoksa sayfa yeni işletme kurdurabilir
            return sb.rpc("davet_kabul").then(function (d) {
              if (d && !d.error && d.data) return sb.rpc("benim_isletmem");
              if (window.PaceQRIsletmeYok) return window.PaceQRIsletmeYok(sb).then(function () { return sb.rpc("benim_isletmem"); });
              return x;
            });
          }).then(function (x) {
            if (x.error || !x.data || !x.data.length) {
              oturum = null;
              return sb.auth.signOut().then(function () { return dene("Bu hesap bir işletmeye tanımlı değil. Yöneticinize danışın."); });
            }
            // Birden çok şubede çalışan kişi: ilk satır bu cihazda seçili şube (benim_isletmem sıralar)
            isletmeId = x.data[0].id;
            C.isletmeId = isletmeId;
            C.rol = x.data[0].rol;
            C.subeler = x.data.map(function (r) { return { id: r.id, slug: r.slug, ad: r.ad, rol: r.rol }; });
            AM.VENUE = x.data[0].ad;
            // Seçimi bu cihaza sabitle: aynı hesapla başka cihazda şube değiştirmek bu ekranı etkilemesin
            if (C.subeler.length > 1) sb.rpc("isletme_sec", { p_isletme: isletmeId }).then(function () {}, function () {});
            // Giriş yapan personel (çağrı üstlenme gibi "bende mi?" kontrolleri için)
            return sb.auth.getSession().then(function (o) {
              var u = o && o.data && o.data.session && o.data.session.user;
              C.uid = u ? u.id : null;
              C.kullaniciAd = u && u.email ? u.email.split("@")[0] : "Personel";
              return C.isletmeYenile();
            });
          });
        };
        return dene();
      }
      // Önizleme (panelden): oturum açılmaz, masaya oturulmaz; menü ve işletme bilgisi canlı izlenir
      if (C.onizleme) {
        return isletmeGenel("slug", C.isletmeSlug).then(function (i) {
          if (i.error || !i.data) throw new Error("isletme_bulunamadi");
          isletmeId = i.data.id; C.isletmeId = isletmeId; isletmeUygula(i.data);
        });
      }
      // Müşteri: görünmez (anonim) oturum + QR'daki masa anahtarıyla masaya otur
      if (!C.masa || !C.masaAnahtari) throw new Error("qr_eksik");
      return (oturum ? Promise.resolve({}) : sb.auth.signInAnonymously()).then(function (a) {
        if (a.error) throw a.error;
        return sb.rpc("masaya_otur", { p_isletme: C.isletmeSlug, p_masa: C.masa, p_anahtar: C.masaAnahtari });
      }).then(function (x) {
        if (x.error) throw x.error;
        isletmeId = x.data;
        C.isletmeId = isletmeId;
        // Masa durumu (siparişe açık mı, oturum kapandı mı) — eski sunucuda yoksa sessizce geçer
        C.masamYenile = function () {
          return sb.rpc("masam", { p_isletme: isletmeId }).then(function (r) { if (!r.error) C.masam = r.data; bildir("masa"); });
        };
        // İşletme adı, alt başlık, kategoriler ve Google yorum ayarı (Place ID)
        return Promise.all([C.isletmeYenile(), C.masamYenile()]);
      });
    }).then(function () {
      return yenile();
    }).then(function () {
      bildir("ilk");
      hazirBekle();
      canliDinle();
    }).catch(function (e) {
      console.error("Canlı bağlantı kurulamadı:", e);
      C.durum = "hata";
      var m = String((e && e.message) || e);
      // Sonundaki kısa kod (QR-1, QR-2, S-1) personelin sorunu ayırt etmesi için
      durumYaz(m.indexOf("isletme_bulunamadi") >= 0
        ? "İşletme bulunamadı. Bağlantıyı kontrol edin."
        : m.indexOf("qr_eksik") >= 0
        ? "Bu QR kod geçersiz. Lütfen masadaki QR'ı yeniden okutun ya da garsondan yardım isteyin. (QR-1: bağlantıda masa ya da anahtar yok)"
        : m.indexOf("masa_anahtari_gecersiz") >= 0
        ? "Bu QR kod geçersiz. Lütfen masadaki QR'ı yeniden okutun ya da garsondan yardım isteyin. (QR-2: masa anahtarı eşleşmedi)"
        : m.indexOf("isletme_askida") >= 0
        ? "Bu işletmede QR menüden sipariş şu an kapalı. Lütfen garsondan yardım isteyin. (A-1)"
        : "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin. (S-1: " + m.slice(0, 80) + ")");
    });
  };
})();
