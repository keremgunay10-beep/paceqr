// =====================================================================
// PaceQR · Yönetim paneli (çekirdek)
// Giriş / kayıt / şifre sıfırlama, işletme kurulumu, kenar menü, sayfa yönlendirme,
// grafikler ve canlı işletme sayfaları (ana sayfa, salon, siparişler, ödemeler).
// Yönetim sayfaları (menü, stok, finans, raporlar...) panel-yonetim.js'te.
// Veri: canli.js (AMCanli) + ortak AM katmanı; Supabase Realtime ile canlı.
// =====================================================================
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const say=(n,k)=>Number(n||0).toLocaleString("tr-TR",{maximumFractionDigits:k==null?0:k,minimumFractionDigits:0});
const tl=n=>say(Math.round(Number(n||0)*100)/100,2)+" ₺";
const tlk=n=>{n=Number(n||0);const a=Math.abs(n);if(a>=1e6)return say(n/1e6,1)+" Mn ₺";if(a>=1e4)return say(n/1e3,0)+" B ₺";if(a>=1e3)return say(n/1e3,1)+" B ₺";return say(n,0)+" ₺"};
const yuzde=(a,b)=>b?"%"+say(a/b*100,0):"—";
const pad=n=>String(n).padStart(2,"0");
const hm=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
const tarih=t=>{const d=new Date(t);return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()};
const tarihSaat=t=>{const d=new Date(t);return pad(d.getDate())+"."+pad(d.getMonth()+1)+" "+hm(d)};
const ymd=d=>{d=new Date(d);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const yerel=s=>{const p=String(s).slice(0,10).split("-").map(Number);return new Date(p[0],p[1]-1,p[2])};
const gunEkle=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const bugunBas=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
const GUNLER=["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const GUNK=["Paz","Pzt","Sal","Çar","Per","Cum","Cmt"];
const AYLAR=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const once=t=>{const dk=Math.round((Date.now()-t)/60000);if(dk<1)return "şimdi";if(dk<60)return dk+" dk önce";const s=Math.floor(dk/60);if(s<24)return s+" sa önce";return tarihSaat(t)};
const sure=dk=>{dk=Math.max(0,Math.round(dk));return dk<60?dk+" dk":Math.floor(dk/60)+" sa "+pad(dk%60)+" dk"};
const C=window.AMCanli||{},CANLI=!!C.aktif;
const ROLLER={yonetici:"Yönetici",kasa:"Kasa",garson:"Garson",mutfak:"Mutfak"};
const PANEL_URL=location.origin+location.pathname;
const KURTARMA=/type=recovery/.test(location.hash);
const TOKEN_HASH=/access_token=|error_description=|type=(signup|recovery|invite|magiclink)/.test(location.hash);

// ---------- simgeler ----------
const IK={
 ana:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
 salon:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
 siparis:'<path d="M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.5-1.5 1.5-2-1.5L6 20.5z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
 odeme:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="3.5" y="8" width="17" height="11.5" rx="2.5"/><circle cx="16" cy="13.75" r="1.2"/>',
 menu:'<path d="M3.5 5.5c3-1 6-1 8.5.8 2.5-1.8 5.5-1.8 8.5-.8v13c-3-1-6-1-8.5.8-2.5-1.8-5.5-1.8-8.5-.8z"/><path d="M12 6.3v13.2"/>',
 stok:'<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>',
 finans:'<path d="M4 18.5h16"/><path d="M5.5 15l4.5-4.5 3.5 3 5-6"/><path d="M15 7.5h3.5V11"/>',
 rapor:'<path d="M4 20V4M4 20h16"/><rect x="7" y="11" width="3" height="6" rx=".8"/><rect x="12" y="7" width="3" height="10" rx=".8"/><rect x="16.5" y="13" width="3" height="4" rx=".8"/>',
 doluluk:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 hiz:'<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 4-5.5"/><path d="M4 17h2.2M17.8 17H20M12 9v1.6"/>',
 calisan:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="16.8" cy="9.5" r="2.5"/><path d="M16 14.6c2.3 0 4 1.4 4.5 4.4"/>',
 yetki:'<path d="M12 3.5 5 6v5.5c0 4.3 3 7.7 7 9 4-1.3 7-4.7 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
 qr:'<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5"/>',
 ayar:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
 denetim:'<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4"/><path d="M12 8v4.5l3 1.5"/>',
 hesap:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="10" r="3"/><path d="M6.6 18.2c1.2-2 3-3 5.4-3s4.2 1 5.4 3"/>',
 platform:'<rect x="4.5" y="3.5" width="15" height="17" rx="1.5"/><path d="M8.5 7.5h2M13.5 7.5h2M8.5 11.5h2M13.5 11.5h2M10.5 20.5v-4h3v4"/>',
 mutfak:'<path d="M7 14.5a4 4 0 1 1 1.5-7.7A4.5 4.5 0 0 1 16.4 7a3.8 3.8 0 1 1 .6 7.5"/><path d="M7 14.5V20h10v-5.5M7 17h10"/>',
 garson:'<path d="M4 17.5h16"/><path d="M6 17.5a6 6 0 0 1 12 0"/><path d="M12 9.5V8M10.5 8h3"/><path d="M3 20.5h18"/>',
 telefon:'<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
 site:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z"/>',
 dis:'<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
 cikis:'<path d="M14.5 4.5h3a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
 menuac:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 zil:'<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
 arti:'<path d="M12 5v14M5 12h14"/>',
 indir:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
 yazdir:'<path d="M7 8.5V3.5h10v5"/><rect x="3.5" y="8.5" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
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
 yildiz:'<path d="m12 3.8 2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L12 16.5l-5.1 2.7 1.1-5.6-4.2-3.9 5.7-.7z"/>',
 tabak:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="4.2"/>',
 kart:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
 kilit:'<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
 posta:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
 saat:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 kisi:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.8 3.5-6 7-6s6.2 2.2 7 6"/>',
 sube:'<path d="M4 9.5 5.5 4.5h13L20 9.5"/><path d="M4 9.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1 2.5 2.6 2.5S20 10.9 20 9.5"/><path d="M5.5 12v7.5h13V12"/><path d="M10 19.5v-4h4v4"/>',
 degis:'<path d="m8 9 4-4 4 4"/><path d="m8 15 4 4 4-4"/>'
};
const ik=(ad,sinif)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${sinif?` class="${sinif}"`:""}>${IK[ad]||""}</svg>`;

// ---------- durum ----------
const P={sayfalar:{},aktif:"ana",hazir:false,kullanici:null,platform:false,abonelik:null,planlar:null,bekleyen:false,subeler:[]};
const V={menu:[],orders:[],events:[],urun:new Map()};
const D={masaListesi:null,masaZaman:0,bugunRapor:null,bugunRaporZaman:0};
function tazele(){
  V.menu=AM.get("menu",[]);V.orders=AM.get("orders",[]);V.events=AM.get("events",[]);
  V.urun=new Map(V.menu.map(x=>[+x.id,x]));
}
const urun=id=>V.urun.get(+id);
const fiyat=it=>it&&it.p!=null?+it.p:(+((urun(it.id)||{}).p)||0);
const kalemAd=it=>{const n=it.n||(urun(it.id)||{}).n||("Ürün #"+it.id),y=window.PQ_SEC?PQ_SEC(it,urun(it.id)):"";return y?`${n} (${y})`:n};
const KD={onay:"Onay bekliyor",bekliyor:"Bekliyor",hazirlaniyor:"Hazırlanıyor",hazir:"Hazır",teslim:"Teslim edildi",iptal:"İptal"};
const SD={onay:["Onay bekliyor","nar"],new:["Yeni","bilgi"],prep:["Hazırlanıyor","uyari"],ready:["Hazır","bilgi"],served:["Teslim edildi","ok"],cancelled:["İptal","kritik"]};
function kalemDurumu(o,it){
  if(it.x)return "iptal";if(o.status==="onay")return "onay";if(o.status==="served")return "teslim";if(o.status==="ready")return "hazir";
  if(o.status==="prep")return it.done?"hazir":"hazirlaniyor";if(o.status==="cancelled")return "iptal";return "bekliyor";
}
const siparisTutar=o=>o.status==="cancelled"?0:(o.items||[]).filter(i=>!i.x).reduce((s,i)=>s+fiyat(i)*(+i.q||0),0);
function odemeDurumu(toplam,odenen){if(toplam<=0)return null;if(odenen<=0.001)return "odenmedi";if(odenen>=toplam-0.001)return "odendi";return "kismen"}
const OD={odenmedi:["Ödenmedi","uyari"],kismen:["Kısmen ödendi","bilgi"],odendi:["Ödendi","ok"]};
const odRozet=d=>d?`<span class="rozet ${OD[d][1]}">${OD[d][0]}</span>`:"";
const sdRozet=s=>{const x=SD[s]||[s||"—",""];return `<span class="rozet ${x[1]}">${x[0]}</span>`};
function cagrilar(){return V.events.filter(e=>e.type==="waiter"&&!e.done&&Date.now()-e.at<3*3600e3).sort((a,b)=>b.at-a.at)}
// Garson onayı bekleyen müşteri siparişleri (Ayarlar > Sipariş onayı açıksa)
const onaylar=()=>V.orders.filter(o=>o.status==="onay"&&!o.closed).sort((a,b)=>a.at-b.at);
function onayModu(){const a=AM.AYAR||{};return a.siparis_onay==="ilk"||a.siparis_onay==="hepsi"?a.siparis_onay:(+a.onay_tutar>0?"tutar":"yok")}
const onaylayabilir=()=>["yonetici","kasa","garson","mutfak"].includes(C.rol)&&yetki("onay");
const RET=["Masada kimse yok","Yanlış masa","Ürün kalmadı","Misafir vazgeçti"];
function masaOzeti(no){
  const tum=V.orders.filter(o=>String(o.table)===String(no)&&!o.closed&&o.status!=="cancelled").sort((a,b)=>a.at-b.at);
  // Onay bekleyen sipariş henüz adisyonda değil
  const os=tum.filter(o=>o.status!=="onay"),onay=tum.filter(o=>o.status==="onay");
  const kalemler=[];
  os.forEach(o=>(o.items||[]).forEach((it,i)=>{if(it.x)return;kalemler.push({o,i,it,durum:kalemDurumu(o,it),tutar:fiyat(it)*(+it.q||0)})}));
  const toplam=kalemler.reduce((s,k)=>s+k.tutar,0),odenen=kalemler.filter(k=>k.it.paid).reduce((s,k)=>s+k.tutar,0);
  const cg=cagrilar().filter(e=>String(e.table)===String(no));
  return {os,onay,kalemler,toplam,odenen,kalan:toplam-odenen,odeme:odemeDurumu(toplam,odenen),cagri:cg,hesap:cg.some(e=>e.bill),ilk:tum.length?tum[0].at:null,kisiler:[...new Set(os.map(o=>o.who).filter(Boolean))]};
}
function siparisOdeme(o){const k=(o.items||[]).filter(i=>!i.x);const t=k.reduce((s,i)=>s+fiyat(i)*i.q,0),p=k.filter(i=>i.paid).reduce((s,i)=>s+fiyat(i)*i.q,0);return odemeDurumu(t,p)}
const ayar=()=>AM.AYAR||{};
const yonetici=()=>C.rol==="yonetici";
// Yetki tablosu (Kullanıcılar ve yetkiler): yönetici her şeyi yapar; diğer roller şubenin tablosuna göre. Sunucu da aynı kuralı uygular.
const yetki=k=>!CANLI||!C.yetki||C.yetki(k);
const slug=()=>(C.isletme||{}).slug||"";
const menuAdres=(on)=>{const u=new URL("musteri-menu.html",location.href);return u.origin+u.pathname+"?isletme="+encodeURIComponent(slug())+(on?"&onizleme=1":"")};

// ---------- bildirim, modal, çekmece ----------
function bildir(metin,hata){
  let k=document.querySelector(".toast-kap");if(!k){k=document.createElement("div");k.className="toast-kap";k.setAttribute("aria-live","polite");document.body.appendChild(k)}
  const t=document.createElement("div");t.className="toast"+(hata?" hata":"");t.textContent=metin;k.appendChild(t);
  setTimeout(()=>t.remove(),hata?6000:3200);
}
const hataGoster=e=>{console.warn(e);bildir((e&&e.message)||String(e)||"İşlem yapılamadı",true)};
let modalKapanis=null;
function modal(html,secenek){
  modalKapat();secenek=secenek||{};
  const p=document.createElement("div");p.className="modal-perde";p.id="modalPerde";
  p.innerHTML=`<div class="modal${secenek.genis?" genis":""}" role="dialog" aria-modal="true">${html}</div>`;
  p.addEventListener("mousedown",e=>{if(e.target===p)modalKapat()});
  document.body.appendChild(p);modalKapanis=secenek.kapaninca||null;
  const ilk=p.querySelector("input:not([type=hidden]):not([disabled]),select,textarea");if(ilk&&!secenek.odaksiz)setTimeout(()=>ilk.focus(),30);
  return p.querySelector(".modal");
}
function modalKapat(){const p=$("modalPerde");if(p){p.remove();const f=modalKapanis;modalKapanis=null;if(f)f()}if(P.bekleyen)cizPlanla(50)}
function onay(baslik,metin,dugme,fn,tehlike){
  const m=modal(`<h3>${esc(baslik)}</h3><p class="alt-yazi">${esc(metin)}</p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ${tehlike===false?"ana":"tehlike"}" id="onayBtn">${esc(dugme)}</button></div>`,{odaksiz:true});
  m.querySelector("#onayBtn").onclick=async e=>{e.target.disabled=true;try{await fn();modalKapat()}catch(er){e.target.disabled=false;hataGoster(er)}};
}
function cekmece(baslik,html){
  cekmeceKapat();
  const p=document.createElement("div");p.className="cekmece-perde";p.id="cekPerde";p.onclick=cekmeceKapat;
  const c=document.createElement("aside");c.className="cekmece";c.id="cekmece";c.setAttribute("role","dialog");c.setAttribute("aria-modal","true");
  c.innerHTML=`<div class="cekmece-bas"><h3>${esc(baslik)}</h3><button class="btn ince ikon" data-e="cekmeceKapat" aria-label="Kapat">${ik("carpi")}</button></div><div class="cekmece-ic" id="cekIc">${html}</div>`;
  document.body.appendChild(p);document.body.appendChild(c);
}
function cekmeceKapat(){["cekPerde","cekmece"].forEach(id=>{const e=$(id);if(e)e.remove()});P.cekmeceYenile=null;if(P.bekleyen)cizPlanla(50)}
// Butonu kilitleyip sunucu işlemi yap, sonucu bildir
async function islem(btn,fn,basari){
  if(btn)btn.disabled=true;
  try{const r=await fn();if(basari)bildir(typeof basari==="function"?basari(r):basari);return r}
  catch(e){hataGoster(e);throw e}
  finally{if(btn&&document.body.contains(btn))btn.disabled=false}
}
async function sorgu(q){const r=await q;if(r.error)throw new Error(C.hataMesaji?C.hataMesaji(r.error):r.error.message);return r.data}
const rpc=(ad,arg)=>C.rpc(ad,arg);
function indir(ad,icerik,tur){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([icerik],{type:tur||"text/plain"}));a.download=ad;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function csv(ad,satirlar){const h=v=>{let x=v==null?"":String(v);if(typeof v==="string"&&/^[=+\-@\t\r]/.test(x))x="'"+x;return `"${x.replace(/"/g,'""')}"`};indir(ad,"\ufeff"+satirlar.map(r=>r.map(h).join(";")).join("\r\n"),"text/csv;charset=utf-8")}
function bosDurum(ikon,baslik,metin,eylem){return `<div class="bos">${ik(ikon)}<b>${esc(baslik)}</b>${metin?`<div>${metin}</div>`:""}${eylem?`<div style="margin-top:12px">${eylem}</div>`:""}</div>`}
const yukleniyor=(m)=>`<div class="bos"><div class="cark" style="margin:0 auto 10px"></div>${esc(m||"Yükleniyor…")}</div>`;

// ---------- grafikler (SVG; tek eksen, ince çubuk, gri ızgara) ----------
const RAMPA=["#cce3fd","#b6d5f8","#9dc8f7","#84b9f3","#6aabf1","#519ced","#338ced","#257de0","#2370cd","#1b64be","#1757ac","#0f4a96","#0e3d7e"];
const GRAFIK={};let grafikNo=0;
function guzelAdim(x){if(!(x>0))return 1;const e=Math.pow(10,Math.floor(Math.log10(x))),f=x/e;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e}
function grafik(spec){
  const id="g"+(++grafikNo);GRAFIK[id]=spec;
  const lejant=spec.seriler&&spec.seriler.length>1?`<div class="seri-lejant">${spec.seriler.map(s=>`<span><i style="background:${s.renk}"></i>${esc(s.ad)}</span>`).join("")}</div>`:"";
  const tablo=spec.tablo?`<details class="tablo-dugme"><summary class="not" style="cursor:pointer">Tablo görünümü</summary><div class="tablo-kap"><table class="tablo"><thead><tr>${spec.tablo.basliklar.map((b,i)=>`<th${i?' class="s"':""}>${esc(b)}</th>`).join("")}</tr></thead><tbody>${spec.tablo.satirlar.map(r=>`<tr>${r.map((v,i)=>`<td${i?' class="s"':""}>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`:"";
  return `${lejant}<div class="grafik" data-grafik="${id}" style="min-height:${spec.yukseklik||220}px" role="img" aria-label="${esc(spec.aciklama||"Grafik")}"></div>${tablo}`;
}
function grafikleriCiz(){
  document.querySelectorAll("[data-grafik]").forEach(el=>{
    const s=GRAFIK[el.dataset.grafik];if(!s)return;const w=Math.max(260,Math.floor(el.clientWidth||600));
    el.innerHTML=s.tur==="isi"?isiSvg(s,w):cubukSvg(s,w);
  });
}
function cubukYol(x,y,w,h,y0){const r=Math.min(4,w/2,h);if(h<=0)return "";return `M${x},${y0}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y0}Z`}
function cubukSvg(s,W){
  const H=s.yukseklik||220,sol=s.sol||60,ust=12,alt=26,sag=8,pw=W-sol-sag,ph=H-ust-alt,y0=ust+ph;
  const seriler=s.seriler||[{ad:s.seriAd||"Değer",renk:"var(--s1)"}],n=s.veri.length;
  const max=Math.max(0,...s.veri.map(d=>Math.max(...seriler.map((_,k)=>+(d.d[k])||0))));
  const adim=guzelAdim(max/4||1),tepe=adim*Math.max(1,Math.ceil(max/adim)),bicim=s.bicim||say,eksen=s.eksenBicim||bicim;
  let h=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  for(let v=0;v<=tepe+1e-9;v+=adim){const y=y0-v/tepe*ph;h+=`<line x1="${sol}" x2="${W-sag}" y1="${y}" y2="${y}" stroke="${v===0?"#c2c2c2":"#e7e7e7"}" stroke-width="1"/><text x="${sol-8}" y="${y+4}" text-anchor="end">${esc(eksen(v))}</text>`}
  const bant=pw/Math.max(1,n),gr=seriler.length,bw=Math.max(2,Math.min(24,(bant*0.72-(gr-1)*2)/gr)),grupW=bw*gr+(gr-1)*2;
  const her=Math.max(1,Math.ceil(n/Math.max(1,Math.floor(pw/(s.etiketGenislik||46)))));
  s.veri.forEach((d,i)=>{
    const bx=sol+i*bant,gx=bx+(bant-grupW)/2;
    const ip=s.ipucu?s.ipucu(d):seriler.map((sr,k)=>sr.ad+": "+bicim(d.d[k])).join("\n");
    h+=`<g class="cubuk" data-ipucu-b="${esc(d.baslik||d.etiket)}" data-ipucu="${esc(ip)}" data-renk="${esc(seriler.map(x=>x.renk).join("|"))}"><rect x="${bx}" y="${ust}" width="${bant}" height="${ph}" fill="transparent"/>`;
    seriler.forEach((sr,k)=>{const v=+(d.d[k])||0,bh=v/tepe*ph;h+=`<path d="${cubukYol(gx+k*(bw+2),y0-bh,bw,bh,y0)}" fill="${sr.renk}"/>`});
    h+=`</g>`;
    if(i%her===0)h+=`<text x="${bx+bant/2}" y="${H-8}" text-anchor="middle">${esc(d.etiket)}</text>`;
  });
  return h+`</svg>`;
}
function isiRenk(v,max){if(!(v>0)||!(max>0))return "#f1ede8";return RAMPA[Math.min(RAMPA.length-1,Math.max(0,Math.ceil(v/max*RAMPA.length)-1))]}
function isiSvg(s,W){
  const sol=86,ust=4,alt=24,rows=s.satirlar.length,cols=s.sutunlar.length,ch=28,cw=Math.max(10,(W-sol-4)/cols),H=ust+rows*ch+alt;
  let max=0;s.deger.forEach(r=>r.forEach(v=>{if(v>max)max=v}));
  let h=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  s.satirlar.forEach((r,ri)=>{
    h+=`<text x="${sol-10}" y="${ust+ri*ch+ch/2+4}" text-anchor="end">${esc(r)}</text>`;
    s.sutunlar.forEach((c,ci)=>{const v=s.deger[ri][ci];h+=`<rect class="hucre" x="${sol+ci*cw}" y="${ust+ri*ch}" width="${cw}" height="${ch}" rx="3" fill="${isiRenk(v,max)}" data-ipucu-b="${esc(s.satirlar[ri]+" · "+c+":00–"+pad((+c+1)%24)+":00")}" data-ipucu="${esc(s.ipucu?s.ipucu(ri,ci):String(v))}"/>`});
  });
  const her=Math.max(1,Math.ceil(cols/Math.floor((W-sol)/34)));
  s.sutunlar.forEach((c,ci)=>{if(ci%her===0)h+=`<text x="${sol+ci*cw+cw/2}" y="${H-7}" text-anchor="middle">${pad(c)}</text>`});
  return h+`</svg>`;
}
const isiLejant=(azYazi,cokYazi)=>`<div class="isi-lejant"><span>${esc(azYazi)}</span><span class="rampa"><i style="background:#f1ede8"></i>${RAMPA.filter((_,i)=>i%2===0).map(r=>`<i style="background:${r}"></i>`).join("")}</span><span>${esc(cokYazi)}</span></div>`;
function yatayCubuk(satirlar,bicim,renk){
  const max=Math.max(0,...satirlar.map(s=>s.deger));bicim=bicim||say;
  if(!satirlar.length)return "";
  return `<div class="yatay-cubuk">${satirlar.map(s=>`<div class="sat" data-ipucu-b="${esc(s.ad)}" data-ipucu="${esc(s.ipucu||bicim(s.deger))}"><span title="${esc(s.ad)}">${esc(s.ad)}</span><span class="iz"><i style="width:${max?Math.max(.5,s.deger/max*100):0}%;background:${renk||"var(--s1)"}"></i></span><b>${esc(s.etiket||bicim(s.deger))}</b></div>`).join("")}</div>`;
}
// İpucu kutusu (fare ve dokunma)
let ipucuEl=null;
document.addEventListener("mouseover",e=>{
  const t=e.target.closest&&e.target.closest("[data-ipucu]");
  if(!t){if(ipucuEl)ipucuEl.hidden=true;return}
  if(!ipucuEl){ipucuEl=document.createElement("div");ipucuEl.className="ipucu-kutu";document.body.appendChild(ipucuEl)}
  const renk=(t.dataset.renk||"").split("|");
  ipucuEl.innerHTML=`<b>${esc(t.dataset.ipucuB||"")}</b>`+String(t.dataset.ipucu||"").split("\n").map((l,i)=>`<div class="satir"><span>${renk[i]&&renk.length>1?`<i style="background:${renk[i]}"></i>`:""}${esc(l)}</span></div>`).join("");
  ipucuEl.hidden=false;
});
document.addEventListener("mousemove",e=>{if(ipucuEl&&!ipucuEl.hidden){const x=Math.min(innerWidth-ipucuEl.offsetWidth-8,e.clientX+14),y=e.clientY+16+ipucuEl.offsetHeight>innerHeight?e.clientY-ipucuEl.offsetHeight-10:e.clientY+16;ipucuEl.style.left=x+"px";ipucuEl.style.top=y+"px"}});
document.addEventListener("scroll",()=>{if(ipucuEl)ipucuEl.hidden=true},true);
let boyutZ=0;addEventListener("resize",()=>{clearTimeout(boyutZ);boyutZ=setTimeout(grafikleriCiz,150)});

// =====================================================================
// GİRİŞ / KAYIT / ŞİFRE
// =====================================================================
function solPano(){
  return `<aside class="giris-sol"><div><a class="marka" href="index.html"><span class="nok"></span>PaceQR</a></div>
  <div><h1>İşletmenizi tek panelden yönetin.</h1>
  <ul><li>${ik("tik")}<span>Masalar, siparişler, mutfak ve kasa aynı anda, canlı.</span></li>
  <li>${ik("tik")}<span>Menü, stok, gelir-gider, personel ve maaşlar tek yerde.</span></li>
  <li>${ik("tik")}<span>Doluluk ve satış raporlarıyla yoğun saatlerinizi görün.</span></li>
  <li>${ik("tik")}<span>PaceQR para tutmaz; ödeme kendi kasanızda, POS'unuzda alınır.</span></li></ul></div>
  <small>© ${new Date().getFullYear()} PaceQR · <a href="gizlilik.html">Gizlilik ve KVKK</a> · <a href="index.html">Tanıtım sitesi</a></small></aside>`;
}
window.PaceQRGiris=function(sb,mesaj){
  P.girisAcildi=true;
  return new Promise(bitti=>{
    let mod=new URLSearchParams(location.search).get("kayit")==="1"?"kayit":"giris",eposta="";
    const kart=()=>{
      if(mod==="onay")return `<h2>E-postanızı onaylayın</h2><p class="alt"><b>${esc(eposta)}</b> adresine bir onay bağlantısı gönderdik. Bağlantıya tıkladıktan sonra bu sayfaya dönüp giriş yapın.</p>
       <div class="bilgi-kutu" style="margin-bottom:18px">E-posta gelmediyse istenmeyen (spam) klasörüne bakın. Birkaç dakika içinde gelmezse aşağıdan tekrar gönderebilirsiniz.</div>
       <div class="btn-grup"><button class="btn ana" data-g="giris" style="flex:1">Giriş ekranına dön</button><button class="btn" id="tekrarGonder">Tekrar gönder</button></div><p class="hata-yazi" id="gHata"></p>`;
      if(mod==="gonderildi")return `<h2>Bağlantı gönderildi</h2><p class="alt"><b>${esc(eposta)}</b> adresi kayıtlıysa şifre sıfırlama bağlantısı birkaç dakika içinde gelir. Bağlantı sizi bu sayfaya getirip yeni şifre belirlemenizi ister.</p><button class="btn ana" data-g="giris">Giriş ekranına dön</button>`;
      if(mod==="unuttum")return `<h2>Şifrenizi mi unuttunuz?</h2><p class="alt">E-posta adresinizi yazın, size şifre sıfırlama bağlantısı gönderelim.</p>
       <form id="gForm" novalidate><div class="alan"><label class="et" for="gE">E-posta</label><input id="gE" type="email" autocomplete="username" required value="${esc(eposta)}"></div>
       <button class="btn ana">Sıfırlama bağlantısı gönder</button><p class="hata-yazi" id="gHata"></p></form><p style="text-align:center;margin-top:8px"><a href="#" data-g="giris">Giriş ekranına dön</a></p>`;
      const k=mod==="kayit";
      return `<h2>${k?"İşletmeniz için hesap oluşturun":"Tekrar hoş geldiniz"}</h2><p class="alt">${k?"Hesabınızı açın, ardından işletmenizi birkaç adımda kurun. Personeliniz de davetinizle buradan kaydolur.":"İşletme panelinize giriş yapın."}</p>
       ${mesaj?`<div class="uyari-serit" role="alert">${ik("uyari")}<span>${esc(mesaj)}</span></div>`:""}
       <div class="giris-sekme" role="tablist"><button type="button" role="tab" class="${k?"":"on"}" aria-selected="${!k}" data-g="giris">Giriş yap</button><button type="button" role="tab" class="${k?"on":""}" aria-selected="${k}" data-g="kayit">Hesap oluştur</button></div>
       <form id="gForm" novalidate>
       <div class="alan"><label class="et" for="gE">E-posta</label><input id="gE" type="email" autocomplete="username" required value="${esc(eposta)}" placeholder="ornek@isletme.com"></div>
       <div class="alan"><label class="et" for="gS">Şifre</label><div class="sifre-kutu"><input id="gS" type="password" autocomplete="${k?"new-password":"current-password"}" required minlength="${k?8:1}" placeholder="${k?"En az 8 karakter":""}"><button type="button" data-g="goster">Göster</button></div></div>
       ${k?`<div class="alan"><label class="et" for="gS2">Şifre (tekrar)</label><input id="gS2" type="password" autocomplete="new-password" required></div>
       <label class="secim" style="margin:-2px 0 16px"><input type="checkbox" id="gK"> <span><a href="gizlilik.html" target="_blank" rel="noopener">Gizlilik ve KVKK metnini</a> okudum.</span></label>`
       :`<div class="giris-alt"><span></span><a href="#" data-g="unuttum">Şifremi unuttum</a></div>`}
       <button class="btn ana" id="gBtn">${k?"Hesap oluştur":"Giriş yap"}</button><p class="hata-yazi" id="gHata" role="alert"></p></form>
       <p class="not" style="text-align:center;margin-top:14px">${k?"Personel misiniz? Yöneticinizin davet ettiği e-postayla kaydolun; onaydan sonra işletmeye otomatik bağlanırsınız.":"Hesabınız yok mu? <a href=\"#\" data-g=\"kayit\">İşletmenizi ücretsiz kaydedin</a>"}</p>`;
    };
    const ciz=()=>{
      $("kok").innerHTML=`<div class="giris">${solPano()}<main class="giris-sag"><div class="giris-kart">${kart()}</div></main></div>`;
      document.title=(mod==="kayit"?"Hesap oluştur":"Giriş")+" · PaceQR";
      const f=$("gForm"),yaz=t=>{const h=$("gHata");if(h)h.textContent=t||""};
      $("kok").querySelectorAll("[data-g]").forEach(b=>b.onclick=e=>{e.preventDefault();const g=b.dataset.g;
        if(g==="goster"){const i=$("gS");i.type=i.type==="password"?"text":"password";b.textContent=i.type==="password"?"Göster":"Gizle";return}
        if($("gE"))eposta=$("gE").value.trim();mod=g;ciz()});
      const tg=$("tekrarGonder");if(tg)tg.onclick=async()=>{tg.disabled=true;const r=await sb.auth.resend({type:"signup",email:eposta,options:{emailRedirectTo:PANEL_URL}});yaz(r.error?C.hataMesaji(r.error):"Onay bağlantısı tekrar gönderildi.");setTimeout(()=>tg.disabled=false,30000)};
      if(!f)return;
      if(!$("gE").value)$("gE").focus();else if($("gS"))$("gS").focus();
      f.onsubmit=async e=>{
        e.preventDefault();yaz("");eposta=$("gE").value.trim();
        if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(eposta)){yaz("Geçerli bir e-posta adresi yazın.");return}
        const btn=f.querySelector("button.ana");btn.disabled=true;
        try{
          if(mod==="unuttum"){const r=await sb.auth.resetPasswordForEmail(eposta,{redirectTo:PANEL_URL});if(r.error)throw r.error;mod="gonderildi";ciz();return}
          const s=$("gS").value;
          if(mod==="kayit"){
            if(s.length<8){yaz("Şifre en az 8 karakter olmalı.");return}
            if(s!==$("gS2").value){yaz("Şifreler aynı değil.");return}
            if(!$("gK").checked){yaz("Devam etmek için gizlilik metnini onaylayın.");return}
            const r=await sb.auth.signUp({email:eposta,password:s,options:{emailRedirectTo:PANEL_URL}});
            if(r.error)throw r.error;
            if(r.data&&r.data.session){yuklemeEkrani("Hesabınız hazırlanıyor…");bitti();return}
            mod="onay";ciz();return;
          }
          if(!s){yaz("Şifrenizi yazın.");return}
          const r=await sb.auth.signInWithPassword({email:eposta,password:s});
          if(r.error)throw r.error;
          yuklemeEkrani("Paneliniz hazırlanıyor…");bitti();
        }catch(er){yaz(C.hataMesaji?C.hataMesaji(er):String(er.message||er))}
        finally{if(document.body.contains(btn))btn.disabled=false}
      };
    };
    ciz();
  });
};

// Yeni işletme kurulumu (hesap var, işletmesi ve daveti yok)
const slugYap=s=>String(s||"").toLocaleLowerCase("tr").replace(/ç/g,"c").replace(/ğ/g,"g").replace(/ı/g,"i").replace(/ö/g,"o").replace(/ş/g,"s").replace(/ü/g,"u").replace(/â/g,"a").replace(/î/g,"i").replace(/û/g,"u").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"");
window.PaceQRIsletmeYok=function(sb){
  P.girisAcildi=true;
  return new Promise(bitti=>{
    sb.auth.getUser().then(u=>{
      const email=(u.data&&u.data.user&&u.data.user.email)||"";let elle=false;
      $("kok").innerHTML=`<div class="giris">${solPano()}<main class="giris-sag"><div class="giris-kart">
       <h2>İşletmenizi oluşturun</h2><p class="alt">Birkaç bilgiyle başlayın; menüyü, masaları ve personeli sonra panelden düzenlersiniz. İlk 30 gün tüm özellikler açık.</p>
       <form id="kForm" novalidate>
        <div class="alan"><label class="et" for="kAd">İşletme adı</label><input id="kAd" type="text" maxlength="80" required placeholder="Örn. Çınaraltı Kafe"></div>
        <div class="alan"><label class="et" for="kSlug">Menü bağlantı adı</label><input id="kSlug" type="text" maxlength="40" required placeholder="cinaralti-kafe" autocapitalize="off" spellcheck="false"><p class="ipucu" id="kOrnek">Müşteri menüsünün adresinde görünür. Küçük harf, rakam ve tire.</p></div>
        <div class="alan"><label class="et" for="kMasa">Masa sayısı</label><input id="kMasa" type="number" min="1" max="300" value="10" required><p class="ipucu">Her masa için ayrı QR kod oluşturulur; sonra ekleyip çıkarabilirsiniz.</p></div>
        <button class="btn ana">İşletmeyi oluştur</button><p class="hata-yazi" id="kHata" role="alert"></p>
       </form>
       <hr class="ayrac">
       <div class="bilgi-kutu"><b>Bir işletmede personel misiniz?</b><br>Yöneticinizden panelin "Kullanıcılar ve yetkiler" bölümünden <b>${esc(email)}</b> adresini davet etmesini isteyin, sonra aşağıdan tekrar deneyin.<div class="btn-grup" style="margin-top:10px"><button class="btn kucuk" id="kDavet">Davetimi kontrol et</button><button class="btn kucuk ince" id="kCikis">Çıkış yap</button></div></div>
      </div></main></div>`;
      document.title="İşletmenizi oluşturun · PaceQR";
      const ad=$("kAd"),sl=$("kSlug"),yaz=t=>$("kHata").textContent=t||"";
      const ornek=()=>{$("kOrnek").innerHTML=sl.value?`Menü adresi: <b>…/musteri-menu.html?isletme=${esc(sl.value)}</b>`:"Müşteri menüsünün adresinde görünür. Küçük harf, rakam ve tire."};
      ad.oninput=()=>{if(!elle){sl.value=slugYap(ad.value);ornek()}};
      sl.oninput=()=>{elle=true;const v=slugYap(sl.value);if(v!==sl.value)sl.value=v;ornek()};
      ad.focus();
      $("kCikis").onclick=()=>sb.auth.signOut().then(()=>location.replace(PANEL_URL));
      $("kDavet").onclick=async e=>{e.target.disabled=true;const r=await sb.rpc("davet_kabul");e.target.disabled=false;if(r.data){yuklemeEkrani("İşletmenize bağlanıyorsunuz…");bitti()}else yaz("Bu e-posta için bekleyen davet bulunamadı.")};
      $("kForm").onsubmit=async e=>{
        e.preventDefault();yaz("");
        const p={p_ad:ad.value.trim(),p_slug:sl.value.trim(),p_masa_sayisi:Math.round(+$("kMasa").value||0)};
        if(!p.p_ad){yaz("İşletme adını yazın.");return}
        if(!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(p.p_slug)){yaz("Bağlantı adı 3-40 karakter olmalı; küçük harf, rakam ve tire kullanın.");return}
        if(!(p.p_masa_sayisi>=1&&p.p_masa_sayisi<=300)){yaz("Masa sayısı 1 ile 300 arasında olmalı.");return}
        const b=e.target.querySelector("button.ana");b.disabled=true;
        const r=await sb.rpc("isletme_olustur",p);b.disabled=false;
        if(r.error){yaz(C.hataMesaji(r.error));return}
        sessionStorage.setItem("paceqr.yeniIsletme","1");yuklemeEkrani("İşletmeniz kuruluyor…");bitti();
      };
    });
  });
};
function yuklemeEkrani(m){$("kok").innerHTML=`<div class="tam-ekran"><div class="yukleniyor"><a class="marka" href="index.html" style="color:var(--ink)"><span class="nok"></span>PaceQR</a><div class="cark"></div><span>${esc(m||"Yükleniyor…")}</span></div></div>`}

// Şifre sıfırlama bağlantısından gelindiyse yeni şifre iste
function yeniSifreModal(zorunlu){
  const m=modal(`<h3>${zorunlu?"Yeni şifrenizi belirleyin":"Şifreyi değiştir"}</h3><p class="alt-yazi">${zorunlu?"Sıfırlama bağlantısıyla giriş yaptınız. Devam etmek için yeni bir şifre belirleyin.":"Yeni şifreniz en az 8 karakter olmalı."}</p>
   <div class="alan"><label class="et" for="ys1">Yeni şifre</label><input id="ys1" type="password" autocomplete="new-password" minlength="8"></div>
   <div class="alan"><label class="et" for="ys2">Yeni şifre (tekrar)</label><input id="ys2" type="password" autocomplete="new-password"></div>
   <p class="hata-yazi" id="ysH"></p><div class="modal-alt">${zorunlu?"":`<button class="btn" data-e="kapat">Vazgeç</button>`}<button class="btn ana" id="ysB">Şifreyi kaydet</button></div>`);
  m.querySelector("#ysB").onclick=async e=>{
    const a=$("ys1").value,b=$("ys2").value,h=$("ysH");
    if(a.length<8){h.textContent="Şifre en az 8 karakter olmalı.";return}if(a!==b){h.textContent="Şifreler aynı değil.";return}
    e.target.disabled=true;const r=await C.sb.auth.updateUser({password:a});e.target.disabled=false;
    if(r.error){h.textContent=C.hataMesaji(r.error);return}
    modalKapat();bildir("Şifreniz güncellendi.");
  };
}

// =====================================================================
// SAYFA KAYDI, MENÜ, YÖNLENDİRME
// =====================================================================
function sayfa(ad,tanim){P.sayfalar[ad]=Object.assign({ad},tanim)}
const NAV=[
 {grup:null,s:["ana"]},
 {grup:"Canlı işletme",s:["salon","siparisler","odemeler"]},
 {grup:"Menü ve stok",s:["menu","stok"]},
 {grup:"Finans ve analiz",s:["finans","raporlar","doluluk","hizmet"]},
 {grup:"Ekip",s:["calisanlar","kullanicilar"]},
 {grup:"İşletme",s:["subeler","masalar","ayarlar","denetim"]},
 {grup:"Hesap",s:["hesap"]}
];
function izinli(ad){const s=P.sayfalar[ad];if(!s)return false;return !s.roller||s.roller.includes(C.rol)||(!!s.yetki&&yetki(s.yetki))}
function hashSayfa(){const h=(location.hash||"").slice(1).split("?")[0];return P.sayfalar[h]?h:"ana"}
function navCiz(){
  const n=$("nav");if(!n)return;
  const cg=cagrilar().length,on=onaylar().length,yeni=V.orders.filter(o=>o.status==="new").length,hazirS=V.orders.filter(o=>o.status==="ready").length;
  const rozet={salon:cg+on,siparisler:yeni+hazirS+on};
  n.innerHTML=NAV.map(g=>{const s=g.s.filter(izinli);if(!s.length)return "";
    return (g.grup?`<h6>${esc(g.grup)}</h6>`:"")+s.map(a=>{const x=P.sayfalar[a];return `<a href="#${a}" class="${P.aktif===a?"on":""}" ${P.aktif===a?'aria-current="page"':""}>${ik(x.ikon)}<span>${esc(x.baslik)}</span>${rozet[a]?`<span class="say">${rozet[a]}</span>`:""}</a>`}).join("")}).join("")+
   `<h6>Ekranlar</h6>${P.platform?`<a href="platform.html" target="_blank" rel="noopener">${ik("platform")}<span>PaceQR yönetimi</span>${ik("dis","dis")}</a>`:""}<a href="mutfak.html" target="_blank" rel="noopener">${ik("mutfak")}<span>Mutfak ekranı</span>${ik("dis","dis")}</a><a href="garson.html" target="_blank" rel="noopener">${ik("garson")}<span>Garson ve kasa</span>${ik("dis","dis")}</a><a href="${esc(menuAdres(true))}" target="_blank" rel="noopener">${ik("telefon")}<span>Müşteri menüsü</span>${ik("dis","dis")}</a><a href="index.html" target="_blank" rel="noopener">${ik("site")}<span>Tanıtım sitesi</span>${ik("dis","dis")}</a>`;
  const ib=$("isletmeKutu");if(ib){const a=ayar(),ad=AM.VENUE||"İşletme",d=subeDegisir(),n=P.subeler.length;
    const h=`<span class="logo" style="${a.renk?`background:${esc(a.renk)}`:""}">${a.logo?`<img src="${esc(a.logo)}" alt="">`:esc(ad.trim().charAt(0).toLocaleUpperCase("tr"))}</span><span style="min-width:0;flex:1"><b>${esc(ad)}</b><small>${esc(ROLLER[C.rol]||C.rol||"")}${n>1?` · ${n} şube`:P.abonelik?" · "+esc(planAd(P.abonelik.plan)):""}</small></span>${d?ik("degis","degis"):""}`;
    if(ib.dataset.h!==h+d){ib.dataset.h=h+d;ib.innerHTML=h;ib.disabled=!d;ib.title=d?(n>1?"Şube değiştir":"Şubeler"):"";ib.setAttribute("aria-label",d?`${ad}, şube değiştir`:ad)}}
  const t=cg+on?`(${cg+on}) `:"";document.title=t+(P.sayfalar[P.aktif]||{}).baslik+" · "+(AM.VENUE||"PaceQR")+" · PaceQR";
}
function canliRozet(){
  const r=$("canliRozet");if(!r)return;const d=C.durum;
  r.className="canli-rozet "+(d==="canli"?"canli":d==="hata"?"hata":"");
  r.querySelector("span").textContent=d==="canli"?"Canlı":d==="hata"?"Bağlantı koptu":"Bağlanıyor";
  r.title=d==="canli"?"Değişiklikler tüm ekranlara anında yansıyor":"";
  const s=$("ustSaat");if(s){const n=new Date();s.textContent=GUNLER[n.getDay()]+" "+n.getDate()+" "+AYLAR[n.getMonth()]+" · "+hm(n)}
}
function iskelet(){
  $("kok").innerHTML=`<div class="uyg"><aside class="yan" id="yan" aria-label="Ana menü"><a class="marka" href="#ana"><span class="nok"></span>PaceQR</a>
   <button type="button" class="isletme-kutu" id="isletmeKutu" data-e="subeSec"></button><nav class="nav" id="nav"></nav>
   <div class="yan-alt"><a class="kullanici" href="#hesap"><span class="avatar" id="avatar">?</span><span style="min-width:0"><b id="kAdi">Hesabım</b><small id="kRol"></small></span></a>
   <a class="kullanici" href="#" data-e="cikis">${ik("cikis")}<span>Çıkış yap</span></a></div></aside>
   <div class="perde" id="perde" hidden data-e="menuKapat"></div>
   <div class="ana-alan"><header class="ust"><button class="btn ince ikon menu-btn" data-e="menuAc" aria-label="Menüyü aç">${ik("menuac")}</button><h1 id="sayfaBaslik"></h1><span class="ara"></span><span class="not" id="ustSaat"></span><span id="canliRozet" class="canli-rozet"><i></i><span>Bağlanıyor</span></span></header>
   <main class="icerik" id="icerik" tabindex="-1"></main></div></div>`;
  const e=(P.kullanici&&P.kullanici.email)||"";
  $("avatar").textContent=(e.charAt(0)||"?").toLocaleUpperCase("tr");$("kAdi").textContent=e||"Hesabım";$("kRol").textContent=ROLLER[C.rol]||"";
}
function git(ad,kaydir){
  if(!izinli(ad))ad="ana";
  const s0=P.sayfalar[P.aktif];
  if(P.hazir&&ad!==P.aktif&&s0&&s0.korunsun&&s0.korunsun()){
    history.replaceState(null,"","#"+P.aktif);
    onay("Kaydedilmemiş değişiklikler var","Bu sayfadan çıkarsanız yaptığınız değişiklikler kaybolur.","Kaydetmeden çık",()=>{if(s0.vazgec)s0.vazgec();setTimeout(()=>git(ad),0)});
    return;
  }
  const degisti=P.aktif!==ad;P.aktif=ad;
  if(degisti){cekmeceKapat();if($("modalPerde"))modalKapat()}
  if(!TOKEN_HASH||P.hazir)history.replaceState(null,"","#"+ad);
  $("yan")&&$("yan").classList.remove("acik");$("perde")&&($("perde").hidden=true);
  ciz(true);if(degisti&&kaydir!==false)scrollTo(0,0);
  const s=P.sayfalar[ad];
  if(s.yukle){Promise.resolve().then(()=>s.yukle()).then(()=>{if(P.aktif===ad)ciz(true)}).catch(e=>{hataGoster(e);if(P.aktif===ad)ciz(true)})}
}
// Kullanıcı yazarken ya da pencere açıkken ekran yeniden çizilmez; bitince çizilir
function mesgul(){
  if($("modalPerde")||$("cekmece"))return true;
  const a=document.activeElement;return !!(a&&$("icerik")&&$("icerik").contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=="checkbox"&&a.type!=="radio");
}
function ciz(zorla){
  if(!P.hazir)return;
  const s=P.sayfalar[P.aktif];
  // Kaydedilmemiş form varken sayfa yeniden çizilmez (yalnızca menü ve rozetler güncellenir)
  if(!zorla&&s.korunsun&&s.korunsun()){navCiz();canliRozet();return}
  // Sayfa kendi parçalarını yerinde güncelleyebiliyorsa (örn. menü önizlemesi yeniden yüklenmesin)
  if(!zorla&&s.yerinde&&P.cizilen===P.aktif&&$("icerik").firstElementChild){
    if(mesgul()&&!s.yazarkenDe){P.bekleyen=true;return}
    P.bekleyen=false;try{s.yerinde()}catch(e){console.error(e)}grafikleriCiz();navCiz();canliRozet();
    if(P.cekmeceYenile&&$("cekmece"))P.cekmeceYenile();return;
  }
  if(!zorla&&mesgul()){P.bekleyen=true;if(P.cekmeceYenile&&$("cekmece"))P.cekmeceYenile();return}
  P.bekleyen=false;P.cizilen=P.aktif;
  for(const k in GRAFIK)delete GRAFIK[k];grafikNo=0;
  $("sayfaBaslik").textContent=s.baslik;
  try{$("icerik").innerHTML=s.ciz()}catch(e){console.error(e);$("icerik").innerHTML=bosDurum("uyari","Bu sayfa gösterilemedi",esc(e.message))}
  if(s.sonra)try{s.sonra()}catch(e){console.error(e)}
  grafikleriCiz();navCiz();canliRozet();
  if(P.cekmeceYenile&&$("cekmece"))P.cekmeceYenile();
}
let cizZ=0;function cizPlanla(ms){clearTimeout(cizZ);cizZ=setTimeout(()=>ciz(false),ms==null?250:ms)}
document.addEventListener("focusout",()=>{if(P.bekleyen)setTimeout(()=>{if(!mesgul())ciz(false)},120)});
addEventListener("hashchange",()=>{if(!P.hazir||/access_token=/.test(location.hash))return;const h=hashSayfa();if(h!==P.aktif)git(h)});
addEventListener("beforeunload",e=>{const s=P.sayfalar[P.aktif];if(P.hazir&&s&&s.korunsun&&s.korunsun()){e.preventDefault();e.returnValue=""}});

// Olay yönetimi: data-e (tıklama), data-d (değişiklik), data-i (yazma)
const EYLEM={
 kapat:()=>modalKapat(),cekmeceKapat:()=>cekmeceKapat(),
 menuAc:()=>{$("yan").classList.add("acik");$("perde").hidden=false},menuKapat:()=>{$("yan").classList.remove("acik");$("perde").hidden=true},
 cikis:()=>onay("Çıkış yapılsın mı?","Bu cihazda panelden çıkış yapılır.","Çıkış yap",async()=>{await C.sb.auth.signOut();location.replace(PANEL_URL)},false),
 git:el=>git(el.dataset.s),
 duyuruGizle:el=>{const g=gizliDuyurular().concat(el.dataset.id).slice(-50);try{localStorage.setItem(DUYURU_GIZLI,JSON.stringify(g))}catch(e){}const s=el.closest(".uyari-serit");if(s)s.remove()}
};
const DEGIS={},YAZ={},DINLE=[];
document.addEventListener("click",e=>{const el=e.target.closest("[data-e]");if(!el)return;const f=EYLEM[el.dataset.e];if(f){e.preventDefault();try{f(el,e)}catch(er){hataGoster(er)}}});
document.addEventListener("change",e=>{const el=e.target.closest("[data-d]");if(!el)return;const f=DEGIS[el.dataset.d];if(f)try{f(el,e)}catch(er){hataGoster(er)}});
document.addEventListener("input",e=>{const el=e.target.closest("[data-i]");if(!el)return;const f=YAZ[el.dataset.i];if(f)f(el,e)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if($("modalPerde")&&!$("ysB"))modalKapat();else if($("cekmece"))cekmeceKapat()}});

// Ortak sunucu verileri
async function masaListesiYukle(zorla){
  if(!zorla&&D.masaListesi&&Date.now()-D.masaZaman<8000)return D.masaListesi;
  D.masaZaman=Date.now();
  try{D.masaListesi=(await rpc("masa_listesi"))||[]}catch(e){console.warn(e);D.masaListesi=D.masaListesi||[]}
  return D.masaListesi;
}
async function bugunRaporYukle(zorla){
  if(!yetki("rapor"))return null;
  if(!zorla&&D.bugunRapor&&Date.now()-D.bugunRaporZaman<15000)return D.bugunRapor;
  D.bugunRaporZaman=Date.now();
  try{D.bugunRapor=await rpc("rapor_gunluk",{p_bas:ymd(gunEkle(new Date(),-1)),p_son:ymd(new Date())})}catch(e){console.warn(e)}
  return D.bugunRapor;
}
const planAd=k=>((P.planlar||[]).find(p=>p.kod===k)||{}).ad||({pilot:"Pilot",baslangic:"Başlangıç",profesyonel:"Profesyonel",kurumsal:"Çok şubeli"}[k]||k||"");
// Şubeler: kişinin çalıştığı tüm işletmeler (birden çok şube). Bekleyen davetler girişte kabul edilir.
const subeDegisir=()=>P.subeler.length>1||yonetici();
async function subelerYukle(){
  const onceki=new Set((C.subeler||[]).map(s=>s.id));
  try{await rpc("davet_kabul")}catch(e){}
  try{P.subeler=(await rpc("isletmelerim"))||[]}
  catch(e){P.subeler=(C.subeler||[]).map(s=>Object.assign({aktif:s.id===C.isletmeId},s))}
  if(onceki.size)P.yeniSube=P.subeler.filter(s=>!onceki.has(s.id)).map(s=>s.ad);
  return P.subeler;
}
const subeHarf=ad=>esc(String(ad||"?").trim().charAt(0).toLocaleUpperCase("tr"));
async function abonelikYukle(){
  if(!yonetici())return;
  try{
    const [a,p]=await Promise.all([sorgu(C.sb.from("abonelikler").select("*").eq("isletme_id",C.isletmeId).maybeSingle()),sorgu(C.sb.from("planlar").select("*").order("sira"))]);
    P.abonelik=a;P.planlar=p||[];
  }catch(e){console.warn(e)}
}

// =====================================================================
// ANA SAYFA
// =====================================================================
function selam(){const s=new Date().getHours();return s<5?"İyi geceler":s<12?"Günaydın":s<18?"İyi günler":"İyi akşamlar"}
function bugunOzet(){
  const bas=bugunBas(),bug=V.orders.filter(o=>o.at>=bas);
  const ciro=bug.reduce((s,o)=>s+siparisTutar(o),0);
  const odeme=V.events.filter(e=>e.type==="payment"&&e.at>=bas).reduce((s,e)=>s+(+e.amount||0),0);
  const hz=bug.filter(o=>o.readyAt&&(o.startAt||o.at)).map(o=>(o.readyAt-(o.startAt||o.at))/60000).filter(x=>x>0&&x<240);
  return {siparis:bug.filter(o=>o.status!=="cancelled").length,ciro,odeme,hz:hz.length?hz.reduce((a,b)=>a+b,0)/hz.length:null,
    teslim:bug.filter(o=>o.status==="served").length};
}
// PaceQR ekibinin duyuruları (yönetim panelinden): ana sayfada şerit, her cihazda kapatılana kadar
const DUYURU_GIZLI="paceqr.duyuru.gizli";
const gizliDuyurular=()=>{try{return JSON.parse(localStorage.getItem(DUYURU_GIZLI)||"[]")}catch(e){return []}};
async function duyuruYukle(){try{P.duyurular=(await rpc("duyurularim"))||[]}catch(e){P.duyurular=P.duyurular||[]}}
function duyuruSeritleri(){
  const g=gizliDuyurular();
  return (P.duyurular||[]).filter(d=>!g.includes(d.id)).map(d=>`<div class="uyari-serit ${d.tur==="kritik"?"nar":d.tur==="uyari"?"":"bilgi"}" role="status">${ik(d.tur==="bilgi"?"bilgi":"uyari")}<span><b>${esc(d.baslik)}</b> ${esc(d.metin)}<br><small class="not">PaceQR ekibinden · ${tarih(new Date(d.baslangic))}</small></span><button class="btn kucuk ince" data-e="duyuruGizle" data-id="${esc(d.id)}">Kapat</button></div>`).join("");
}
function abonelikSeridi(){
  const a=P.abonelik;if(!a||!yonetici())return "";
  if(a.durum==="deneme"&&a.deneme_bitis){const g=Math.ceil((yerel(a.deneme_bitis)-new Date())/864e5);
    return `<div class="uyari-serit ${g<=7?"":"bilgi"}">${ik("bilgi")}<span><b>${esc(planAd(a.plan))} deneme sürümü:</b> ${g>0?`${g} gün kaldı (${tarih(yerel(a.deneme_bitis))})`:"deneme süresi doldu"}. Plan seçmek için PaceQR ekibine talep gönderin.</span><a class="btn kucuk" href="#hesap">Planları gör</a></div>`}
  if(a.durum==="pilot")return `<div class="uyari-serit bilgi">${ik("bilgi")}<span><b>Pilot işletme:</b> tüm özellikler açık, ücret alınmıyor. Geri bildiriminizle PaceQR'ı birlikte geliştiriyoruz.</span><a class="btn kucuk" href="#hesap">Abonelik</a></div>`;
  if(a.durum==="askida")return `<div class="uyari-serit nar">${ik("uyari")}<span><b>PaceQR aboneliğiniz askıda.</b> Müşteriler QR menüden sipariş veremiyor, yeni sipariş girilemiyor. Panel ve kayıtlarınız açık. Yeniden açmak için PaceQR ekibiyle iletişime geçin.</span><a class="btn kucuk" href="#hesap">Abonelik</a></div>`;
  if(a.durum==="gecikmede")return `<div class="uyari-serit nar">${ik("uyari")}<span><b>Abonelik ödemesi gecikti.</b> Hizmetin kesintisiz sürmesi için PaceQR ekibiyle iletişime geçin.</span><a class="btn kucuk" href="#hesap">Abonelik</a></div>`;
  return "";
}
function onayDugmeleri(o){return onaylayabilir()?`<button class="btn kucuk ana" data-e="sipOnayla" data-id="${esc(o.id)}">Onayla</button><button class="btn kucuk" data-e="sipReddet" data-id="${esc(o.id)}">Reddet</button>`:""}
function dikkatListesi(){
  const l=[];
  onaylar().forEach(o=>l.push({tur:"kritik",ik:"siparis",b:`Masa ${o.table}: sipariş garson onayı bekliyor`,s:`${once(o.at)}${o.who?" · "+o.who:""} · ${(o.items||[]).filter(i=>!i.x).map(i=>i.q+"× "+kalemAd(i)).join(", ")} · ${tl(siparisTutar(o))}`,btn:onayDugmeleri(o)}));
  cagrilar().forEach(e=>l.push({tur:e.claimBy?"bilgi":e.bill?"kritik":"uyari",ik:e.bill?"odeme":"zil",b:`Masa ${e.table}: ${e.online?"online ödeme bildirdi":e.kasa?"kasada ödeyecek":e.bill?"hesap istiyor":(e.reason||"garson çağırıyor")}`,s:`${once(e.at)}${e.who?" · "+e.who:""}${e.bill&&e.amount?" · "+tl(e.amount):""}${e.note?" · "+e.note:""}${e.claimBy?" · "+cagriKim(e):""}`,btn:cagriDugmeleri(e)+`<a class="btn kucuk ince" href="garson.html#masa=${esc(e.table)}" target="_blank" rel="noopener">Garson ekranı</a>`}));
  V.orders.filter(o=>o.status==="ready").forEach(o=>l.push({tur:"bilgi",ik:"garson",b:`Masa ${o.table}: sipariş hazır, servis bekliyor`,s:`${o.readyAt?"hazır "+once(o.readyAt):""}${o.who?" · "+o.who:""}`,btn:`<button class="btn kucuk ince" data-e="masaAc" data-no="${esc(o.table)}">Masaya bak</button>`}));
  V.orders.filter(o=>(o.status==="new"||o.status==="prep")&&Date.now()-o.at>20*60000).forEach(o=>l.push({tur:"uyari",ik:"saat",b:`Masa ${o.table}: sipariş ${Math.round((Date.now()-o.at)/60000)} dakikadır ${o.status==="new"?"bekliyor":"hazırlanıyor"}`,s:(o.items||[]).filter(i=>!i.x).map(i=>i.q+"× "+kalemAd(i)).join(", "),btn:`<a class="btn kucuk ince" href="mutfak.html" target="_blank" rel="noopener">Mutfak</a>`}));
  const esik=+ayar().stok_uyari||3;
  const biten=V.menu.filter(x=>!x.off&&(+x.st||0)<=0),az=V.menu.filter(x=>!x.off&&(+x.st||0)>0&&(+x.st||0)<=esik);
  if(biten.length)l.push({tur:"uyari",ik:"stok",b:`${biten.length} ürün tükendi`,s:biten.slice(0,4).map(x=>x.n).join(", ")+(biten.length>4?"…":""),btn:`<a class="btn kucuk ince" href="#stok">Stok</a>`});
  if(az.length)l.push({tur:"bilgi",ik:"stok",b:`${az.length} üründe stok azaldı (${esik} ve altı)`,s:az.slice(0,4).map(x=>x.n+" ("+x.st+")").join(", ")+(az.length>4?"…":""),btn:`<a class="btn kucuk ince" href="#stok">Stok</a>`});
  return l;
}
function akisListesi(){
  const l=[];
  V.orders.slice(-40).forEach(o=>l.push({t:o.at,ik:"siparis",r:"bilgi",b:`Masa ${o.table} sipariş verdi${o.status==="onay"?" · onay bekliyor":""}`,s:`${o.who?o.who+" · ":""}${(o.items||[]).filter(i=>!i.x).map(i=>i.q+"× "+kalemAd(i)).join(", ")} · ${tl(siparisTutar(o))}`}));
  V.events.forEach(e=>{
    if(e.type==="payment")l.push({t:e.at,ik:"odeme",r:"ok",b:`Masa ${e.table}: ${tl(e.amount)} ödendi`,s:(e.mode||"")+(e.who?" · "+e.who:"")});
    else if(e.type==="closed")l.push({t:e.at,ik:"tik",r:"ok",b:`Masa ${e.table} hesabı kapandı`,s:e.amount?tl(e.amount):""});
    else if(e.type==="waiter"&&e.to==="panel")l.push({t:e.at,ik:e.bill?"odeme":"zil",r:"uyari",b:`Masa ${e.table}: ${e.online?"online ödeme bildirdi":e.kasa?"kasada ödeyecek":e.bill?"hesap istedi":(e.reason||"garson çağırdı")}`,s:e.done?"ilgilenildi":"bekliyor"});
    else if(e.type==="rating")l.push({t:e.at,ik:"yildiz",r:"nar",b:`Masa ${e.table} puan verdi${e.venue?": "+e.venue+" ★":""}`,s:e.note||""});
    else if(e.type==="ready"&&e.to==="musteri")l.push({t:e.at,ik:"mutfak",r:"bilgi",b:`Masa ${e.table}: sipariş hazırlandı`,s:""});
    else if(e.type==="cancel"&&e.to==="musteri")l.push({t:e.at,ik:"carpi",r:"uyari",b:`Masa ${e.table}: iptal`,s:e.text||""});
  });
  return l.sort((a,b)=>b.t-a.t).slice(0,14);
}
sayfa("ana",{baslik:"Ana sayfa",ikon:"ana",
 yukle:async()=>{await Promise.all([masaListesiYukle(),bugunRaporYukle(),P.abonelik||!yonetici()?null:abonelikYukle()])},
 ciz:()=>{
  const ml=D.masaListesi||[],oz=bugunOzet(),cg=cagrilar(),hesapS=cg.filter(e=>e.bill).length;
  const acikMasa=new Set(V.orders.filter(o=>!o.closed&&o.status!=="cancelled").map(o=>String(o.table)));ml.forEach(m=>{if(m.acilis_id)acikMasa.add(String(m.no))});
  const telefon=ml.reduce((s,m)=>s+(+m.cihaz||0),0);
  const bekleyen=V.orders.filter(o=>o.status==="new"||o.status==="prep").length,hazirS=V.orders.filter(o=>o.status==="ready").length,onayS=onaylar().length;
  const r=(D.bugunRapor||[]),bugR=r.find(x=>x.gun===ymd(new Date())),dunR=r.find(x=>x.gun===ymd(gunEkle(new Date(),-1)));
  const para=yonetici()||C.rol==="kasa"||yetki("rapor");
  const ad=(P.kullanici&&P.kullanici.email||"").split("@")[0];
  const dl=dikkatListesi(),akis=akisListesi();
  const saatlik=Array.from({length:24},(_,h)=>({etiket:pad(h),baslik:pad(h)+":00–"+pad((h+1)%24)+":00",d:[0,0]}));
  V.orders.filter(o=>o.at>=bugunBas()&&o.status!=="cancelled").forEach(o=>{const h=new Date(o.at).getHours();saatlik[h].d[0]+=siparisTutar(o);saatlik[h].d[1]++});
  const dolu=saatlik.map((x,i)=>x.d[1]?i:-1).filter(i=>i>=0),bas=Math.min(dolu.length?Math.min(...dolu):9,new Date().getHours(),9),son=Math.max(dolu.length?Math.max(...dolu):22,new Date().getHours(),22);
  const sv=saatlik.slice(bas,son+1);
  const hizli=[
   ["mutfak.html","mutfak","Mutfak ekranı","Gelen siparişler, hazırlık, stok",1],
   ["garson.html","garson","Garson ve kasa","Masalar, çağrılar, ödeme al",1],
   [menuAdres(true),"telefon","Menü önizleme","Müşterinin gördüğü menü",1],
   ...(yonetici()?[["#raporlar","rapor","Raporlar","Ciro, ürün, ödeme analizi"],["#menu","menu","Menüyü düzenle","Ürün, fiyat, resim, maliyet"],["#masalar","qr","Masalar ve QR","QR yazdır, masa ekle"],["#finans","finans","Gelir-gider","Kira, fatura, kâr/zarar"],["#ayarlar","ayar","Ayarlar","Logo, renk, saatler, KDV"]]:[["#salon","salon","Salon","Masaların canlı durumu"],["#siparisler","siparis","Siparişler","Aktif ve bugünkü siparişler"]])
  ];
  return `<div class="karsilama"><div><h2>${selam()}${ad?", "+esc(ad):""}</h2><p>${esc(AM.VENUE||"")} · ${GUNLER[new Date().getDay()]} ${new Date().getDate()} ${AYLAR[new Date().getMonth()]} · İşletmenizin şu anki durumu aşağıda, her değişiklik anında yansır.</p></div>
   <div class="btn-grup"><a class="btn" href="garson.html" target="_blank" rel="noopener">${ik("garson")}Garson ekranı</a><a class="btn koyu" href="mutfak.html" target="_blank" rel="noopener">${ik("mutfak")}Mutfak ekranı</a></div></div>
   ${sessionStorage.getItem("paceqr.yeniIsletme")?`<div class="uyari-serit bilgi">${ik("bilgi")}<span><b>İşletmeniz hazır!</b> Sırayla: <a href="#ayarlar">logo ve renk</a> → <a href="#menu">menü ve fiyatlar</a> → <a href="#masalar">QR kodları yazdırın</a> → <a href="#kullanicilar">personeli davet edin</a>.</span><button class="btn kucuk" data-e="yeniKapat">Tamam</button></div>`:""}
   ${abonelikSeridi()}${duyuruSeritleri()}
   <div class="izgara i4">
    <a class="stat" href="#salon"><span class="et">${ik("salon")}Dolu masa</span><span class="deger">${acikMasa.size}<span class="not" style="font-size:15px;font-weight:600"> / ${ml.length||"—"}</span></span><span class="alt">${telefon?telefon+" telefon bağlı":"Şu an bağlı telefon yok"}</span></a>
    <a class="stat" href="#siparisler"><span class="et">${ik("siparis")}Bekleyen sipariş</span><span class="deger">${bekleyen}</span><span class="alt">${onayS?`${onayS} sipariş garson onayı bekliyor`:hazirS?`${hazirS} sipariş hazır, servis bekliyor`:"Servis bekleyen sipariş yok"}</span></a>
    <a class="stat" href="#salon"><span class="et">${ik("zil")}Çağrı ve hesap isteği</span><span class="deger">${cg.length}</span><span class="alt">${hesapS?`${hesapS} masa hesap istiyor`:"Hesap isteyen masa yok"}</span></a>
    ${para?`<a class="stat" href="${yonetici()?"#raporlar":"#odemeler"}"><span class="et">${ik("finans")}Bugünkü ciro</span><span class="deger">${tl(bugR?bugR.ciro:oz.ciro)}</span><span class="alt">Tahsil edilen ${tl(bugR?bugR.tahsilat:oz.odeme)}${dunR?` · Dün ${tlk(dunR.ciro)}`:""}</span></a>`
     :`<div class="stat"><span class="et">${ik("tik")}Bugün teslim edilen</span><span class="deger">${oz.teslim}</span><span class="alt">${oz.hz?`Ortalama hazırlık ${Math.round(oz.hz)} dk`:"—"}</span></div>`}
   </div>
   <div class="bosluk"></div>
   <div class="izgara i21 hizala">
    <div class="sutun">
    <div class="kart"><div class="kart-bas"><div><h3>Şimdi ilgilenilmesi gerekenler</h3><p>${onayModu()!=="yok"?"Sipariş onayları, çağrılar":"Çağrılar"}, hazır siparişler, gecikmeler ve stok uyarıları</p></div><span class="rozet ${dl.length?"nar":"ok"}">${dl.length?dl.length+" konu":"Her şey yolunda"}</span></div>
     ${dl.length?dl.map(d=>`<div class="dikkat ${d.tur}"><span class="ik">${ik(d.ik)}</span><span style="min-width:0"><b>${esc(d.b)}</b><small>${esc(d.s)}</small></span><span class="btn-grup" style="margin-left:auto;flex-wrap:nowrap">${d.btn}</span></div>`).join(""):bosDurum("tik","Bekleyen bir şey yok","Yeni çağrı, sipariş ya da uyarı gelince burada belirir.")}</div>
    <div class="kart"><div class="kart-bas"><div><h3>Hızlı erişim</h3><p>Tüm ekranlar tek yerde</p></div></div><div class="hizli">${hizli.map(h=>`<a href="${esc(h[0])}" ${h[4]?'target="_blank" rel="noopener"':""}><span class="ik">${ik(h[1])}</span><span><b>${esc(h[2])}</b>${h[4]?" ↗":""}<br><small>${esc(h[3])}</small></span></a>`).join("")}</div></div>
    </div>
    <div class="sutun">
    <div class="kart"><div class="kart-bas"><div><h3>Bugün</h3><p>${esc(GUNLER[new Date().getDay()])} · ${oz.siparis} sipariş</p></div></div>
     <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px 10px">
      ${para?`<div><span class="not">Ciro</span><div class="sayi" style="font-size:20px;font-weight:700">${tl(bugR?bugR.ciro:oz.ciro)}</div></div><div><span class="not">Tahsilat</span><div class="sayi" style="font-size:20px;font-weight:700">${tl(bugR?bugR.tahsilat:oz.odeme)}</div></div>`:""}
      <div><span class="not">Adisyon</span><div style="font-size:20px;font-weight:700">${bugR?bugR.adisyon:"—"}</div></div><div><span class="not">Ort. hazırlık</span><div style="font-size:20px;font-weight:700">${oz.hz?Math.round(oz.hz)+" dk":"—"}</div></div>
     </div><hr class="ayrac"><span class="not">Saatlik ${para?"ciro":"sipariş"}</span>
     ${grafik({tur:"cubuk",yukseklik:150,sol:para?56:34,veri:sv.map(x=>({etiket:x.etiket,baslik:x.baslik,d:[para?x.d[0]:x.d[1]]})),seriAd:para?"Ciro":"Sipariş",bicim:para?tl:say,eksenBicim:para?tlk:say,etiketGenislik:30,aciklama:"Bugün saatlik "+(para?"ciro":"sipariş"),ipucu:d=>{const x=saatlik[+d.etiket];return `Ciro: ${tl(x.d[0])}\nSipariş: ${x.d[1]}`}})}</div>
    <div class="kart"><div class="kart-bas"><div><h3>Son hareketler</h3><p>Siparişler, ödemeler, çağrılar, puanlar</p></div></div>
     ${akis.length?`<ul class="akis">${akis.map(a=>`<li><span class="nok ${a.r}">${ik(a.ik)}</span><span style="min-width:0"><b>${esc(a.b)}</b>${a.s?`<small>${esc(a.s)}</small>`:""}</span><span class="zaman">${once(a.t)}</span></li>`).join("")}</ul>`:bosDurum("saat","Henüz hareket yok","İlk sipariş gelince burada görünür.")}</div>
    </div>
   </div>`;
 }});
EYLEM.yeniKapat=()=>{sessionStorage.removeItem("paceqr.yeniIsletme");ciz(true)};
// Çağrı üstlenme / kapatma: canlıda sunucu fonksiyonu (aynı çağrıyı iki kişi üstlenemez, kim kapattı yazılır)
function cagriKim(e){return e.claimBy?(CANLI&&String(e.claimUid||"")===String(C.uid||"")?"sizde":e.claimBy+" gidiyor"):""}
function cagriDugmeleri(e){const c=yetki("cagri");if(!c&&!(e.bill&&yetki("odeme")))return "";return `${e.online&&CANLI&&yetki("odeme")?`<button class="btn kucuk" data-e="cagriOnline" data-id="${esc(e.id)}">Ödemeyi onayla</button>`:""}${e.claimBy||!c?"":`<button class="btn kucuk" data-e="cagriUstlen" data-id="${esc(e.id)}">Üstlen</button>`}<button class="btn kucuk${e.claimBy?"":" ince"}" data-e="cagriTamam" data-id="${esc(e.id)}">${e.bill?"Tamam":"Gidildi"}</button>`}
function cagriYerel(v){if(v&&v.id!=null)V.events=V.events.map(x=>String(x.id)===String(v.id)?v:x)}
EYLEM.cagriUstlen=async el=>{const e=V.events.find(x=>String(x.id)===String(el.dataset.id));if(!e)return;
  if(!CANLI){const ev=AM.get("events",[]),x=ev.find(y=>String(y.id)===String(e.id));if(x){x.claimBy="Yönetici";x.claimAt=Date.now();x.claimUid="demo";AM.set("events",ev);tazele()}bildir(`Masa ${e.table}: çağrıyı üstlendiniz`);ciz(true);return}
  try{const v=await islem(el,()=>rpc("cagri_ustlen",{p_id:String(e.id)}),`Masa ${e.table}: çağrıyı üstlendiniz`);cagriYerel(v);ciz(true)}catch(er){}};
// Müşterinin online ödeme bildirimi (deneme modu): kalemler "Online" yöntemiyle sunucuda ödenir
EYLEM.cagriOnline=async el=>{const e=V.events.find(x=>String(x.id)===String(el.dataset.id));if(!e)return;
  try{await islem(el,()=>C.onlineOnayla(e),r=>`Masa ${e.table}: ${tl(r?r.tutar:0)} online ödendi${r&&r.kapandi?" · hesap kapandı":""}`);tazele();ciz(true)}catch(er){}};
EYLEM.cagriTamam=async el=>{const e=V.events.find(x=>String(x.id)===String(el.dataset.id));if(!e)return;const yazi=`Masa ${e.table}: ${e.bill?"hesap isteği kapatıldı":"çağrı tamamlandı"}`;
  if(!CANLI){const ev=AM.get("events",[]),x=ev.find(y=>String(y.id)===String(e.id));if(x){x.done=true;x.doneAt=Date.now();x.doneBy="Yönetici";AM.set("events",ev);tazele()}bildir(yazi);ciz(true);return}
  try{const v=await islem(el,()=>rpc("cagri_kapat",{p_id:String(e.id)}),yazi);cagriYerel(v);ciz(true)}catch(er){}};

// =====================================================================
// SALON (masaların canlı durumu)
// =====================================================================
P.salonFiltre="tum";
function masaKart(m){
  const no=m.no,o=masaOzeti(no),dolu=o.os.length>0||o.onay.length>0||!!m.acilis_id,uyar=o.cagri.length>0||o.onay.length>0;
  const dk=o.ilk?(Date.now()-o.ilk)/60000:m.acilis?(Date.now()-Date.parse(m.acilis))/60000:0;
  const onayK=o.onay.flatMap(s=>(s.items||[]).filter(i=>!i.x).map(it=>({it,durum:"onay"})));
  const tumK=onayK.concat(o.kalemler),goster=tumK.slice(0,5);
  const zil=[o.cagri.length?(o.hesap?"Hesap istiyor":"Garson çağırıyor"):"",o.onay.length?"Onay bekliyor":""].filter(Boolean).join(" · ");
  return `<button type="button" class="masa${dolu?" dolu":" bos-masa"}${uyar?" alarm":""}" data-e="masaAc" data-no="${esc(no)}" aria-label="Masa ${esc(no)}${zil?": "+zil:""}">
   ${uyar?`<span class="zil">${ik(o.cagri.length?(o.hesap?"odeme":"zil"):"siparis")}${zil}</span>`:""}
   <span class="masa-bas"><span><b>Masa ${esc(no)}</b><small>${dolu?(dk?sure(dk):"az önce")+(m.cihaz?` · ${m.cihaz} telefon`:"")+(o.kisiler.length?` · ${o.kisiler.length} kişi`:""):"Boş"}${m.kapasite?` · ${m.kapasite} kişilik`:""}${m.onayli&&onayModu()==="ilk"?" · onaylı":""}</small></span>
   ${m.siparise_acik===false?`<span class="rozet koyu">${ik("kilit")}Kapalı</span>`:dolu?`<span class="rozet bilgi">Dolu</span>`:`<span class="rozet">Boş</span>`}</span>
   ${tumK.length?`<ul>${goster.map(k=>`<li><span>${k.it.q}× ${esc(kalemAd(k.it))}</span><span class="kd ${k.durum}">${KD[k.durum]}</span></li>`).join("")}${tumK.length>5?`<li class="not">+${tumK.length-5} kalem daha</li>`:""}</ul>`:`<span class="not">${dolu?"Oturum açık, henüz sipariş yok":"Sipariş yok"}</span>`}
   ${o.kalemler.length?`<span class="masa-alt"><b class="sayi">${tl(o.toplam)}</b>${odRozet(o.odeme)}</span>`:""}
  </button>`;
}
sayfa("salon",{baslik:"Salon",ikon:"salon",roller:["yonetici","kasa","garson"],
 yukle:()=>masaListesiYukle(true),
 ciz:()=>{
  const ml=(D.masaListesi&&D.masaListesi.length?D.masaListesi:[...new Set(V.orders.filter(o=>!o.closed).map(o=>+o.table))].sort((a,b)=>a-b).map(no=>({no,siparise_acik:true})));
  const ozet=ml.map(m=>({m,o:masaOzeti(m.no)}));
  const doluMu=x=>x.o.os.length>0||x.o.onay.length>0||!!x.m.acilis_id,uyarMi=x=>x.o.cagri.length>0||x.o.onay.length>0;
  const say1={tum:ozet.length,dolu:ozet.filter(doluMu).length,bos:ozet.filter(x=>!doluMu(x)).length,uyari:ozet.filter(uyarMi).length,odenmedi:ozet.filter(x=>x.o.kalan>0.001).length};
  const f=P.salonFiltre,gor=ozet.filter(x=>f==="tum"||(f==="dolu"&&doluMu(x))||(f==="bos"&&!doluMu(x))||(f==="uyari"&&uyarMi(x))||(f==="odenmedi"&&x.o.kalan>0.001));
  const bl=[...new Set(ml.map(m=>m.bolge).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"tr"));
  const uyariAd=onayModu()!=="yok"||onaylar().length?"Çağrı / onay":"Çağrı / hesap";
  const izgara=!gor.length?bosDurum("salon","Bu filtrede masa yok",""):!bl.length?`<div class="masalar">${gor.map(x=>masaKart(x.m)).join("")}</div>`
    :[...bl,null].map(b=>{const g=gor.filter(x=>(x.m.bolge||null)===b);if(!g.length)return "";const tum=ozet.filter(x=>(x.m.bolge||null)===b),kap=tum.reduce((s,x)=>s+(+x.m.kapasite||0),0);
      return `<h3 class="bolge-bas">${esc(b||"Bölgesiz")}<span class="not">${tum.filter(doluMu).length} / ${tum.length} masa dolu${kap?` · ${kap} kişilik`:""}</span></h3><div class="masalar">${g.map(x=>masaKart(x.m)).join("")}</div>`}).join("");
  const acikTutar=ozet.reduce((s,x)=>s+x.o.kalan,0);
  return `<div class="sayfa-bas"><div><h2>Salon</h2><p>Masaların anlık durumu: siparişler, her kalemin mutfaktaki durumu, ödeme ve çağrılar. Ekran kendiliğinden güncellenir.</p></div>
   <div class="btn-grup"><a class="btn koyu" href="garson.html" target="_blank" rel="noopener">${ik("garson")}Garson ve kasa ekranı</a></div></div>
   <div class="izgara i4" style="margin-bottom:18px">
    <div class="stat"><span class="et">Dolu masa</span><span class="deger">${say1.dolu} <span class="not" style="font-size:15px">/ ${say1.tum}</span></span><span class="alt">Doluluk ${yuzde(say1.dolu,say1.tum)}</span></div>
    <div class="stat"><span class="et">Açık hesap</span><span class="deger">${tl(acikTutar)}</span><span class="alt">${say1.odenmedi} masada ödeme bekleniyor</span></div>
    <div class="stat"><span class="et">${uyariAd==="Çağrı / onay"?"Çağrı ve sipariş onayı":"Çağrı / hesap isteği"}</span><span class="deger">${say1.uyari}</span><span class="alt">${say1.uyari?"Kırmızı çerçeveli masalar":"Bekleyen çağrı yok"}</span></div>
    <div class="stat"><span class="et">Mutfakta</span><span class="deger">${V.orders.filter(o=>o.status==="new"||o.status==="prep").length}</span><span class="alt">${V.orders.filter(o=>o.status==="ready").length} sipariş servise hazır</span></div>
   </div>
   <div class="araclar"><div class="cipler">${[["tum","Tümü"],["dolu","Dolu"],["bos","Boş"],["uyari",uyariAd],["odenmedi","Ödeme bekleyen"]].map(c=>`<button class="cip${f===c[0]?" on":""}" data-e="salonFiltre" data-f="${c[0]}">${c[1]} · ${say1[c[0]]}</button>`).join("")}</div>
    <div class="lejant sag">${onayModu()!=="yok"?`<span><span class="kd onay">Onay bekliyor</span></span>`:""}<span><span class="kd bekliyor">Bekliyor</span></span><span><span class="kd hazirlaniyor">Hazırlanıyor</span></span><span><span class="kd hazir">Hazır</span></span><span><span class="kd teslim">Teslim edildi</span></span></div></div>
   ${izgara}`;
 },
 sonra:()=>{clearInterval(P.salonZ);P.salonZ=setInterval(()=>{if(P.aktif!=="salon"){clearInterval(P.salonZ);return}masaListesiYukle(true).then(()=>cizPlanla(0))},20000)}
});
EYLEM.salonFiltre=el=>{P.salonFiltre=el.dataset.f;ciz(true)};
function masaCekmeceIc(no){
  const o=masaOzeti(no),m=(D.masaListesi||[]).find(x=>String(x.no)===String(no))||{no,siparise_acik:true};
  const kasa=["yonetici","kasa","garson"].includes(C.rol),odeY=kasa&&yetki("odeme"),masaY=kasa&&yetki("masa"),onayY=kasa&&yetki("onay");
  let h=`<p class="not" style="margin-top:0">${o.ilk?`İlk sipariş ${hm(o.ilk)} · ${sure((Date.now()-o.ilk)/60000)}`:m.acilis_id?"Oturum açık, sipariş yok":"Masa boş"}${m.cihaz?` · ${m.cihaz} telefon bağlı`:""}${m.bolge?` · ${esc(m.bolge)}`:""}${m.kapasite?` · ${m.kapasite} kişilik`:""}${m.onayli&&onayModu()==="ilk"?" · onaylı masa":""}${m.siparise_acik===false?" · siparişe kapalı":""}</p>`;
  if(o.onay.length)h+=o.onay.map(s=>`<div class="dikkat kritik"><span class="ik">${ik("siparis")}</span><span style="min-width:0"><b>Sipariş onay bekliyor · ${esc(s.who||"Misafir")}</b><small>${once(s.at)} · ${esc((s.items||[]).filter(i=>!i.x).map(i=>i.q+"× "+kalemAd(i)).join(", "))} · ${tl(siparisTutar(s))}${s.note?" · Not: "+esc(s.note):""}</small></span><span class="btn-grup" style="margin-left:auto;flex-wrap:nowrap">${onayDugmeleri(s)}</span></div>`).join("");
  if(o.cagri.length)h+=o.cagri.map(e=>`<div class="dikkat ${e.bill?"kritik":"uyari"}"><span class="ik">${ik(e.bill?"odeme":"zil")}</span><span><b>${e.online?"Online ödeme bildirdi"+(e.amount?" · "+tl(e.amount):""):e.kasa?"Kasada ödeyecek"+(e.amount?" · "+tl(e.amount):""):e.bill?"Hesap istiyor":esc(e.reason||"Garson çağırıyor")}</b><small>${once(e.at)}${e.who?" · "+esc(e.who):""}${e.note?" · "+esc(e.note):""}${e.claimBy?" · "+esc(cagriKim(e)):""}</small></span><span class="btn-grup" style="margin-left:auto;flex-wrap:nowrap">${cagriDugmeleri(e)}</span></div>`).join("");
  if(o.os.length){
    h+=o.os.map((s,ix)=>`<div style="margin:14px 0 6px;display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${ix+1}. sipariş · ${esc(s.who||"Misafir")} · ${hm(s.at)}</b>${sdRozet(s.status)}</div>
     <table class="tablo"><tbody>${(s.items||[]).map(it=>{const d=kalemDurumu(s,it);return `<tr><td>${it.q}× ${esc(kalemAd(it))}${it.nt?`<span class="alt">${esc(it.nt)}</span>`:""}${it.x?`<span class="alt">İptal: ${esc(it.x.reason||"")}</span>`:""}</td><td><span class="kd ${d}">${KD[d]}</span></td><td class="s">${it.x?"—":tl(fiyat(it)*it.q)}${it.paid?`<span class="alt" style="color:var(--ok)">ödendi</span>`:""}</td></tr>`}).join("")}</tbody></table>${s.note?`<p class="not">Not: ${esc(s.note)}</p>`:""}`).join("");
    h+=`<hr class="ayrac"><table class="tablo"><tbody><tr><td>Toplam</td><td class="s"><b>${tl(o.toplam)}</b></td></tr><tr><td>Ödenen</td><td class="s">${tl(o.odenen)}</td></tr><tr><td>Kalan</td><td class="s"><b>${tl(o.kalan)}</b> ${odRozet(o.odeme)}</td></tr></tbody></table>`;
  }else if(!o.onay.length)h+=bosDurum("salon","Açık adisyon yok","");
  h+=`<div class="btn-grup" style="margin-top:18px">${odeY&&o.kalan>0?`<a class="btn ana" href="garson.html#masa=${esc(no)}" target="_blank" rel="noopener">${ik("odeme")}Ödeme al (kasa ekranı)</a>`:""}
   ${masaY?`<button class="btn" data-e="masaKilit" data-no="${esc(no)}" data-acik="${m.siparise_acik===false?1:0}">${ik("kilit")}${m.siparise_acik===false?"Siparişe aç":"Siparişe kapat"}</button>`:""}
   ${onayY&&onayModu()==="ilk"&&!m.onayli&&m.siparise_acik!==false&&D.masaListesi&&D.masaListesi.length?`<button class="btn" data-e="masaOnayliAc" data-no="${esc(no)}" title="Bu masadan gelen siparişler onay beklemeden mutfağa gider">${ik("tik")}Masayı onaylı aç</button>`:""}
   ${masaY&&!o.os.length&&!o.onay.length&&m.acilis_id?`<button class="btn" data-e="masaBosalt" data-no="${esc(no)}">Masayı boşalt</button>`:""}</div>
   <p class="not" style="margin-top:14px">Ödeme işletmenin kendi kasasında / POS cihazında alınır. PaceQR yalnızca "ödendi" bilgisini kaydeder; mali fiş kasadan kesilir.</p>`;
  return h;
}
EYLEM.masaAc=el=>{const no=el.dataset.no;cekmece("Masa "+no,masaCekmeceIc(no));P.cekmeceYenile=()=>{const c=$("cekIc");if(c)c.innerHTML=masaCekmeceIc(no)};masaListesiYukle().then(()=>P.cekmeceYenile&&P.cekmeceYenile())};
EYLEM.masaKilit=async el=>{const no=+el.dataset.no,ac=el.dataset.acik==="1";await islem(el,()=>rpc("masa_siparis_durumu",{p_no:no,p_acik:ac}),ac?`Masa ${no} siparişe açıldı`:`Masa ${no} siparişe kapatıldı`);await masaListesiYukle(true);ciz(true)};
EYLEM.masaOnayliAc=async el=>{const no=+el.dataset.no;await islem(el,()=>rpc("masa_onayla",{p_no:no}),`Masa ${no} onaylı açıldı; siparişleri onay beklemeden mutfağa gider`).catch(()=>{});await masaListesiYukle(true);ciz(true)};
// Sipariş onayı / ret (garson, kasa, yönetici). Ret: stok geri eklenir, misafire neden bildirilir (sunucuda)
EYLEM.sipOnayla=async el=>{const id=String(el.dataset.id),o=V.orders.find(x=>String(x.id)===id);
  try{await islem(el,()=>rpc("siparis_onayla",{p_siparis:id,p_kabul:true}),`Masa ${o?o.table:"?"}: sipariş onaylandı, mutfağa gitti`)}catch(e){return}
  masaListesiYukle(true).then(()=>cizPlanla(0))};
EYLEM.sipReddet=el=>{const id=String(el.dataset.id),o=V.orders.find(x=>String(x.id)===id);if(!o)return;
  const m=modal(`<h3>Siparişi reddet</h3><p class="alt-yazi">Masa ${esc(o.table)} · ${esc(o.who||"Misafir")} · ${esc((o.items||[]).filter(i=>!i.x).map(i=>i.q+"× "+kalemAd(i)).join(", "))} · ${tl(siparisTutar(o))}. Ayrılan stok geri eklenir; misafirin telefonuna aşağıdaki neden gider.</p>
   <div class="cipler" style="margin:4px 0 12px" role="group" aria-label="Hazır nedenler">${RET.map((r,i)=>`<button type="button" class="cip${i?"":" on"}" data-e="retSec" data-n="${esc(r)}">${esc(r)}</button>`).join("")}</div>
   <div class="alan"><label class="et" for="retNeden">Neden (misafir görür)</label><input id="retNeden" maxlength="120" value="${esc(RET[0])}"></div>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn tehlike" id="retBtn">Reddet</button></div>`,{odaksiz:true});
  m.querySelector("#retBtn").onclick=async e=>{const n=m.querySelector("#retNeden").value.trim()||RET[0];
    try{await islem(e.target,()=>rpc("siparis_onayla",{p_siparis:id,p_kabul:false,p_neden:n}),`Masa ${o.table}: sipariş reddedildi, misafire bildirildi`)}catch(er){return}
    modalKapat();masaListesiYukle(true)}};
EYLEM.retSec=el=>{const m=el.closest(".modal");m.querySelectorAll("[data-e=retSec]").forEach(b=>b.classList.toggle("on",b===el));const i=m.querySelector("#retNeden");i.value=el.dataset.n;i.focus()};
EYLEM.masaBosalt=async el=>{const no=+el.dataset.no;await islem(el,()=>rpc("masa_kapat",{p_no:no}),`Masa ${no} boşaltıldı`);await masaListesiYukle(true);ciz(true)};

// =====================================================================
// SİPARİŞLER
// =====================================================================
P.sip={sekme:"aktif",filtre:"tum",gun:ymd(new Date()),gecmis:null,ara:""};
function siparisSatir(o){
  const tut=siparisTutar(o),od=o.closed?null:siparisOdeme(o),k=(o.items||[]).filter(i=>!i.x);
  const dk=o.status==="served"||o.status==="ready"?(o.readyAt&&(o.readyAt-(o.startAt||o.at))/60000):(Date.now()-o.at)/60000;
  return `<tr class="tikla" data-e="siparisAc" data-id="${esc(o.id)}"><td class="sik">${hm(o.at)}</td><td><b>Masa ${esc(o.table)}</b><span class="alt">${esc(o.who||"Misafir")}</span></td>
   <td>${esc(k.map(i=>i.q+"× "+kalemAd(i)).join(", "))}${(o.items||[]).some(i=>i.x)?`<span class="alt" style="color:var(--kritik)">${(o.items||[]).filter(i=>i.x).length} kalem iptal</span>`:""}${Array.isArray(o.alg)&&o.alg.length?`<span class="alt">Alerji: ${esc(o.alg.join(", "))}</span>`:""}</td>
   <td class="s sik">${tl(tut)}</td><td>${sdRozet(o.status)}${o.status==="onay"&&onaylayabilir()?`<span class="btn-grup" style="margin-top:6px;flex-wrap:nowrap">${onayDugmeleri(o)}</span>`:""}</td><td>${o.closed?`<span class="rozet ok">Kapandı</span>`:odRozet(od)}</td><td class="s sik not">${dk?sure(dk):"—"}</td></tr>`;
}
function siparisTablo(liste){
  if(!liste.length)return bosDurum("siparis","Sipariş yok","Bu görünümde gösterilecek sipariş bulunmuyor.");
  return `<div class="tablo-kap"><table class="tablo"><thead><tr><th>Saat</th><th>Masa</th><th>Kalemler</th><th class="s">Tutar</th><th>Durum</th><th>Ödeme</th><th class="s">Süre</th></tr></thead><tbody>${liste.map(siparisSatir).join("")}</tbody></table></div>`;
}
sayfa("siparisler",{baslik:"Siparişler",ikon:"siparis",roller:["yonetici","kasa","garson","mutfak"],
 ciz:()=>{
  const S=P.sip,ara=S.ara.toLocaleLowerCase("tr");
  const filtreAra=l=>!ara?l:l.filter(o=>(String(o.table)+" "+(o.who||"")+" "+(o.items||[]).map(kalemAd).join(" ")).toLocaleLowerCase("tr").includes(ara));
  const aktif=V.orders.filter(o=>["onay","new","prep","ready"].includes(o.status)).sort((a,b)=>a.at-b.at);
  const bug=V.orders.filter(o=>o.at>=bugunBas()).sort((a,b)=>b.at-a.at);
  let govde="";
  if(S.sekme==="aktif")govde=`<div class="kart sifir">${siparisTablo(filtreAra(aktif))}</div>`;
  else if(S.sekme==="bugun"){
    const f=S.filtre,l=filtreAra(bug.filter(o=>f==="tum"||o.status===f||(f==="acik"&&!o.closed&&o.status!=="cancelled")));
    govde=`<div class="araclar"><div class="cipler">${[["tum","Tümü"],...(onayModu()!=="yok"||bug.some(o=>o.status==="onay")?[["onay","Onay bekliyor"]]:[]),["new","Yeni"],["prep","Hazırlanıyor"],["ready","Hazır"],["served","Teslim"],["cancelled","İptal"],["acik","Hesabı açık"]].map(c=>`<button class="cip${f===c[0]?" on":""}" data-e="sipFiltre" data-f="${c[0]}">${c[1]}</button>`).join("")}</div></div><div class="kart sifir">${siparisTablo(l)}</div>`;
  }else{
    const g=S.gecmis;
    govde=`<div class="araclar"><button class="btn ikon" data-e="sipGun" data-n="-1" aria-label="Önceki gün">${ik("sol")}</button><input type="date" id="sipTarih" value="${esc(S.gun)}" max="${ymd(new Date())}" data-d="sipTarih" style="width:auto"><button class="btn ikon" data-e="sipGun" data-n="1" aria-label="Sonraki gün">${ik("sag")}</button><span class="sag"></span>${g&&g.liste&&g.liste.length?`<button class="btn" data-e="sipCsv">${ik("indir")}CSV indir</button>`:""}</div>
     ${!g||g.gun!==S.gun?yukleniyor("Siparişler yükleniyor…"):g.hata?bosDurum("uyari","Yüklenemedi",esc(g.hata)):`<div class="kart sifir">${siparisTablo(filtreAra(g.liste))}</div><p class="not">${g.liste.length} sipariş · ${tl(g.liste.reduce((s,o)=>s+siparisTutar(o),0))}</p>`}`;
  }
  return `<div class="sayfa-bas"><div><h2>Siparişler</h2><p>Masalardan gelen siparişler, kalemlerin mutfaktaki durumu ve ödeme bilgisi. Satıra tıklayınca ayrıntı açılır.</p></div><a class="btn koyu" href="mutfak.html" target="_blank" rel="noopener">${ik("mutfak")}Mutfak ekranı</a></div>
   <div class="sekmeler" role="tablist">${[["aktif","Aktif",aktif.length],["bugun","Bugün",bug.length],["gecmis","Geçmiş",null]].map(t=>`<button role="tab" class="${S.sekme===t[0]?"on":""}" data-e="sipSekme" data-s="${t[0]}">${t[1]}${t[2]!=null?`<span class="say">${t[2]}</span>`:""}</button>`).join("")}</div>
   <div class="araclar"><input type="search" placeholder="Masa, misafir ya da ürün ara" value="${esc(S.ara)}" data-i="sipAra" style="max-width:320px" aria-label="Siparişlerde ara"></div>${govde}`;
 }});
async function gecmisSiparisYukle(){
  const S=P.sip,gun=S.gun,b=yerel(gun),s=gunEkle(b,1);S.gecmis={gun};ciz(true);
  try{const r=await sorgu(C.sb.from("siparisler").select("veri,masa,durum,kapali,olusturma").eq("isletme_id",C.isletmeId).gte("olusturma",b.toISOString()).lt("olusturma",s.toISOString()).order("olusturma",{ascending:false}).limit(2000));
    if(S.gun===gun)S.gecmis={gun,liste:r.map(x=>Object.assign({},x.veri,{status:x.durum||x.veri.status,closed:x.kapali}))}}
  catch(e){if(S.gun===gun)S.gecmis={gun,hata:e.message}}
  if(P.aktif==="siparisler")ciz(true);
}
EYLEM.sipSekme=el=>{P.sip.sekme=el.dataset.s;if(P.sip.sekme==="gecmis"&&(!P.sip.gecmis||P.sip.gecmis.gun!==P.sip.gun))gecmisSiparisYukle();ciz(true)};
EYLEM.sipFiltre=el=>{P.sip.filtre=el.dataset.f;ciz(true)};
EYLEM.sipGun=el=>{const d=gunEkle(yerel(P.sip.gun),+el.dataset.n);if(d>new Date())return;P.sip.gun=ymd(d);gecmisSiparisYukle()};
DEGIS.sipTarih=el=>{if(el.value){P.sip.gun=el.value;gecmisSiparisYukle()}};
YAZ.sipAra=el=>{P.sip.ara=el.value;clearTimeout(P.sipAraZ);P.sipAraZ=setTimeout(()=>{const p=el.selectionStart;ciz(true);const i=document.querySelector("[data-i=sipAra]");if(i){i.focus();try{i.setSelectionRange(p,p)}catch(e){}}},200)};
EYLEM.sipCsv=()=>{const g=P.sip.gecmis;if(!g||!g.liste)return;const s=[["tarih","saat","masa","misafir","urun","adet","birim_fiyat","tutar","siparis_durumu","kalem_iptal","odendi"]];
  g.liste.forEach(o=>(o.items||[]).forEach(it=>s.push([tarih(o.at),hm(o.at),o.table,o.who||"",kalemAd(it),it.q,fiyat(it),it.x?0:fiyat(it)*it.q,(SD[o.status]||[o.status])[0],it.x?"evet":"",it.paid?"evet":""])));
  csv(`paceqr-siparisler-${g.gun}.csv`,s)};
function siparisCekmeceIc(o){
  const z=[["Sipariş verildi",o.at],["Garson onayladı"+(o.onaylayan?" · "+o.onaylayan:""),o.onayAt],["Hazırlanmaya başlandı",o.startAt],["Hazır",o.readyAt],["Servis edildi",o.servedAt],["Hesap kapandı",o.closedAt],[!o.onayAt&&o.onaylayan?"Garson reddetti · "+o.onaylayan:"İptal",o.cancelAt]].filter(x=>x[1]);
  return `<p class="not" style="margin-top:0">Masa ${esc(o.table)} · ${esc(o.who||"Misafir")} · ${tarihSaat(o.at)}</p><div class="btn-grup" style="margin-bottom:12px">${sdRozet(o.status)}${o.closed?`<span class="rozet ok">Hesap kapandı</span>`:o.status==="onay"?"":odRozet(siparisOdeme(o))}</div>
   ${o.status==="onay"?`<div class="dikkat kritik"><span class="ik">${ik("siparis")}</span><span style="min-width:0"><b>Garson onayı bekliyor</b><small>Onaylanınca mutfağa gider; reddedilirse stok geri eklenir ve misafire bildirilir.</small></span><span class="btn-grup" style="margin-left:auto;flex-wrap:nowrap">${onayDugmeleri(o)}</span></div>`:""}
   <table class="tablo"><tbody>${(o.items||[]).map(it=>{const d=kalemDurumu(o,it);return `<tr><td>${it.q}× ${esc(kalemAd(it))}${it.nt?`<span class="alt">${esc(it.nt)}</span>`:""}${it.x?`<span class="alt">İptal nedeni: ${esc(it.x.reason||"—")}</span>`:""}</td><td><span class="kd ${d}">${KD[d]}</span></td><td class="s">${it.x?"—":tl(fiyat(it)*it.q)}${it.paid?`<span class="alt" style="color:var(--ok)">ödendi</span>`:""}</td></tr>`}).join("")}</tbody><tfoot><tr><td colspan="2">Toplam</td><td class="s">${tl(siparisTutar(o))}</td></tr></tfoot></table>
   ${o.note?`<p><b>Genel not:</b> ${esc(o.note)}</p>`:""}${Array.isArray(o.alg)&&o.alg.length?`<p><b>Alerji:</b> ${esc(o.alg.join(", "))}</p>`:""}
   <h4 style="margin:18px 0 8px">Zaman çizelgesi</h4><ul class="akis">${z.map(x=>`<li><span class="nok">${ik("saat")}</span><span><b>${esc(x[0])}</b></span><span class="zaman">${hm(x[1])}</span></li>`).join("")}</ul>`;
}
EYLEM.siparisAc=el=>{const id=el.dataset.id;const bul=()=>V.orders.find(o=>String(o.id)===String(id))||(P.sip.gecmis&&P.sip.gecmis.liste||[]).find(o=>String(o.id)===String(id));const o=bul();if(!o)return;
  cekmece("Sipariş · Masa "+o.table,siparisCekmeceIc(o));P.cekmeceYenile=()=>{const x=bul(),c=$("cekIc");if(x&&c)c.innerHTML=siparisCekmeceIc(x)}};

// =====================================================================
// ÖDEMELER VE ADİSYONLAR
// =====================================================================
P.od={aralik:"bugun",bas:ymd(new Date()),son:ymd(new Date()),veri:null};
function odAralik(a){const n=new Date();if(a==="bugun")return [ymd(n),ymd(n)];if(a==="dun"){const d=gunEkle(n,-1);return [ymd(d),ymd(d)]}if(a==="7")return [ymd(gunEkle(n,-6)),ymd(n)];if(a==="30")return [ymd(gunEkle(n,-29)),ymd(n)];return [P.od.bas,P.od.son]}
async function odemeYukle(){
  const O=P.od,[b,s]=odAralik(O.aralik);O.bas=b;O.son=s;const anahtar=b+"/"+s;O.veri={anahtar};
  const bt=yerel(b),st=gunEkle(yerel(s),1);
  try{
    const [ev,os]=await Promise.all([
      sorgu(C.sb.from("olaylar").select("veri,tur,zaman,acilis_id").eq("isletme_id",C.isletmeId).in("tur",["payment","closed"]).gte("zaman",bt.getTime()).lt("zaman",st.getTime()).order("zaman",{ascending:false}).limit(3000)),
      sorgu(C.sb.from("siparisler").select("veri,masa,durum,kapali,olusturma,acilis_id").eq("isletme_id",C.isletmeId).gte("olusturma",bt.toISOString()).lt("olusturma",st.toISOString()).order("olusturma").limit(3000))]);
    if(O.veri.anahtar===anahtar)O.veri={anahtar,ev,os};
  }catch(e){if(O.veri.anahtar===anahtar)O.veri={anahtar,hata:e.message}}
  if(P.aktif==="odemeler")ciz(true);
}
sayfa("odemeler",{baslik:"Ödemeler ve adisyonlar",ikon:"odeme",roller:["yonetici","kasa"],
 yukle:odemeYukle,
 ciz:()=>{
  const O=P.od,v=O.veri;
  const masalar=[...new Set(V.orders.filter(o=>!o.closed&&o.status!=="cancelled").map(o=>String(o.table)))].sort((a,b)=>a-b).map(no=>Object.assign({no},masaOzeti(no))).filter(x=>x.kalemler.length);
  const acikKalan=masalar.reduce((s,x)=>s+x.kalan,0);
  let ust=`<div class="sayfa-bas"><div><h2>Ödemeler ve adisyonlar</h2><p>Kim ne ödedi, hangi adisyon açık, hangisi kapandı. Ödemeler garson/kasa ekranında alınır ve buraya anında düşer.</p></div><a class="btn koyu" href="garson.html" target="_blank" rel="noopener">${ik("odeme")}Kasa ekranı</a></div>
   <div class="kart"><div class="kart-bas"><div><h3>Açık adisyonlar</h3><p>Şu an masada olan ve ödemesi tamamlanmamış hesaplar</p></div><span class="rozet ${masalar.length?"uyari":"ok"}">${masalar.length?`${masalar.length} masa · ${tl(acikKalan)} bekliyor`:"Açık adisyon yok"}</span></div>
   ${masalar.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Masa</th><th>Açılış</th><th>Misafirler</th><th class="s">Toplam</th><th class="s">Ödenen</th><th class="s">Kalan</th><th>Durum</th><th></th></tr></thead><tbody>${masalar.map(x=>`<tr class="tikla" data-e="masaAc" data-no="${esc(x.no)}"><td><b>Masa ${esc(x.no)}</b>${x.hesap?`<span class="alt" style="color:var(--kritik)">hesap istiyor</span>`:""}</td><td class="sik">${x.ilk?hm(x.ilk):"—"}</td><td>${esc(x.kisiler.join(", ")||"—")}</td><td class="s">${tl(x.toplam)}</td><td class="s">${tl(x.odenen)}</td><td class="s"><b>${tl(x.kalan)}</b></td><td>${odRozet(x.odeme)}</td><td class="s"><a class="btn kucuk" href="garson.html#masa=${esc(x.no)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Ödeme al</a></td></tr>`).join("")}</tbody></table></div>`:bosDurum("odeme","Açık adisyon yok","Masalardan sipariş gelince burada görünür.")}</div><div class="bosluk"></div>`;
  ust+=`<div class="araclar"><div class="cipler">${[["bugun","Bugün"],["dun","Dün"],["7","Son 7 gün"],["30","Son 30 gün"],["ozel","Tarih seç"]].map(c=>`<button class="cip${O.aralik===c[0]?" on":""}" data-e="odAralik" data-a="${c[0]}">${c[1]}</button>`).join("")}</div>
   ${O.aralik==="ozel"?`<input type="date" value="${esc(O.bas)}" data-d="odBas" style="width:auto" aria-label="Başlangıç"><input type="date" value="${esc(O.son)}" data-d="odSon" style="width:auto" aria-label="Bitiş">`:""}<span class="sag"></span>${v&&v.ev&&v.ev.length?`<button class="btn" data-e="odCsv">${ik("indir")}CSV indir</button>`:""}</div>`;
  if(!v||!v.ev)return ust+(v&&v.hata?bosDurum("uyari","Yüklenemedi",esc(v.hata)):yukleniyor("Ödemeler yükleniyor…"));
  const od=v.ev.filter(e=>e.tur==="payment"),toplam=od.reduce((s,e)=>s+(+e.veri.amount||0),0),yont={};
  od.forEach(e=>{const m=e.veri.mode||"Diğer";yont[m]=(yont[m]||0)+(+e.veri.amount||0)});
  // Adisyonlar: masa açılışına göre gruplanır
  const ad=new Map();v.os.forEach(r=>{if(r.durum==="cancelled")return;const k=r.acilis_id||("m"+r.masa+"-"+(r.veri.closedAt||"acik"));
    const a=ad.get(k)||{k,masa:r.masa,ilk:Date.parse(r.olusturma),son:0,tutar:0,kisi:new Set(),kapali:true,odeme:{}};
    a.tutar+=(r.veri.items||[]).filter(i=>!i.x).reduce((t,i)=>t+fiyat(i)*i.q,0);if(r.veri.who)a.kisi.add(r.veri.who);a.son=Math.max(a.son,r.veri.closedAt||0);a.kapali=a.kapali&&r.kapali;ad.set(k,a)});
  od.forEach(e=>{const a=e.acilis_id&&ad.get(e.acilis_id);if(a){const m=e.veri.mode||"Diğer";a.odeme[m]=(a.odeme[m]||0)+(+e.veri.amount||0)}});
  const kap=[...ad.values()].filter(a=>a.kapali).sort((a,b)=>b.ilk-a.ilk),ort=kap.length?kap.reduce((s,a)=>s+a.tutar,0)/kap.length:0;
  return ust+`<div class="izgara i4"><div class="stat"><span class="et">Tahsilat</span><span class="deger">${tl(toplam)}</span><span class="alt">${od.length} ödeme işlemi</span></div>
    <div class="stat"><span class="et">Kapanan adisyon</span><span class="deger">${kap.length}</span><span class="alt">Ortalama ${tl(ort)}</span></div>
    ${Object.entries(yont).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([m,t])=>`<div class="stat"><span class="et">${esc(m)}</span><span class="deger">${tl(t)}</span><span class="alt">Tahsilattaki payı ${yuzde(t,toplam)}</span></div>`).join("")}</div><div class="bosluk"></div>
   <div class="izgara i12"><div class="kart"><div class="kart-bas"><h3>Ödeme yöntemleri</h3></div>${Object.keys(yont).length?yatayCubuk(Object.entries(yont).sort((a,b)=>b[1]-a[1]).map(([m,t])=>({ad:m,deger:t,ipucu:`${tl(t)} · ${yuzde(t,toplam)}`})),tl):bosDurum("odeme","Bu aralıkta ödeme yok","")}</div>
    <div class="kart sifir"><div class="kart-bas"><h3>Tahsilatlar</h3><span class="not">${od.length} işlem</span></div>${od.length?`<div class="tablo-kap" style="max-height:420px;overflow:auto"><table class="tablo"><thead><tr><th>Zaman</th><th>Masa</th><th>Yöntem</th><th>Alan</th><th class="s">Tutar</th></tr></thead><tbody>${od.map(e=>`<tr><td class="sik">${O.bas===O.son?hm(e.zaman):tarihSaat(e.zaman)}</td><td>Masa ${esc(e.veri.table)}</td><td>${esc(e.veri.mode||"—")}</td><td>${esc(e.veri.who||"—")}</td><td class="s"><b>${tl(e.veri.amount)}</b></td></tr>`).join("")}</tbody></table></div>`:bosDurum("odeme","Ödeme kaydı yok","")}</div></div>
   <div class="bosluk"></div><div class="kart sifir"><div class="kart-bas"><div><h3>Kapanan adisyonlar</h3><p>Hesabı ödenip kapanan masalar</p></div></div>${kap.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Masa</th><th>Açılış</th><th>Kapanış</th><th>Süre</th><th>Misafirler</th><th>Ödeme</th><th class="s">Tutar</th></tr></thead><tbody>${kap.map(a=>`<tr><td><b>Masa ${esc(a.masa)}</b></td><td class="sik">${O.bas===O.son?hm(a.ilk):tarihSaat(a.ilk)}</td><td class="sik">${a.son?hm(a.son):"—"}</td><td class="sik">${a.son?sure((a.son-a.ilk)/60000):"—"}</td><td>${esc([...a.kisi].join(", ")||"—")}</td><td>${esc(Object.entries(a.odeme).map(([m,t])=>m+" "+tlk(t)).join(", ")||"—")}</td><td class="s"><b>${tl(a.tutar)}</b></td></tr>`).join("")}</tbody></table></div>`:bosDurum("tik","Kapanan adisyon yok","")}</div>
   <p class="not">Tutarlar PaceQR'dan verilen siparişlerden hesaplanır ve bilgi amaçlıdır; mali kayıt (ÖKC/e-Arşiv) yerine geçmez.</p>`;
 }});
EYLEM.odAralik=el=>{P.od.aralik=el.dataset.a;if(P.od.aralik!=="ozel")odemeYukle();else ciz(true)};
DEGIS.odBas=el=>{P.od.bas=el.value;if(P.od.bas<=P.od.son)odemeYukle()};
DEGIS.odSon=el=>{P.od.son=el.value;if(P.od.bas<=P.od.son)odemeYukle()};
EYLEM.odCsv=()=>{const v=P.od.veri;if(!v||!v.ev)return;csv(`paceqr-odemeler-${P.od.bas}_${P.od.son}.csv`,[["tarih","saat","masa","yontem","alan","tutar"]].concat(v.ev.filter(e=>e.tur==="payment").map(e=>[tarih(e.zaman),hm(e.zaman),e.veri.table,e.veri.mode||"",e.veri.who||"",e.veri.amount])))};

// =====================================================================
// BAŞLAT
// =====================================================================
function baslat(){
  if(!CANLI){
    $("kok").innerHTML=`<div class="giris">${solPano()}<main class="giris-sag"><div class="giris-kart"><h2>Panel canlı bağlantıyla çalışır</h2><p class="alt">ayarlar.js dosyasında Supabase adresi ve anahtarı yazılı olmalı. Şu an ekranlar demo modunda.</p><a class="btn ana" href="mutfak.html">Demo mutfak ekranını aç</a></div></main></div>`;return;
  }
  if(!$("kok").querySelector(".giris"))yuklemeEkrani("Paneliniz hazırlanıyor…");
  const zaman=setTimeout(()=>{if(!P.hazir&&!P.girisAcildi&&$("kok").querySelector(".yukleniyor")){yuklemeEkrani("Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.");$("kok").querySelector(".yukleniyor").insertAdjacentHTML("beforeend",`<button class="btn" onclick="location.reload()">Yenile</button>`)}},20000);
  let ilk=true;
  AM.onChange(k=>{
    tazele();
    if(k==="ilk"&&ilk){ilk=false;clearTimeout(zaman);acilis();return}
    if(!P.hazir)return;
    DINLE.forEach(f=>{try{f(k)}catch(e){console.error(e)}});
    if(k==="isletme"){navCiz()}
    if(k==="orders"||k==="events"){D.bugunRaporZaman=0;if(P.aktif==="ana")bugunRaporYukle(true).then(()=>cizPlanla(300));
      if(P.aktif==="odemeler"&&k==="events"&&P.od.son===ymd(new Date())){clearTimeout(P.odZ);P.odZ=setTimeout(odemeYukle,1500)}}
    cizPlanla();
  });
}
async function acilis(){
  try{const u=await C.sb.auth.getUser();P.kullanici=u.data&&u.data.user}catch(e){}
  try{P.platform=!!(await rpc("platform_uyesi"))}catch(e){try{P.platform=!!(await rpc("platform_mi"))}catch(e2){P.platform=false}}
  await Promise.all([abonelikYukle(),subelerYukle(),duyuruYukle()]);
  iskelet();P.hazir=true;
  if(TOKEN_HASH)history.replaceState(null,"",location.pathname+location.search+"#ana");
  git(hashSayfa());
  setInterval(()=>{canliRozet();if(P.aktif==="ana"||P.aktif==="salon")cizPlanla(0)},30000);
  setInterval(canliRozet,4000);
  setInterval(()=>{if(!document.hidden)duyuruYukle().then(()=>{if(P.aktif==="ana")cizPlanla(0)})},5*60e3);
  if(KURTARMA)setTimeout(()=>yeniSifreModal(true),300);
  if(P.yeniSube&&P.yeniSube.length)setTimeout(()=>bildir(`${P.yeniSube.join(", ")} şubesine eklendiniz. Şube değiştirmek için sol üstteki işletme adına dokunun.`),600);
}
document.addEventListener("DOMContentLoaded",baslat);
