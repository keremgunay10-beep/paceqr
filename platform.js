// =====================================================================
// PaceQR · Yönetim paneli (yalnızca PaceQR ekibi) — platform.html
// Giriş iki adımlıdır: e-posta + şifre, ardından e-postaya gelen kod. Sunucu
// (SQL 16) yalnızca kodla doğrulanmış oturuma veri verir; bu sayfa yalnızca gösterir.
// Sayfalar: genel bakış, canlı durum, kafeler + kafe detayı, yeni kafe, abonelik ve gelir,
// plan talepleri, duyurular, toplu QR, ekip ve oturumlar, işlem kayıtları,
// hizmet hızı raporu (SQL 19: sipariş, ciro, hız ve PaceQR öncesi başlangıç ölçümüyle karşılaştırma).
// =====================================================================
"use strict";
(function(){
const AYAR=window.AKILLIMASA_AYAR||{};
// Supabase kütüphanesi sabit sürüm, sitenin kendisinden (yerel file:// testlerinde CDN, testler sahte istemciyle yanıtlar)
const SUPABASE_JS=location.protocol==="file:"?"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js":"vendor/supabase-js-2.120.1.js";
const ADIM_ANAHTAR="paceqr-platform-adim";
const KOD_UZUNLUK=+AYAR.kodUzunluk||8; // Supabase > Authentication > Email > Email OTP Length ile aynı olmalı (canlıda 8)
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const say=(n,k)=>Number(n||0).toLocaleString("tr-TR",{maximumFractionDigits:k==null?0:k,minimumFractionDigits:0});
const tl=n=>{const v=Math.round(Number(n||0)*100)/100;return v.toLocaleString("tr-TR",{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2})+"\u00a0₺"};
const tlk=n=>{n=Number(n||0);const a=Math.abs(n);if(a>=1e6)return say(n/1e6,1)+"\u00a0Mn\u00a0₺";if(a>=1e4)return say(n/1e3,0)+"\u00a0B\u00a0₺";if(a>=1e3)return say(n/1e3,1)+"\u00a0B\u00a0₺";return say(n,0)+"\u00a0₺"};
const pad=n=>String(n).padStart(2,"0");
const zmn=t=>t instanceof Date?t:new Date(t);
const hm=t=>{const d=zmn(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
const yerel=s=>{const p=String(s).slice(0,10).split("-").map(Number);return new Date(p[0],p[1]-1,p[2])};
const gunTarih=s=>s?(/^\d{4}-\d{2}-\d{2}$/.test(String(s))?yerel(s):zmn(s)):null;
const tarih=t=>{if(!t)return "—";const d=gunTarih(t);return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()};
const tarihSaat=t=>{if(!t)return "—";const d=zmn(t);return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()+" "+hm(d)};
const ymd=d=>{d=zmn(d);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const bugun=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const gunKaldi=s=>s?Math.round((gunTarih(s)-bugun())/864e5):null;
const AYLAR=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const AYK=["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
const GUNLER=["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
function once(t){if(!t)return "—";const dk=Math.round((Date.now()-zmn(t))/60000);if(dk<1)return "şimdi";if(dk<60)return dk+" dk önce";const s=Math.floor(dk/60);if(s<24)return s+" sa önce";const g=Math.floor(s/24);if(g<31)return g+" gün önce";return tarih(t)}
const kucuk=s=>String(s||"").toLocaleLowerCase("tr");
const SITE=new URL(".",location.href).href;
const PANEL_URL=SITE+"panel.html";
const BU_SAYFA=location.origin+location.pathname;
const menuAdres=(slug,on)=>SITE+"musteri-menu.html?isletme="+encodeURIComponent(slug)+(on?"&onizleme=1":"");
const qrAdres=(slug,m)=>SITE+"musteri-menu.html?isletme="+encodeURIComponent(slug)+"&masa="+m.no+"&k="+m.anahtar;

// ---------- simgeler ----------
const IK={
 genel:'<rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="5" rx="1.5"/><rect x="3.5" y="15.5" width="7" height="5" rx="1.5"/><rect x="13.5" y="11.5" width="7" height="9" rx="1.5"/>',
 canli:'<path d="M3 12h3.5l2.5-6 4 12 2.5-6H21"/>',
 kafe:'<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3.5c-.6 1 .6 2 0 3M12 3.5c-.6 1 .6 2 0 3"/>',
 arti:'<path d="M12 5v14M5 12h14"/>',
 abonelik:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
 talep:'<path d="M4 13.5V18a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18v-4.5"/><path d="M4 13.5 6.5 5h11l2.5 8.5h-5l-1.5 2.5h-3L9 13.5z"/>',
 duyuru:'<path d="M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
 qr:'<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5"/>',
 ekip:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="16.8" cy="9.5" r="2.5"/><path d="M16 14.6c2.3 0 4 1.4 4.5 4.4"/>',
 kayit:'<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4"/><path d="M12 8v4.5l3 1.5"/>',
 cikis:'<path d="M14.5 4.5h3a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
 menuac:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 yenile:'<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
 tik:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 carpi:'<path d="M6 6l12 12M18 6 6 18"/>',
 ara:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
 sol:'<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
 sag:'<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
 kalem:'<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14 7 3 3"/>',
 cop:'<path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l1 13h9l1-13"/>',
 goz:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
 uyari:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17v.01"/>',
 bilgi:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>',
 kilit:'<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
 posta:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
 saat:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 kisi:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.8 3.5-6 7-6s6.2 2.2 7 6"/>',
 telefon:'<path d="M5 4.5h3.5l1.5 4-2 1.5a10 10 0 0 0 6 6l1.5-2 4 1.5V19a1.5 1.5 0 0 1-1.5 1.5A15.5 15.5 0 0 1 3.5 6 1.5 1.5 0 0 1 5 4.5z"/>',
 site:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z"/>',
 dis:'<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
 indir:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
 yazdir:'<path d="M7 8.5V3.5h10v5"/><rect x="3.5" y="8.5" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
 kopya:'<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
 mesaj:'<path d="M4 18.5 5.3 15A7.5 7.5 0 1 1 8.8 18z"/><path d="M9 10.5h6M9 13.5h4"/>',
 not:'<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5h4M9 11.5h6M9 15h6"/>',
 finans:'<path d="M4 18.5h16"/><path d="M5.5 15l4.5-4.5 3.5 3 5-6"/><path d="M15 7.5h3.5V11"/>',
 duraklat:'<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
 oynat:'<path d="M7.5 5v14l11-7z"/>',
 kalkan:'<path d="M12 3.5 5 6v5.5c0 4.3 3 7.7 7 9 4-1.3 7-4.7 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
 hiz:'<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5 15 10.5M10 3.5h4M12 3.5v3M18.5 6.5l1.2-1.2"/>',
 panel:'<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9h17M8.5 9v10.5"/>'
};
const ik=(ad,sinif)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${sinif?` class="${sinif}"`:""}>${IK[ad]||""}</svg>`;

// ---------- sabit metinler ----------
const AB_DURUM={pilot:["Pilot","bilgi"],deneme:["Deneme","uyari"],aktif:["Aktif","ok"],gecikmede:["Ödeme gecikti","ciddi"],askida:["Askıda","kritik"],iptal:["İptal","koyu"]};
const ODEME={bekliyor:["Bekliyor","uyari"],odendi:["Ödendi","ok"],iade:["İade","bilgi"],iptal:["İptal",""]};
const TALEP={yeni:["Yeni","nar"],goruldu:["İnceleniyor","uyari"],tamam:["Tamamlandı","ok"],red:["Reddedildi",""]};
const NOT_TUR={not:"Not",arama:"Telefon görüşmesi",ziyaret:"Ziyaret",destek:"Destek",hatirlatma:"Hatırlatma"};
const DUYURU_TUR={bilgi:["Bilgi","bilgi"],uyari:["Uyarı","uyari"],kritik:["Önemli","kritik"]};
const ROL={yonetici:"Yönetici",kasa:"Kasa",garson:"Garson",mutfak:"Mutfak"};
const SIP_DURUM={onay:["Onay bekliyor","nar"],new:["Yeni","bilgi"],prep:["Hazırlanıyor","uyari"],ready:["Hazır","bilgi"],served:["Teslim","ok"],cancelled:["İptal","kritik"]};
const ISLEM={giris_sifre:"Şifre adımı",giris_kod:"Kodla giriş",giris_hatali:"Hatalı kod",cikis:"Çıkış",oturum_kapat:"Oturum kapatıldı",kafe_kur:"Kafe kuruldu",kafe_yonetici:"Kafe yöneticisi",
 abonelik:"Abonelik",askiya_al:"Askıya alındı",askidan_cikar:"Askıdan çıktı",odeme_ekle:"Ödeme kaydı",odeme_guncelle:"Ödeme güncellendi",odeme_sil:"Ödeme silindi",
 talep:"Plan talebi",plan:"Plan fiyatı",bilgi:"İletişim bilgisi",not_ekle:"Not",not_guncelle:"Not",not_sil:"Not silindi",duyuru:"Duyuru",duyuru_sil:"Duyuru silindi",
 yonetici_ekle:"Yönetici eklendi",yonetici_davet:"Yönetici daveti",yonetici_cikar:"Yönetici çıkarıldı",yonetici_katildi:"Yönetici katıldı",davet_sil:"Davet silindi",qr:"Toplu QR",baslangic_olcum:"Başlangıç ölçümü",baslangic_olcum_sil:"Ölçüm silindi"};
const ISLEM_RENK=k=>/^giris|cikis|oturum/.test(k)?"bilgi":/askiya|sil|cikar/.test(k)?"kritik":/odeme|abonelik|plan/.test(k)?"ok":/kafe_kur|yonetici/.test(k)?"nar":"";
const ISLEM_FILTRE=[["","Tüm işlemler"],["giris","Girişler ve çıkışlar"],["kafe_kur","Kafe kurulumu"],["kafe_yonetici","Kafe yöneticileri"],["abonelik","Abonelik"],["askiya_al","Askıya alma"],["askidan_cikar","Askıdan çıkarma"],
 ["odeme_ekle","Ödeme kaydı"],["odeme_guncelle","Ödeme güncelleme"],["talep","Plan talepleri"],["plan","Plan fiyatları"],["not_ekle","Notlar"],["duyuru","Duyurular"],["yonetici_ekle","Yönetici ekleme"],["yonetici_cikar","Yönetici çıkarma"],["qr","Toplu QR"],["baslangic_olcum","Başlangıç ölçümleri"]];
const rozet=(m,r)=>`<span class="rozet ${r||""}">${esc(m)}</span>`;
const abRozet=d=>{const x=AB_DURUM[d]||[d||"Abonelik yok",""];return rozet(x[0],x[1])};

// ---------- sunucu hata kodları ----------
const HATALAR=[
 ["platform_yetkisi_yok","Oturumunuz doğrulanmadı ya da süresi doldu. Lütfen yeniden giriş yapın."],
 ["sifre_adimi_gerekli","Şifre adımının süresi doldu. Baştan giriş yapın."],
 ["kod_adimi_gerekli","E-posta kodu doğrulanamadı. Baştan giriş yapın."],
 ["giris_suresi_doldu","Giriş adımının süresi doldu (15 dakika). Baştan giriş yapın."],
 ["cok_deneme","Çok fazla hatalı kod girildi. Güvenliğiniz için baştan giriş yapın."],
 ["cok_hizli","Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin."],
 ["slug_kullanimda","Bu bağlantı adı başka bir kafede kullanılıyor."],
 ["slug_gecersiz","Bağlantı adı 3-40 karakter olmalı; yalnızca küçük harf, rakam ve tire."],
 ["masa_sayisi_gecersiz","Masa sayısı 1 ile 300 arasında olmalı."],
 ["eposta_gecersiz","E-posta adresini kontrol edin."],
 ["plan_yok","Plan bulunamadı."],
 ["abonelik_durumu_gecersiz","Abonelik durumu geçersiz."],
 ["deneme_gun_gecersiz","Deneme süresi 1-365 gün olmalı."],
 ["tutar_gecersiz","Tutar 0 ile 1.000.000 ₺ arasında olmalı."],
 ["isletme_yok","Kafe bulunamadı."],
 ["neden_gerekli","Askıya alma nedenini yazın (kafenin panelinde görünmez, kayıtlarda kalır)."],
 ["zaten_askida","Bu kafe zaten askıda."],
 ["askida_degil","Bu kafe askıda değil."],
 ["odeme_durumu_gecersiz","Ödeme durumu geçersiz."],
 ["donem_gecersiz","Dönemi YYYY-AA biçiminde seçin."],
 ["odeme_yok","Ödeme kaydı bulunamadı."],
 ["talep_durumu_gecersiz","Talep durumu geçersiz."],
 ["talep_yok","Talep bulunamadı."],
 ["not_bos","Not boş olamaz."],
 ["not_turu_gecersiz","Not türü geçersiz."],
 ["not_yok","Not bulunamadı."],
 ["tarih_araligi_gecersiz","Bitiş, başlangıçtan sonra olmalı."],
 ["tarih_gecersiz","Tarihi kontrol edin."],
 ["duyuru_bos","Başlık ve metin boş olamaz."],
 ["duyuru_turu_gecersiz","Duyuru türü geçersiz."],
 ["duyuru_yok","Duyuru bulunamadı."],
 ["yalnizca_kurucu","Bu işlemi yalnızca kurucu yönetici yapabilir."],
 ["zaten_yonetici","Bu kişi zaten platform yöneticisi."],
 ["kendini_cikaramazsin","Kendinizi çıkaramazsınız."],
 ["kurucu_cikarilamaz","Kurucu yönetici çıkarılamaz."],
 ["yonetici_yok","Yönetici bulunamadı."],
 ["davet_yok","Davet bulunamadı."],
 ["oturum_yok","Oturum zaten kapalı."],
 ["ad_bos","Ad boş olamaz."],
 ["olcum_bos","En az bir süre yazın."],
 ["sure_gecersiz","Süreler 0 ile 600 dakika arasında bir sayı olmalı."],
 ["gozlem_gecersiz","Gözlem sayısı tam sayı olmalı."],
 ["olcum_yok","Ölçüm bulunamadı."],
 ["Invalid login credentials","E-posta ya da şifre hatalı."],
 ["Email not confirmed","E-posta adresi henüz onaylanmamış. Gelen kutunuzdaki onay bağlantısına dokunun."],
 ["Token has expired or is invalid","Kod hatalı ya da süresi dolmuş. Son gelen e-postadaki kodu yazın ya da yeni kod isteyin."],
 ["otp_expired","Kod hatalı ya da süresi dolmuş. Son gelen e-postadaki kodu yazın ya da yeni kod isteyin."],
 ["Signups not allowed for otp","Bu e-postayla kayıtlı bir hesap yok."],
 ["User already registered","Bu e-postayla zaten bir hesap var; giriş yapın."],
 ["Password should be","Şifre en az 8 karakter olmalı."],
 ["New password should be different","Yeni şifre eskisinden farklı olmalı."],
 ["over_email_send_rate_limit","Saatlik e-posta gönderim sınırı doldu. Biraz sonra tekrar deneyin."],
 ["email rate limit exceeded","Saatlik e-posta gönderim sınırı doldu. Biraz sonra tekrar deneyin."],
 ["rate limit","Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin."],
 ["Failed to fetch","İnternet bağlantısı yok gibi görünüyor."]
];
function hataMetni(h){
  const m=String((h&&(h.message||h.error_description||h.msg||h.code))||h||"");
  const bekle=/after (\d+) seconds?/i.exec(m);if(bekle)return `Yeni kod için ${bekle[1]} saniye bekleyin.`;
  for(const [k,v] of HATALAR)if(m.indexOf(k)>=0||(h&&h.code===k))return v;
  return "İşlem yapılamadı. ("+m.slice(0,90)+")";
}

// ---------- durum ----------
const S={sb:null,durum:null,panelAcik:false,sayfa:"genel",param:[],veri:{detay:{}},zaman:{},planlar:null,
 f:{ara:"",durum:"",sirala:"yeni",talep:"yeni",odeme:"",kayit:{islem:"",isletme:"",bas:"",son:"",kim:""},kafeSekme:"ozet",canliOto:true,qrSecim:{bas:"",son:"",bolge:"",boy:"2"},hiz:{bas:"",son:"",aralik:"30",birim:"gun",kafeler:[]}}};

// ---------- bildirim, modal ----------
function bildir(metin,hata){
  let k=document.querySelector(".toast-kap");if(!k){k=document.createElement("div");k.className="toast-kap";k.setAttribute("aria-live","polite");document.body.appendChild(k)}
  const t=document.createElement("div");t.className="toast"+(hata?" hata":"");t.textContent=metin;k.appendChild(t);setTimeout(()=>t.remove(),hata?6500:3200);
}
const hataGoster=e=>{console.warn(e);bildir((e&&e.message)||String(e),true)};
function modal(html,secenek){
  modalKapat();secenek=secenek||{};
  const p=document.createElement("div");p.className="modal-perde";p.id="modalPerde";
  p.innerHTML=`<div class="modal${secenek.genis?" genis":""}" role="dialog" aria-modal="true">${html}</div>`;
  p.addEventListener("mousedown",e=>{if(e.target===p)modalKapat()});
  document.body.appendChild(p);
  const ilk=p.querySelector("input:not([type=hidden]):not([type=checkbox]):not([disabled]),select,textarea");if(ilk&&!secenek.odaksiz)setTimeout(()=>ilk.focus(),30);
  return p.querySelector(".modal");
}
function modalKapat(){const p=$("modalPerde");if(p)p.remove()}
function onay(baslik,metin,dugme,fn,tehlike){
  const m=modal(`<h3>${esc(baslik)}</h3><p class="alt-yazi">${esc(metin)}</p><p class="hata-yazi" id="onayH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ${tehlike===false?"ana":"tehlike"}" id="onayBtn">${esc(dugme)}</button></div>`,{odaksiz:true});
  m.querySelector("#onayBtn").onclick=async e=>{e.target.disabled=true;try{await fn();modalKapat()}catch(er){e.target.disabled=false;m.querySelector("#onayH").textContent=er.message}};
}
async function kopyala(metin){try{await navigator.clipboard.writeText(metin);bildir("Kopyalandı")}catch(e){bildir("Kopyalanamadı; metni elle seçip kopyalayın",true)}}
function indir(ad,icerik,tur){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([icerik],{type:tur||"text/plain"}));a.download=ad;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function csv(ad,satirlar){const h=v=>{let x=v==null?"":String(v);if(typeof v==="string"&&/^[=+\-@\t\r]/.test(x))x="'"+x;return `"${x.replace(/"/g,'""')}"`};indir(ad,"﻿"+satirlar.map(r=>r.map(h).join(";")).join("\r\n"),"text/csv;charset=utf-8")}
function bos(ikon,baslik,metin,eylem){return `<div class="bos">${ik(ikon)}<b>${esc(baslik)}</b>${metin?`<div>${metin}</div>`:""}${eylem?`<div style="margin-top:12px">${eylem}</div>`:""}</div>`}
const yukleniyor=m=>`<div class="bos"><div class="cark" style="margin:0 auto 10px"></div>${esc(m||"Yükleniyor…")}</div>`;
const stat=(ikon,et,deger,alt,link)=>`<${link?`a href="${esc(link)}"`:"div"} class="stat">${ik(ikon)?`<span class="et">${ik(ikon)}${esc(et)}</span>`:""}<span class="deger">${deger}</span>${alt?`<span class="alt">${alt}</span>`:""}</${link?"a":"div"}>`;

// ---------- sunucu ----------
async function rpc(ad,arg){
  const r=await S.sb.rpc(ad,arg||{});
  if(r.error){
    if(S.panelAcik&&String(r.error.message||"").indexOf("platform_yetkisi_yok")>=0){oturumBitti();throw new Error("Oturum süresi doldu.")}
    throw new Error(hataMetni(r.error));
  }
  return r.data;
}
async function planlarYukle(){if(S.planlar)return S.planlar;const r=await S.sb.from("planlar").select("*").order("sira");if(r.error)throw new Error(hataMetni(r.error));S.planlar=r.data||[];return S.planlar}
const planAd=k=>((S.planlar||[]).find(p=>p.kod===k)||{}).ad||k||"—";
const ucretYaz=(a,p)=>a!=null?tl(a):p!=null?tl(p)+'<span class="not"> (plan)</span>':"—";

// ---------- grafik: tek seri çubuk (SVG) ----------
// Dar ekranda (telefon) daha dar bir çizim alanı: yazılar okunur boyutta kalır.
const DAR=matchMedia("(max-width:600px)");
function guzelAdim(x){if(!(x>0))return 1;const e=Math.pow(10,Math.floor(Math.log10(x))),f=x/e;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e}
function cubukGrafik(veri,sec){
  sec=sec||{};const dar=DAR.matches,W=dar?360:640,H=sec.yuk||(dar?220:200),sol=46,alt=24,ust=10,sag=6;
  const max=Math.max(1,...veri.map(v=>+v.deger||0)),adim=guzelAdim(max/3),tepe=Math.ceil(max/adim)*adim||1;
  const gw=(W-sol-sag)/Math.max(1,veri.length),bw=Math.max(2,Math.min(28,gw*0.62));
  const y=v=>ust+(H-ust-alt)*(1-v/tepe);const bicim=sec.bicim||(v=>say(v));
  let s=`<svg class="grafik-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(sec.etiket||"Grafik")}">`;
  for(let v=0;v<=tepe+1e-9;v+=adim){const yy=y(v);s+=`<line x1="${sol}" x2="${W-sag}" y1="${yy}" y2="${yy}" stroke="var(--grid)" stroke-width="1"/><text x="${sol-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="var(--gtext)">${esc(sec.kisa?sec.kisa(v):bicim(v))}</text>`}
  const atla=Math.ceil(veri.length/(sec.etiketSay?Math.min(sec.etiketSay,dar?6:99):(dar?6:10)));
  veri.forEach((v,i)=>{const x=sol+gw*i+(gw-bw)/2,d=+v.deger||0,yy=y(d),h=Math.max(0,H-alt-yy);
    s+=`<rect x="${x}" y="${yy}" width="${bw}" height="${h}" rx="${Math.min(3,bw/2)}" fill="${sec.renk||"var(--s1)"}"${v.vurgu?' opacity="1"':' opacity=".85"'}><title>${esc(v.et)}: ${esc(bicim(d))}</title></rect>`;
    if(i%atla===0||i===veri.length-1)s+=`<text x="${x+bw/2}" y="${H-6}" text-anchor="middle" font-size="11" fill="var(--gtext)">${esc(v.kisaEt||v.et)}</text>`});
  return s+`</svg>`;
}

// =====================================================================
// GİRİŞ (iki adım)
// =====================================================================
const adimOku=()=>{try{const a=JSON.parse(localStorage.getItem(ADIM_ANAHTAR)||"null");if(a&&a.belirtec&&Date.now()-a.zaman<15*60e3)return a}catch(e){}return null};
const adimYaz=a=>{try{localStorage.setItem(ADIM_ANAHTAR,JSON.stringify(a))}catch(e){}};
const adimSil=()=>{try{localStorage.removeItem(ADIM_ANAHTAR)}catch(e){}};
const maskele=e=>{const [a,b]=String(e||"").split("@");if(!b)return e||"";return a.slice(0,Math.min(2,a.length))+"•".repeat(Math.max(1,a.length-2))+"@"+b};
function girisSol(){
  return `<aside class="giris-sol"><div><a class="marka" href="index.html"><span class="nok"></span>PaceQR</a><span class="pf-etiket">Yönetim</span></div>
  <div><h1>Tüm kafeler tek ekranda.</h1>
  <ul><li>${ik("tik")}<span>Kafeler, abonelikler, ödemeler ve plan talepleri.</span></li>
  <li>${ik("tik")}<span>Canlı durum: hangi kafe şu an sipariş alıyor, hangisi sessiz.</span></li>
  <li>${ik("tik")}<span>Duyuru, toplu QR, notlar ve işlem kayıtları.</span></li>
  <li>${ik("kalkan")}<span>İki adımlı giriş: şifre ve e-postanıza gelen kod.</span></li></ul></div>
  <small>Bu sayfa yalnızca PaceQR ekibi içindir · <a href="panel.html">İşletme paneli</a></small></aside>`;
}
function girisCiz(kart){$("kok").innerHTML=`<div class="giris">${girisSol()}<main class="giris-sag"><div class="giris-kart">${kart}</div></main></div>`}
function girisEkrani(mesaj,eposta,bilgiMi){
  S.panelAcik=false;document.title="Giriş · PaceQR Yönetim";
  girisCiz(`<h2>PaceQR yönetimi</h2><p class="alt">E-posta ve şifrenizle girin; ardından e-postanıza bir kod göndereceğiz.</p>
   ${mesaj?`<div class="uyari-serit${bilgiMi?" bilgi":""}" role="alert">${ik(bilgiMi?"bilgi":"uyari")}<span>${esc(mesaj)}</span></div>`:""}
   <form id="gForm" novalidate>
    <div class="alan"><label class="et" for="gE">E-posta</label><input id="gE" type="email" autocomplete="username" required value="${esc(eposta||"")}" placeholder="ornek@gmail.com"></div>
    <div class="alan"><label class="et" for="gS">Şifre</label><div class="sifre-kutu"><input id="gS" type="password" autocomplete="current-password" required><button type="button" id="gGoster">Göster</button></div></div>
    <div class="giris-alt"><a href="#" id="gDavet">Davet edildim, hesap oluşturacağım</a><a href="#" id="gUnut">Şifremi unuttum</a></div>
    <button class="btn ana" id="gBtn">Devam et</button><p class="hata-yazi" id="gHata" role="alert"></p></form>
   <p class="not" style="text-align:center;margin-top:14px">Kafe yöneticisi misiniz? <a href="panel.html">İşletme paneline gidin</a></p>`);
  const f=$("gForm"),yaz=t=>{$("gHata").textContent=t||""};
  $("gGoster").onclick=()=>{const i=$("gS");i.type=i.type==="password"?"text":"password";$("gGoster").textContent=i.type==="password"?"Göster":"Gizle"};
  $("gUnut").onclick=e=>{e.preventDefault();sifreUnuttum($("gE").value.trim())};
  $("gDavet").onclick=e=>{e.preventDefault();davetKayit($("gE").value.trim())};
  if(!$("gE").value)$("gE").focus();else $("gS").focus();
  f.onsubmit=async e=>{
    e.preventDefault();yaz("");const eposta=kucuk($("gE").value.trim()),sifre=$("gS").value;
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(eposta)){yaz("Geçerli bir e-posta adresi yazın.");return}
    if(!sifre){yaz("Şifrenizi yazın.");return}
    const b=$("gBtn");b.disabled=true;b.textContent="Kontrol ediliyor…";
    try{
      const r=await S.sb.auth.signInWithPassword({email:eposta,password:sifre});if(r.error)throw r.error;
      const r2=await S.sb.rpc("platform_giris_baslat");
      if(r2.error){await S.sb.auth.signOut({scope:"local"}).catch(()=>{});
        throw new Error(String(r2.error.message||"").indexOf("platform_yetkisi_yok")>=0?"Bu hesabın PaceQR yönetim paneline yetkisi yok. Kafe yöneticisiyseniz işletme paneline gidin.":hataMetni(r2.error))}
      const a={belirtec:r2.data,eposta,zaman:Date.now(),gonderim:0};adimYaz(a);
      await kodGonder(a,true);
    }catch(er){b.disabled=false;b.textContent="Devam et";yaz(er.message&&!er.status&&!er.code?er.message:hataMetni(er))}
  };
}
async function kodGonder(a,ilk){
  let hata="";
  try{const r=await S.sb.auth.reauthenticate();if(r.error)throw r.error;a.gonderim=Date.now();adimYaz(a)}
  catch(er){hata=hataMetni(er)}
  kodEkrani(a,hata,ilk);
}
function kodEkrani(a,hata,ilk){
  document.title="E-posta kodu · PaceQR Yönetim";
  girisCiz(`<h2>E-postanızı kontrol edin</h2><p class="alt"><b>${esc(maskele(a.eposta))}</b> adresine ${KOD_UZUNLUK} haneli bir giriş kodu ${a.gonderim?"gönderdik":"gönderiyoruz"}. Kodu aşağıya yazın.</p>
   ${hata?`<div class="uyari-serit" role="alert">${ik("uyari")}<span>${esc(hata)}</span></div>`:""}
   <form id="kForm" novalidate>
    <div class="alan"><label class="et" for="kKod">Giriş kodu</label><input id="kKod" class="kod-giris" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" required placeholder="${"•".repeat(KOD_UZUNLUK)}"></div>
    <button class="btn ana" id="kBtn">Girişi tamamla</button><p class="hata-yazi" id="kHata" role="alert"></p></form>
   <div class="kod-alt"><button class="btn ince kucuk" id="kTekrar" type="button">Kodu tekrar gönder</button><button class="btn ince kucuk" id="kGeri" type="button">Farklı hesapla gir</button></div>
   <div class="bilgi-kutu" style="margin-top:18px">Kod, e-postanın konusunda ve içinde yazar (konu “PaceQR giriş kodunuz: …”; Türkçe e-posta ayarı yapılmadıysa İngilizce “… is your verification code”). Birkaç dakika içinde gelmezse istenmeyen (spam) klasörüne bakın. Kod 15 dakika geçerlidir; 5 hatalı denemeden sonra baştan giriş gerekir.</div>`);
  const yaz=t=>{$("kHata").textContent=t||""},inp=$("kKod");inp.focus();
  inp.oninput=()=>{inp.value=inp.value.replace(/\D/g,"").slice(0,10);if(inp.value.length===KOD_UZUNLUK)$("kForm").requestSubmit()};
  const tekrar=$("kTekrar");const sayac=()=>{const k=Math.ceil((a.gonderim+60e3-Date.now())/1000);if(!document.body.contains(tekrar))return;if(k>0){tekrar.disabled=true;tekrar.textContent=`Kodu tekrar gönder (${k} sn)`;setTimeout(sayac,1000)}else{tekrar.disabled=false;tekrar.textContent="Kodu tekrar gönder"}};sayac();
  tekrar.onclick=()=>{tekrar.disabled=true;kodGonder(a,false)};
  $("kGeri").onclick=async()=>{adimSil();await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani("",a.eposta)};
  $("kForm").onsubmit=async e=>{
    e.preventDefault();if($("kBtn").disabled)return;yaz("");const kod=inp.value.trim();
    if(!/^\d{6,10}$/.test(kod)){yaz(`E-postadaki ${KOD_UZUNLUK} haneli kodu yazın.`);return}
    const b=$("kBtn");b.disabled=true;b.textContent="Doğrulanıyor…";
    let r;
    try{r=await rpc("platform_giris_kod",{p_kod:kod})}
    catch(er){adimSil();await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani(er.message,a.eposta);return}
    if(r&&r.ok){adimSil();await panelAc();return}
    const h=r&&r.hata;
    if(h==="cok_deneme"){adimSil();await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani(hataMetni("cok_deneme"),a.eposta);return}
    b.disabled=false;b.textContent="Girişi tamamla";inp.value="";inp.focus();
    yaz(h==="kod_hatali"?`Kod hatalı. ${r.kalan} deneme hakkınız kaldı.`:"Kodun süresi dolmuş ya da kod henüz gelmemiş. “Kodu tekrar gönder” ile yeni kod isteyin.");
  };
}
function sifreUnuttum(eposta){
  girisCiz(`<h2>Şifrenizi mi unuttunuz?</h2><p class="alt">E-posta adresinizi yazın; şifre sıfırlama bağlantısı gönderelim. Bağlantı sizi bu sayfaya getirir.</p>
   <form id="uForm" novalidate><div class="alan"><label class="et" for="uE">E-posta</label><input id="uE" type="email" autocomplete="username" value="${esc(eposta||"")}"></div>
   <button class="btn ana" id="uBtn">Sıfırlama bağlantısı gönder</button><p class="hata-yazi" id="uH"></p></form><p style="text-align:center;margin-top:10px"><a href="#" id="uGeri">Girişe dön</a></p>`);
  $("uGeri").onclick=e=>{e.preventDefault();girisEkrani("",$("uE").value.trim())};
  $("uForm").onsubmit=async e=>{e.preventDefault();const em=kucuk($("uE").value.trim());if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){$("uH").textContent="Geçerli bir e-posta yazın.";return}
    $("uBtn").disabled=true;const r=await S.sb.auth.resetPasswordForEmail(em,{redirectTo:BU_SAYFA});
    if(r.error){$("uBtn").disabled=false;$("uH").textContent=hataMetni(r.error);return}
    girisEkrani("Adres kayıtlıysa sıfırlama bağlantısı birkaç dakika içinde gelir. Bağlantıya dokunup yeni şifrenizi belirleyin.",em,true)};
}
function davetKayit(eposta){
  girisCiz(`<h2>Davetle hesap oluştur</h2><p class="alt">PaceQR yöneticisi sizi davet ettiyse, davet edilen e-postayla hesap oluşturun. E-postanızı onayladıktan sonra buradan giriş yaparsınız.</p>
   <form id="dForm" novalidate><div class="alan"><label class="et" for="dE">E-posta</label><input id="dE" type="email" autocomplete="username" value="${esc(eposta||"")}"></div>
   <div class="alan"><label class="et" for="dS">Şifre</label><input id="dS" type="password" autocomplete="new-password" minlength="8" placeholder="En az 8 karakter"></div>
   <div class="alan"><label class="et" for="dS2">Şifre (tekrar)</label><input id="dS2" type="password" autocomplete="new-password"></div>
   <button class="btn ana" id="dBtn">Hesap oluştur</button><p class="hata-yazi" id="dH"></p></form><p style="text-align:center;margin-top:10px"><a href="#" id="dGeri">Girişe dön</a></p>`);
  $("dGeri").onclick=e=>{e.preventDefault();girisEkrani("",$("dE").value.trim())};
  $("dForm").onsubmit=async e=>{e.preventDefault();const em=kucuk($("dE").value.trim()),s1=$("dS").value,s2=$("dS2").value,h=$("dH");
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){h.textContent="Geçerli bir e-posta yazın.";return}
    if(s1.length<8){h.textContent="Şifre en az 8 karakter olmalı.";return}if(s1!==s2){h.textContent="Şifreler aynı değil.";return}
    $("dBtn").disabled=true;const r=await S.sb.auth.signUp({email:em,password:s1,options:{emailRedirectTo:BU_SAYFA}});
    if(r.error){$("dBtn").disabled=false;h.textContent=hataMetni(r.error);return}
    if(r.data&&r.data.session)await S.sb.auth.signOut({scope:"local"}).catch(()=>{});
    girisEkrani("Hesabınız oluşturuldu. E-postanıza gelen onay bağlantısına dokunun, sonra bu sayfadan giriş yapın.",em,true)};
}
function yeniSifreEkrani(){
  girisCiz(`<h2>Yeni şifre belirleyin</h2><p class="alt">Bundan sonra bu şifreyle gireceksiniz. Giriş yine e-posta koduyla tamamlanır.</p>
   <form id="ySForm" novalidate><div class="alan"><label class="et" for="yS1">Yeni şifre</label><input id="yS1" type="password" autocomplete="new-password" minlength="8"></div>
   <div class="alan"><label class="et" for="yS2">Yeni şifre (tekrar)</label><input id="yS2" type="password" autocomplete="new-password"></div>
   <button class="btn ana" id="ySBtn">Şifreyi kaydet</button><p class="hata-yazi" id="ySH"></p></form>`);
  $("ySForm").onsubmit=async e=>{e.preventDefault();const s1=$("yS1").value,s2=$("yS2").value,h=$("ySH");
    if(s1.length<8){h.textContent="Şifre en az 8 karakter olmalı.";return}if(s1!==s2){h.textContent="Şifreler aynı değil.";return}
    $("ySBtn").disabled=true;const r=await S.sb.auth.updateUser({password:s1});
    if(r.error){$("ySBtn").disabled=false;h.textContent=hataMetni(r.error);return}
    const em=r.data&&r.data.user&&r.data.user.email;await S.sb.auth.signOut({scope:"local"}).catch(()=>{});
    history.replaceState(null,"",BU_SAYFA);girisEkrani("Şifreniz değişti. Yeni şifrenizle giriş yapın.",em,true)};
}
function oturumBitti(){if(!S.panelAcik)return;S.panelAcik=false;clearInterval(S.saatZ);clearInterval(S.canliZ);modalKapat();
  S.sb.auth.signOut({scope:"local"}).catch(()=>{}).then(()=>girisEkrani("Oturumunuzun süresi doldu ya da kapatıldı. Güvenliğiniz için yeniden giriş yapın.",S.durum&&S.durum.eposta))}

// =====================================================================
// UYGULAMA İSKELETİ
// =====================================================================
const NAV=[
 {grup:null,s:["genel","canli"]},
 {grup:"Kafeler",s:["kafeler","yeni","qr"]},
 {grup:"Raporlar",s:["hiz"]},
 {grup:"Gelir",s:["gelir","talepler"]},
 {grup:"İletişim",s:["duyurular"]},
 {grup:"Güvenlik",s:["ekip","kayitlar"]}
];
const SAYFA={};
function sayfa(ad,t){SAYFA[ad]=Object.assign({ad},t)}
function iskelet(){
  const e=(S.durum&&S.durum.eposta)||"";
  $("kok").innerHTML=`<div class="uyg pf"><aside class="yan" id="yan" aria-label="Ana menü"><a class="marka" href="#genel"><span class="nok"></span>PaceQR<span class="pf-etiket">Yönetim</span></a>
   <nav class="nav" id="nav"></nav>
   <div class="yan-alt"><a class="kullanici" href="#ekip"><span class="avatar">${esc((e.charAt(0)||"?").toLocaleUpperCase("tr"))}</span><span style="min-width:0"><b>${esc(e)}</b><small>${S.durum&&S.durum.kurucu?"Kurucu yönetici":"Platform yöneticisi"}</small></span></a>
   <a class="kullanici" href="#" data-e="cikis">${ik("cikis")}<span>Çıkış yap</span></a></div></aside>
   <div class="perde" id="perde" hidden data-e="menuKapat"></div>
   <div class="ana-alan"><header class="ust"><button class="btn ince ikon menu-btn" data-e="menuAc" aria-label="Menüyü aç">${ik("menuac")}</button><h1 id="sayfaBaslik"></h1><span class="ara"></span>
   <span class="canli-rozet canli pf-oturum" id="oturumRozet" title="E-posta koduyla doğrulanmış oturum"><i></i><span></span></span></header>
   <main class="icerik" id="icerik" tabindex="-1"></main></div></div>`;
}
function navCiz(){
  const n=$("nav");if(!n)return;const oz=S.veri.ozet||{};
  const rozetler={talepler:oz.yeni_talep||0,gelir:(oz.gecikenler||[]).length};
  n.innerHTML=NAV.map(g=>(g.grup?`<h6>${esc(g.grup)}</h6>`:"")+g.s.map(a=>{const x=SAYFA[a],on=S.sayfa===a||(a==="kafeler"&&S.sayfa==="kafe");
    return `<a href="#${a}" class="${on?"on":""}" ${on?'aria-current="page"':""}>${ik(x.ikon)}<span>${esc(x.baslik)}</span>${rozetler[a]?`<span class="say">${rozetler[a]}</span>`:""}</a>`}).join("")).join("")+
   `<h6>Bağlantılar</h6><a href="panel.html" target="_blank" rel="noopener">${ik("panel")}<span>İşletme paneli</span>${ik("dis","dis")}</a><a href="index.html" target="_blank" rel="noopener">${ik("site")}<span>Tanıtım sitesi</span>${ik("dis","dis")}</a>`;
}
function oturumRozetCiz(){const r=$("oturumRozet");if(!r||!S.durum)return;const b=S.durum.bitis?zmn(S.durum.bitis):null;
  if(b&&b<=new Date()){oturumBitti();return}
  r.querySelector("span").textContent=b?`Oturum açık · bitiş ${hm(b)}`:"Doğrulandı"}
function hashOku(){const h=decodeURIComponent((location.hash||"").slice(1)).split("/");const ad=SAYFA[h[0]]?h[0]:"genel";return [ad,h.slice(1)]}
function git(ad,param,yenile){
  S.sayfa=ad;S.param=param||[];
  const yeniHash="#"+[ad].concat(S.param).join("/");if(location.hash!==yeniHash)history.replaceState(null,"",yeniHash);
  $("yan")&&$("yan").classList.remove("acik");$("perde")&&($("perde").hidden=true);
  modalKapat();ciz();scrollTo(0,0);
  const s=SAYFA[ad];if(s.yukle){const k=ad+"/"+S.param.join("/");if(yenile||!S.zaman[k]||Date.now()-S.zaman[k]>(s.taze||45e3)){
    Promise.resolve().then(()=>s.yukle(yenile)).then(()=>{S.zaman[k]=Date.now();if(S.sayfa===ad)ciz()}).catch(e=>{if(S.panelAcik){hataGoster(e);if(S.sayfa===ad)ciz()}})}}
  if(ad!=="canli")clearInterval(S.canliZ);
}
function ciz(){
  if(!S.panelAcik)return;const s=SAYFA[S.sayfa];
  $("sayfaBaslik").textContent=s.baslikFn?s.baslikFn():s.baslik;
  document.title=(s.baslikFn?s.baslikFn():s.baslik)+" · PaceQR Yönetim";
  try{$("icerik").innerHTML=s.ciz()}catch(e){console.error(e);$("icerik").innerHTML=bos("uyari","Bu sayfa gösterilemedi",esc(e.message))}
  if(s.sonra)try{s.sonra()}catch(e){console.error(e)}
  navCiz();oturumRozetCiz();
}
// Telefon döndürülünce grafikleri yeni genişliğe göre çiz (formu olan sayfaya dokunma)
const darDegisti=()=>{if(S.panelAcik&&document.querySelector("#icerik .grafik-svg")&&!document.querySelector("#icerik form"))ciz()};
if(DAR.addEventListener)DAR.addEventListener("change",darDegisti);else if(DAR.addListener)DAR.addListener(darDegisti);
addEventListener("hashchange",()=>{if(!S.panelAcik)return;const [a,p]=hashOku();if(a!==S.sayfa||p.join("/")!==S.param.join("/"))git(a,p)});

// Olaylar: data-e (tıklama), data-d (değişiklik), data-i (yazma)
const EYLEM={
 kapat:()=>modalKapat(),
 menuAc:()=>{$("yan").classList.add("acik");$("perde").hidden=false},menuKapat:()=>{$("yan").classList.remove("acik");$("perde").hidden=true},
 cikis:()=>onay("Çıkış yapılsın mı?","Bu cihazdaki yönetim oturumu kapanır. Yeniden girişte şifre ve e-posta kodu istenir.","Çıkış yap",async()=>{
   try{await rpc("platform_cikis")}catch(e){}S.panelAcik=false;clearInterval(S.saatZ);clearInterval(S.canliZ);await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani("Çıkış yaptınız.",S.durum&&S.durum.eposta,true)},false),
 yenile:()=>{const k=S.sayfa+"/"+S.param.join("/");delete S.zaman[k];git(S.sayfa,S.param,true)},
 git:el=>{location.hash="#"+el.dataset.s},
 kopyala:el=>kopyala(el.dataset.m)
};
const DEGIS={},YAZ={};
document.addEventListener("click",e=>{const el=e.target.closest("[data-e]");if(!el)return;const f=EYLEM[el.dataset.e];if(f){e.preventDefault();try{const r=f(el,e);if(r&&r.catch)r.catch(hataGoster)}catch(er){hataGoster(er)}}});
document.addEventListener("change",e=>{const el=e.target.closest("[data-d]");if(!el)return;const f=DEGIS[el.dataset.d];if(f)try{const r=f(el,e);if(r&&r.catch)r.catch(hataGoster)}catch(er){hataGoster(er)}});
document.addEventListener("input",e=>{const el=e.target.closest("[data-i]");if(!el)return;const f=YAZ[el.dataset.i];if(f)f(el,e)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("modalPerde"))modalKapat()});
// Butonu kilitleyip işlem yap; hata ise metni yaz
async function islem(btn,fn,basari,hataYer){
  if(btn)btn.disabled=true;if(hataYer)hataYer.textContent="";
  try{const r=await fn();if(basari)bildir(typeof basari==="function"?basari(r):basari);return r}
  catch(e){if(hataYer)hataYer.textContent=e.message;else hataGoster(e);throw e}
  finally{if(btn&&document.body.contains(btn))btn.disabled=false}
}
const sessiz=p=>p.catch(()=>{});
// Bir değişiklikten sonra bağlı verileri tazele
function tazele(...anahtar){anahtar.forEach(a=>{if(a==="kafeler")S.veri.kafeler=null;Object.keys(S.zaman).forEach(k=>{if(k===a||k.indexOf(a+"/")===0)delete S.zaman[k]})});ozetArkada()}
function ozetArkada(){sessiz(rpc("platform_ozet").then(o=>{S.veri.ozet=o;S.zaman["genel/"]=Date.now();navCiz();if(S.sayfa==="genel")ciz()}))}

// =====================================================================
// SAYFALAR
// =====================================================================
const sayfaBas=(baslik,metin,dugmeler)=>`<div class="sayfa-bas"><div><h2>${esc(baslik)}</h2>${metin?`<p>${metin}</p>`:""}</div><div class="btn-grup">${dugmeler||""}<button class="btn ince ikon" data-e="yenile" aria-label="Yenile" title="Yenile">${ik("yenile")}</button></div></div>`;
function selam(){const s=new Date().getHours();return s<5?"İyi geceler":s<12?"Günaydın":s<18?"İyi günler":"İyi akşamlar"}

// ---------- Genel bakış ----------
sayfa("genel",{baslik:"Genel bakış",ikon:"genel",
 yukle:async()=>{const [o]=await Promise.all([rpc("platform_ozet"),planlarYukle()]);S.veri.ozet=o},
 ciz:()=>{
  const o=S.veri.ozet;if(!o)return yukleniyor();const k=o.kafe||{},b=o.bugun||{},n=new Date();
  const g=(o.gunluk||[]).map(x=>{const d=yerel(x.gun);return {et:`${d.getDate()} ${AYK[d.getMonth()]}`,kisaEt:String(d.getDate()),deger:+x.siparis}});
  const ciro30=(o.gunluk||[]).reduce((s,x)=>s+Number(x.ciro||0),0),sip30=(o.gunluk||[]).reduce((s,x)=>s+Number(x.siparis||0),0);
  const dikkat=[];
  if(o.yeni_talep)dikkat.push(["talep","nar",`${o.yeni_talep} yeni plan talebi`,"Kafeler plan değişikliği istiyor","#talepler"]);
  (o.gecikenler||[]).forEach(x=>dikkat.push(["abonelik","kritik",`Ödeme gecikti: ${x.ad}`,x.donem_bitis?`Dönem sonu ${tarih(x.donem_bitis)}`:"Abonelik gecikmede",`#kafe/${x.id}/abonelik`]));
  (o.deneme_bitiyor||[]).forEach(x=>{const kg=gunKaldi(x.deneme_bitis);dikkat.push(["saat","uyari",`Deneme ${kg<0?"bitti":"bitiyor"}: ${x.ad}`,kg<0?`${-kg} gün önce bitti`:kg===0?"Bugün bitiyor":`${kg} gün kaldı`,`#kafe/${x.id}/abonelik`])});
  (o.hatirlatmalar||[]).forEach(x=>dikkat.push(["not","bilgi",`${NOT_TUR[x.tur]||"Not"}: ${x.ad}`,`${x.metin.slice(0,90)} · ${tarih(x.hatirlatma)}`,`#kafe/${x.isletme_id}/notlar`]));
  (o.sessiz||[]).forEach(x=>dikkat.push(["canli","",`Sessiz: ${x.ad}`,x.son_siparis?`Son sipariş ${once(x.son_siparis)}`:"Henüz hiç sipariş yok",`#kafe/${x.id}`]));
  return `${sayfaBas(`${selam()}${S.durum&&S.durum.eposta?", "+S.durum.eposta.split("@")[0]:""}`,`${GUNLER[n.getDay()]}, ${n.getDate()} ${AYLAR[n.getMonth()]} ${n.getFullYear()} · PaceQR'ı kullanan tüm kafelerin özeti.`,`<a class="btn ana" href="#yeni">${ik("arti")}Yeni kafe kur</a>`)}
   <div class="izgara i4">
    ${stat("kafe","Kafeler",say(k.toplam),`${say(k.pilot)} pilot · ${say(k.deneme)} deneme · ${say(k.aktif)} aktif${k.askida?` · ${say(k.askida)} askıda`:""}`,"#kafeler")}
    ${stat("canli","Bugün sipariş",say(b.siparis),`${say(b.kafe)} kafede · son 1 saatte ${say(b.siparis_1s)} · ${say(b.acik_masa)} açık masa`,"#canli")}
    ${stat("finans","Bugün kafelerin cirosu",tl(b.ciro),`Son 30 gün: ${tlk(ciro30)} · ${say(sip30)} sipariş`)}
    ${stat("abonelik","Aylık abonelik geliri",tl(o.mrr),`Bu ay tahsil edilen: ${tl(o.bu_ay_tahsilat)}${Number(o.bekleyen_odeme)?` · bekleyen ${tl(o.bekleyen_odeme)}`:""}`,"#gelir")}
   </div><div class="bosluk"></div>
   <div class="izgara i21">
    <div class="kart"><div class="kart-bas"><div><h3>Son 30 gün sipariş</h3><p>Tüm kafeler · günlük sipariş sayısı</p></div><a class="btn kucuk" href="#canli">${ik("canli")}Canlı durum</a></div>
     <div class="grafik">${cubukGrafik(g,{etiket:"Son 30 gün günlük sipariş",bicim:v=>say(v)+" sipariş",kisa:v=>say(v)})}</div></div>
    <div class="kart"><div class="kart-bas"><div><h3>Dikkat</h3><p>${dikkat.length?dikkat.length+" konu":"Bekleyen konu yok"}</p></div></div>
     ${dikkat.length?`<ul class="akis pf-dikkat">${dikkat.slice(0,12).map(d=>`<li><a href="${esc(d[4])}"><span class="nok ${d[1]}">${ik(d[0])}</span><span><b>${esc(d[2])}</b><small>${esc(d[3])}</small></span>${ik("sag","ok-ok")}</a></li>`).join("")}</ul>`
      :bos("tik","Her şey yolunda","Gecikme, biten deneme, sessiz kafe ya da yeni talep yok.")}</div>
   </div><div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>Son işlemler</h3><p>Yönetim panelinde yapılan son işlemler</p></div><a class="btn kucuk" href="#kayitlar">Tüm kayıtlar</a></div>
    ${(o.son_kayitlar||[]).length?`<div class="tablo-kap"><table class="tablo"><tbody>${o.son_kayitlar.map(x=>`<tr><td class="sik">${tarihSaat(x.zaman)}</td><td>${rozet(ISLEM[x.islem]||x.islem,ISLEM_RENK(x.islem))}</td><td>${esc(x.ozet)}${x.isletme?`<span class="alt">${esc(x.isletme)}</span>`:""}</td><td class="not">${esc(x.kim||"")}</td></tr>`).join("")}</tbody></table></div>`:bos("kayit","Henüz işlem yok","")}</div>`;
 }});

// ---------- Canlı durum ----------
function canliDurum(c){
  if(c.durum==="askida"||c.durum==="iptal")return [c.durum==="iptal"?"İptal":"Askıda","kritik",6];
  if(+c.siparis_1s>0||+c.acik_masa>0||+c.bekleyen>0)return ["Şu an aktif","ok",1];
  if(+c.ekran>0)return ["Ekran açık","bilgi",2];
  if(+c.siparis_bugun>0)return ["Bugün çalıştı","bilgi",3];
  if(!c.son_siparis)return ["Henüz sipariş yok","",5];
  const g=Math.floor((Date.now()-zmn(c.son_siparis))/864e5);
  return g>=3?[`Sessiz · ${g} gün`,"uyari",4]:["Son 3 günde çalıştı","",3];
}
sayfa("canli",{baslik:"Canlı durum",ikon:"canli",taze:1e4,
 yukle:async()=>{S.veri.canli=await rpc("platform_canli");S.veri.canliZaman=Date.now()},
 ciz:()=>{
  const l=S.veri.canli;if(!l)return yukleniyor();
  const aktif=l.filter(c=>canliDurum(c)[2]===1).length,sum=k=>l.reduce((s,c)=>s+Number(c[k]||0),0);
  const sirali=l.slice().sort((a,b)=>canliDurum(a)[2]-canliDurum(b)[2]||(zmn(b.son_siparis||0)-zmn(a.son_siparis||0)));
  return `${sayfaBas("Canlı durum",`Hangi kafe şu an sipariş alıyor, hangisi sessiz. ${S.f.canliOto?"Her 30 saniyede kendiliğinden yenilenir.":"Otomatik yenileme kapalı."} Son güncelleme ${S.veri.canliZaman?hm(new Date(S.veri.canliZaman))+":"+pad(new Date(S.veri.canliZaman).getSeconds()):"—"}.`,
    `<button class="btn" data-e="canliOto">${ik(S.f.canliOto?"duraklat":"oynat")}${S.f.canliOto?"Otomatik yenilemeyi durdur":"Otomatik yenile"}</button>`)}
   <div class="izgara i4">
    ${stat("canli","Şu an aktif kafe",say(aktif),`${say(l.length)} kafeden`)}
    ${stat("kafe","Açık masa",say(sum("acik_masa")),`${say(sum("musteri"))} misafir telefonu masada`)}
    ${stat("saat","Bekleyen sipariş",say(sum("bekleyen")),`${say(sum("hazir"))} hazır, servis bekliyor · ${say(sum("cagri"))} açık çağrı`)}
    ${stat("panel","Açık personel ekranı",say(sum("ekran")),"Son 1 saatte bağlı mutfak, garson ve panel ekranları")}
   </div><div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>Kafeler</h3><p>Aktif olanlar üstte</p></div></div>
    ${sirali.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Kafe</th><th>Durum</th><th>Son sipariş</th><th class="s">Son 1 saat</th><th class="s">Bugün</th><th class="s">Bugün ciro</th><th class="s">Açık masa</th><th class="s">Bekleyen / hazır</th><th class="s">Çağrı</th><th class="s">Ekran</th><th>Son ekran</th></tr></thead><tbody>
     ${sirali.map(c=>{const d=canliDurum(c);return `<tr class="tikla" data-e="git" data-s="kafe/${esc(c.id)}"><td><b>${esc(c.ad)}</b><span class="alt">${esc(c.slug)}</span></td><td><span class="pf-durum ${d[1]}"><i></i>${esc(d[0])}</span></td>
      <td class="sik">${c.son_siparis?once(c.son_siparis):"—"}</td><td class="s">${say(c.siparis_1s)}</td><td class="s">${say(c.siparis_bugun)}</td><td class="s sik">${tl(c.ciro_bugun)}</td><td class="s">${say(c.acik_masa)}</td>
      <td class="s">${say(c.bekleyen)} / ${say(c.hazir)}</td><td class="s">${+c.cagri?rozet(say(c.cagri),"nar"):"0"}</td><td class="s">${say(c.ekran)}</td><td class="sik">${c.son_ekran?once(c.son_ekran):"—"}</td></tr>`}).join("")}</tbody></table></div>`
     :bos("kafe","Henüz kafe yok","",`<a class="btn ana" href="#yeni">Yeni kafe kur</a>`)}</div>`;
 },
 sonra:()=>{clearInterval(S.canliZ);if(S.f.canliOto)S.canliZ=setInterval(()=>{if(S.sayfa!=="canli"||document.hidden||$("modalPerde"))return;sessiz(rpc("platform_canli").then(l=>{S.veri.canli=l;S.veri.canliZaman=Date.now();if(S.sayfa==="canli")ciz()}))},30000)}
});
EYLEM.canliOto=()=>{S.f.canliOto=!S.f.canliOto;ciz()};

// ---------- Kafeler ----------
const KAFE_SIRA={yeni:["Yeni eklenen",(a,b)=>zmn(b.olusturma)-zmn(a.olusturma)],ad:["Ada göre",(a,b)=>a.ad.localeCompare(b.ad,"tr")],
 siparis:["Son sipariş",(a,b)=>zmn(b.son_siparis||0)-zmn(a.son_siparis||0)],ciro:["30 gün ciro",(a,b)=>Number(b.ciro_30g)-Number(a.ciro_30g)],
 bitis:["Bitiş tarihi",(a,b)=>(kafeBitis(a)||"9999").localeCompare(kafeBitis(b)||"9999")]};
const kafeBitis=i=>i.durum==="deneme"?i.deneme_bitis:i.donem_bitis;
function kafeSuz(){const l=S.veri.kafeler||[],a=kucuk(S.f.ara.trim());
  return l.filter(i=>(!S.f.durum||i.durum===S.f.durum)&&(!a||kucuk([i.ad,i.slug,i.yonetici_eposta,i.davet_eposta,i.yetkili,i.telefon,i.sehir].join(" ")).includes(a))).sort(KAFE_SIRA[S.f.sirala][1])}
// SQL 21: menüde zorunlu ürün bilgisi (satıştaki ürünler). Enerji küçük işletmeler için 31.12.2027'ye kadar zorunlu değil.
function uyumHucre(u){if(!u||!+u.urun)return `<span class="not">Menü boş</span>`;
  const e=Math.max(+u.bilesen_eksik,+u.alerjen_eksik);
  return e?`<span class="rozet uyari" title="${say(u.bilesen_eksik)} üründe bileşen, ${say(u.alerjen_eksik)} üründe alerjen eksik; ${say(u.enerji_eksik)} üründe kcal yok">${say(e)} / ${say(u.urun)} eksik</span>`
   :`<span class="rozet ok" title="${say(u.enerji_eksik)} üründe kcal yok">Tamam</span>`}
function kafeTablo(l){
  if(!l.length)return bos("ara","Kafe bulunamadı","Aramayı ya da süzgeci değiştirin.");
  return `<table class="tablo"><thead><tr><th>Kafe</th><th>Yetkili</th><th>Plan</th><th>Durum</th><th>Bitiş</th><th class="s">Aylık</th><th class="s">Masa</th><th class="s">Sipariş (30 gün)</th><th>Son sipariş</th><th>Son giriş</th>${S.veri.uyum?`<th title="Satıştaki ürünlerde eksik bileşen listesi / alerjen işareti (bileşen 31.12.2026'dan itibaren zorunlu)">Menü bilgisi</th>`:""}</tr></thead><tbody>${l.map(i=>{const bit=kafeBitis(i),kg=gunKaldi(bit);
   return `<tr class="tikla" data-e="git" data-s="kafe/${esc(i.id)}"><td><b>${esc(i.ad)}</b><span class="alt">${esc(i.slug)}${i.sehir?" · "+esc(i.sehir):""} · ${tarih(i.olusturma)}</span></td>
    <td>${esc(i.yetkili||"")}${i.telefon?`<span class="alt">${esc(i.telefon)}</span>`:""}${!i.yetkili&&!i.telefon?`<span class="not">${esc(i.yonetici_eposta||i.davet_eposta||"—")}</span>`:""}</td>
    <td>${esc(planAd(i.plan))}</td><td>${abRozet(i.durum)}${+i.bekleyen_talep?" "+rozet(i.bekleyen_talep+" talep","nar"):""}</td>
    <td class="sik">${bit?`${tarih(bit)}${kg!=null&&kg<=7&&["deneme","aktif","gecikmede"].includes(i.durum)?` <span class="rozet ${kg<0?"kritik":"uyari"}">${kg<0?-kg+" gün geçti":kg+" gün"}</span>`:""}`:"—"}</td>
    <td class="s sik">${ucretYaz(i.aylik_ucret,i.plan_ucret)}</td><td class="s">${say(i.masa)}</td><td class="s">${say(i.siparis_30g)}</td><td class="sik">${i.son_siparis?once(i.son_siparis):"—"}</td><td class="sik">${i.son_giris?once(i.son_giris):"—"}</td>${S.veri.uyum?`<td class="sik">${uyumHucre(S.veri.uyum.get(i.id))}</td>`:""}</tr>`}).join("")}</tbody></table>`;
}
sayfa("kafeler",{baslik:"Kafeler",ikon:"kafe",
 yukle:async()=>{const [l,u]=await Promise.all([rpc("platform_kafeler"),rpc("platform_menu_uyum").catch(()=>null),planlarYukle()]);S.veri.kafeler=l;S.veri.uyum=u?new Map(u.map(x=>[x.isletme_id,x])):null},
 ciz:()=>{
  const l=S.veri.kafeler;if(!l)return yukleniyor();const say2=d=>l.filter(i=>i.durum===d).length;
  const cip=(k,ad,n)=>`<button class="cip ${S.f.durum===k?"on":""}" data-e="kafeDurum" data-k="${k}">${esc(ad)}${n!=null?` · ${n}`:""}</button>`;
  return `${sayfaBas("Kafeler",`PaceQR'ı kullanan ${say(l.length)} kafe. Bir satıra dokunun: abonelik, çalışanlar, siparişler, notlar ve kayıtlar.`,`<button class="btn" data-e="kafeCsv">${ik("indir")}CSV</button><a class="btn ana" href="#yeni">${ik("arti")}Yeni kafe kur</a>`)}
   <div class="kart sifir"><div class="kart-bas pf-suzgec"><div class="cipler">${cip("","Tümü",l.length)}${Object.keys(AB_DURUM).filter(d=>say2(d)).map(d=>cip(d,AB_DURUM[d][0],say2(d))).join("")}</div>
    <div class="btn-grup"><input type="search" placeholder="Kafe, e-posta, telefon ara" value="${esc(S.f.ara)}" data-i="kafeAra" aria-label="Kafelerde ara" style="width:230px">
    <select data-d="kafeSira" aria-label="Sıralama" style="width:auto">${Object.entries(KAFE_SIRA).map(([k,v])=>`<option value="${k}" ${S.f.sirala===k?"selected":""}>${v[0]}</option>`).join("")}</select></div></div>
    <div class="tablo-kap" id="kafeTablo">${kafeTablo(kafeSuz())}</div></div>`;
 }});
EYLEM.kafeDurum=el=>{S.f.durum=el.dataset.k;ciz()};
DEGIS.kafeSira=el=>{S.f.sirala=el.value;$("kafeTablo").innerHTML=kafeTablo(kafeSuz())};
YAZ.kafeAra=el=>{S.f.ara=el.value;clearTimeout(S.araZ);S.araZ=setTimeout(()=>{const t=$("kafeTablo");if(t)t.innerHTML=kafeTablo(kafeSuz())},120)};
EYLEM.kafeCsv=()=>csv(`paceqr-kafeler-${ymd(new Date())}.csv`,[["Kafe","Bağlantı adı","Şehir","Yetkili","Telefon","Yönetici e-posta","Plan","Durum","Deneme bitişi","Dönem sonu","Aylık ücret","Masa","Sipariş (30 gün)","Ciro (30 gün)","Son sipariş","Son giriş","Kuruluş"]]
  .concat(kafeSuz().map(i=>[i.ad,i.slug,i.sehir,i.yetkili,i.telefon,i.yonetici_eposta||i.davet_eposta,planAd(i.plan),(AB_DURUM[i.durum]||[i.durum])[0],i.deneme_bitis,i.donem_bitis,i.aylik_ucret??i.plan_ucret,i.masa,i.siparis_30g,i.ciro_30g,i.son_siparis?tarihSaat(i.son_siparis):"",i.son_giris?tarihSaat(i.son_giris):"",tarih(i.olusturma)])));

// ---------- Kafe detayı ----------
const SEKME=[["ozet","Özet"],["abonelik","Abonelik ve ödemeler"],["calisanlar","Çalışanlar"],["siparisler","Siparişler"],["notlar","Notlar ve iletişim"],["kayitlar","Kayıtlar"]];
const detay=()=>S.veri.detay[S.param[0]];
async function detayYukle(id){const [d]=await Promise.all([rpc("platform_kafe_detay",{p_isletme:id||S.param[0]}),planlarYukle()]);S.veri.detay[id||S.param[0]]=d;return d}
sayfa("kafe",{baslik:"Kafe",ikon:"kafe",baslikFn:()=>{const d=detay();return d&&d.kafe?d.kafe.ad:"Kafe"},
 yukle:()=>detayYukle(),
 ciz:()=>{
  const d=detay();if(!d)return yukleniyor("Kafe yükleniyor…");if(!d.kafe)return bos("uyari","Kafe bulunamadı","",`<a class="btn" href="#kafeler">Kafelere dön</a>`);
  const k=d.kafe,a=d.abonelik||{},oz=d.ozet||{},sek=SEKME.some(s=>s[0]===S.param[1])?S.param[1]:"ozet";
  const askida=a.durum==="askida";
  return `<div class="sayfa-bas"><div><a class="geri-bag" href="#kafeler">${ik("sol")}Kafeler</a><h2>${esc(k.ad)}</h2><p>${abRozet(a.durum)} ${a.plan&&planAd(a.plan)!==(AB_DURUM[a.durum]||[])[0]?rozet(planAd(a.plan)+" planı",""):""} <span class="not">${esc(k.slug)} · kuruluş ${tarih(k.olusturma)}${d.bilgi&&d.bilgi.sehir?" · "+esc(d.bilgi.sehir):""}</span></p></div>
    <div class="btn-grup"><a class="btn" href="${esc(menuAdres(k.slug,true))}" target="_blank" rel="noopener">${ik("goz")}Menüyü gör</a><a class="btn" href="#qr/${esc(k.id)}">${ik("qr")}Toplu QR</a>
     <button class="btn" data-e="abDuzen" data-id="${esc(k.id)}">${ik("kalem")}Abonelik</button><button class="btn" data-e="odemeEkle" data-id="${esc(k.id)}">${ik("abonelik")}Ödeme ekle</button>
     ${askida?`<button class="btn ana" data-e="askidanCikar" data-id="${esc(k.id)}">${ik("oynat")}Askıdan çıkar</button>`:`<button class="btn tehlike" data-e="askiyaAl" data-id="${esc(k.id)}">${ik("duraklat")}Askıya al</button>`}
     <button class="btn ince ikon" data-e="yenile" aria-label="Yenile">${ik("yenile")}</button></div></div>
   ${askida?`<div class="uyari-serit nar" role="status">${ik("duraklat")}<span><b>Bu kafe askıda</b> (${tarihSaat(a.askiya_alma)}): ${esc(a.askiya_neden||"neden yazılmadı")}. Müşteriler QR menüden sipariş veremez, personel yeni sipariş giremez. Panel açık; kafe verilerini görebilir ve indirebilir.</span></div>`:""}
   <div class="sekmeler" role="tablist">${SEKME.map(s=>`<button role="tab" class="${s[0]===sek?"on":""}" aria-selected="${s[0]===sek}" data-e="git" data-s="kafe/${esc(k.id)}/${s[0]}">${esc(s[1])}${s[0]==="notlar"&&d.notlar.length?`<span class="say">${d.notlar.length}</span>`:""}${s[0]==="abonelik"&&d.talepler.some(t=>t.durum==="yeni")?`<span class="say">!</span>`:""}</button>`).join("")}</div>
   ${KAFE_SEKME[sek](d)}`;
 }});
const KAFE_SEKME={
 ozet:d=>{const k=d.kafe,a=d.abonelik||{},oz=d.ozet||{},m=d.masalar||{};
  const g=(d.gunluk||[]).map(x=>{const t=yerel(x.gun);return {et:`${t.getDate()} ${AYK[t.getMonth()]}`,kisaEt:String(t.getDate()),deger:+x.ciro}});
  const bit=a.durum==="deneme"?a.deneme_bitis:a.donem_bitis;
  return `<div class="izgara i4">${stat("canli","Sipariş (30 gün)",say(oz.siparis_30g),`Toplam ${say(oz.toplam_siparis)} sipariş`)}${stat("finans","Ciro (30 gün)",tl(oz.ciro_30g),"PaceQR'dan geçen siparişler")}
    ${stat("saat","Son kullanım",oz.son_siparis?once(oz.son_siparis):"—",`Son personel girişi: ${oz.son_giris?once(oz.son_giris):"—"}`)}${stat("kafe","Masalar",say(m.toplam),`${say(m.acik)} açık · ${say(m.kapali)} siparişe kapalı${(m.bolgeler||[]).length?" · "+esc(m.bolgeler.join(", ")):""}`)}</div>
   <div class="bosluk"></div><div class="izgara i21">
    <div class="kart"><div class="kart-bas"><div><h3>Son 14 gün ciro</h3><p>Günlük</p></div></div><div class="grafik">${cubukGrafik(g,{etiket:"Son 14 gün ciro",bicim:tl,kisa:v=>tlk(v),renk:"var(--s2)"})}</div></div>
    <div class="kart"><div class="kart-bas"><div><h3>Abonelik</h3><p>${abRozet(a.durum)}</p></div><button class="btn kucuk" data-e="abDuzen" data-id="${esc(k.id)}">Düzenle</button></div>
     <table class="tablo"><tbody><tr><td>Plan</td><td class="s">${esc(planAd(a.plan))}</td></tr><tr><td>Aylık ücret</td><td class="s">${ucretYaz(a.aylik_ucret,a.plan_ucret)}</td></tr>
      <tr><td>Başlangıç</td><td class="s">${tarih(a.baslangic)}</td></tr><tr><td>${a.durum==="deneme"?"Deneme bitişi":"Dönem sonu"}</td><td class="s">${tarih(bit)}${bit?` <span class="not">(${gunKaldi(bit)<0?-gunKaldi(bit)+" gün geçti":gunKaldi(bit)+" gün"})</span>`:""}</td></tr>
      <tr><td>Menüde ürün</td><td class="s">${say(k.menu_urun)}</td></tr><tr><td>Sipariş onayı</td><td class="s">${esc({ilk:"İlk siparişte",hepsi:"Her siparişte"}[k.siparis_onay]||"Kapalı")}</td></tr>
      <tr><td>Hesap alma</td><td class="s">${k.hesap_alma==="kasa"?"Kasadan":"Masadan"}</td></tr>${a.notlar?`<tr><td>Not</td><td class="s">${esc(a.notlar)}</td></tr>`:""}</tbody></table></div>
   </div><div class="bosluk"></div>
   <div class="izgara i2"><div class="kart"><div class="kart-bas"><div><h3>İletişim</h3><p>Yalnızca PaceQR ekibi görür</p></div><a class="btn kucuk" href="#kafe/${esc(k.id)}/notlar">Düzenle</a></div>${iletisimOzet(d)}</div>
    <div class="kart"><div class="kart-bas"><div><h3>Son notlar</h3><p>${d.notlar.length} not</p></div><button class="btn kucuk" data-e="notEkle" data-id="${esc(k.id)}">${ik("arti")}Not</button></div>${notListe(d.notlar.slice(0,3),true)}</div></div>`},
 abonelik:d=>{const k=d.kafe;
  return `<div class="izgara i2"><div class="kart sifir"><div class="kart-bas"><div><h3>Ödemeler</h3><p>Elle girilen kayıtlar; bu panelden para çekilmez</p></div><button class="btn kucuk ana" data-e="odemeEkle" data-id="${esc(k.id)}">${ik("arti")}Ödeme ekle</button></div>${odemeTablo(d.odemeler,false)}</div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>Plan talepleri</h3><p>Kafenin panelinden gönderilen</p></div></div>${d.talepler.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>İstenen</th><th>Not</th><th>Durum</th><th></th></tr></thead><tbody>${d.talepler.map(t=>talepSatir(t,true)).join("")}</tbody></table></div>`:bos("talep","Talep yok","")}</div></div>`},
 calisanlar:d=>{const k=d.kafe;
  return `<div class="kart sifir"><div class="kart-bas"><div><h3>Çalışanlar</h3><p>${d.personel.length} hesap · yönetici, kasa, garson ve mutfak</p></div><button class="btn kucuk ana" data-e="kafeYonetici" data-id="${esc(k.id)}">${ik("arti")}Yönetici ekle / davet et</button></div>
   ${d.personel.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>E-posta</th><th>Rol</th><th>Eklenme</th><th>Son giriş</th></tr></thead><tbody>${d.personel.map(p=>`<tr><td><b>${esc(p.eposta)}</b></td><td>${rozet(ROL[p.rol]||p.rol,p.rol==="yonetici"?"nar":"")}</td><td class="sik">${tarih(p.eklenme)}</td><td class="sik">${p.son_giris?once(p.son_giris):"Hiç girmedi"}</td></tr>`).join("")}</tbody></table></div>`:bos("ekip","Henüz çalışan yok","Yönetici e-postasıyla davet edin.")}</div>
   <div class="bosluk"></div><div class="kart sifir"><div class="kart-bas"><div><h3>Bekleyen davetler</h3><p>Bu e-postalarla kaydolan kişi otomatik bağlanır</p></div></div>
   ${d.davetler.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>E-posta</th><th>Rol</th><th>Davet</th><th></th></tr></thead><tbody>${d.davetler.map(v=>`<tr><td><b>${esc(v.eposta)}</b></td><td>${esc(ROL[v.rol]||v.rol)}</td><td class="sik">${tarih(v.olusturma)}</td><td class="s"><div class="btn-grup" style="justify-content:flex-end"><button class="btn kucuk" data-e="davetMesaj" data-id="${esc(k.id)}" data-m="${esc(v.eposta)}">${ik("mesaj")}Davet mesajı</button>${v.rol==="yonetici"?`<button class="btn kucuk tehlike" data-e="kafeDavetSil" data-id="${esc(k.id)}" data-m="${esc(v.eposta)}">Sil</button>`:""}</div></td></tr>`).join("")}</tbody></table></div>`:bos("posta","Bekleyen davet yok","")}</div>`},
 siparisler:d=>`<div class="kart sifir"><div class="kart-bas"><div><h3>Son 25 sipariş</h3><p>Ayrıntılar kafenin kendi panelinde</p></div></div>
   ${d.son_siparisler.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Zaman</th><th>Masa</th><th>Durum</th><th class="s">Kalem</th><th class="s">Tutar</th></tr></thead><tbody>${d.son_siparisler.map(o=>{const x=SIP_DURUM[o.durum]||[o.durum||"—",""];return `<tr><td class="sik">${tarihSaat(o.olusturma)}</td><td>Masa ${esc(o.masa)}</td><td>${rozet(x[0],x[1])}${o.kapali?` <span class="not">kapandı</span>`:""}</td><td class="s">${say(o.kalem)}</td><td class="s">${tl(o.tutar)}</td></tr>`}).join("")}</tbody></table></div>`:bos("canli","Henüz sipariş yok","")}</div>`,
 notlar:d=>{const k=d.kafe,b=d.bilgi||{};
  return `<div class="izgara i2"><div class="kart"><div class="kart-bas"><div><h3>İletişim bilgileri</h3><p>Yalnızca PaceQR ekibi görür; kafenin menüsünde görünmez</p></div></div>
   <form id="bilgiForm" data-id="${esc(k.id)}"><div class="form2"><div class="alan"><label class="et" for="bY">Yetkili kişi</label><input id="bY" maxlength="80" value="${esc(b.yetkili||"")}"></div><div class="alan"><label class="et" for="bT">Telefon</label><input id="bT" type="tel" maxlength="40" value="${esc(b.telefon||"")}"></div></div>
   <div class="form2"><div class="alan"><label class="et" for="bE">E-posta</label><input id="bE" type="email" maxlength="120" value="${esc(b.eposta||"")}"></div><div class="alan"><label class="et" for="bS">Şehir / ilçe</label><input id="bS" maxlength="60" value="${esc(b.sehir||"")}"></div></div>
   <div class="alan"><label class="et" for="bA">Adres</label><input id="bA" maxlength="200" value="${esc(b.adres||"")}"></div><div class="alan"><label class="et" for="bK">Nereden geldi</label><input id="bK" maxlength="80" value="${esc(b.kaynak||"")}" placeholder="Örn. Bursa görüşmeleri, tavsiye"></div>
   <p class="hata-yazi" id="bH"></p><div class="btn-grup"><button class="btn ana" id="bKaydet">Kaydet</button>${b.telefon?`<a class="btn" href="tel:${esc(b.telefon.replace(/[^\d+]/g,""))}">${ik("telefon")}Ara</a><a class="btn" href="https://wa.me/${esc(waNo(b.telefon))}" target="_blank" rel="noopener">${ik("mesaj")}WhatsApp</a>`:""}</div></form></div>
   <div class="kart"><div class="kart-bas"><div><h3>Notlar</h3><p>Görüşme, arama, ziyaret, destek ve hatırlatmalar</p></div></div>
   <form id="notForm" data-id="${esc(k.id)}"><div class="form2"><div class="alan"><label class="et" for="nT">Tür</label><select id="nT">${Object.entries(NOT_TUR).map(([a,b])=>`<option value="${a}">${esc(b)}</option>`).join("")}</select></div><div class="alan"><label class="et" for="nH">Hatırlatma tarihi (isteğe bağlı)</label><input id="nH" type="date"></div></div>
   <div class="alan"><label class="et" for="nM">Not</label><textarea id="nM" rows="3" maxlength="2000" placeholder="Örn. Fiyatı konuştuk, cuma tekrar aranacak"></textarea></div><p class="hata-yazi" id="nHata"></p><div class="btn-grup"><button class="btn ana" id="nKaydet">Not ekle</button></div></form>
   <hr class="ayrac">${notListe(d.notlar,false)}</div></div>`},
 kayitlar:d=>`<div class="izgara i2"><div class="kart sifir"><div class="kart-bas"><div><h3>PaceQR ekibinin işlemleri</h3><p>Bu kafe için yönetim panelinden yapılanlar</p></div></div>${kayitTablo(d.kayitlar,false)}</div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>Kafenin kendi kayıtları</h3><p>Son 40 denetim kaydı (menü, personel, abonelik…)</p></div></div>
   ${d.denetim.length?`<div class="tablo-kap"><table class="tablo"><tbody>${d.denetim.map(x=>`<tr><td class="sik">${tarihSaat(x.zaman)}</td><td>${esc(x.ozet)}<span class="alt">${esc(x.kim||({platform:"PaceQR ekibi",sistem:"Sistem",musteri:"Müşteri"}[x.kim_rol]||x.kim_rol||""))}</span></td></tr>`).join("")}</tbody></table></div>`:bos("kayit","Kayıt yok","")}</div></div>`
};
const waNo=t=>{let n=String(t||"").replace(/\D/g,"");if(n.startsWith("0"))n="9"+n;else if(n.length===10)n="90"+n;return n};
function iletisimOzet(d){const b=d.bilgi||{};if(!b.yetkili&&!b.telefon&&!b.eposta&&!b.adres)return bos("kisi","İletişim bilgisi yok",`<a href="#kafe/${esc(d.kafe.id)}/notlar">Ekleyin</a>`);
  return `<table class="tablo"><tbody>${b.yetkili?`<tr><td>Yetkili</td><td class="s"><b>${esc(b.yetkili)}</b></td></tr>`:""}${b.telefon?`<tr><td>Telefon</td><td class="s"><a href="tel:${esc(b.telefon.replace(/[^\d+]/g,""))}">${esc(b.telefon)}</a></td></tr>`:""}${b.eposta?`<tr><td>E-posta</td><td class="s"><a href="mailto:${esc(b.eposta)}">${esc(b.eposta)}</a></td></tr>`:""}${b.adres?`<tr><td>Adres</td><td class="s">${esc(b.adres)}</td></tr>`:""}${b.kaynak?`<tr><td>Nereden geldi</td><td class="s">${esc(b.kaynak)}</td></tr>`:""}</tbody></table>`}
function notListe(l,kisa){if(!l.length)return bos("not","Henüz not yok","");
  return `<ul class="akis pf-notlar">${l.map(n=>{const kg=n.hatirlatma?gunKaldi(n.hatirlatma):null;return `<li class="${n.tamam?"tamam":""}"><span class="nok ${n.tur==="hatirlatma"||n.hatirlatma?"uyari":"bilgi"}">${ik(n.tur==="arama"?"telefon":n.tur==="ziyaret"?"kisi":n.tur==="destek"?"kalkan":"not")}</span>
   <span><b>${esc(NOT_TUR[n.tur]||n.tur)}${n.hatirlatma?` · ${tarih(n.hatirlatma)}${!n.tamam&&kg!=null&&kg<=0?" "+rozet(kg<0?"gecikti":"bugün",kg<0?"kritik":"uyari"):""}`:""}</b><span class="pf-not-metin">${esc(n.metin)}</span><small>${esc(n.yazan_eposta||"")} · ${tarihSaat(n.olusturma)}</small></span>
   ${kisa?"":`<span class="btn-grup"><button class="btn kucuk" data-e="notTamam" data-id="${esc(n.id)}" data-t="${n.tamam?0:1}">${n.tamam?"Yeniden aç":"Tamam"}</button><button class="btn kucuk ince ikon" data-e="notSil" data-id="${esc(n.id)}" aria-label="Notu sil">${ik("cop")}</button></span>`}</li>`}).join("")}</ul>`}
function odemeTablo(l,kafeAdi){
  if(!l.length)return bos("abonelik","Ödeme kaydı yok","Havale ya da fatura ile alınan ödemeyi kayda geçirin.");
  return `<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th>${kafeAdi?"<th>Kafe</th>":""}<th>Dönem</th><th>Durum</th><th>Yöntem / belge</th><th class="s">Tutar</th><th></th></tr></thead><tbody>${l.map(o=>{const x=ODEME[o.durum]||[o.durum,""];
   return `<tr><td class="sik">${tarih(o.tarih)}</td>${kafeAdi?`<td><a href="#kafe/${esc(o.isletme_id)}/abonelik">${esc(o.isletme||"—")}</a></td>`:""}<td>${esc(o.donem||"—")}</td><td>${rozet(x[0],x[1])}</td><td class="not">${esc([o.yontem,o.belge_no].filter(Boolean).join(" · ")||"—")}${o.aciklama?`<span class="alt">${esc(o.aciklama)}</span>`:""}</td><td class="s"><b>${tl(o.tutar)}</b></td>
    <td class="s"><div class="btn-grup" style="justify-content:flex-end;flex-wrap:nowrap">${o.durum==="bekliyor"?`<button class="btn kucuk ana" data-e="odemeOdendi" data-id="${esc(o.id)}" data-k="${esc(o.isletme_id)}">Ödendi</button>`:""}<select class="kucuk-secim" data-d="odemeDurum" data-id="${esc(o.id)}" data-k="${esc(o.isletme_id)}" aria-label="Ödeme durumu">${Object.entries(ODEME).map(([a,b])=>`<option value="${a}" ${o.durum===a?"selected":""}>${b[0]}</option>`).join("")}</select><button class="btn kucuk ince ikon" data-e="odemeSil" data-id="${esc(o.id)}" data-k="${esc(o.isletme_id)}" aria-label="Ödeme kaydını sil">${ik("cop")}</button></div></td></tr>`}).join("")}</tbody></table></div>`;
}
function kayitTablo(l,kafeSutunu){
  if(!l||!l.length)return bos("kayit","Kayıt yok","");
  return `<div class="tablo-kap"><table class="tablo"><thead><tr><th>Zaman</th><th>Kim</th><th>İşlem</th>${kafeSutunu?"<th>Kafe</th>":""}<th>Ayrıntı</th>${kafeSutunu?"<th>IP</th>":""}</tr></thead><tbody>${l.map(x=>`<tr><td class="sik">${tarihSaat(x.zaman)}</td><td class="not">${esc(x.kim||"—")}</td><td>${rozet(ISLEM[x.islem]||x.islem,ISLEM_RENK(x.islem))}</td>${kafeSutunu?`<td>${x.isletme_id?`<a href="#kafe/${esc(x.isletme_id)}">${esc(x.isletme||"—")}</a>`:"—"}</td>`:""}<td>${esc(x.ozet)}</td>${kafeSutunu?`<td class="not sik" title="${esc(x.tarayici||"")}">${esc(x.ip||"—")}</td>`:""}</tr>`).join("")}</tbody></table></div>`;
}
// Kafe detayı formları
SAYFA.kafe.sonra=()=>{
  const bf=$("bilgiForm");if(bf)bf.onsubmit=e=>{e.preventDefault();const id=bf.dataset.id,q=x=>$(x).value;
    islem($("bKaydet"),()=>rpc("platform_bilgi_kaydet",{p_isletme:id,p:{yetkili:q("bY"),telefon:q("bT"),eposta:q("bE"),sehir:q("bS"),adres:q("bA"),kaynak:q("bK")}}),"İletişim bilgileri kaydedildi",$("bH"))
      .then(()=>detayYenile(id)).catch(()=>{})};
  const nf=$("notForm");if(nf)nf.onsubmit=e=>{e.preventDefault();const id=nf.dataset.id;
    islem($("nKaydet"),()=>rpc("platform_not_ekle",{p_isletme:id,p_tur:$("nT").value,p_metin:$("nM").value,p_hatirlatma:$("nH").value||null}),"Not eklendi",$("nHata"))
      .then(()=>detayYenile(id)).catch(()=>{})};
};
async function detayYenile(id){tazele("kafeler","kafe/"+id,"gelir","talepler");if(S.sayfa==="kafe"&&S.param[0]===id){await detayYukle(id);ciz()}}
EYLEM.notEkle=el=>{location.hash=`#kafe/${el.dataset.id}/notlar`};
EYLEM.notTamam=async el=>{await islem(el,()=>rpc("platform_not_guncelle",{p_id:el.dataset.id,p_tamam:el.dataset.t==="1"}));detayYenile(S.param[0])};
EYLEM.notSil=el=>onay("Not silinsin mi?","Bu not kalıcı olarak silinir.","Sil",async()=>{await rpc("platform_not_sil",{p_id:el.dataset.id});bildir("Not silindi");detayYenile(S.param[0])});

// Abonelik düzenleme
EYLEM.abDuzen=async el=>{
  const id=el.dataset.id;let d=S.veri.detay[id];if(!d)d=await detayYukle(id);const a=d.abonelik||{},pl=await planlarYukle();
  const m=modal(`<h3>${esc(d.kafe.ad)} · abonelik</h3><p class="alt-yazi">Askıya almak için kafe sayfasındaki "Askıya al" düğmesini kullanın; neden kayda geçer.</p>
   <div class="form2"><div class="alan"><label class="et" for="aP">Plan</label><select id="aP">${pl.map(p=>`<option value="${esc(p.kod)}" ${a.plan===p.kod?"selected":""}>${esc(p.ad)}${p.aylik_ucret!=null?" · "+tl(p.aylik_ucret):""}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="aD">Durum</label><select id="aD">${Object.entries(AB_DURUM).filter(([k])=>k!=="askida"||a.durum==="askida").map(([k,v])=>`<option value="${k}" ${a.durum===k?"selected":""}>${v[0]}</option>`).join("")}</select></div></div>
   <div class="form3"><div class="alan"><label class="et" for="aB">Başlangıç</label><input id="aB" type="date" value="${esc(a.baslangic||"")}"></div><div class="alan"><label class="et" for="aDB">Deneme bitişi</label><input id="aDB" type="date" value="${esc(a.deneme_bitis||"")}"></div><div class="alan"><label class="et" for="aDo">Dönem sonu</label><input id="aDo" type="date" value="${esc(a.donem_bitis||"")}"></div></div>
   <div class="form2"><div class="alan"><label class="et" for="aU">Aylık ücret (₺)</label><input id="aU" type="number" min="0" step="0.01" value="${esc(a.aylik_ucret==null?"":a.aylik_ucret)}" placeholder="${a.plan_ucret!=null?"Plan fiyatı: "+tl(a.plan_ucret):"Boş = plan fiyatı"}"></div><div class="alan"><label class="et" for="aN">Not</label><input id="aN" maxlength="300" value="${esc(a.notlar||"")}" placeholder="Örn. yıllık ödeme, indirim"></div></div>
   <p class="ipucu">Deneme süresini uzatmak için deneme bitişini ileri alın. Ödemesi alınan kafede dönem sonunu bir ay ileri alın ya da "Ödeme ekle" ile "dönemi uzat" seçin.</p>
   <p class="hata-yazi" id="aH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="aK">Kaydet</button></div>`);
  const q=x=>m.querySelector("#"+x);
  q("aK").onclick=e=>islem(e.target,()=>rpc("platform_abonelik_kaydet",{p_isletme:id,p:{plan:q("aP").value,durum:q("aD").value,baslangic:q("aB").value,deneme_bitis:q("aDB").value,donem_bitis:q("aDo").value,aylik_ucret:q("aU").value,notlar:q("aN").value}}),"Abonelik kaydedildi",q("aH"))
    .then(()=>{modalKapat();detayYenile(id)}).catch(()=>{});
};
EYLEM.askiyaAl=el=>{
  const id=el.dataset.id,d=S.veri.detay[id]||{kafe:{ad:"Kafe"}};
  const m=modal(`<h3>${esc(d.kafe.ad)} askıya alınsın mı?</h3><p class="alt-yazi">Askıdayken müşteriler QR menüden masaya oturamaz ve sipariş veremez; garson ve mutfak yeni sipariş giremez. Kafenin paneli açık kalır, verilerini görebilir ve indirebilir. İstediğiniz an askıdan çıkarabilirsiniz.</p>
   <div class="alan"><label class="et" for="asN">Neden (kayıtlarda kalır)</label><input id="asN" maxlength="200" placeholder="Örn. iki aydır ödeme yok, kafe kapandı"></div>
   <div class="cipler" style="margin:-4px 0 6px">${["Ödeme gecikti","Kafe kapandı","Sözleşme bitti","Kafenin isteği"].map(n=>`<button type="button" class="cip" data-n="${esc(n)}">${esc(n)}</button>`).join("")}</div>
   <p class="hata-yazi" id="asH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn tehlike" id="asK">Askıya al</button></div>`);
  m.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{m.querySelector("#asN").value=b.dataset.n});
  m.querySelector("#asK").onclick=e=>islem(e.target,()=>rpc("platform_askiya_al",{p_isletme:id,p_neden:m.querySelector("#asN").value}),"Kafe askıya alındı",m.querySelector("#asH")).then(()=>{modalKapat();detayYenile(id)}).catch(()=>{});
};
EYLEM.askidanCikar=el=>onay("Askıdan çıkarılsın mı?","Kafe yeniden sipariş almaya başlar; abonelik askıya alınmadan önceki durumuna döner.","Askıdan çıkar",async()=>{const v=await rpc("platform_askidan_cikar",{p_isletme:el.dataset.id});bildir(`Askıdan çıkarıldı (${(AB_DURUM[v]||[v])[0]})`);detayYenile(el.dataset.id)},false);

// Ödemeler
async function kafeListesi(){if(!S.veri.kafeler)S.veri.kafeler=await rpc("platform_kafeler");return S.veri.kafeler}
EYLEM.odemeEkle=async el=>{
  const id=el.dataset.id||"",l=await kafeListesi(),pl=await planlarYukle();
  const ucret=i=>i?(i.aylik_ucret!=null?i.aylik_ucret:i.plan_ucret!=null?i.plan_ucret:""):"";
  const dt=S.veri.detay[id];const sec=dt&&dt.abonelik?dt.abonelik:l.find(i=>i.id===id);const n=new Date();
  const m=modal(`<h3>Ödeme kaydı ekle</h3><p class="alt-yazi">Havale, nakit ya da faturayla alınan ödemeyi kayda geçirin. Bu ekrandan para çekilmez.</p>
   <div class="alan"><label class="et" for="oK">Kafe</label><select id="oK">${id?"":`<option value="">Kafe seçin</option>`}${l.map(i=>`<option value="${esc(i.id)}" ${i.id===id?"selected":""}>${esc(i.ad)} · ${esc((AB_DURUM[i.durum]||[i.durum||"—"])[0])}</option>`).join("")}</select></div>
   <div class="form3"><div class="alan"><label class="et" for="oT">Tarih</label><input id="oT" type="date" value="${ymd(n)}"></div><div class="alan"><label class="et" for="oD">Dönem</label><input id="oD" type="month" value="${n.getFullYear()}-${pad(n.getMonth()+1)}"></div><div class="alan"><label class="et" for="oU">Tutar (₺)</label><input id="oU" type="number" min="0" step="0.01" value="${esc(ucret(sec))}"></div></div>
   <div class="form3"><div class="alan"><label class="et" for="oS">Durum</label><select id="oS">${Object.entries(ODEME).map(([k,v])=>`<option value="${k}" ${k==="odendi"?"selected":""}>${v[0]}</option>`).join("")}</select></div><div class="alan"><label class="et" for="oY">Yöntem</label><select id="oY">${["Havale / EFT","Kart","Nakit","Diğer"].map(y=>`<option>${y}</option>`).join("")}</select></div><div class="alan"><label class="et" for="oB">Belge / fatura no</label><input id="oB" maxlength="60"></div></div>
   <div class="alan"><label class="et" for="oA">Açıklama</label><input id="oA" maxlength="300"></div>
   <label class="secim"><input type="checkbox" id="oUz" checked> <span>Ödendi ise aboneliğin dönemini bir ay uzat (gecikmedeki ya da denemedeki kafe aktif olur)</span></label>
   <p class="hata-yazi" id="oH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="oKaydet">Kaydet</button></div>`);
  const q=x=>m.querySelector("#"+x);
  q("oK").onchange=()=>{const i=l.find(x=>x.id===q("oK").value);if(i&&!q("oU").value)q("oU").value=ucret(i)};
  q("oKaydet").onclick=e=>{const k=q("oK").value;if(!k){q("oH").textContent="Kafe seçin.";return}if(q("oU").value===""){q("oH").textContent="Tutarı yazın.";return}
    islem(e.target,()=>rpc("platform_odeme_ekle",{p_isletme:k,p:{tarih:q("oT").value,donem:q("oD").value,tutar:q("oU").value,durum:q("oS").value,yontem:q("oY").value,belge_no:q("oB").value,aciklama:q("oA").value,donemi_uzat:q("oUz").checked}}),"Ödeme kaydedildi",q("oH"))
      .then(()=>{modalKapat();odemeSonrasi(k)}).catch(()=>{})};
};
function odemeSonrasi(k){tazele("gelir","kafeler","kafe/"+k);if(S.sayfa==="kafe")detayYenile(k);else if(S.sayfa==="gelir")git("gelir",[],true)}
EYLEM.odemeOdendi=el=>{
  const m=modal(`<h3>Ödendi olarak işaretlensin mi?</h3><p class="alt-yazi">Ödeme tarihi bugün olarak kaydedilir.</p><label class="secim"><input type="checkbox" id="ooUz" checked> <span>Aboneliğin dönemini bir ay uzat</span></label><p class="hata-yazi" id="ooH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="ooK">Ödendi</button></div>`,{odaksiz:true});
  m.querySelector("#ooK").onclick=e=>islem(e.target,()=>rpc("platform_odeme_guncelle",{p_id:el.dataset.id,p_durum:"odendi",p_donemi_uzat:m.querySelector("#ooUz").checked}),"Ödendi olarak işaretlendi",m.querySelector("#ooH")).then(()=>{modalKapat();odemeSonrasi(el.dataset.k)}).catch(()=>{});
};
DEGIS.odemeDurum=async el=>{el.disabled=true;try{await rpc("platform_odeme_guncelle",{p_id:el.dataset.id,p_durum:el.value,p_donemi_uzat:false});bildir("Ödeme durumu güncellendi");odemeSonrasi(el.dataset.k)}catch(e){hataGoster(e);odemeSonrasi(el.dataset.k)}finally{el.disabled=false}};
EYLEM.odemeSil=el=>onay("Ödeme kaydı silinsin mi?","Yanlış girilen kaydı silmek içindir. Silme işlemi kayıtlarda görünür.","Sil",async()=>{await rpc("platform_odeme_sil",{p_id:el.dataset.id});bildir("Ödeme kaydı silindi");odemeSonrasi(el.dataset.k)});

// Kafeye yönetici
function davetMetni(kafe,eposta){return `Merhaba! ${kafe} için PaceQR paneliniz hazır.\n\n1) Şu adresi açın: ${PANEL_URL}?kayit=1\n2) ${eposta} adresiyle "Hesap oluştur" deyin ve e-postanıza gelen onay bağlantısına dokunun.\n3) Giriş yapınca ${kafe} paneliniz açılır: menü, masalar, QR kodlar, mutfak ve garson ekranları.\n\nTakıldığınız yerde bana yazın.`}
function davetModal(kafe,eposta,durum){
  const metin=davetMetni(kafe,eposta);
  modal(`<h3>${durum==="eklendi"?"Yönetici eklendi":"Davet hazır"}</h3><p class="alt-yazi">${durum==="eklendi"?`<b>${esc(eposta)}</b> hesabı ${esc(kafe)} yöneticisi oldu. İşletme panelinden kendi şifresiyle girebilir.`:`<b>${esc(eposta)}</b> henüz kayıtlı değil. Bu e-postayla kaydolduğunda ${esc(kafe)} paneline otomatik bağlanır. Aşağıdaki mesajı gönderin:`}</p>
   ${durum==="eklendi"?"":`<textarea class="pf-davet" rows="8" readonly>${esc(metin)}</textarea>`}
   <div class="modal-alt">${durum==="eklendi"?"":`<button class="btn" data-e="kopyala" data-m="${esc(metin)}">${ik("kopya")}Kopyala</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(metin)}" target="_blank" rel="noopener">${ik("mesaj")}WhatsApp'ta gönder</a><a class="btn" href="mailto:${esc(eposta)}?subject=${encodeURIComponent("PaceQR paneliniz hazır")}&body=${encodeURIComponent(metin)}">${ik("posta")}E-posta</a>`}<button class="btn ana" data-e="kapat">Tamam</button></div>`);
}
EYLEM.kafeYonetici=el=>{
  const id=el.dataset.id,d=S.veri.detay[id];
  const m=modal(`<h3>Yönetici ekle ya da davet et</h3><p class="alt-yazi">Hesabı varsa hemen eklenir; yoksa bu e-postayla kaydolduğunda ${esc(d?d.kafe.ad:"kafeye")} otomatik bağlanır.</p>
   <div class="alan"><label class="et" for="kyE">E-posta</label><input id="kyE" type="email" placeholder="sahip@kafe.com"></div><p class="hata-yazi" id="kyH"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="kyK">Ekle</button></div>`);
  m.querySelector("#kyK").onclick=e=>{const em=kucuk(m.querySelector("#kyE").value.trim());
    islem(e.target,()=>rpc("platform_kafe_yonetici",{p_isletme:id,p_email:em}),null,m.querySelector("#kyH")).then(r=>{detayYenile(id);davetModal(d?d.kafe.ad:"Kafe",em,r)}).catch(()=>{})};
};
EYLEM.davetMesaj=el=>{const d=S.veri.detay[el.dataset.id];davetModal(d?d.kafe.ad:"Kafe",el.dataset.m,"davet")};
EYLEM.kafeDavetSil=el=>onay("Davet silinsin mi?",`${el.dataset.m} bu kafeye artık otomatik bağlanmaz.`,"Daveti sil",async()=>{await rpc("platform_kafe_davet_sil",{p_isletme:el.dataset.id,p_email:el.dataset.m});bildir("Davet silindi");detayYenile(el.dataset.id)});

// ---------- Yeni kafe kur ----------
const slugYap=s=>kucuk(s).replace(/[çÇ]/g,"c").replace(/[ğĞ]/g,"g").replace(/[ıİ]/g,"i").replace(/[öÖ]/g,"o").replace(/[şŞ]/g,"s").replace(/[üÜ]/g,"u").replace(/[âÂ]/g,"a").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"");
sayfa("yeni",{baslik:"Yeni kafe kur",ikon:"arti",
 yukle:async()=>{await Promise.all([planlarYukle(),kafeListesi()])},
 ciz:()=>{
  if(S.veri.kurulan)return kurulduCiz(S.veri.kurulan);
  if(!S.planlar||!S.veri.kafeler)return yukleniyor();
  return `${sayfaBas("Yeni kafe kur","Kafeyi, masalarını ve aboneliğini açın; yöneticisini davet edin. Kurulumdan sonra menüyü kafe sahibiyle birlikte panelden doldurabilirsiniz.")}
   <form id="kurForm" novalidate><div class="izgara i21"><div>
    <div class="kart"><div class="kart-bas"><div><h3>1. Kafe</h3><p>Ad ve QR bağlantısında görünecek adres</p></div></div>
     <div class="form2"><div class="alan"><label class="et" for="kAd">Kafe adı</label><input id="kAd" maxlength="80" required placeholder="Örn. Çınaraltı Kafe" data-i="kurAd"></div>
      <div class="alan"><label class="et" for="kSlug">Bağlantı adı</label><input id="kSlug" maxlength="40" required placeholder="cinaralti-kafe" data-i="kurSlug" autocapitalize="off" spellcheck="false"><span class="ipucu" id="kSlugD">Küçük harf, rakam ve tire. QR adresinde görünür.</span></div></div>
     <div class="form2"><div class="alan"><label class="et" for="kMasa">Masa sayısı</label><input id="kMasa" type="number" min="1" max="300" value="10" required></div>
      <div class="alan"><label class="et" for="kKopya">Menü</label><select id="kKopya"><option value="">Boş menüyle başla</option>${S.veri.kafeler.map(i=>`<option value="${esc(i.id)}">Kopyala: ${esc(i.ad)}</option>`).join("")}</select></div></div></div>
    <div class="kart"><div class="kart-bas"><div><h3>2. Abonelik</h3><p>Ödeme bu panelden alınmaz; ücret kayıt içindir</p></div></div>
     <div class="form3"><div class="alan"><label class="et" for="kPlan">Plan</label><select id="kPlan">${S.planlar.filter(p=>p.aktif!==false).map(p=>`<option value="${esc(p.kod)}" ${p.kod==="pilot"?"selected":""}>${esc(p.ad)}${p.aylik_ucret!=null?" · "+tl(p.aylik_ucret):""}</option>`).join("")}</select></div>
      <div class="alan"><label class="et" for="kDurum">Başlangıç</label><select id="kDurum" data-d="kurDurum"><option value="pilot">Pilot (ücretsiz)</option><option value="deneme">Deneme</option><option value="aktif">Aktif (ücretli)</option></select></div>
      <div class="alan" id="kGunA" hidden><label class="et" for="kGun">Deneme süresi (gün)</label><input id="kGun" type="number" min="1" max="365" value="30"></div></div>
     <div class="form2"><div class="alan"><label class="et" for="kUcret">Aylık ücret (₺, isteğe bağlı)</label><input id="kUcret" type="number" min="0" step="0.01" placeholder="Boş = plan fiyatı"></div><div class="alan"><label class="et" for="kNot">Abonelik notu</label><input id="kNot" maxlength="300" placeholder="Örn. ilk 3 ay ücretsiz"></div></div></div>
   </div><div>
    <div class="kart"><div class="kart-bas"><div><h3>3. Yönetici ve iletişim</h3><p>Yönetici paneli kendi e-postasıyla kullanır</p></div></div>
     <div class="alan"><label class="et" for="kEposta">Yönetici e-postası</label><input id="kEposta" type="email" placeholder="sahip@kafe.com"><span class="ipucu">Hesabı varsa hemen eklenir; yoksa bu e-postayla kaydolunca bağlanır.</span></div>
     <div class="form2"><div class="alan"><label class="et" for="kYetkili">Yetkili kişi</label><input id="kYetkili" maxlength="80"></div><div class="alan"><label class="et" for="kTel">Telefon</label><input id="kTel" type="tel" maxlength="40"></div></div>
     <div class="form2"><div class="alan"><label class="et" for="kSehir">Şehir / ilçe</label><input id="kSehir" maxlength="60" placeholder="Bursa · Nilüfer"></div><div class="alan"><label class="et" for="kKaynak">Nereden geldi</label><input id="kKaynak" maxlength="80"></div></div>
     <div class="alan"><label class="et" for="kAdres">Adres</label><input id="kAdres" maxlength="200"></div></div>
    <div class="kart"><p class="hata-yazi" id="kurH" role="alert"></p><button class="btn ana" id="kurBtn" style="width:100%;min-height:44px">${ik("tik")}Kafeyi kur</button>
     <p class="ipucu" style="margin-bottom:0">Kurulunca: masalar ve QR anahtarları oluşur, abonelik açılır, yönetici eklenir ya da davet edilir. Hepsi işlem kayıtlarına yazılır.</p></div>
   </div></div></form>`;
 },
 sonra:()=>{const f=$("kurForm");if(!f)return;
  f.onsubmit=e=>{e.preventDefault();const q=x=>$(x).value.trim();
    const p={ad:q("kAd"),slug:q("kSlug"),masa:q("kMasa"),kopya:q("kKopya"),plan:q("kPlan"),durum:q("kDurum"),deneme_gun:q("kGun"),aylik_ucret:q("kUcret"),not:q("kNot"),
      yonetici_eposta:kucuk(q("kEposta")),yetkili:q("kYetkili"),telefon:q("kTel"),sehir:q("kSehir"),kaynak:q("kKaynak"),adres:q("kAdres")};
    if(!p.ad){$("kurH").textContent="Kafe adını yazın.";$("kAd").focus();return}
    islem($("kurBtn"),()=>rpc("platform_kafe_kur",{p}),null,$("kurH")).then(r=>{S.veri.kurulan=Object.assign({ad:p.ad,eposta:p.yonetici_eposta},r);tazele("kafeler","canli","gelir");ciz();scrollTo(0,0);sessiz(kafeListesi())}).catch(()=>{})};
 }});
YAZ.kurAd=el=>{const s=$("kSlug");if(!s.dataset.elle){s.value=slugYap(el.value);slugKontrol()}};
YAZ.kurSlug=el=>{el.dataset.elle=el.value?"1":"";slugKontrol()};
DEGIS.kurDurum=el=>{$("kGunA").hidden=el.value!=="deneme"};
function slugKontrol(){clearTimeout(S.slugZ);const s=$("kSlug"),d=$("kSlugD");if(!s)return;const v=s.value.trim();
  if(!v){d.textContent="Küçük harf, rakam ve tire. QR adresinde görünür.";d.className="ipucu";return}
  if(!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(v)){d.textContent="3-40 karakter; küçük harf, rakam ve tire (başta ve sonda tire olmaz).";d.className="ipucu hata-yazi";return}
  S.slugZ=setTimeout(()=>sessiz(rpc("platform_slug_uygun",{p_slug:v}).then(ok=>{if($("kSlug")&&$("kSlug").value.trim()===v){d.textContent=ok?`Uygun · …/musteri-menu.html?isletme=${v}`:"Bu ad kullanılıyor, başka bir ad deneyin.";d.className="ipucu "+(ok?"ok-yazi":"hata-yazi")}})),350)}
function kurulduCiz(r){
  const metin=r.eposta?davetMetni(r.ad,r.eposta):"";
  return `${sayfaBas("Kafe kuruldu",`${esc(r.ad)} hazır. Sıradaki adımlar aşağıda.`)}
   <div class="izgara i2"><div class="kart"><div class="kart-bas"><div><h3>${ik("tik")} ${esc(r.ad)}</h3><p>${esc(r.slug)}</p></div></div>
    ${r.davet==="eklendi"?`<div class="uyari-serit bilgi">${ik("bilgi")}<span><b>${esc(r.eposta)}</b> hesabı yönetici olarak eklendi. İşletme panelinden kendi şifresiyle girebilir.</span></div>`
     :r.davet==="davet"?`<div class="uyari-serit bilgi">${ik("posta")}<span><b>${esc(r.eposta)}</b> için davet hazır. Kişi bu e-postayla kaydolunca panele otomatik bağlanır. Aşağıdaki mesajı gönderin.</span></div>
      <textarea class="pf-davet" rows="8" readonly>${esc(metin)}</textarea><div class="btn-grup" style="margin:10px 0 4px"><button class="btn" data-e="kopyala" data-m="${esc(metin)}">${ik("kopya")}Kopyala</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(metin)}" target="_blank" rel="noopener">${ik("mesaj")}WhatsApp'ta gönder</a></div>`
     :`<div class="uyari-serit">${ik("uyari")}<span>Yönetici e-postası girilmedi. Kafe sayfasındaki Çalışanlar sekmesinden ekleyebilirsiniz.</span></div>`}
    <div class="btn-grup" style="margin-top:12px"><a class="btn ana" href="#kafe/${esc(r.id)}">Kafe sayfasını aç</a><a class="btn" href="#qr/${esc(r.id)}">${ik("qr")}Toplu QR</a><a class="btn" href="${esc(menuAdres(r.slug,true))}" target="_blank" rel="noopener">${ik("goz")}Menü önizleme</a><button class="btn ince" data-e="yeniKafe">Başka kafe kur</button></div></div>
    <div class="kart"><div class="kart-bas"><div><h3>Kurulum listesi</h3><p>Kafeyle birlikte</p></div></div><ul class="akis">
     <li><span class="nok ok">${ik("tik")}</span><span>Kafe, masalar ve abonelik açıldı</span></li>
     <li><span class="nok">${ik("kisi")}</span><span>Yönetici panele girer, Menü sayfasından ürünleri ve fiyatları ekler</span></li>
     <li><span class="nok">${ik("ekip")}</span><span>Kullanıcılar sayfasından garson, kasa ve mutfak davet edilir</span></li>
     <li><span class="nok">${ik("qr")}</span><span>Toplu QR çıktısı alınıp masalara yapıştırılır</span></li>
     <li><span class="nok">${ik("canli")}</span><span>Bir deneme siparişi verilir: mutfak ve garson ekranında görünmeli</span></li></ul></div></div>`;
}
EYLEM.yeniKafe=()=>{S.veri.kurulan=null;git("yeni",[],true)};

// ---------- Abonelik ve gelir ----------
sayfa("gelir",{baslik:"Abonelik ve gelir",ikon:"abonelik",
 yukle:async()=>{const [g]=await Promise.all([rpc("platform_gelir"),planlarYukle()]);S.veri.gelir=g;S.planlar=g.planlar||S.planlar},
 ciz:()=>{
  const g=S.veri.gelir;if(!g)return yukleniyor();
  const ay=(g.aylik||[]).map(x=>{const [y,a]=x.ay.split("-").map(Number);return {et:`${AYLAR[a-1]} ${y}`,kisaEt:AYK[a-1],deger:+x.tahsilat}});
  const son=ay.length?ay[ay.length-1].deger:0,onceki=ay.length>1?ay[ay.length-2].deger:0,yil=ay.reduce((s,x)=>s+x.deger,0);
  const od=(g.odemeler||[]).filter(o=>!S.f.odeme||o.durum===S.f.odeme);
  return `${sayfaBas("Abonelik ve gelir","PaceQR abonelik gelirleri. Ödemeler elle kayda geçirilir; bu panel para tahsil etmez.",`<button class="btn ana" data-e="odemeEkle">${ik("arti")}Ödeme ekle</button>`)}
   <div class="izgara i4">${stat("abonelik","Aylık tekrarlayan gelir",tl(g.mrr),"Aktif aboneliklerin aylık ücreti")}${stat("finans","Bu ay tahsilat",tl(son),`Geçen ay: ${tl(onceki)}`)}
    ${stat("saat","Son 12 ay",tl(yil),"Ödendi işaretli kayıtlar")}${stat("kafe","Denemedeki potansiyel",tl(g.deneme_potansiyel),"Denemeler aktife geçerse aylık")}</div>
   <div class="bosluk"></div><div class="izgara i21">
    <div class="kart"><div class="kart-bas"><div><h3>Aylık tahsilat</h3><p>Son 12 ay</p></div></div><div class="grafik">${cubukGrafik(ay,{etiket:"Aylık tahsilat",bicim:tl,kisa:v=>tlk(v),etiketSay:12})}</div></div>
    <div class="kart sifir"><div class="kart-bas"><div><h3>Ödemesi gecikenler</h3><p>${(g.gecikenler||[]).length} kafe</p></div></div>
     ${(g.gecikenler||[]).length?`<ul class="akis pf-dikkat">${g.gecikenler.map(x=>`<li><a href="#kafe/${esc(x.id)}/abonelik"><span class="nok kritik">${ik("abonelik")}</span><span><b>${esc(x.ad)}</b><small>${x.gecikme_gun!=null?x.gecikme_gun+" gün gecikti":"Gecikmede"} · ${x.aylik_ucret!=null?tl(x.aylik_ucret)+" / ay":"ücret yok"}${x.son_odeme?" · son ödeme "+tarih(x.son_odeme):""}${x.telefon?" · "+esc(x.telefon):""}</small></span>${ik("sag","ok-ok")}</a></li>`).join("")}</ul>`:bos("tik","Geciken yok","")}</div></div>
   <div class="bosluk"></div><div class="izgara i2">
    <div class="kart sifir"><div class="kart-bas"><div><h3>Yaklaşan bitişler</h3><p>14 gün içinde biten deneme ve dönemler</p></div></div>
     ${(g.yaklasan||[]).length?`<div class="tablo-kap"><table class="tablo"><tbody>${g.yaklasan.map(x=>{const kg=gunKaldi(x.bitis);return `<tr class="tikla" data-e="git" data-s="kafe/${esc(x.id)}/abonelik"><td><b>${esc(x.ad)}</b><span class="alt">${esc(planAd(x.plan))}</span></td><td>${abRozet(x.durum)}</td><td class="sik">${tarih(x.bitis)} ${rozet(kg===0?"bugün":kg+" gün",kg<=3?"uyari":"")}</td><td class="s">${x.aylik_ucret!=null?tl(x.aylik_ucret):"—"}</td></tr>`}).join("")}</tbody></table></div>`:bos("saat","Yakında biten yok","")}</div>
    <div class="kart sifir"><div class="kart-bas"><div><h3>Plan fiyatları</h3><p>Kafelerin panelinde ve tanıtım sitesinde görünen planlar</p></div></div>
     <div class="tablo-kap"><table class="tablo"><tbody>${(S.planlar||[]).map(p=>`<tr><td><b>${esc(p.ad)}</b>${p.aciklama?`<span class="alt">${esc(p.aciklama)}</span>`:""}</td><td>${p.aktif===false?rozet("Kapalı",""):rozet("Açık","ok")}</td><td class="s">${p.aylik_ucret!=null?tl(p.aylik_ucret)+" / ay":"Teklif ile"}</td><td class="s"><button class="btn kucuk" data-e="planDuzen" data-k="${esc(p.kod)}">Düzenle</button></td></tr>`).join("")}</tbody></table></div></div></div>
   <div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>Ödeme kayıtları</h3><p>Son 200 kayıt</p></div><div class="btn-grup"><div class="cipler">${[["","Tümü"]].concat(Object.entries(ODEME).map(([k,v])=>[k,v[0]])).map(([k,v])=>`<button class="cip ${S.f.odeme===k?"on":""}" data-e="odemeSuz" data-k="${k}">${esc(v)}</button>`).join("")}</div><button class="btn kucuk" data-e="odemeCsv">${ik("indir")}CSV</button></div></div>${odemeTablo(od,true)}</div>`;
 }});
EYLEM.odemeSuz=el=>{S.f.odeme=el.dataset.k;ciz()};
EYLEM.odemeCsv=()=>csv(`paceqr-odemeler-${ymd(new Date())}.csv`,[["Tarih","Kafe","Dönem","Durum","Yöntem","Belge","Tutar","Açıklama"]].concat(((S.veri.gelir||{}).odemeler||[]).map(o=>[o.tarih,o.isletme,o.donem,(ODEME[o.durum]||[o.durum])[0],o.yontem,o.belge_no,o.tutar,o.aciklama])));
EYLEM.planDuzen=el=>{
  const p=(S.planlar||[]).find(x=>x.kod===el.dataset.k);if(!p)return;
  const m=modal(`<h3>${esc(p.ad)} planı</h3><p class="alt-yazi">Fiyatı boş bırakırsanız "Teklif ile" görünür. Kafelerin mevcut ücreti değişmez; yalnızca planı seçen yeni kafeler ve plan listesi etkilenir.</p>
   <div class="form2"><div class="alan"><label class="et" for="plA">Plan adı</label><input id="plA" maxlength="40" value="${esc(p.ad)}"></div><div class="alan"><label class="et" for="plU">Aylık fiyat (₺)</label><input id="plU" type="number" min="0" step="0.01" value="${esc(p.aylik_ucret==null?"":p.aylik_ucret)}" placeholder="Teklif ile"></div></div>
   <div class="alan"><label class="et" for="plK">Kısa açıklama</label><input id="plK" maxlength="200" value="${esc(p.aciklama||"")}"></div>
   <div class="alan"><label class="et" for="plO">Özellikler (her satıra bir tane)</label><textarea id="plO" rows="4">${esc((p.ozellikler||[]).join("\n"))}</textarea></div>
   <label class="secim"><input type="checkbox" id="plAk" ${p.aktif!==false?"checked":""}> <span>Plan listesinde göster</span></label>
   <p class="hata-yazi" id="plH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="plKaydet">Kaydet</button></div>`);
  const q=x=>m.querySelector("#"+x);
  q("plKaydet").onclick=e=>islem(e.target,()=>rpc("platform_plan_kaydet",{p_kod:p.kod,p:{ad:q("plA").value,aylik_ucret:q("plU").value,aciklama:q("plK").value,ozellikler:q("plO").value.split("\n"),aktif:q("plAk").checked}}),"Plan kaydedildi",q("plH"))
    .then(()=>{modalKapat();S.planlar=null;git("gelir",[],true)}).catch(()=>{});
};

// ---------- Plan talepleri ----------
function talepSatir(t,kafeIci){const x=TALEP[t.durum]||[t.durum,""];
  return `<tr><td class="sik">${tarihSaat(t.olusturma)}</td>${kafeIci?"":`<td><a href="#kafe/${esc(t.isletme_id)}"><b>${esc(t.isletme)}</b></a>${t.talep_eden_eposta?`<span class="alt">${esc(t.talep_eden_eposta)}</span>`:""}</td><td>${esc(planAd(t.mevcut_plan))}</td>`}
   <td><b>${esc(planAd(t.istenen_plan))}</b></td><td class="not">${esc(t.aciklama||"")}</td><td>${rozet(x[0],x[1])}</td>
   <td class="s"><div class="btn-grup" style="justify-content:flex-end;flex-wrap:nowrap">${t.durum==="yeni"?`<button class="btn kucuk" data-e="talepDurum" data-id="${esc(t.id)}" data-d="goruldu" data-k="${esc(t.isletme_id)}">İnceleniyor</button>`:""}
   ${t.durum==="yeni"||t.durum==="goruldu"?`<button class="btn kucuk ana" data-e="talepDurum" data-id="${esc(t.id)}" data-d="tamam" data-k="${esc(t.isletme_id)}" data-p="${esc(t.istenen_plan)}">Onayla</button><button class="btn kucuk" data-e="talepDurum" data-id="${esc(t.id)}" data-d="red" data-k="${esc(t.isletme_id)}">Reddet</button>`:""}</div></td></tr>`}
sayfa("talepler",{baslik:"Plan talepleri",ikon:"talep",
 yukle:async()=>{const [t]=await Promise.all([rpc("platform_talepler"),planlarYukle()]);S.veri.talepler=t},
 ciz:()=>{
  const l=S.veri.talepler;if(!l)return yukleniyor();const sz=l.filter(t=>!S.f.talep||t.durum===S.f.talep);
  return `${sayfaBas("Plan talepleri","Kafelerin kendi panelinden gönderdiği plan değişikliği talepleri. Onaylarken planı tek dokunuşla değiştirebilirsiniz.")}
   <div class="kart sifir"><div class="kart-bas"><div class="cipler">${[["yeni","Yeni"],["goruldu","İnceleniyor"],["tamam","Tamamlandı"],["red","Reddedildi"],["","Tümü"]].map(([k,v])=>`<button class="cip ${S.f.talep===k?"on":""}" data-e="talepSuz" data-k="${k}">${esc(v)} · ${k?l.filter(t=>t.durum===k).length:l.length}</button>`).join("")}</div></div>
   ${sz.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>Kafe</th><th>Mevcut</th><th>İstenen</th><th>Not</th><th>Durum</th><th></th></tr></thead><tbody>${sz.map(t=>talepSatir(t,false)).join("")}</tbody></table></div>`:bos("talep","Bu süzgeçte talep yok","")}</div>`;
 }});
EYLEM.talepSuz=el=>{S.f.talep=el.dataset.k;ciz()};
EYLEM.talepDurum=el=>{
  const d=el.dataset.d,id=el.dataset.id,k=el.dataset.k;
  const yap=uygula=>rpc("platform_talep_durum",{p_id:id,p_durum:d,p_uygula:!!uygula}).then(()=>{bildir(d==="tamam"?(uygula?"Talep onaylandı, plan değişti":"Talep tamamlandı"):d==="red"?"Talep reddedildi":"Talep incelemeye alındı");tazele("talepler","kafeler","kafe/"+k);
    if(S.sayfa==="kafe")detayYenile(k);else git("talepler",[],true)});
  if(d==="tamam"){const m=modal(`<h3>Talep onaylansın mı?</h3><p class="alt-yazi">Kafenin planı <b>${esc(planAd(el.dataset.p))}</b> olarak değiştirilsin mi? Ücret ve dönemi gerekirse abonelikten ayrıca düzenleyin.</p><p class="hata-yazi" id="tdH"></p>
    <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn" id="tdY">Yalnızca tamamlandı işaretle</button><button class="btn ana" id="tdU">Onayla ve planı değiştir</button></div>`,{odaksiz:true});
    m.querySelector("#tdU").onclick=e=>islem(e.target,()=>yap(true),null,m.querySelector("#tdH")).then(modalKapat).catch(()=>{});
    m.querySelector("#tdY").onclick=e=>islem(e.target,()=>yap(false),null,m.querySelector("#tdH")).then(modalKapat).catch(()=>{});return}
  return islem(el,()=>yap(false));
};

// ---------- Duyurular ----------
function duyuruDurum(x){if(!x.aktif)return ["Kapalı",""];const n=new Date();if(zmn(x.baslangic)>n)return ["Planlandı","bilgi"];if(x.bitis&&zmn(x.bitis)<=n)return ["Süresi doldu",""];return ["Yayında","ok"]}
const yerelGirdi=t=>{if(!t)return "";const d=zmn(t);return `${ymd(d)}T${hm(d)}`};
sayfa("duyurular",{baslik:"Duyurular",ikon:"duyuru",
 yukle:async()=>{const [d]=await Promise.all([rpc("platform_duyurular"),kafeListesi()]);S.veri.duyurular=d},
 ciz:()=>{
  const l=S.veri.duyurular;if(!l||!S.veri.kafeler)return yukleniyor();const dz=S.veri.duyuruDuzen||{};
  return `${sayfaBas("Duyurular","Kafelerin işletme panelinin ana sayfasında şerit olarak görünür; her çalışan kapatana kadar görür. Bakım, yeni özellik ya da ödeme hatırlatması için kullanın.")}
   <div class="izgara i21"><div class="kart"><div class="kart-bas"><div><h3>${dz.id?"Duyuruyu düzenle":"Yeni duyuru"}</h3><p>${dz.id?"Değişiklik hemen yansır":"Yayınlayınca kafelerin panelinde görünür"}</p></div>${dz.id?`<button class="btn kucuk ince" data-e="duyuruYeni">Vazgeç</button>`:""}</div>
    <form id="duyuruForm"><div class="alan"><label class="et" for="dBas">Başlık</label><input id="dBas" maxlength="120" value="${esc(dz.baslik||"")}" placeholder="Örn. Bu gece 03:00'te kısa bakım"></div>
    <div class="alan"><label class="et" for="dMet">Metin</label><textarea id="dMet" rows="4" maxlength="1500" placeholder="Kafelerin göreceği mesaj">${esc(dz.metin||"")}</textarea></div>
    <div class="form3"><div class="alan"><label class="et" for="dTur">Tür</label><select id="dTur">${Object.entries(DUYURU_TUR).map(([k,v])=>`<option value="${k}" ${(dz.tur||"bilgi")===k?"selected":""}>${v[0]}</option>`).join("")}</select></div>
     <div class="alan"><label class="et" for="dBasT">Yayın başlangıcı</label><input id="dBasT" type="datetime-local" value="${esc(yerelGirdi(dz.baslangic))}"></div><div class="alan"><label class="et" for="dBitT">Bitiş (isteğe bağlı)</label><input id="dBitT" type="datetime-local" value="${esc(yerelGirdi(dz.bitis))}"></div></div>
    <div class="alan"><span class="et">Kime</span><label class="secim"><input type="radio" name="dHedef" value="hepsi" ${!(dz.hedef&&dz.hedef.length)?"checked":""} data-d="duyuruHedef"> <span>Tüm kafeler</span></label><label class="secim"><input type="radio" name="dHedef" value="secili" ${dz.hedef&&dz.hedef.length?"checked":""} data-d="duyuruHedef"> <span>Seçili kafeler</span></label>
     <div class="pf-hedef" id="dHedefL" ${dz.hedef&&dz.hedef.length?"":"hidden"}>${S.veri.kafeler.map(i=>`<label class="secim"><input type="checkbox" value="${esc(i.id)}" ${(dz.hedef||[]).includes(i.id)?"checked":""}> <span>${esc(i.ad)}</span></label>`).join("")}</div></div>
    ${dz.id?`<label class="secim"><input type="checkbox" id="dAktif" ${dz.aktif!==false?"checked":""}> <span>Yayında</span></label>`:""}
    <p class="hata-yazi" id="dH"></p><div class="btn-grup"><button class="btn ana" id="dKaydet">${ik(dz.id?"tik":"duyuru")}${dz.id?"Kaydet":"Yayınla"}</button></div></form></div>
    <div class="kart"><div class="kart-bas"><div><h3>Önizleme</h3><p>Kafenin panelinde böyle görünür</p></div></div><div id="dOnizleme">${duyuruOnizleme(dz.baslik,dz.metin,dz.tur)}</div></div></div>
   <div class="bosluk"></div><div class="kart sifir"><div class="kart-bas"><div><h3>Tüm duyurular</h3><p>${l.length} duyuru</p></div></div>
    ${l.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Duyuru</th><th>Tür</th><th>Kime</th><th>Yayın</th><th>Durum</th><th></th></tr></thead><tbody>${l.map(x=>{const st=duyuruDurum(x),t=DUYURU_TUR[x.tur]||[x.tur,""];
     return `<tr><td><b>${esc(x.baslik)}</b><span class="alt">${esc(x.metin.slice(0,120))}${x.metin.length>120?"…":""}</span></td><td>${rozet(t[0],t[1])}</td><td>${x.hedef&&x.hedef.length?esc(x.hedef_adlar.join(", ")):"Tüm kafeler"}</td>
      <td class="sik">${tarihSaat(x.baslangic)}${x.bitis?`<span class="alt">→ ${tarihSaat(x.bitis)}</span>`:""}</td><td>${rozet(st[0],st[1])}</td>
      <td class="s"><div class="btn-grup" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn kucuk" data-e="duyuruDuzen" data-id="${esc(x.id)}">Düzenle</button><button class="btn kucuk" data-e="duyuruAc" data-id="${esc(x.id)}">${x.aktif?"Kapat":"Aç"}</button><button class="btn kucuk ince ikon" data-e="duyuruSil" data-id="${esc(x.id)}" aria-label="Sil">${ik("cop")}</button></div></td></tr>`}).join("")}</tbody></table></div>`:bos("duyuru","Henüz duyuru yok","")}</div>`;
 },
 sonra:()=>{const f=$("duyuruForm");if(!f)return;const dz=S.veri.duyuruDuzen||{};
  const on=()=>{$("dOnizleme").innerHTML=duyuruOnizleme($("dBas").value,$("dMet").value,$("dTur").value)};["dBas","dMet"].forEach(i=>$(i).oninput=on);$("dTur").onchange=on;
  f.onsubmit=e=>{e.preventDefault();const secili=f.querySelector("input[name=dHedef]:checked").value==="secili";
    const hedef=secili?[...$("dHedefL").querySelectorAll("input:checked")].map(i=>i.value):[];
    if(secili&&!hedef.length){$("dH").textContent="En az bir kafe seçin.";return}
    const iso=v=>v?new Date(v).toISOString():"";
    const p={baslik:$("dBas").value,metin:$("dMet").value,tur:$("dTur").value,hedef,baslangic:iso($("dBasT").value),bitis:iso($("dBitT").value)};
    if(dz.id){p.id=dz.id;p.aktif=$("dAktif").checked}
    islem($("dKaydet"),()=>rpc("platform_duyuru_kaydet",{p}),dz.id?"Duyuru kaydedildi":"Duyuru yayınlandı",$("dH")).then(()=>{S.veri.duyuruDuzen=null;git("duyurular",[],true)}).catch(()=>{})};
 }});
function duyuruOnizleme(b,m,t){if(!b&&!m)return bos("duyuru","Başlık ve metin yazın","");const r={bilgi:"bilgi",uyari:"",kritik:"nar"}[t||"bilgi"];
  return `<div class="uyari-serit ${r}" style="margin:0">${ik(t==="bilgi"?"bilgi":"uyari")}<span><b>${esc(b||"Başlık")}</b> ${esc(m||"")}<br><small class="not">PaceQR ekibinden</small></span></div>`}
DEGIS.duyuruHedef=el=>{$("dHedefL").hidden=el.value!=="secili"};
EYLEM.duyuruDuzen=el=>{S.veri.duyuruDuzen=(S.veri.duyurular||[]).find(x=>x.id===el.dataset.id)||null;ciz();scrollTo(0,0)};
EYLEM.duyuruYeni=()=>{S.veri.duyuruDuzen=null;ciz()};
EYLEM.duyuruAc=async el=>{const x=(S.veri.duyurular||[]).find(d=>d.id===el.dataset.id);if(!x)return;
  await islem(el,()=>rpc("platform_duyuru_kaydet",{p:{id:x.id,baslik:x.baslik,metin:x.metin,tur:x.tur,hedef:x.hedef||[],baslangic:x.baslangic,bitis:x.bitis||"",aktif:!x.aktif}}),x.aktif?"Duyuru kapatıldı":"Duyuru yayında");git("duyurular",[],true)};
EYLEM.duyuruSil=el=>onay("Duyuru silinsin mi?","Kafelerin panelinden de kalkar.","Sil",async()=>{await rpc("platform_duyuru_sil",{p_id:el.dataset.id});bildir("Duyuru silindi");git("duyurular",[],true)});

// ---------- Toplu QR ----------
sayfa("qr",{baslik:"Toplu QR",ikon:"qr",
 yukle:async()=>{await kafeListesi();const id=S.param[0];if(id){S.veri.qr={id,masalar:await rpc("platform_masalar",{p_isletme:id})}}},
 ciz:()=>{
  const l=S.veri.kafeler;if(!l)return yukleniyor();const id=S.param[0],k=l.find(i=>i.id===id),q=S.veri.qr&&S.veri.qr.id===id?S.veri.qr.masalar:null,f=S.f.qrSecim;
  const bolgeler=q?[...new Set(q.map(m=>m.bolge).filter(Boolean))]:[];
  const sec=qrSecili();
  return `${sayfaBas("Toplu QR çıktısı","Bir kafenin tüm masaları için yazdırılabilir QR kartları. Yazdır penceresinden PDF olarak da kaydedebilirsiniz.")}
   <div class="kart"><div class="form3"><div class="alan"><label class="et" for="qrK">Kafe</label><select id="qrK" data-d="qrKafe"><option value="">Kafe seçin</option>${l.map(i=>`<option value="${esc(i.id)}" ${i.id===id?"selected":""}>${esc(i.ad)} · ${say(i.masa)} masa</option>`).join("")}</select></div>
    ${q?`<div class="alan"><label class="et">Masa aralığı</label><div class="pf-aralik"><input type="number" min="1" placeholder="İlk" value="${esc(f.bas)}" data-i="qrBas" aria-label="İlk masa"><span>–</span><input type="number" min="1" placeholder="Son" value="${esc(f.son)}" data-i="qrSon" aria-label="Son masa"></div></div>
     <div class="alan"><label class="et" for="qrB">Bölge</label><select id="qrB" data-d="qrBolge"><option value="">Tüm bölgeler</option>${bolgeler.map(b=>`<option ${f.bolge===b?"selected":""}>${esc(b)}</option>`).join("")}</select></div>`:""}</div>
    ${q?`<div class="form3"><div class="alan"><label class="et" for="qrBoy">Sayfa başına</label><select id="qrBoy" data-d="qrBoy">${[["2","2 büyük kart"],["4","4 kart"],["6","6 küçük kart"]].map(([v,t])=>`<option value="${v}" ${f.boy===v?"selected":""}>${t}</option>`).join("")}</select></div></div>
    <div class="btn-grup"><button class="btn ana" data-e="qrYazdir" ${sec.length?"":"disabled"}>${ik("yazdir")}${say(sec.length)} masayı yazdır</button>${k?`<a class="btn" href="#kafe/${esc(k.id)}">${ik("kafe")}Kafe sayfası</a>`:""}</div>
    <p class="ipucu">QR anahtarları gizlidir; çıktıları yalnızca kafeye verin. Bir masanın QR'ı kaybolursa kafenin panelinden o masanın QR'ı yenilenebilir.</p>`:id?yukleniyor("Masalar yükleniyor…"):`<p class="not">Önce kafe seçin.</p>`}</div>
   ${q?`<div class="bosluk"></div><div class="pf-qr-izgara" id="qrOnizleme">${sec.slice(0,24).map(m=>`<div class="pf-qr-kart"><b>${esc(k?k.ad:"")}${m.bolge?" · "+esc(m.bolge):""}</b><div class="m">Masa ${m.no}</div>${qrSvg(qrAdres(k.slug,m))}<small>Menü ve sipariş için okutun</small></div>`).join("")}${sec.length>24?`<div class="pf-qr-kart pf-qr-fazla">+${sec.length-24} masa daha<br><small>Hepsi yazdırılır</small></div>`:""}</div>`:""}`;
 }});
function qrSvg(metin){const q=qrcode(0,"M");q.addData(metin);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})}
function qrSecili(){const q=S.veri.qr&&S.veri.qr.id===S.param[0]?S.veri.qr.masalar:[],f=S.f.qrSecim,b=+f.bas||0,s=+f.son||0;
  return q.filter(m=>(!b||m.no>=b)&&(!s||m.no<=s)&&(!f.bolge||m.bolge===f.bolge))}
DEGIS.qrKafe=el=>{S.f.qrSecim={bas:"",son:"",bolge:"",boy:S.f.qrSecim.boy};location.hash=el.value?"#qr/"+el.value:"#qr"};
DEGIS.qrBolge=el=>{S.f.qrSecim.bolge=el.value;ciz()};
DEGIS.qrBoy=el=>{S.f.qrSecim.boy=el.value};
YAZ.qrBas=el=>{S.f.qrSecim.bas=el.value;clearTimeout(S.qrZ);S.qrZ=setTimeout(qrYeniden,400)};
YAZ.qrSon=el=>{S.f.qrSecim.son=el.value;clearTimeout(S.qrZ);S.qrZ=setTimeout(qrYeniden,400)};
function qrYeniden(){const a=document.activeElement,i=a&&a.dataset?a.dataset.i:null;ciz();if(i){const e=document.querySelector(`[data-i="${i}"]`);if(e){e.focus();const v=e.value;e.value="";e.value=v}}}
EYLEM.qrYazdir=()=>{const k=(S.veri.kafeler||[]).find(i=>i.id===S.param[0]);if(!k)return;const sec=qrSecili(),b=$("baski");
  b.className="k"+S.f.qrSecim.boy;b.innerHTML=sec.map(m=>`<div class="qk"><h4>${esc(k.ad)}${m.bolge?" · "+esc(m.bolge):""}</h4><div class="m">Masa ${m.no}</div>${qrSvg(qrAdres(k.slug,m))}<p>Menü ve sipariş için telefon kameranızla okutun</p><small>PaceQR</small></div>`).join("");setTimeout(()=>print(),150)};

// ---------- Ekip ve oturumlar ----------
const tarayiciAd=ua=>{ua=String(ua||"");if(!ua)return "—";const c=/Edg\//.test(ua)?"Edge":/OPR\//.test(ua)?"Opera":/Chrome\//.test(ua)?"Chrome":/Firefox\//.test(ua)?"Firefox":/Safari\//.test(ua)?"Safari":"Tarayıcı";
  const o=/iPhone|iPad/.test(ua)?"iPhone/iPad":/Android/.test(ua)?"Android":/Windows/.test(ua)?"Windows":/Mac OS X/.test(ua)?"Mac":/Linux/.test(ua)?"Linux":"";return c+(o?" · "+o:"")};
sayfa("ekip",{baslik:"Ekip ve oturumlar",ikon:"ekip",
 yukle:async()=>{S.veri.ekip=await rpc("platform_yoneticiler")},
 ciz:()=>{
  const e=S.veri.ekip;if(!e)return yukleniyor();const kur=e.kurucu;
  return `${sayfaBas("Ekip ve oturumlar","Bu panele kimlerin girebildiği ve şu an açık olan oturumlar. Her giriş şifre ve e-posta koduyla yapılır; oturum 12 saat sonra kapanır.",`<button class="btn" data-e="sifreDegis">${ik("kilit")}Şifremi değiştir</button>`)}
   <div class="izgara i21"><div class="kart sifir"><div class="kart-bas"><div><h3>Platform yöneticileri</h3><p>${e.yoneticiler.length} kişi${kur?"":" · yönetici ekleyip çıkarmayı yalnızca kurucu yapar"}</p></div></div>
    <div class="tablo-kap"><table class="tablo"><thead><tr><th>E-posta</th><th>Yetki</th><th>Eklenme</th><th>Son giriş</th><th></th></tr></thead><tbody>${e.yoneticiler.map(y=>`<tr><td><b>${esc(y.eposta)}</b>${y.ben?" "+rozet("Siz","bilgi"):""}</td><td>${y.kurucu?rozet("Kurucu","nar"):rozet("Yönetici","")}</td><td class="sik">${tarih(y.eklenme)}</td><td class="sik">${y.son_giris?once(y.son_giris):"Henüz girmedi"}</td>
     <td class="s">${kur&&!y.kurucu&&!y.ben?`<button class="btn kucuk tehlike" data-e="yoneticiCikar" data-id="${esc(y.user_id)}" data-m="${esc(y.eposta)}">Çıkar</button>`:""}</td></tr>`).join("")}
     ${e.davetler.map(d=>`<tr><td><b>${esc(d.eposta)}</b> ${rozet("Davet bekliyor","uyari")}</td><td>${rozet("Yönetici","")}</td><td class="sik">${tarih(d.olusturma)}</td><td class="not">Hesap oluşturmadı</td><td class="s">${kur?`<div class="btn-grup" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn kucuk" data-e="ortakMesaj" data-m="${esc(d.eposta)}">${ik("mesaj")}Mesaj</button><button class="btn kucuk tehlike" data-e="platformDavetSil" data-m="${esc(d.eposta)}">Sil</button></div>`:""}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="kart"><div class="kart-bas"><div><h3>Ortak ekle</h3><p>${kur?"Yönetim paneline girebilecek kişi":"Yalnızca kurucu ekleyebilir"}</p></div></div>
     ${kur?`<form id="ortakForm"><div class="alan"><label class="et" for="ortE">E-posta</label><input id="ortE" type="email" placeholder="ortak@gmail.com"></div><p class="hata-yazi" id="ortH"></p><button class="btn ana" id="ortK">${ik("arti")}Yönetici ekle</button></form>
     <p class="ipucu">Ortağınız tüm kafeleri görür ve yönetir; yönetici ekleyip çıkaramaz. Hesabı yoksa bu sayfadaki "Davet edildim" bağlantısıyla aynı e-postayla hesap açar, sonra şifre ve e-posta koduyla girer.</p>`
      :bos("kilit","Kurucu yetkisi gerekir","")}</div></div>
   <div class="bosluk"></div><div class="kart sifir"><div class="kart-bas"><div><h3>Açık oturumlar</h3><p>E-posta koduyla doğrulanmış, süresi dolmamış oturumlar</p></div></div>
    ${e.oturumlar.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Kişi</th><th>Cihaz</th><th>IP</th><th>Giriş</th><th>Bitiş</th><th></th></tr></thead><tbody>${e.oturumlar.map(o=>`<tr><td><b>${esc(o.eposta)}</b>${o.ben?" "+rozet("Bu cihaz","bilgi"):""}</td><td>${esc(tarayiciAd(o.tarayici))}</td><td class="not">${esc(o.ip||"—")}</td><td class="sik">${tarihSaat(o.dogrulama)}</td><td class="sik">${tarihSaat(o.bitis)}</td>
     <td class="s">${o.ben?`<button class="btn kucuk" data-e="cikis">Çıkış yap</button>`:kur||o.eposta===(S.durum||{}).eposta?`<button class="btn kucuk tehlike" data-e="oturumKapat" data-id="${esc(o.oturum)}">Oturumu kapat</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:bos("kilit","Açık oturum yok","")}</div>`;
 },
 sonra:()=>{const f=$("ortakForm");if(!f)return;f.onsubmit=e=>{e.preventDefault();const em=kucuk($("ortE").value.trim());
   islem($("ortK"),()=>rpc("platform_yonetici_ekle",{p_email:em}),null,$("ortH")).then(r=>{git("ekip",[],true);if(r==="eklendi")bildir(em+" yönetici olarak eklendi");else ortakMesaj(em)}).catch(()=>{})}}
});
function ortakMesaj(em){const metin=`Merhaba! Seni PaceQR yönetim paneline ekledim.\n\n1) ${BU_SAYFA} adresini aç.\n2) "Davet edildim, hesap oluşturacağım" bağlantısıyla ${em} adresinle hesap oluştur ve e-postana gelen onay bağlantısına dokun.\n3) Sonra aynı sayfada e-posta ve şifrenle gir; e-postana gelen 6 haneli kodu yaz.`;
  modal(`<h3>Davet hazır</h3><p class="alt-yazi"><b>${esc(em)}</b> henüz hesap açmamış. Bu mesajı gönderin:</p><textarea class="pf-davet" rows="7" readonly>${esc(metin)}</textarea>
   <div class="modal-alt"><button class="btn" data-e="kopyala" data-m="${esc(metin)}">${ik("kopya")}Kopyala</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(metin)}" target="_blank" rel="noopener">${ik("mesaj")}WhatsApp</a><button class="btn ana" data-e="kapat">Tamam</button></div>`)}
EYLEM.ortakMesaj=el=>ortakMesaj(el.dataset.m);
EYLEM.yoneticiCikar=el=>onay("Yönetici çıkarılsın mı?",`${el.dataset.m} artık yönetim paneline giremez; açık oturumları hemen kapanır.`,"Çıkar",async()=>{await rpc("platform_yonetici_cikar",{p_user:el.dataset.id});bildir("Yönetici çıkarıldı");git("ekip",[],true)});
EYLEM.platformDavetSil=el=>onay("Davet silinsin mi?",`${el.dataset.m} kaydolsa da yönetici olmaz.`,"Sil",async()=>{await rpc("platform_davet_sil",{p_email:el.dataset.m});bildir("Davet silindi");git("ekip",[],true)});
EYLEM.oturumKapat=el=>onay("Oturum kapatılsın mı?","O cihaz bir sonraki işlemde giriş ekranına döner.","Oturumu kapat",async()=>{await rpc("platform_oturum_kapat",{p_oturum:el.dataset.id});bildir("Oturum kapatıldı");git("ekip",[],true)});
EYLEM.sifreDegis=()=>{
  const m=modal(`<h3>Şifremi değiştir</h3><p class="alt-yazi">Bu hesabın şifresi işletme panelinde de aynıdır. Yeni şifre en az 8 karakter olmalı.</p>
   <div class="alan"><label class="et" for="sd1">Yeni şifre</label><input id="sd1" type="password" autocomplete="new-password" minlength="8"></div><div class="alan"><label class="et" for="sd2">Yeni şifre (tekrar)</label><input id="sd2" type="password" autocomplete="new-password"></div>
   <p class="hata-yazi" id="sdH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="sdK">Şifreyi değiştir</button></div>`);
  m.querySelector("#sdK").onclick=e=>{const a=m.querySelector("#sd1").value,b=m.querySelector("#sd2").value,h=m.querySelector("#sdH");if(a.length<8){h.textContent="Şifre en az 8 karakter olmalı.";return}if(a!==b){h.textContent="Şifreler aynı değil.";return}
    islem(e.target,async()=>{const r=await S.sb.auth.updateUser({password:a});if(r.error)throw new Error(hataMetni(r.error))},"Şifreniz değişti",h).then(modalKapat).catch(()=>{})};
};

// ---------- Hizmet hızı raporu (SQL 19) ----------
// Ölçütler: [alan, ad, PaceQR'da nasıl ölçülür, garsonla nasıl ölçülür, "daha hızlı" yerine kullanılacak söz]
const HIZ_OLCUT=[
 ["siparis_verme","Oturunca sipariş verme","Masa açıldı (ilk QR okutma) → ilk sipariş","Misafir oturdu → garson siparişi aldı"],
 ["servis","Siparişten masaya","Misafir siparişi verdi → ürün masada (servis işaretlenmediyse hazır anı)","Sipariş verildi → ürün masaya geldi"],
 ["cagri","Garson çağrısına yanıt","Garson çağır'a dokunuldu → bir garson üstlendi","Misafir el kaldırdı / seslendi → garson geldi"],
 ["hesap","Hesap ödeme","Hesabı iste'ye dokunuldu → hesap kapandı","Hesap istendi → ödeme bitti"],
 ["masa","Masada kalma","Masa açıldı → masa kapandı (6 saate kadar)","Misafir oturdu → kalktı","daha kısa"]
];
const dk=v=>v==null||v===""?"—":say(v,1)+" dk";
const dkCsv=v=>v==null||v===""?"":String(v).replace(".",",");
function hizFark(o,p,masa){if(o==null||p==null||!(+o>0))return null;const y=Math.round((p-o)/o*100);return y}
function farkRozet(y,soz){if(y==null)return "—";if(y===0)return rozet("Aynı","");return y<0?rozet(`%${-y} ${soz||"daha hızlı"}`,"ok"):rozet(`%${y} ${soz==="daha kısa"?"daha uzun":"daha yavaş"}`,"kritik")}
function hizAralik(k){const s=bugun(),b=new Date(s);if(k==="7")b.setDate(b.getDate()-6);else if(k==="90")b.setDate(b.getDate()-89);else if(k==="ay")b.setDate(1);else b.setDate(b.getDate()-29);return [ymd(b),ymd(s)]}
function hizFiltre(){const f=S.f.hiz;if(!f.bas||!f.son){const [b,s]=hizAralik(f.aralik||"30");f.bas=b;f.son=s}return f}
function hizDonemEt(x,birim){const d=yerel(x.donem);if(birim==="hafta"){const e=new Date(d);e.setDate(e.getDate()+6);return {et:`${d.getDate()} ${AYK[d.getMonth()]} – ${e.getDate()} ${AYK[e.getMonth()]}`,kisa:`${d.getDate()} ${AYK[d.getMonth()]}`}}
  return {et:`${d.getDate()} ${AYK[d.getMonth()]} ${GUNLER[d.getDay()].slice(0,3)}`,kisa:String(d.getDate())}}
function hizSunumMetni(r){
  const k=r.karsilastirma||[];if(!k.length)return "";
  const n=Math.max(...k.map(x=>+x.kafe||0)),satir=[];
  k.forEach(x=>{const o=HIZ_OLCUT.find(a=>a[0]===x.alan);if(!o||x.fark_yuzde==null)return;
    const y=+x.fark_yuzde;satir.push(`• ${o[1]}: garsonla ${say(x.once,1)} dk, PaceQR ile ${say(x.paceqr,1)} dk (${y<0?"%"+(-y)+" "+(o[4]||"daha hızlı"):y>0?"%"+y+" "+(o[4]==="daha kısa"?"daha uzun":"daha yavaş"):"aynı"})`)});
  return `PaceQR pilot sonuçları (${tarih(r.bas)} – ${tarih(r.son)}, ${n} kafe, PaceQR öncesi elle yapılan başlangıç ölçümüyle karşılaştırma):\n${satir.join("\n")}\nDönemde ${say(r.toplam.siparis)} sipariş, ${tl(r.toplam.ciro)} ciro.`;
}
sayfa("hiz",{baslik:"Hizmet hızı raporu",ikon:"hiz",
 yukle:async()=>{const f=hizFiltre();const [r]=await Promise.all([rpc("platform_hiz_raporu",{p_bas:f.bas,p_son:f.son,p_isletmeler:f.kafeler.length?f.kafeler:null,p_birim:f.birim}),kafeListesi()]);S.veri.hiz=r},
 ciz:()=>{
  const f=hizFiltre(),r=S.veri.hiz;
  const kafeEt=f.kafeler.length?`${f.kafeler.length} kafe seçili`:"Tüm kafeler";
  const suzgec=`<div class="kart"><div class="pf-hiz-suzgec">
    <div class="cipler">${[["7","Son 7 gün"],["30","Son 30 gün"],["90","Son 90 gün"],["ay","Bu ay"]].map(([k,v])=>`<button class="cip ${f.aralik===k?"on":""}" data-e="hizAralik" data-k="${k}">${v}</button>`).join("")}</div>
    <div class="pf-hiz-tarih"><div class="alan"><label class="et" for="hzB">Başlangıç</label><input id="hzB" type="date" value="${esc(f.bas)}" data-d="hizTarih" data-k="bas"></div>
    <div class="alan"><label class="et" for="hzS">Bitiş</label><input id="hzS" type="date" value="${esc(f.son)}" data-d="hizTarih" data-k="son"></div></div>
    <div class="cipler">${[["gun","Günlük"],["hafta","Haftalık"]].map(([k,v])=>`<button class="cip ${f.birim===k?"on":""}" data-e="hizBirim" data-k="${k}">${v}</button>`).join("")}</div>
    <button class="btn" data-e="hizKafeSec">${ik("kafe")}${esc(kafeEt)}</button></div></div><div class="bosluk"></div>`;
  const bas=sayfaBas("Hizmet hızı raporu","Kafe bazında sipariş, ciro ve hizmet hızı. PaceQR'dan önce garsonla ölçülen sürelerle karşılaştırma, yatırımcı sunumu için.",`<button class="btn ana" data-e="olcumEkle">${ik("arti")}Başlangıç ölçümü</button>`);
  if(!r||r.bas!==f.bas||r.son!==f.son)return bas+suzgec+yukleniyor();
  const t=r.toplam||{},seri=r.seri||[],kars=r.karsilastirma||[];
  // 1) Karşılaştırma
  const kMax=Math.max(1,...kars.map(x=>Math.max(+x.once||0,+x.paceqr||0)));
  const karsKart=`<div class="kart sifir pf-kars"><div class="kart-bas"><div><h3>PaceQR öncesi ve sonrası</h3><p>${kars.length?`Başlangıç ölçümü olan ${say(Math.max(...kars.map(x=>+x.kafe||0)))} kafenin ortalaması (her kafe eşit ağırlıkta). Önce: garsonla elle ölçülen süre; sonra: bu dönemde PaceQR'ın kaydettiği süre.`:"Karşılaştırma için kafelerin PaceQR'dan önceki sürelerini girin."}</p></div>
    <div class="btn-grup">${kars.length?`<button class="btn kucuk" data-e="hizSunum">${ik("kopya")}Sunum metni</button><button class="btn kucuk" data-e="hizKarsCsv">${ik("indir")}CSV</button>`:""}</div></div>
    ${kars.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Ölçüt</th><th class="s">PaceQR'dan önce</th><th class="s">PaceQR ile</th><th class="s">Fark</th><th>Değişim</th><th class="pf-kars-cubuk-th">Karşılaştırma</th></tr></thead><tbody>
     ${kars.map(x=>{const o=HIZ_OLCUT.find(a=>a[0]===x.alan)||[x.alan,x.alan,""];return `<tr><td><b>${esc(o[1])}</b><span class="alt">${esc(o[2])}</span></td><td class="s sik">${dk(x.once)}</td><td class="s sik"><b>${dk(x.paceqr)}</b></td>
      <td class="s sik">${x.fark_dk==null?"—":(+x.fark_dk>0?"+":"")+say(x.fark_dk,1)+" dk"}</td><td>${farkRozet(x.fark_yuzde==null?null:+x.fark_yuzde,o[4])}</td>
      <td class="pf-kars-cubuk"><span class="once" style="width:${(+x.once/kMax*100).toFixed(1)}%" title="Önce ${dk(x.once)}"></span><span class="sonra" style="width:${(+x.paceqr/kMax*100).toFixed(1)}%" title="PaceQR ${dk(x.paceqr)}"></span></td></tr>`}).join("")}</tbody></table></div>
     <p class="pf-kars-dip"><span class="once"></span>PaceQR'dan önce <span class="sonra"></span>PaceQR ile · Ölçüm sayısı az olan kafelerde sonuç dalgalanabilir; kafe tablosundaki sayıları da gösterin.</p>`
     :bos("saat","Başlangıç ölçümü yok","Pilot başlamadan önce kafede garsonla sipariş sürecini kronometreyle ölçüp girin; burada PaceQR'la yan yana ve yüzde farkla görünür.",`<button class="btn ana" data-e="olcumEkle">${ik("arti")}Başlangıç ölçümü ekle</button>`)}</div>`;
  // 2) Özet
  const ozet=`<div class="izgara i4">
    ${stat("canli","Sipariş",say(t.siparis),`${say(t.adisyon)} adisyon${+t.iptal?` · ${say(t.iptal)} iptal`:""}`)}
    ${stat("finans","Ciro",tl(t.ciro),t.ort_adisyon!=null?`Ortalama adisyon ${tl(t.ort_adisyon)}`:"Adisyon yok")}
    ${stat("hiz","Siparişten masaya",dk(t.servis),t.servis_medyan!=null?`Ortanca ${dk(t.servis_medyan)} · ${say(t.servis_n)} sipariş`:"Ölçüm yok")}
    ${stat("saat","Oturunca sipariş",dk(t.siparis_verme),t.siparis_verme_n?`${say(t.siparis_verme_n)} masada ölçüldü`:"Ölçüm yok")}</div>`;
  const olc=[["Oturunca ilk sipariş",t.siparis_verme,t.siparis_verme_medyan,t.siparis_verme_n,"masa"],["Mutfakta bekleme",t.bekleme,null,null,""],["Hazırlık",t.hazirlik,t.hazirlik_medyan,null,""],
    ["Siparişten masaya",t.servis,t.servis_medyan,t.servis_n,"sipariş"],["Garson çağrısına yanıt",t.cagri,t.cagri_medyan,t.cagri_n,"çağrı"],["Hesap ödeme",t.hesap,null,t.hesap_n,"hesap isteği"],["Masada kalma",t.masa,null,t.masa_n,"masa"]];
  const olcKart=`<div class="kart sifir"><div class="kart-bas"><div><h3>Hız ölçütleri</h3><p>Seçili kafelerdeki tüm kayıtların ortalaması</p></div></div><div class="tablo-kap"><table class="tablo"><thead><tr><th>Ölçüt</th><th class="s">Ortalama</th><th class="s">Ortanca</th><th class="s">Ölçüm</th></tr></thead><tbody>
    ${olc.map(o=>`<tr><td>${esc(o[0])}</td><td class="s sik"><b>${dk(o[1])}</b></td><td class="s sik">${dk(o[2])}</td><td class="s not">${o[3]!=null?say(o[3])+" "+o[4]:""}</td></tr>`).join("")}</tbody></table></div></div>`;
  // 3) Grafikler
  const g1=seri.map(x=>{const e=hizDonemEt(x,r.birim);return {et:e.et,kisaEt:e.kisa,deger:+x.siparis}});
  const g2=seri.map(x=>{const e=hizDonemEt(x,r.birim);return {et:e.et,kisaEt:e.kisa,deger:x.servis==null?0:+x.servis}});
  const grafik=`<div class="izgara i2"><div class="kart"><div class="kart-bas"><div><h3>${r.birim==="hafta"?"Haftalık":"Günlük"} sipariş</h3><p>Ciro: ${tl(t.ciro)}</p></div><button class="btn kucuk" data-e="hizSeriCsv">${ik("indir")}CSV</button></div>
     <div class="grafik">${cubukGrafik(g1,{etiket:"Sipariş sayısı",bicim:v=>say(v)+" sipariş",kisa:v=>say(v)})}</div></div>
    <div class="kart"><div class="kart-bas"><div><h3>Siparişten masaya (dk)</h3><p>${r.birim==="hafta"?"Haftalık":"Günlük"} ortalama</p></div></div>
     <div class="grafik">${cubukGrafik(g2,{etiket:"Siparişten masaya ortalama dakika",bicim:v=>say(v,1)+" dk",kisa:v=>say(v,1),renk:"var(--s2)"})}</div></div></div>`;
  // 4) Kafeler
  const kl=r.kafeler||[];
  const kafeKart=`<div class="kart sifir"><div class="kart-bas"><div><h3>Kafeler</h3><p>${say(kl.length)} kafe · sipariş sayısına göre</p></div><button class="btn kucuk" data-e="hizKafeCsv">${ik("indir")}CSV</button></div>
    ${kl.length?`<div class="tablo-kap"><table class="tablo pf-hiz-tablo"><thead><tr><th>Kafe</th><th class="s">Sipariş</th><th class="s">Ciro</th><th class="s">Ort. adisyon</th><th class="s">Oturunca sipariş</th><th class="s">Hazırlık</th><th class="s">Siparişten masaya</th><th class="s">Çağrı yanıtı</th><th class="s">Hesap</th><th>Başlangıç ölçümü</th></tr></thead><tbody>
     ${kl.map(k=>{const o=k.olcum,h=(a)=>o&&o[a]!=null&&k[a]!=null?`<span class="alt">${farkKisa(hizFark(o[a],k[a]))}</span>`:"";
      return `<tr><td><a href="#kafe/${esc(k.id)}"><b>${esc(k.ad)}</b></a><span class="alt">${abRozet(k.durum)}</span></td><td class="s">${say(k.siparis)}</td><td class="s sik">${tl(k.ciro)}</td><td class="s sik">${k.ort_adisyon!=null?tl(k.ort_adisyon):"—"}</td>
       <td class="s sik">${dk(k.siparis_verme)}${h("siparis_verme")}</td><td class="s sik">${dk(k.hazirlik)}</td><td class="s sik">${dk(k.servis)}${h("servis")}</td><td class="s sik">${dk(k.cagri)}${h("cagri")}</td><td class="s sik">${dk(k.hesap)}${h("hesap")}</td>
       <td>${o?`<span class="sik">${tarih(o.olcum_tarihi)}</span> <button class="btn kucuk ince" data-e="olcumEkle" data-id="${esc(k.id)}" data-o="${esc(o.id)}">${ik("kalem")}Düzenle</button>`:`<button class="btn kucuk" data-e="olcumEkle" data-id="${esc(k.id)}">${ik("arti")}Ölçüm ekle</button>`}</td></tr>`}).join("")}</tbody></table></div>`
     :bos("kafe","Kafe yok","")}</div>`;
  // 5) Ölçüm geçmişi
  const ol=r.olcumler||[];
  const olcumKart=`<div class="kart sifir"><div class="kart-bas"><div><h3>Başlangıç ölçümleri</h3><p>PaceQR'dan önce garsonla ölçülen süreler. Raporda her kafenin en son ölçümü kullanılır.</p></div></div>
    ${ol.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Kafe</th><th>Tarih</th>${HIZ_OLCUT.map(o=>`<th class="s">${esc(o[1])}</th>`).join("")}<th class="s">Gözlem</th><th>Yöntem ve not</th><th></th></tr></thead><tbody>
     ${ol.map(o=>`<tr><td><b>${esc(o.ad)}</b><span class="alt">${esc(o.yazan||"")}</span></td><td class="sik">${tarih(o.olcum_tarihi)}</td>${HIZ_OLCUT.map(a=>`<td class="s sik">${dk(o[a[0]])}</td>`).join("")}
      <td class="s">${o.gozlem!=null?say(o.gozlem):"—"}</td><td>${esc(o.yontem||"")}${o.notlar?`<span class="alt">${esc(o.notlar)}</span>`:""}</td>
      <td class="s"><div class="btn-grup"><button class="btn kucuk ince ikon" data-e="olcumEkle" data-id="${esc(o.isletme_id)}" data-o="${esc(o.id)}" aria-label="Düzenle" title="Düzenle">${ik("kalem")}</button><button class="btn kucuk ince ikon" data-e="olcumSil" data-o="${esc(o.id)}" aria-label="Sil" title="Sil">${ik("cop")}</button></div></td></tr>`).join("")}</tbody></table></div>`
     :bos("not","Henüz ölçüm yok","")}</div>`;
  return bas+suzgec+karsKart+`<div class="bosluk"></div>`+ozet+`<div class="bosluk"></div>`+grafik+`<div class="bosluk"></div>`+olcKart+`<div class="bosluk"></div>`+kafeKart+`<div class="bosluk"></div>`+olcumKart;
 }});
function farkKisa(y){if(y==null)return "";return y<0?`<span class="ok-yazi">−%${-y}</span>`:y>0?`<span class="hata-yazi-k">+%${y}</span>`:"aynı"}
function hizYenile(){delete S.veri.hiz;git("hiz",[],true)}
EYLEM.hizAralik=el=>{const f=S.f.hiz;f.aralik=el.dataset.k;const [b,s]=hizAralik(f.aralik);f.bas=b;f.son=s;hizYenile()};
DEGIS.hizTarih=el=>{const f=S.f.hiz,v=el.value;if(!v)return;f[el.dataset.k]=v;f.aralik="";if(f.son<f.bas){if(el.dataset.k==="bas")f.son=v;else f.bas=v}
  if((yerel(f.son)-yerel(f.bas))/864e5>400){bildir("En fazla 400 günlük aralık seçilebilir.",true);const b=yerel(f.son);b.setDate(b.getDate()-400);f.bas=ymd(b)}hizYenile()};
EYLEM.hizBirim=el=>{S.f.hiz.birim=el.dataset.k;hizYenile()};
EYLEM.hizKafeSec=async()=>{
  const l=(await kafeListesi()).slice().sort((a,b)=>a.ad.localeCompare(b.ad,"tr")),sec=new Set(S.f.hiz.kafeler);
  const m=modal(`<h3>Rapordaki kafeler</h3><p class="alt-yazi">Hiçbiri seçilmezse tüm kafeler. Yatırımcı sunumunda demo ve deneme kafelerini çıkarın.</p>
   <div class="btn-grup" style="margin-bottom:8px"><button class="btn kucuk" id="hkGercek">Askıda, iptal ve demo olmayanlar</button><button class="btn kucuk" id="hkHepsi">Tümünü seç</button><button class="btn kucuk" id="hkTemizle">Seçimi temizle</button></div>
   <div class="pf-kafe-sec">${l.map(i=>`<label class="secim"><input type="checkbox" value="${esc(i.id)}" ${sec.has(i.id)?"checked":""}> <span>${esc(i.ad)} <small class="not">${esc((AB_DURUM[i.durum]||[i.durum||"—"])[0])} · ${say(i.siparis_30g)} sipariş / 30 gün</small></span></label>`).join("")}</div>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="hkK">Uygula</button></div>`);
  const kutular=()=>[...m.querySelectorAll(".pf-kafe-sec input")];
  m.querySelector("#hkHepsi").onclick=()=>kutular().forEach(k=>k.checked=true);
  m.querySelector("#hkTemizle").onclick=()=>kutular().forEach(k=>k.checked=false);
  m.querySelector("#hkGercek").onclick=()=>kutular().forEach(k=>{const i=l.find(x=>x.id===k.value);k.checked=!!i&&!["askida","iptal"].includes(i.durum)&&!/demo/i.test(i.ad+" "+i.slug)});
  m.querySelector("#hkK").onclick=()=>{const s=kutular().filter(k=>k.checked).map(k=>k.value);S.f.hiz.kafeler=s.length===l.length?[]:s;modalKapat();hizYenile()};
};
EYLEM.olcumEkle=async el=>{
  const l=(await kafeListesi()).slice().sort((a,b)=>a.ad.localeCompare(b.ad,"tr")),id=el.dataset.id||"",oid=el.dataset.o||"";
  const o=oid?((S.veri.hiz||{}).olcumler||[]).find(x=>x.id===oid)||{}:{};
  const m=modal(`<h3>${oid?"Başlangıç ölçümünü düzenle":"Başlangıç ölçümü"}</h3><p class="alt-yazi">PaceQR kullanılmadan önce kafede garsonla sipariş sürecini kronometreyle ölçün. Birkaç masayı (ideali 15-20) farklı saatlerde gözleyip ortalamayı dakika olarak yazın. Bilmediğiniz alanı boş bırakın.</p>
   <div class="form2"><div class="alan"><label class="et" for="bkK">Kafe</label><select id="bkK" ${oid?"disabled":""}>${id?"":`<option value="">Kafe seçin</option>`}${l.map(i=>`<option value="${esc(i.id)}" ${i.id===id?"selected":""}>${esc(i.ad)}</option>`).join("")}</select></div>
   <div class="alan"><label class="et" for="bkT">Ölçüm tarihi</label><input id="bkT" type="date" value="${esc(o.olcum_tarihi||ymd(new Date()))}"></div></div>
   <div class="pf-olcum-alanlar">${HIZ_OLCUT.map(a=>`<div class="alan"><label class="et" for="bk_${a[0]}">${esc(a[1])} (dk)</label><input id="bk_${a[0]}" type="number" min="0" max="600" step="0.1" inputmode="decimal" value="${o[a[0]]!=null?esc(o[a[0]]):""}"><span class="ipucu">${esc(a[3])}</span></div>`).join("")}
   <div class="alan"><label class="et" for="bkG">Gözlenen masa / sipariş</label><input id="bkG" type="number" min="0" step="1" value="${o.gozlem!=null?esc(o.gozlem):""}"><span class="ipucu">Kaç ölçümün ortalaması</span></div></div>
   <div class="alan"><label class="et" for="bkY">Yöntem</label><input id="bkY" maxlength="200" placeholder="Ör. kronometre, hafta içi öğle + cumartesi akşam" value="${esc(o.yontem||"")}"></div>
   <div class="alan"><label class="et" for="bkN">Not</label><textarea id="bkN" rows="2" maxlength="2000" placeholder="Ör. 2 garson, 18 masa, kalabalık saat">${esc(o.notlar||"")}</textarea></div>
   <p class="hata-yazi" id="bkH"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="bkKaydet">Kaydet</button></div>`);
  const q=x=>m.querySelector("#"+x);
  q("bkKaydet").onclick=e=>{const k=q("bkK").value;if(!k){q("bkH").textContent="Kafe seçin.";return}
    const p={olcum_tarihi:q("bkT").value,gozlem:q("bkG").value,yontem:q("bkY").value,notlar:q("bkN").value};if(oid)p.id=oid;
    HIZ_OLCUT.forEach(a=>p[a[0]+"_dk"]=q("bk_"+a[0]).value);
    if(HIZ_OLCUT.every(a=>p[a[0]+"_dk"]==="")){q("bkH").textContent="En az bir süre yazın.";return}
    islem(e.target,()=>rpc("platform_baslangic_kaydet",{p_isletme:k,p}),"Başlangıç ölçümü kaydedildi",q("bkH")).then(()=>{modalKapat();tazele("kayitlar");if(S.sayfa==="hiz")hizYenile()}).catch(()=>{})};
};
EYLEM.olcumSil=el=>onay("Ölçüm silinsin mi?","Bu başlangıç ölçümü kalıcı olarak silinir; kafenin bir önceki ölçümü varsa o kullanılır.","Sil",async()=>{await rpc("platform_baslangic_sil",{p_id:el.dataset.o});bildir("Ölçüm silindi");tazele("kayitlar");hizYenile()});
EYLEM.hizSunum=()=>{const r=S.veri.hiz;if(!r)return;const metin=hizSunumMetni(r);
  modal(`<h3>Sunum metni</h3><p class="alt-yazi">Yatırımcı sunumuna ya da e-postaya yapıştırın. Kafe adları yer almaz.</p><textarea id="hsM" rows="9" readonly style="width:100%">${esc(metin)}</textarea>
   <div class="modal-alt"><button class="btn" data-e="kapat">Kapat</button><button class="btn ana" data-e="kopyala" data-m="${esc(metin)}">${ik("kopya")}Kopyala</button></div>`)};
const hizDosya=ad=>{const f=S.f.hiz;return `paceqr-${ad}-${f.bas}_${f.son}.csv`};
EYLEM.hizKarsCsv=()=>{const r=S.veri.hiz;if(!r)return;csv(hizDosya("hiz-karsilastirma"),[["Ölçüt","PaceQR'da nasıl ölçülür","Garsonla nasıl ölçüldü","Kafe sayısı","PaceQR'dan önce (dk)","PaceQR ile (dk)","Fark (dk)","Fark (%)"]]
  .concat((r.karsilastirma||[]).map(x=>{const o=HIZ_OLCUT.find(a=>a[0]===x.alan)||[x.alan,x.alan,"",""];return [o[1],o[2],o[3],x.kafe,dkCsv(x.once),dkCsv(x.paceqr),dkCsv(x.fark_dk),x.fark_yuzde]})))};
EYLEM.hizSeriCsv=()=>{const r=S.veri.hiz;if(!r)return;csv(hizDosya(r.birim==="hafta"?"haftalik":"gunluk"),[[r.birim==="hafta"?"Hafta başı":"Gün","Sipariş","Ciro (₺)","Adisyon","Oturunca sipariş (dk)","Hazırlık (dk)","Siparişten masaya (dk)","Çağrı yanıtı (dk)","Hesap (dk)"]]
  .concat((r.seri||[]).map(x=>[tarih(x.donem),x.siparis,dkCsv(x.ciro),x.adisyon,dkCsv(x.siparis_verme),dkCsv(x.hazirlik),dkCsv(x.servis),dkCsv(x.cagri),dkCsv(x.hesap)])))};
EYLEM.hizKafeCsv=()=>{const r=S.veri.hiz;if(!r)return;const t=r.toplam||{};
  const satir=(ad,k,o)=>[ad,k.siparis,k.iptal,dkCsv(k.ciro),k.adisyon,dkCsv(k.ort_adisyon),dkCsv(k.siparis_verme),dkCsv(k.bekleme),dkCsv(k.hazirlik),dkCsv(k.servis),dkCsv(k.cagri),dkCsv(k.hesap),dkCsv(k.masa)]
    .concat(o?[tarih(o.olcum_tarihi)].concat(HIZ_OLCUT.flatMap(a=>[dkCsv(o[a[0]]),hizFark(o[a[0]],k[a[0]])==null?"":hizFark(o[a[0]],k[a[0]])])):[]);
  csv(hizDosya("hiz-kafeler"),[["Kafe","Sipariş","İptal","Ciro (₺)","Adisyon","Ort. adisyon (₺)","Oturunca sipariş (dk)","Mutfakta bekleme (dk)","Hazırlık (dk)","Siparişten masaya (dk)","Çağrı yanıtı (dk)","Hesap (dk)","Masada kalma (dk)","Başlangıç ölçüm tarihi"]
    .concat(HIZ_OLCUT.flatMap(a=>[`Önce: ${a[1]} (dk)`,`Fark: ${a[1]} (%)`]))].concat((r.kafeler||[]).map(k=>satir(k.ad,k,k.olcum))).concat([satir("TOPLAM",t,null)]))};

// ---------- İşlem kayıtları ----------
sayfa("kayitlar",{baslik:"İşlem kayıtları",ikon:"kayit",
 yukle:async()=>{const f=S.f.kayit;const [l]=await Promise.all([rpc("platform_kayit_listesi",{p:{islem:f.islem,isletme:f.isletme,bas:f.bas,son:f.son,kim:f.kim,limit:500}}),kafeListesi()]);S.veri.kayitlar=l},
 ciz:()=>{
  const l=S.veri.kayitlar,f=S.f.kayit;if(!l)return yukleniyor();const kisiler=[...new Set(l.map(x=>x.kim).filter(Boolean))];
  return `${sayfaBas("İşlem kayıtları","Yönetim panelinde kim, ne zaman, ne yaptı: girişler, kafe kurulumları, abonelik ve ödeme değişiklikleri, duyurular. Kayıtlar silinemez.",`<button class="btn" data-e="kayitCsv">${ik("indir")}CSV</button>`)}
   <div class="kart"><div class="pf-suzgec-izgara">
    <div class="alan"><label class="et" for="kfI">İşlem</label><select id="kfI" data-d="kayitSuz" data-k="islem">${ISLEM_FILTRE.map(([k,v])=>`<option value="${k}" ${f.islem===k?"selected":""}>${esc(v)}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="kfK">Kafe</label><select id="kfK" data-d="kayitSuz" data-k="isletme"><option value="">Tüm kafeler</option>${(S.veri.kafeler||[]).map(i=>`<option value="${esc(i.id)}" ${f.isletme===i.id?"selected":""}>${esc(i.ad)}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="kfB">Başlangıç</label><input id="kfB" type="date" value="${esc(f.bas)}" data-d="kayitSuz" data-k="bas"></div>
    <div class="alan"><label class="et" for="kfS">Bitiş</label><input id="kfS" type="date" value="${esc(f.son)}" data-d="kayitSuz" data-k="son"></div>
    <div class="alan"><label class="et" for="kfP">Kişi</label><select id="kfP" data-d="kayitSuz" data-k="kim"><option value="">Herkes</option>${(f.kim&&!kisiler.includes(f.kim)?kisiler.concat(f.kim):kisiler).map(k=>`<option ${f.kim===k?"selected":""}>${esc(k)}</option>`).join("")}</select></div></div></div>
   <div class="bosluk"></div><div class="kart sifir"><div class="kart-bas"><div><h3>${say(l.length)} kayıt</h3><p>${l.length>=500?"İlk 500 kayıt gösteriliyor; süzgeçle daraltın":"En yeni üstte"}</p></div></div>${kayitTablo(l,true)}</div>`;
 }});
DEGIS.kayitSuz=el=>{S.f.kayit[el.dataset.k]=el.value;git("kayitlar",[],true)};
EYLEM.kayitCsv=()=>csv(`paceqr-kayitlar-${ymd(new Date())}.csv`,[["Zaman","Kim","İşlem","Kafe","Ayrıntı","IP","Tarayıcı"]].concat((S.veri.kayitlar||[]).map(x=>[tarihSaat(x.zaman),x.kim,ISLEM[x.islem]||x.islem,x.isletme,x.ozet,x.ip,x.tarayici])));

// =====================================================================
// AÇILIŞ
// =====================================================================
async function panelAc(){
  S.durum=await rpc("platform_durum");
  if(!S.durum||!S.durum.dogrulandi)throw new Error("Oturum doğrulanmadı.");
  S.panelAcik=true;iskelet();
  const [a,p]=hashOku();git(a,p);
  if(a!=="genel")ozetArkada();
  clearInterval(S.saatZ);S.saatZ=setInterval(()=>{oturumRozetCiz()},30000);
}
function yuklemeEkrani(m){$("kok").innerHTML=`<div class="tam-ekran"><div class="yukleniyor"><span class="marka" style="color:var(--ink)"><span class="nok"></span>PaceQR</span><div class="cark"></div><span>${esc(m||"Yükleniyor…")}</span></div></div>`}
function betikYukle(src){return new Promise((ok,hata)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>hata(new Error("Bağlantı kütüphanesi yüklenemedi"));document.head.appendChild(s)})}
async function baslat(){
  if(!AYAR.supabaseUrl||!AYAR.anahtar){girisCiz(`<h2>Bağlantı ayarı eksik</h2><p class="alt">ayarlar.js dosyasında Supabase adresi ve anahtarı yazılı olmalı.</p>`);return}
  yuklemeEkrani("Yönetim paneli açılıyor…");
  const hash=location.hash||"",kurtarma=/type=recovery/.test(hash),kayitOnay=/type=signup/.test(hash),hataHash=/error_description=/.test(hash);
  try{
    if(!window.supabase)await betikYukle(SUPABASE_JS);
    S.sb=window.supabase.createClient(AYAR.supabaseUrl,AYAR.anahtar,{auth:{storageKey:"paceqr-platform"+(AYAR.ortam==="test"?"-test":""),persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    const {data}=await S.sb.auth.getSession();const oturum=data&&data.session;
    if(kurtarma&&oturum){yeniSifreEkrani();return}
    if(hataHash){const m=/error_description=([^&]+)/.exec(hash);history.replaceState(null,"",BU_SAYFA);await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani("Bağlantı geçersiz ya da süresi dolmuş: "+decodeURIComponent((m&&m[1]||"").replace(/\+/g," ")));return}
    if(kayitOnay){history.replaceState(null,"",BU_SAYFA);if(oturum)await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani("E-postanız onaylandı. Şimdi e-posta ve şifrenizle giriş yapın.",oturum&&oturum.user&&oturum.user.email,true);return}
    if(!oturum){const a=adimOku();adimSil();girisEkrani("",a&&a.eposta);return}
    let d=null;try{d=await rpc("platform_durum")}catch(e){}
    if(d&&d.dogrulandi){S.durum=d;await panelAc();return}
    // Doğrulanmamış oturum: kod adımında kalmış olabilir (telefon sayfayı yeniden yükledi)
    const a=adimOku();
    if(d&&d.uye&&a&&a.eposta===d.eposta){kodEkrani(a,"",false);return}
    adimSil();await S.sb.auth.signOut({scope:"local"}).catch(()=>{});girisEkrani("",(d&&d.eposta)||"");
  }catch(e){console.error(e);girisCiz(`<h2>Bağlanılamadı</h2><p class="alt">${esc(hataMetni(e))}</p><button class="btn ana" onclick="location.reload()">Yeniden dene</button>`)}
}
window.PaceQRPlatform={S,hataMetni,slugYap,canliDurum};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",baslat);else baslat();
})();
