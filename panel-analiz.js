// PaceQR · İşletme paneli · finans ve analiz sayfaları
// Gelir-gider, satış raporları, doluluk analizi, hizmet hızı, çalışanlar ve maaşlar, hesap ve abonelik, platform yönetimi.
// panel.js ve panel-yonetim.js'ten sonra yüklenir.
"use strict";

const S1="#257de0",S2="#f47230";
const buAy=()=>ymd(new Date()).slice(0,7);
const ayEkle=(ay,n)=>{const [y,m]=ay.split("-").map(Number);const d=new Date(y,m-1+n,1);return d.getFullYear()+"-"+pad(d.getMonth()+1)};
const ayBas=ay=>ay+"-01";
const aySon=ay=>{const [y,m]=ay.split("-").map(Number);return ymd(new Date(y,m,0))};
const ayAd=ay=>{const [y,m]=ay.split("-").map(Number);return AYLAR[m-1]+" "+y};
const ayKisa=ay=>{const [y,m]=ay.split("-").map(Number);return AYLAR[m-1].slice(0,3)+" "+String(y).slice(2)};
const topla=(l,f)=>l.reduce((s,x)=>s+(+(typeof f==="function"?f(x):x[f])||0),0);
function degisimHtml(simdi,once,ters){
  if(!(once>0))return `<span class="not">Önceki dönemde veri yok</span>`;
  const d=(simdi-once)/once*100,iyi=ters?d<0:d>0;
  return `<span class="degisim ${Math.abs(d)<0.5?"notr":iyi?"art":"dus"}">${d>0?"▲":d<0?"▼":"■"} %${say(Math.abs(d),0)}</span> önceki döneme göre`;
}
const donemSecici=(ay,olay,ileriYok)=>`<div class="donem"><button class="btn ince ikon kucuk" data-e="${olay}" data-n="-1" aria-label="Önceki ay">${ik("sol")}</button><b>${ayAd(ay)}</b><button class="btn ince ikon kucuk" data-e="${olay}" data-n="1" aria-label="Sonraki ay" ${ileriYok&&ay>=buAy()?"disabled":""}>${ik("sag")}</button></div>`;
const YONTEM=["Nakit","Kart","Havale / EFT","Otomatik ödeme","Diğer"];

// =====================================================================
// GELİR VE GİDER
// =====================================================================
const GIDER_KAT=["Kira","Elektrik","Su","Doğalgaz","İnternet ve telefon","Malzeme ve gıda alımı","İçecek alımı","Personel maaşları","SGK ve vergi","Muhasebe","Bakım ve onarım","Temizlik","Reklam ve tanıtım","Banka ve POS komisyonu","Yazılım ve abonelik","Demirbaş","Diğer"];
const GELIR_KAT=["Paket servis","Etkinlik ve organizasyon","Catering","Kira geliri","Diğer"];
P.fn={ay:buAy(),veri:null,tur:"tum"};
async function finansYukle(){
  const F=P.fn,ay=F.ay,bas6=ayBas(ayEkle(ay,-5)),son=aySon(ay);F.veri={ay};
  try{
    const [rap,kay,duz,ur]=await Promise.all([
      rpc("rapor_gunluk",{p_bas:bas6,p_son:son}),
      sorgu(C.sb.from("finans_kayitlari").select("*").eq("isletme_id",C.isletmeId).eq("tekrar","yok").gte("tarih",bas6).lte("tarih",son).order("tarih",{ascending:false}).limit(5000)),
      sorgu(C.sb.from("finans_kayitlari").select("*").eq("isletme_id",C.isletmeId).eq("tekrar","aylik").lte("tarih",son).order("tarih")),
      rpc("rapor_urunler",{p_bas:ayBas(ay),p_son:son}),maliyetYukle()]);
    if(F.ay===ay)F.veri={ay,rap:rap||[],kay:kay||[],duz:duz||[],urun:ur||[]};
  }catch(e){if(F.ay===ay)F.veri={ay,hata:e.message}}
}
// Düzenli (aylık) kaydın o aydaki günü
const duzTarih=(r,ay)=>{const g=Math.min(+String(r.tarih).slice(8,10)||1,+aySon(ay).slice(8,10));return ay+"-"+pad(g)};
function ayHesap(v,ay){
  const b=ayBas(ay),s=aySon(ay);
  const ciro=topla(v.rap.filter(r=>r.gun>=b&&r.gun<=s),"ciro");
  const tek=v.kay.filter(r=>r.tarih>=b&&r.tarih<=s),duz=v.duz.filter(r=>r.tarih<=s&&(!r.bitis||r.bitis>=b));
  const t=(l,tur)=>topla(l.filter(r=>r.tur===tur),"tutar");
  const gelir=t(tek,"gelir")+t(duz,"gelir"),gider=t(tek,"gider")+t(duz,"gider");
  return {ay,ciro,gelir,gider,net:ciro+gelir-gider,tek,duz};
}
sayfa("finans",{baslik:"Gelir ve gider",ikon:"finans",roller:["yonetici"],
 yukle:finansYukle,
 ciz:()=>{
  const F=P.fn,v=F.veri;
  const ust=`<div class="sayfa-bas"><div><h2>Gelir ve gider</h2><p>Satış cirosu PaceQR siparişlerinden kendiliğinden gelir. Kira, fatura, malzeme alımı gibi giderleri ve diğer gelirleri buraya girin; maaş ödemeleri Çalışanlar sayfasından otomatik eklenir.</p></div>
   <div class="btn-grup"><button class="btn" data-e="fnCsv" ${v&&v.kay?"":"disabled"}>${ik("indir")}CSV</button><button class="btn" data-e="fnYeni" data-t="gelir">${ik("arti")}Gelir ekle</button><button class="btn ana" data-e="fnYeni" data-t="gider">${ik("arti")}Gider ekle</button></div></div>
   <div class="araclar">${donemSecici(F.ay,"fnAy",true)}${F.ay!==buAy()?`<button class="btn kucuk ince" data-e="fnBuAy">Bu aya dön</button>`:""}</div>`;
  if(!v||!v.rap)return ust+(v&&v.hata?bosDurum("uyari","Yüklenemedi",esc(v.hata)):yukleniyor());
  const a=ayHesap(v,F.ay),o=ayHesap(v,ayEkle(F.ay,-1));
  let mlt=0,kapsanan=0;v.urun.forEach(u=>{const m=maliyet(u.urun_id);if(m!=null){mlt+=m*(+u.adet||0);kapsanan+=+u.ciro||0}});
  const aylar=Array.from({length:6},(_,i)=>ayHesap(v,ayEkle(F.ay,i-5)));
  const gk={};[...a.tek,...a.duz].filter(r=>r.tur==="gider").forEach(r=>{gk[r.kategori]=(gk[r.kategori]||0)+(+r.tutar||0)});
  const satirlar=[...a.duz.map(r=>Object.assign({},r,{duzenli:true,gTarih:duzTarih(r,F.ay)})),...a.tek.map(r=>Object.assign({},r,{gTarih:r.tarih}))]
    .filter(r=>F.tur==="tum"||r.tur===F.tur).sort((x,y)=>x.gTarih<y.gTarih?1:x.gTarih>y.gTarih?-1:0);
  const gecen=F.ay===buAy()?new Date().getDate():+aySon(F.ay).slice(8,10);
  return ust+`<div class="izgara i4">
    <div class="stat"><span class="et">${ik("siparis")}Satış cirosu</span><span class="deger">${tl(a.ciro)}</span><span class="alt">${degisimHtml(a.ciro,o.ciro)}</span></div>
    <div class="stat"><span class="et">${ik("arti")}Diğer gelirler</span><span class="deger">${tl(a.gelir)}</span><span class="alt">Paket, etkinlik, catering vb.</span></div>
    <div class="stat"><span class="et">${ik("odeme")}Giderler</span><span class="deger">${tl(a.gider)}</span><span class="alt">${degisimHtml(a.gider,o.gider,true)}</span></div>
    <div class="stat"><span class="et">${ik("finans")}Net sonuç</span><span class="deger">${a.net<0?"−":""}${tl(Math.abs(a.net))}</span><span class="alt"><span class="rozet ${a.net>=0?"ok":"kritik"}">${a.net>=0?"Kâr":"Zarar"}</span> ciro + diğer gelir − gider</span></div></div>
   <div class="bosluk"></div>
   <div class="izgara i21">
    <div class="kart"><div class="kart-bas"><div><h3>Son 6 ay</h3><p>Gelir (satış + diğer) ve gider karşılaştırması</p></div></div>
     ${grafik({tur:"cubuk",yukseklik:240,sol:64,seriler:[{ad:"Gelir",renk:S1},{ad:"Gider",renk:S2}],veri:aylar.map(x=>({etiket:ayKisa(x.ay),baslik:ayAd(x.ay),d:[x.ciro+x.gelir,x.gider]})),bicim:tl,eksenBicim:tlk,aciklama:"Son 6 ayın gelir ve gideri",
       ipucu:d=>{const x=aylar.find(y=>ayAd(y.ay)===d.baslik);return `Gelir: ${tl(x.ciro+x.gelir)}\nGider: ${tl(x.gider)}\nNet: ${x.net<0?"−":""}${tl(Math.abs(x.net))}`},
       tablo:{basliklar:["Ay","Satış","Diğer gelir","Gider","Net"],satirlar:aylar.map(x=>[ayAd(x.ay),tl(x.ciro),tl(x.gelir),tl(x.gider),tl(x.net)])}})}</div>
    <div class="kart"><div class="kart-bas"><div><h3>Giderlerin dağılımı</h3><p>${ayAd(F.ay)}</p></div></div>
     ${Object.keys(gk).length?yatayCubuk(Object.entries(gk).sort((x,y)=>y[1]-x[1]).map(([k,t])=>({ad:k,deger:t,ipucu:`${tl(t)} · giderdeki payı ${yuzde(t,a.gider)}`})),tl,S2):bosDurum("odeme","Bu ay gider girilmedi","Kira, fatura, malzeme gibi giderleri ekleyin.",`<button class="btn kucuk ana" data-e="fnYeni" data-t="gider">${ik("arti")}Gider ekle</button>`)}</div>
   </div><div class="bosluk"></div>
   <div class="izgara i3">
    <div class="stat"><span class="et">Tahmini ürün maliyeti</span><span class="deger">${mlt?tl(mlt):"—"}</span><span class="alt">${mlt?`Maliyeti girili ürünlerin satışından · ciro kapsamı ${yuzde(kapsanan,a.ciro)}`:`Menü'de ürün maliyetlerini girince hesaplanır`}</span></div>
    <div class="stat"><span class="et">Tahmini brüt kâr</span><span class="deger">${mlt?tl(kapsanan-mlt):"—"}</span><span class="alt">${mlt?`Maliyet oranı ${yuzde(mlt,kapsanan)} (hedef genelde %25–35)`:"Satış − ürün maliyeti"}</span></div>
    <div class="stat"><span class="et">Günlük ortalama</span><span class="deger">${tl(a.ciro/Math.max(1,gecen))}</span><span class="alt">satış · gider ${tl(a.gider/Math.max(1,gecen))}/gün</span></div></div>
   <div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>${ayAd(F.ay)} kayıtları</h3><p>Her ay tekrarlanan kayıtlar (kira, internet) her ayın toplamına kendiliğinden eklenir</p></div>
    <div class="cipler">${[["tum","Tümü"],["gider","Giderler"],["gelir","Gelirler"]].map(c=>`<button class="cip${F.tur===c[0]?" on":""}" data-e="fnTur" data-f="${c[0]}">${c[1]}</button>`).join("")}</div></div>
    ${satirlar.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>Kategori</th><th>Açıklama</th><th>Yöntem</th><th class="s">Tutar</th><th></th></tr></thead><tbody>${satirlar.map(r=>`<tr><td class="sik">${tarih(yerel(r.gTarih))}</td><td><b>${esc(r.kategori)}</b>${r.duzenli?` <span class="rozet bilgi">Her ay</span>`:""}${r.kaynak==="maas"?` <span class="rozet">Maaş kaydı</span>`:""}</td><td>${esc(r.aciklama||"")}</td><td class="sik">${esc(r.yontem||"—")}</td>
      <td class="s sik"><b>${r.tur==="gider"?"−":"+"}${tl(r.tutar)}</b></td><td class="s">${r.kaynak==="maas"?`<a class="btn kucuk ince" href="#calisanlar">Çalışanlar</a>`:`<button class="btn kucuk ince ikon" data-e="fnDuzen" data-id="${esc(r.id)}" aria-label="Düzenle">${ik("kalem")}</button>`}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="4">Satış cirosu (PaceQR)</td><td class="s">+${tl(a.ciro)}</td><td></td></tr><tr><td colspan="4">Net</td><td class="s">${a.net<0?"−":""}${tl(Math.abs(a.net))}</td><td></td></tr></tfoot></table></div>`
    :bosDurum("finans","Bu ay kayıt yok","Gider ya da gelir ekleyerek başlayın.")}</div>
   <p class="not">Bu tablo işletme içi takip içindir; resmi muhasebe kaydı yerine geçmez.</p>`;
 }});
EYLEM.fnAy=el=>{const y=ayEkle(P.fn.ay,+el.dataset.n);if(y>buAy())return;P.fn.ay=y;ciz(true);finansYukle().then(()=>ciz(true))};
EYLEM.fnBuAy=()=>{P.fn.ay=buAy();ciz(true);finansYukle().then(()=>ciz(true))};
EYLEM.fnTur=el=>{P.fn.tur=el.dataset.f;ciz(true)};
EYLEM.fnYeni=el=>finansModal(null,el.dataset.t);
EYLEM.fnDuzen=el=>{const v=P.fn.veri||{},r=[...(v.kay||[]),...(v.duz||[])].find(x=>String(x.id)===el.dataset.id);if(r)finansModal(r)};
EYLEM.fnCsv=()=>{const v=P.fn.veri;if(!v||!v.kay)return;const a=ayHesap(v,P.fn.ay);
  csv(`paceqr-gelir-gider-${P.fn.ay}.csv`,[["tarih","tur","kategori","aciklama","yontem","tutar","tekrar"]].concat([["","gelir","Satış cirosu (PaceQR)","","",Math.round(a.ciro*100)/100,""]],a.duz.map(r=>[duzTarih(r,P.fn.ay),r.tur,r.kategori,r.aciklama||"",r.yontem||"",r.tutar,"her ay"]),a.tek.map(r=>[r.tarih,r.tur,r.kategori,r.aciklama||"",r.yontem||"",r.tutar,""])))};
function finansModal(r,tur){
  const yeni=!r;let t=r?r.tur:(tur||"gider");
  r=r||{kategori:"",aciklama:"",tutar:"",tarih:P.fn.ay===buAy()?ymd(new Date()):ayBas(P.fn.ay),yontem:"Nakit",tekrar:"yok",bitis:null};
  const m=modal(`<h3 id="fnBas">${yeni?(t==="gider"?"Gider ekle":"Gelir ekle"):"Kaydı düzenle"}</h3>
   <div class="alan"><div class="cipler" id="fnTurSec">${[["gider","Gider"],["gelir","Gelir"]].map(x=>`<button type="button" class="cip${t===x[0]?" on":""}" data-t="${x[0]}">${x[1]}</button>`).join("")}</div></div>
   <div class="form2"><div class="alan"><label class="et" for="fnK">Kategori</label><input id="fnK" list="fnKL" maxlength="60" value="${esc(r.kategori)}" placeholder="Seçin ya da yazın" autocomplete="off"><datalist id="fnKL"></datalist></div>
    <div class="alan"><label class="et" for="fnT">Tutar (₺)</label><input id="fnT" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(r.tutar)}"></div></div>
   <div class="alan"><label class="et" for="fnA">Açıklama</label><input id="fnA" maxlength="200" value="${esc(r.aciklama||"")}" placeholder="Örn. Aralık kirası, elektrik faturası"></div>
   <div class="form3"><div class="alan"><label class="et" for="fnD">Tarih</label><input id="fnD" type="date" value="${esc(r.tarih)}"></div>
    <div class="alan"><label class="et" for="fnY">Ödeme yöntemi</label><select id="fnY">${YONTEM.map(y=>`<option ${r.yontem===y?"selected":""}>${y}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="fnR">Tekrar</label><select id="fnR"><option value="yok">Tek seferlik</option><option value="aylik" ${r.tekrar==="aylik"?"selected":""}>Her ay</option></select></div></div>
   <div class="alan" id="fnBitisAlan" ${r.tekrar==="aylik"?"":"hidden"}><label class="et" for="fnB">Bitiş tarihi (isteğe bağlı)</label><input id="fnB" type="date" value="${esc(r.bitis||"")}"><p class="ipucu">Her ay tekrarlanan kayıt, başlangıç ayından bitiş tarihine kadar her ayın toplamına eklenir.</p></div>
   <p class="hata-yazi" id="fnH" role="alert"></p>
   <div class="modal-alt">${yeni?"":`<button class="btn tehlike" id="fnSil" style="margin-right:auto">${ik("cop")}Sil</button>${r.tekrar==="aylik"&&!r.bitis?`<button class="btn" id="fnBitir">Bu ay sonunda bitir</button>`:""}`}<button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="fnKaydet">Kaydet</button></div>`);
  const kat=()=>{m.querySelector("#fnKL").innerHTML=(t==="gider"?GIDER_KAT:GELIR_KAT).map(k=>`<option value="${esc(k)}">`).join("")};kat();
  m.querySelector("#fnTurSec").onclick=e=>{const b=e.target.closest("[data-t]");if(!b)return;t=b.dataset.t;m.querySelectorAll("#fnTurSec .cip").forEach(c=>c.classList.toggle("on",c===b));kat();if(yeni)m.querySelector("#fnBas").textContent=t==="gider"?"Gider ekle":"Gelir ekle"};
  m.querySelector("#fnR").onchange=e=>{m.querySelector("#fnBitisAlan").hidden=e.target.value!=="aylik"};
  const yaz=x=>{m.querySelector("#fnH").textContent=x||""};
  m.querySelector("#fnKaydet").onclick=async e=>{
    const k=m.querySelector("#fnK").value.trim(),tu=+m.querySelector("#fnT").value,d=m.querySelector("#fnD").value,te=m.querySelector("#fnR").value,bi=m.querySelector("#fnB").value||null;
    if(!k){yaz("Kategori seçin ya da yazın.");return}if(!(tu>0)){yaz("Tutar 0'dan büyük olmalı.");return}if(!d){yaz("Tarih seçin.");return}
    if(te==="aylik"&&bi&&bi<d){yaz("Bitiş tarihi başlangıçtan önce olamaz.");return}
    const kayit={tur:t,kategori:k,aciklama:m.querySelector("#fnA").value.trim()||null,tutar:Math.round(tu*100)/100,tarih:d,yontem:m.querySelector("#fnY").value,tekrar:te,bitis:te==="aylik"?bi:null};
    e.target.disabled=true;
    try{if(yeni)await sorgu(C.sb.from("finans_kayitlari").insert(Object.assign({isletme_id:C.isletmeId},kayit)));else await sorgu(C.sb.from("finans_kayitlari").update(kayit).eq("id",r.id));
      modalKapat();bildir(yeni?(t==="gider"?"Gider eklendi":"Gelir eklendi"):"Kayıt güncellendi");if(d.slice(0,7)!==P.fn.ay&&te==="yok")P.fn.ay=d.slice(0,7)>buAy()?buAy():d.slice(0,7);await finansYukle();ciz(true)}
    catch(er){e.target.disabled=false;yaz(er.message)}
  };
  const sil=m.querySelector("#fnSil");if(sil)sil.onclick=()=>onay("Kayıt silinsin mi?",r.tekrar==="aylik"?"Bu her ay tekrarlanan bir kayıt; silerseniz geçmiş aylar dahil tüm aylardan kalkar. Yalnızca bundan sonrasını durdurmak için \"Bu ay sonunda bitir\"i kullanın.":`${r.kategori} · ${tl(r.tutar)} kaydı silinir.`,"Sil",async()=>{await sorgu(C.sb.from("finans_kayitlari").delete().eq("id",r.id));bildir("Kayıt silindi");await finansYukle();ciz(true)});
  const bit=m.querySelector("#fnBitir");if(bit)bit.onclick=async e=>{e.target.disabled=true;try{await sorgu(C.sb.from("finans_kayitlari").update({bitis:aySon(P.fn.ay)}).eq("id",r.id));modalKapat();bildir(`${r.kategori}: ${ayAd(P.fn.ay)} sonunda bitecek`);await finansYukle();ciz(true)}catch(er){e.target.disabled=false;yaz(er.message)}};
}

// =====================================================================
// SATIŞ RAPORLARI
// =====================================================================
P.rp={aralik:"30",bas:null,son:null,veri:null,tumUrun:false};
function rpAralik(){
  const n=new Date(),a=P.rp.aralik;
  if(a==="7")return [ymd(gunEkle(n,-6)),ymd(n)];if(a==="30")return [ymd(gunEkle(n,-29)),ymd(n)];if(a==="90")return [ymd(gunEkle(n,-89)),ymd(n)];
  if(a==="buay")return [ymd(new Date(n.getFullYear(),n.getMonth(),1)),ymd(n)];
  if(a==="gecenay")return [ymd(new Date(n.getFullYear(),n.getMonth()-1,1)),ymd(new Date(n.getFullYear(),n.getMonth(),0))];
  return [P.rp.bas||ymd(gunEkle(n,-29)),P.rp.son||ymd(n)];
}
async function raporYukle(){
  const [b,s]=rpAralik();P.rp.bas=b;P.rp.son=s;const k=b+"/"+s;P.rp.veri={k};
  const gun=Math.round((yerel(s)-yerel(b))/864e5)+1,ob=ymd(gunEkle(yerel(b),-gun)),os=ymd(gunEkle(yerel(b),-1));
  try{
    const [g,u,o,pu]=await Promise.all([rpc("rapor_gunluk",{p_bas:b,p_son:s}),rpc("rapor_urunler",{p_bas:b,p_son:s}),rpc("rapor_gunluk",{p_bas:ob,p_son:os}),
      sorgu(C.sb.from("olaylar").select("veri,zaman").eq("isletme_id",C.isletmeId).eq("tur","rating").gte("zaman",yerel(b).getTime()).lt("zaman",gunEkle(yerel(s),1).getTime()).order("zaman",{ascending:false}).limit(1000)),maliyetYukle()]);
    if(P.rp.veri.k===k)P.rp.veri={k,g:g||[],u:u||[],o:o||[],puan:pu||[]};
  }catch(e){if(P.rp.veri.k===k)P.rp.veri={k,hata:e.message}}
}
function rpOzet(g){
  const ciro=topla(g,"ciro"),ad=topla(g,"adisyon"),sip=topla(g,"siparis"),hzl=g.filter(r=>r.ort_hazirlik_dk!=null&&+r.siparis>0);
  const hz=topla(hzl,"siparis")?topla(hzl,r=>r.ort_hazirlik_dk*r.siparis)/topla(hzl,"siparis"):null;
  return {ciro,ad,sip,ipt:topla(g,"iptal_tutar"),tah:topla(g,"tahsilat"),kalem:topla(g,"kalem"),ort:ad?ciro/ad:0,hz};
}
sayfa("raporlar",{baslik:"Satış raporları",ikon:"rapor",roller:["yonetici"],yetki:"rapor",
 yukle:raporYukle,
 ciz:()=>{
  const R=P.rp,v=R.veri;
  const ust=`<div class="sayfa-bas"><div><h2>Satış raporları</h2><p>Ciro, adisyon, ürün performansı, ödeme yöntemleri ve misafir puanları. Rakamlar PaceQR'dan verilen siparişlerden hesaplanır; iptal edilen kalemler ciroya dahil değildir.</p></div>
   <div class="btn-grup"><button class="btn" data-e="rpYazdir" ${v&&v.g?"":"disabled"}>${ik("yazdir")}Yazdır / PDF</button><button class="btn" data-e="rpCsv" data-t="gun" ${v&&v.g?"":"disabled"}>${ik("indir")}Günlük CSV</button><button class="btn" data-e="rpCsv" data-t="urun" ${v&&v.g?"":"disabled"}>${ik("indir")}Ürün CSV</button></div></div>
   <div class="araclar"><div class="cipler">${[["7","Son 7 gün"],["30","Son 30 gün"],["90","Son 90 gün"],["buay","Bu ay"],["gecenay","Geçen ay"],["ozel","Tarih seç"]].map(c=>`<button class="cip${R.aralik===c[0]?" on":""}" data-e="rpAralik" data-a="${c[0]}">${c[1]}</button>`).join("")}</div>
    ${R.aralik==="ozel"?`<input type="date" value="${esc(R.bas||"")}" data-d="rpBas" style="width:auto" aria-label="Başlangıç" max="${ymd(new Date())}"><input type="date" value="${esc(R.son||"")}" data-d="rpSon" style="width:auto" aria-label="Bitiş" max="${ymd(new Date())}">`:""}
    <span class="sag not">${R.bas?`${tarih(yerel(R.bas))} – ${tarih(yerel(R.son))}`:""}</span></div>`;
  if(!v||!v.g)return ust+(v&&v.hata?bosDurum("uyari","Yüklenemedi",esc(v.hata)):yukleniyor("Rapor hazırlanıyor…"));
  const z=rpOzet(v.g),oz=rpOzet(v.o);
  // Haftanın günlerine göre ortalama ciro
  const hg=[1,2,3,4,5,6,0].map(d=>{const l=v.g.filter(r=>yerel(r.gun).getDay()===d);return {d,ort:l.length?topla(l,"ciro")/l.length:0,n:l.length,sip:l.length?topla(l,"siparis")/l.length:0}});
  const od={};v.g.forEach(r=>Object.entries(r.odemeler||{}).forEach(([m,t])=>{od[m]=(od[m]||0)+(+t||0)}));
  const urunler=v.u.map(u=>{const x=urun(u.urun_id),m=maliyet(u.urun_id);return Object.assign({},u,{kat:x?katAd(x.c):"—",m,kar:m==null?null:(+u.ciro||0)-m*(+u.adet||0)})}).sort((a,b)=>(+b.ciro||0)-(+a.ciro||0));
  const katT={};urunler.forEach(u=>{katT[u.kat]=(katT[u.kat]||0)+(+u.ciro||0)});
  const puanlar=v.puan.filter(p=>p.veri&&+p.veri.venue>0).map(p=>+p.veri.venue),yorumlar=v.puan.filter(p=>p.veri&&p.veri.note);
  const pOrt=puanlar.length?puanlar.reduce((a,b)=>a+b,0)/puanlar.length:null;
  const coklu=v.g.length>45;
  return ust+`<div class="izgara i4">
    <div class="stat"><span class="et">${ik("finans")}Ciro</span><span class="deger">${tl(z.ciro)}</span><span class="alt">${degisimHtml(z.ciro,oz.ciro)}</span></div>
    <div class="stat"><span class="et">${ik("siparis")}Adisyon</span><span class="deger">${say(z.ad)}</span><span class="alt">${degisimHtml(z.ad,oz.ad)}</span></div>
    <div class="stat"><span class="et">${ik("odeme")}Ortalama adisyon</span><span class="deger">${tl(z.ort)}</span><span class="alt">${degisimHtml(z.ort,oz.ort)}</span></div>
    <div class="stat"><span class="et">${ik("saat")}Ortalama hazırlık</span><span class="deger">${z.hz==null?"—":say(z.hz,0)+" dk"}</span><span class="alt">${say(z.sip)} sipariş · ${say(z.kalem)} kalem${z.ipt?` · iptal ${tl(z.ipt)}`:""}</span></div></div>
   <div class="bosluk"></div>
   <div class="kart"><div class="kart-bas"><div><h3>Günlük ciro</h3><p>Tahsilat ${tl(z.tah)} · ${v.g.length} gün</p></div></div>
    ${grafik({tur:"cubuk",yukseklik:240,sol:64,veri:v.g.map(r=>{const d=yerel(r.gun);return {etiket:coklu?pad(d.getDate())+"."+pad(d.getMonth()+1):pad(d.getDate())+" "+GUNK[d.getDay()],baslik:GUNLER[d.getDay()]+" "+tarih(d),d:[+r.ciro||0],r}}),seriAd:"Ciro",bicim:tl,eksenBicim:tlk,etiketGenislik:coklu?44:52,aciklama:"Günlük ciro",
      ipucu:d=>`Ciro: ${tl(d.r.ciro)}\nSipariş: ${d.r.siparis} · adisyon ${d.r.adisyon}\nTahsilat: ${tl(d.r.tahsilat)}`,tablo:{basliklar:["Gün","Ciro","Sipariş","Adisyon","Tahsilat"],satirlar:v.g.map(r=>[tarih(yerel(r.gun)),tl(r.ciro),r.siparis,r.adisyon,tl(r.tahsilat)])}})}</div>
   <div class="bosluk"></div>
   <div class="izgara i2">
    <div class="kart"><div class="kart-bas"><div><h3>Haftanın günleri</h3><p>Gün başına ortalama ciro</p></div></div>
     ${grafik({tur:"cubuk",yukseklik:200,sol:60,veri:hg.map(x=>({etiket:GUNK[x.d],baslik:GUNLER[x.d],d:[x.ort],x})),seriAd:"Ortalama ciro",bicim:tl,eksenBicim:tlk,etiketGenislik:30,aciklama:"Haftanın günlerine göre ortalama ciro",ipucu:d=>`Ortalama ciro: ${tl(d.x.ort)}\nOrtalama sipariş: ${say(d.x.sip,1)}\n${d.x.n} gün`}) }</div>
    <div class="kart"><div class="kart-bas"><div><h3>Ödeme yöntemleri</h3><p>Garson ve kasa ekranında alınan ödemeler</p></div></div>
     ${Object.keys(od).length?yatayCubuk(Object.entries(od).sort((a,b)=>b[1]-a[1]).map(([m,t])=>({ad:m,deger:t,ipucu:`${tl(t)} · ${yuzde(t,z.tah)}`})),tl):bosDurum("odeme","Bu aralıkta ödeme kaydı yok","")}</div>
   </div><div class="bosluk"></div>
   <div class="izgara i21">
    <div class="kart sifir"><div class="kart-bas"><div><h3>Ürün performansı</h3><p>${urunler.length} ürün satıldı · maliyeti girili ürünlerde brüt kâr</p></div>${urunler.length>12?`<button class="btn kucuk ince" data-e="rpTum">${R.tumUrun?"İlk 12'yi göster":"Tümünü göster"}</button>`:""}</div>
     ${urunler.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>#</th><th>Ürün</th><th class="s">Adet</th><th class="s">Ciro</th><th class="s">Pay</th><th class="s">Brüt kâr</th><th class="s">İptal</th></tr></thead><tbody>${(R.tumUrun?urunler:urunler.slice(0,12)).map((u,i)=>`<tr><td class="not">${i+1}</td><td><b>${esc(u.ad||("#"+u.urun_id))}</b><span class="alt">${esc(u.kat)}</span></td><td class="s">${say(u.adet)}</td><td class="s sik">${tl(u.ciro)}</td><td class="s">${yuzde(+u.ciro,z.ciro)}</td><td class="s sik">${u.kar==null?`<span class="not">—</span>`:`${tl(u.kar)} ${marjHtml(+u.ciro,u.m*(+u.adet||0))}`}</td><td class="s">${+u.iptal_adet?`<span style="color:var(--kritik)">${u.iptal_adet}</span>`:"—"}</td></tr>`).join("")}</tbody></table></div>`:bosDurum("menu","Bu aralıkta satış yok","")}</div>
    <div class="kart"><div class="kart-bas"><div><h3>Kategoriler</h3><p>Ciroya katkı</p></div></div>${Object.keys(katT).length?yatayCubuk(Object.entries(katT).sort((a,b)=>b[1]-a[1]).map(([k,t])=>({ad:k,deger:t,ipucu:`${tl(t)} · ${yuzde(t,z.ciro)}`})),tlk):bosDurum("menu","Veri yok","")}
     <hr class="ayrac"><div class="kart-bas" style="margin-bottom:8px"><div><h3>Misafir puanları</h3><p>Ödeme sonrası verilen restoran puanı</p></div></div>
     ${puanlar.length?`<div style="display:flex;align-items:baseline;gap:10px;margin-bottom:10px"><span style="font-size:30px;font-weight:800">${say(pOrt,1)}</span><span class="not">/ 5 · ${puanlar.length} puan</span></div>${yatayCubuk([5,4,3,2,1].map(y=>({ad:y+" yıldız",deger:puanlar.filter(p=>Math.round(p)===y).length,etiket:String(puanlar.filter(p=>Math.round(p)===y).length)})),say)}`:`<p class="not">Bu aralıkta puan verilmedi.</p>`}
     ${yorumlar.length?`<hr class="ayrac"><b style="display:block;margin-bottom:8px">Son yorumlar</b>${yorumlar.slice(0,6).map(p=>`<div class="dikkat bilgi" style="align-items:flex-start"><span class="ik">${ik("yildiz")}</span><span><b>Masa ${esc(p.veri.table)}${p.veri.venue?` · ${esc(p.veri.venue)} ★`:""}</b><small>${tarihSaat(p.zaman)}</small><div style="margin-top:4px">${esc(p.veri.note)}</div></span></div>`).join("")}`:""}</div>
   </div>`;
 }});
EYLEM.rpAralik=el=>{P.rp.aralik=el.dataset.a;ciz(true);if(el.dataset.a!=="ozel")raporYukle().then(()=>ciz(true))};
DEGIS.rpBas=el=>{P.rp.bas=el.value;if(P.rp.son&&P.rp.bas<=P.rp.son)raporYukle().then(()=>ciz(true))};
DEGIS.rpSon=el=>{P.rp.son=el.value;if(P.rp.bas&&P.rp.bas<=P.rp.son)raporYukle().then(()=>ciz(true))};
EYLEM.rpTum=()=>{P.rp.tumUrun=!P.rp.tumUrun;ciz(true)};
EYLEM.rpCsv=el=>{const v=P.rp.veri;if(!v||!v.g)return;
  if(el.dataset.t==="gun")csv(`paceqr-gunluk-${P.rp.bas}_${P.rp.son}.csv`,[["gun","ciro","iptal_tutar","siparis","adisyon","kalem","tahsilat","ort_hazirlik_dk","odemeler"]].concat(v.g.map(r=>[r.gun,r.ciro,r.iptal_tutar,r.siparis,r.adisyon,r.kalem,r.tahsilat,r.ort_hazirlik_dk==null?"":r.ort_hazirlik_dk,Object.entries(r.odemeler||{}).map(([m,t])=>m+": "+t).join(", ")])));
  else csv(`paceqr-urunler-${P.rp.bas}_${P.rp.son}.csv`,[["urun_id","urun","kategori","adet","ciro","birim_maliyet","brut_kar","iptal_adet"]].concat(v.u.map(u=>{const x=urun(u.urun_id),m=maliyet(u.urun_id);return [u.urun_id,u.ad,x?katAd(x.c):"",u.adet,u.ciro,m==null?"":m,m==null?"":Math.round(((+u.ciro||0)-m*(+u.adet||0))*100)/100,u.iptal_adet]})));
};
EYLEM.rpYazdir=()=>{const v=P.rp.veri;if(!v||!v.g)return;const z=rpOzet(v.g);
  $("baski").innerHTML=`<div class="rapor"><h1>${esc(AM.VENUE||"")} · Satış raporu</h1><div>${tarih(yerel(P.rp.bas))} – ${tarih(yerel(P.rp.son))} · PaceQR</div>
   <table><tbody><tr><td>Ciro</td><td class="s">${tl(z.ciro)}</td></tr><tr><td>Tahsilat</td><td class="s">${tl(z.tah)}</td></tr><tr><td>Adisyon</td><td class="s">${z.ad}</td></tr><tr><td>Ortalama adisyon</td><td class="s">${tl(z.ort)}</td></tr><tr><td>Sipariş / kalem</td><td class="s">${z.sip} / ${z.kalem}</td></tr><tr><td>İptal tutarı</td><td class="s">${tl(z.ipt)}</td></tr></tbody></table>
   <h3>Günlük</h3><table><thead><tr><th>Gün</th><th class="s">Ciro</th><th class="s">Adisyon</th><th class="s">Tahsilat</th></tr></thead><tbody>${v.g.map(r=>`<tr><td>${tarih(yerel(r.gun))}</td><td class="s">${tl(r.ciro)}</td><td class="s">${r.adisyon}</td><td class="s">${tl(r.tahsilat)}</td></tr>`).join("")}</tbody></table>
   <h3>Ürünler</h3><table><thead><tr><th>Ürün</th><th class="s">Adet</th><th class="s">Ciro</th></tr></thead><tbody>${v.u.slice(0,40).map(u=>`<tr><td>${esc(u.ad||"")}</td><td class="s">${u.adet}</td><td class="s">${tl(u.ciro)}</td></tr>`).join("")}</tbody></table>
   <p>Bu rapor işletme içi takip içindir; mali belge değildir.</p></div>`;setTimeout(()=>print(),120)};

// =====================================================================
// DOLULUK ANALİZİ
// =====================================================================
P.dl={aralik:"30",veri:null};
async function dolulukYukle(){
  const n=new Date(),g=+P.dl.aralik,b=ymd(gunEkle(n,-(g-1))),s=ymd(n),k=b+"/"+s;P.dl.veri={k,b,s};
  try{const [r]=await Promise.all([rpc("rapor_doluluk",{p_bas:b,p_son:s}),masaListesiYukle(true)]);if(P.dl.veri.k===k)P.dl.veri={k,b,s,r:r||{}}}
  catch(e){if(P.dl.veri.k===k)P.dl.veri={k,b,s,hata:e.message}}
}
// Ayarlar'daki çalışma saatlerinden, haftanın herhangi bir günü açık olan saatler (0-23)
function acikSaatler(){
  const st=ayar().saatler||{},k=new Set(),dk=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(t||"");return m?(+m[1])*60+(+m[2]):null};
  Object.values(st).forEach(x=>{if(!x||!x.acik)return;let b=dk(x.bas),e=dk(x.bit);if(b==null||e==null)return;if(e<=b)e+=1440;
    for(let m=Math.floor(b/60)*60;m<e;m+=60)k.add((m/60)%24)});
  return k;
}
sayfa("doluluk",{baslik:"Doluluk analizi",ikon:"doluluk",roller:["yonetici"],yetki:"rapor",
 yukle:dolulukYukle,
 ciz:()=>{
  const v=P.dl.veri;
  const ml=D.masaListesi||[],simdi=ml.filter(m=>m.acilis_id||masaOzeti(m.no).os.length).length;
  const ust=`<div class="sayfa-bas"><div><h2>Doluluk analizi</h2><p>Masaların hangi gün ve saatte dolu olduğu, oturma süresi ve masa devri. Masada QR ile açılıp en az bir sipariş verilen oturumlardan hesaplanır.</p></div>
   <a class="btn" href="#salon">${ik("salon")}Şu an: ${simdi} / ${ml.length||"—"} masa dolu</a></div>
   <div class="araclar"><div class="cipler">${[["7","Son 7 gün"],["30","Son 30 gün"],["90","Son 90 gün"]].map(c=>`<button class="cip${P.dl.aralik===c[0]?" on":""}" data-e="dlAralik" data-a="${c[0]}">${c[1]}</button>`).join("")}</div><span class="sag not">${v&&v.b?`${tarih(yerel(v.b))} – ${tarih(yerel(v.s))}`:""}</span></div>`;
  if(!v||!v.r)return ust+(v&&v.hata?bosDurum("uyari","Yüklenemedi",esc(v.hata)):yukleniyor("Doluluk hesaplanıyor…"));
  const r=v.r,ms=+r.masa_sayisi||0,gn=r.gunler||{},hc=r.hucre||[],ac=r.acilis||{},gunSay=+r.gun_sayisi||1;
  if(!ms)return ust+bosDurum("qr","Henüz masa yok","Masalar ve QR kodları sayfasından masa ekleyin.");
  if(!(+ac.sayi))return ust+`<div class="kart">${bosDurum("doluluk","Bu aralıkta masa açılışı yok","Müşteriler QR ile sipariş verdikçe doluluk haritası burada oluşur.")}</div>`;
  const hucre={};hc.forEach(h=>{hucre[h.g+"-"+h.s]=h});
  const aktif=hc.filter(h=>+h.dk>0||+h.siparis>0).map(h=>+h.s),acik=acikSaatler();
  const s0=Math.min(...(acik.size?[...acik]:[9]),...aktif),s1=Math.max(...(acik.size?[...acik]:[22]),...aktif),saatler=[];for(let s=s0;s<=s1;s++)saatler.push(s);
  const satir=[1,2,3,4,5,6,0];
  const dol=(g,s)=>{const h=hucre[g+"-"+s],n=+gn[g]||0;return h&&n?Math.min(100,(+h.dk||0)/(ms*60*n)*100):0};
  const deger=satir.map(g=>saatler.map(s=>dol(g,s)));
  const saatlik=saatler.map(s=>{const dk=satir.reduce((t,g)=>t+(+((hucre[g+"-"+s]||{}).dk)||0),0);return {s,o:Math.min(100,dk/(ms*60*gunSay)*100),masa:dk/60/gunSay,ciro:satir.reduce((t,g)=>t+(+((hucre[g+"-"+s]||{}).ciro)||0),0)}});
  const genelS=acik.size?saatlik.filter(x=>acik.has(x.s)):saatlik,genel=genelS.length?genelS.reduce((t,x)=>t+x.o,0)/genelS.length:0;
  let tepe={o:-1},hucreler=[];satir.forEach((g,ri)=>saatler.forEach((s,ci)=>{const o=deger[ri][ci];hucreler.push({g,s,o});if(o>tepe.o)tepe={g,s,o}}));
  const sakin=hucreler.filter(x=>x.o>0).sort((a,b)=>a.o-b.o)[0];
  const masalar=(r.masalar||[]).map(m=>Object.assign({},m,{saat:(+m.dk||0)/60})).sort((a,b)=>(+b.ciro||0)-(+a.ciro||0));
  const devir=(+ac.sayi)/ms/gunSay;
  return ust+`<div class="izgara i4">
    <div class="stat"><span class="et">${ik("doluluk")}Ortalama doluluk</span><span class="deger">%${say(genel,0)}</span><span class="alt">${acik.size?`Çalışma saatleri içinde (${genelS.length} saat)`:`${pad(s0)}:00–${s1===23?"24":pad(s1+1)}:00 arası`}, tüm günler</span></div>
    <div class="stat"><span class="et">${ik("salon")}Masa açılışı</span><span class="deger">${say(ac.sayi)}</span><span class="alt">Günde ${say(+ac.sayi/gunSay,1)} · masa devri ${say(devir,2)}/gün</span></div>
    <div class="stat"><span class="et">${ik("saat")}Ortalama oturma</span><span class="deger">${ac.ort_dk!=null?sure(+ac.ort_dk):"—"}</span><span class="alt">Ortanca ${ac.medyan_dk!=null?sure(+ac.medyan_dk):"—"}</span></div>
    <div class="stat"><span class="et">${ik("kisi")}Masa başına</span><span class="deger">${tl(ac.ort_tutar)}</span><span class="alt">${+ac.ort_kisi?`${say(ac.ort_kisi,1)} kişi · kişi başı ${tl((+ac.ort_tutar||0)/(+ac.ort_kisi))}`:"Kişi sayısı bilinmiyor"}</span></div></div>
   <div class="bosluk"></div>
   <div class="kart"><div class="kart-bas"><div><h3>Gün ve saate göre doluluk</h3><p>Her kutu, o gün ve saatte masaların ortalama yüzde kaçının dolu olduğunu gösterir</p></div>${isiLejant("Boş","%"+say(Math.max(...hucreler.map(x=>x.o)),0))}</div>
    ${grafik({tur:"isi",satirlar:satir.map(g=>GUNLER[g]),sutunlar:saatler,deger,aciklama:"Gün ve saate göre doluluk ısı haritası",
      ipucu:(ri,ci)=>{const g=satir[ri],s=saatler[ci],h=hucre[g+"-"+s]||{},n=+gn[g]||0;return `Doluluk: %${say(deger[ri][ci],0)}\nOrtalama dolu masa: ${say(n?(+h.dk||0)/60/n:0,1)} / ${ms}\nToplam ciro: ${tl(h.ciro||0)} (${n} ${GUNLER[g]})\nSipariş: ${h.siparis||0} · yeni masa: ${h.acilis||0}`},
      tablo:{basliklar:["Gün",...saatler.map(s=>pad(s)+":00")],satirlar:satir.map((g,ri)=>[GUNLER[g],...deger[ri].map(o=>"%"+say(o,0))])}})}
    <p class="not" style="margin-bottom:0">${tepe.o>0?`En yoğun: <b>${GUNLER[tepe.g]} ${pad(tepe.s)}:00–${pad((tepe.s+1)%24)}:00</b> (%${say(tepe.o,0)}).`:""}${sakin&&sakin!==tepe?` En sakin dolu saat: ${GUNLER[sakin.g]} ${pad(sakin.s)}:00 (%${say(sakin.o,0)}). Sakin saatlerde kampanya ya da menü önerisi düşünebilirsiniz.`:""}</p></div>
   <div class="bosluk"></div>
   <div class="izgara i21">
    <div class="kart"><div class="kart-bas"><div><h3>Saatlik ortalama doluluk</h3><p>Tüm günlerin ortalaması</p></div></div>
     ${grafik({tur:"cubuk",yukseklik:210,sol:44,veri:saatlik.map(x=>({etiket:pad(x.s),baslik:pad(x.s)+":00–"+pad((x.s+1)%24)+":00",d:[x.o],x})),seriAd:"Doluluk",bicim:v2=>"%"+say(v2,0),aciklama:"Saatlik ortalama doluluk",etiketGenislik:28,
       ipucu:d=>`Doluluk: %${say(d.x.o,0)}\nOrtalama dolu masa: ${say(d.x.masa,1)} / ${ms}\nGünlük ortalama ciro: ${tl(d.x.ciro/gunSay)}`})}</div>
    <div class="kart"><div class="kart-bas"><div><h3>En çok kazandıran masalar</h3><p>Toplam ciro</p></div></div>
     ${yatayCubuk(masalar.slice(0,10).map(m=>({ad:"Masa "+m.masa,deger:+m.ciro||0,ipucu:`${tl(m.ciro)} · ${m.acilis} açılış · ${say(m.saat,1)} saat dolu`})),tlk)}</div>
   </div><div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>Masa bazında</h3><p>Açılış, dolu kalma süresi ve saat başına ciro</p></div></div>
    <div class="tablo-kap"><table class="tablo"><thead><tr><th>Masa</th><th class="s">Açılış</th><th class="s">Dolu süre</th><th class="s">Doluluk</th><th class="s">Ciro</th><th class="s">Saat başına ciro</th><th class="s">Ort. oturma</th></tr></thead><tbody>${masalar.map(m=>`<tr><td><b>Masa ${esc(m.masa)}</b></td><td class="s">${m.acilis}</td><td class="s sik">${say(m.saat,1)} sa</td><td class="s">%${say(Math.min(100,(+m.dk||0)/(60*gunSay*(genelS.length||saatler.length))*100),0)}</td><td class="s sik">${tl(m.ciro)}</td><td class="s sik">${m.saat?tl((+m.ciro||0)/m.saat):"—"}</td><td class="s sik">${m.acilis?sure((+m.dk||0)/m.acilis):"—"}</td></tr>`).join("")}</tbody></table></div></div>
   <p class="not">Masa, ilk siparişle açılır; hesap kapanınca ya da son hareketten 30 dakika sonra boş sayılır. ${acik.size?`Ortalama doluluk Ayarlar'daki çalışma saatleri (${genelS.length} saat) üzerinden hesaplanır.`:`Ortalama doluluk ${saatler.length} saat üzerinden hesaplanır; Ayarlar'a çalışma saatlerinizi girerseniz yalnızca açık saatler sayılır.`}</p>`;
 }});
EYLEM.dlAralik=el=>{P.dl.aralik=el.dataset.a;ciz(true);dolulukYukle().then(()=>ciz(true))};

// =====================================================================
// HİZMET HIZI
// =====================================================================
P.hz={aralik:"30",veri:null,tumUrun:false};
async function hizmetYukle(){
  const n=new Date(),g=+P.hz.aralik,b=ymd(gunEkle(n,-(g-1))),s=ymd(n),k=b+"/"+s;P.hz.veri={k,b,s};
  try{const r=await rpc("rapor_hizmet",{p_bas:b,p_son:s});if(P.hz.veri.k===k)P.hz.veri={k,b,s,r:r||{}}}
  catch(e){if(P.hz.veri.k===k)P.hz.veri={k,b,s,hata:e.message}}
}
const dkY=v=>v==null||v===""||isNaN(+v)?"—":say(+v,+v<10?1:0)+" dk";
const ISTASYON={mutfak:"Mutfak",bar:"Bar"};
const saatAralik=h=>pad(h)+":00–"+pad((h+1)%24)+":00";
// Ortalama hedefe göre durum: renk tek başına değil, ikon ve yazıyla
const hedefRozet=(v,h)=>v==null||v===""?"":+v>h?`<span class="rozet kritik">${ik("uyari")}Hedef üstü</span>`:`<span class="rozet ok">${ik("tik")}Hedefte</span>`;
sayfa("hizmet",{baslik:"Hizmet hızı",ikon:"hiz",roller:["yonetici"],yetki:"rapor",
 yukle:hizmetYukle,
 ciz:()=>{
  const H=P.hz,v=H.veri;
  const ust=`<div class="sayfa-bas"><div><h2>Hizmet hızı</h2><p>Sipariş mutfakta ne kadar bekledi, ne kadar sürede hazırlandı, misafir toplam ne kadar bekledi ve garson çağrılarına ne kadar sürede yanıt verildi.</p></div>
   <div class="btn-grup"><button class="btn" data-e="hzHedef">${ik("ayar")}Hedefler</button><button class="btn" data-e="hzCsv" ${v&&v.r&&(v.r.urun||[]).length?"":"disabled"}>${ik("indir")}Ürün CSV</button></div></div>
   <div class="araclar"><div class="cipler">${[["7","Son 7 gün"],["30","Son 30 gün"],["90","Son 90 gün"]].map(c=>`<button class="cip${H.aralik===c[0]?" on":""}" data-e="hzAralik" data-a="${c[0]}">${c[1]}</button>`).join("")}</div><span class="sag not">${v&&v.b?`${tarih(yerel(v.b))} – ${tarih(yerel(v.s))}`:""}</span></div>`;
  if(!v||!v.r)return ust+(v&&v.hata?bosDurum("uyari","Yüklenemedi",esc(v.hata)):yukleniyor("Süreler hesaplanıyor…"));
  const r=v.r,sp=r.siparis||{},cg=r.cagri||{},hd=r.hedef||{},hh=+hd.hazirlik||15,hy=+hd.yanit||3;
  const olc=+sp.olculen||0,cOlc=+cg.olculen||0;
  if(!(+sp.n)&&!(+cg.n))return ust+`<div class="kart">${bosDurum("hiz","Bu aralıkta ölçülecek veri yok","Mutfakta siparişler “Başla” ve “Hazır” ile ilerledikçe, garsonlar çağrıları “Üstlen” ile aldıkça süreler burada oluşur.")}</div>`;
  // Üst sıra
  const k1=`<div class="stat"><span class="et">${ik("mutfak")}Ortalama hazırlık</span><span class="deger">${dkY(sp.hazirlik)}</span><span class="alt">${olc?`Ortanca ${dkY(sp.hazirlik_medyan)} · 10 siparişten 9'u ${dkY(sp.hazirlik_p90)} içinde<br>${hedefRozet(sp.hazirlik,hh)} ${say(+sp.hedef_ustu||0)} sipariş ${hh} dk hedefini aştı`:"Mutfakta “Hazır” işaretlenen sipariş yok"}</span></div>`;
  const k2=`<div class="stat"><span class="et">${ik("saat")}Mutfakta bekleme</span><span class="deger">${dkY(sp.bekleme)}</span><span class="alt">${sp.bekleme!=null?"Sipariş mutfağa düştü → hazırlığa başlandı":"Mutfakta “Başla” kullanılınca ölçülür"}</span></div>`;
  const k3=`<div class="stat"><span class="et">${ik("kisi")}Misafirin beklediği</span><span class="deger">${dkY(sp.toplam)}</span><span class="alt">Sipariş verildi → masaya geldi${sp.toplam_medyan!=null?` · ortanca ${dkY(sp.toplam_medyan)}`:""}${sp.servis!=null||+sp.onay_n?"<br>":""}${sp.servis!=null?`Hazırdan masaya ${dkY(sp.servis)}`:""}${sp.servis!=null&&+sp.onay_n?" · ":""}${+sp.onay_n?`garson onayı ${dkY(sp.onay)}`:""}</span></div>`;
  const k4=`<div class="stat"><span class="et">${ik("zil")}Çağrı yanıtı</span><span class="deger">${dkY(cg.yanit)}</span><span class="alt">${!(+cg.n)?"Bu aralıkta garson çağrısı yok":!cOlc?`${say(cg.n)} çağrı var; hiçbiri üstlenilmediği ya da kapatılmadığı için süre ölçülemedi`:`${say(cg.n)} çağrı${+cg.hesap?` (${say(cg.hesap)} hesap isteği)`:""} · ortanca ${dkY(cg.yanit_medyan)}<br>${hedefRozet(cg.yanit,hy)} ${say(+cg.hedef_ustu||0)} çağrı ${hy} dk hedefini aştı`}</span></div>`;
  // Saatlere göre (tek eksen: ikisi de dakika)
  const sv=(r.saat||[]).map(x=>Object.assign({},x,{saat:+x.saat}));
  let saatHtml="";
  if(sv.length){
    const s0=Math.min(...sv.map(x=>x.saat)),s1=Math.max(...sv.map(x=>x.saat)),sat=[];
    for(let h=s0;h<=s1;h++)sat.push(sv.find(x=>x.saat===h)||{saat:h,siparis:0,cagri:0,hazirlik:null,toplam:null,yanit:null});
    const yavas=sat.filter(x=>x.hazirlik!=null&&+x.siparis>=2).sort((a,b)=>b.hazirlik-a.hazirlik)[0];
    const yavasC=sat.filter(x=>x.yanit!=null&&+x.cagri>=2).sort((a,b)=>b.yanit-a.yanit)[0];
    const yogun=sat.slice().sort((a,b)=>(+b.siparis)-(+a.siparis))[0];
    saatHtml=`<div class="kart"><div class="kart-bas"><div><h3>Saatlere göre</h3><p>Her saatte ortalama hazırlık ve çağrıya yanıt süresi</p></div></div>
     ${grafik({tur:"cubuk",yukseklik:230,sol:52,seriler:[{ad:"Hazırlık",renk:S1},{ad:"Çağrı yanıtı",renk:S2}],veri:sat.map(x=>({etiket:pad(x.saat),baslik:saatAralik(x.saat),d:[+x.hazirlik||0,+x.yanit||0],x})),
       bicim:dkY,eksenBicim:d=>say(d,0)+" dk",etiketGenislik:28,aciklama:"Saatlere göre ortalama hazırlık ve çağrı yanıt süresi",
       ipucu:d=>`Hazırlık: ${dkY(d.x.hazirlik)} · ${say(d.x.siparis)} sipariş\nÇağrı yanıtı: ${dkY(d.x.yanit)} · ${say(d.x.cagri)} çağrı\nMisafirin beklediği: ${dkY(d.x.toplam)}`,
       tablo:{basliklar:["Saat","Sipariş","Hazırlık","Misafirin beklediği","Çağrı","Çağrı yanıtı"],satirlar:sat.map(x=>[saatAralik(x.saat),say(x.siparis),dkY(x.hazirlik),dkY(x.toplam),say(x.cagri),dkY(x.yanit)])}})}
     <p class="not" style="margin-bottom:0">${yogun&&+yogun.siparis?`En yoğun saat <b>${saatAralik(yogun.saat)}</b> (${say(yogun.siparis)} sipariş).`:""}${yavas?` Mutfak en yavaş <b>${saatAralik(yavas.saat)}</b> arasında (ortalama ${dkY(yavas.hazirlik)}).`:""}${yavasC?` Çağrılara en geç yanıt <b>${saatAralik(yavasC.saat)}</b> arasında (${dkY(yavasC.yanit)}).`:""}${yavas&&+yavas.hazirlik>hh?" Bu saatlerde ek personel ya da hazırlığı önceden yapılan ürünler süreyi kısaltabilir.":""}</p></div><div class="bosluk"></div>`;
  }
  // İstasyonlar
  const ist=r.istasyon||[];
  const istHtml=`<div class="kart sifir"><div class="kart-bas"><div><h3>İstasyonlar</h3><p>Kalem bazında hazırlık (başladı → kalem hazır)</p></div></div>
    ${ist.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>İstasyon</th><th class="s">Kalem</th><th class="s">Ortalama</th><th class="s">Ortanca</th><th class="s">10'da 9</th><th class="s">Hedef üstü</th></tr></thead><tbody>${ist.map(x=>`<tr><td><b>${esc(ISTASYON[x.istasyon]||x.istasyon)}</b>${+x.olculen<+x.kalem?`<span class="alt">${say(x.olculen)} kalemde ölçüldü</span>`:""}</td><td class="s">${say(x.kalem)}</td><td class="s sik">${dkY(x.ort)}</td><td class="s sik">${dkY(x.medyan)}</td><td class="s sik">${dkY(x.p90)}</td><td class="s">${+x.olculen?yuzde(+x.hedef_ustu||0,+x.olculen):"—"}</td></tr>`).join("")}</tbody></table></div>`:bosDurum("mutfak","Ölçülen kalem yok","")}</div>`;
  // Çağrılar özeti
  const cSat=[["Toplam çağrı",say(cg.n)],["Hesap isteği",say(cg.hesap)],["Üstlenilen",+cg.n?`${say(cg.ustlenilen)} (${yuzde(+cg.ustlenilen||0,+cg.n)})`:"—"],
    [`${hy} dk içinde yanıt`,cOlc?`${say(cOlc-(+cg.hedef_ustu||0))} (${yuzde(cOlc-(+cg.hedef_ustu||0),cOlc)})`:"—"],["10 çağrıdan 9'u",cg.yanit_p90!=null?dkY(cg.yanit_p90)+" içinde":"—"],
    ["Çağrı → gidildi",dkY(cg.kapanis)],["Kapanmamış",say(cg.acik)]];
  const cagriHtml=`<div class="kart sifir"><div class="kart-bas"><div><h3>Çağrılar</h3><p>Garson çağrısı ve hesap isteği</p></div></div>
    <div class="tablo-kap"><table class="tablo"><tbody>${cSat.map(x=>`<tr><td>${esc(x[0])}</td><td class="s sik"><b>${esc(x[1])}</b></td></tr>`).join("")}</tbody></table></div></div>`;
  // Ekip
  const pr=r.personel||[],onayVar=pr.some(p=>+p.onay||+p.ret);
  const ekipHtml=`<div class="kart sifir"><div class="kart-bas"><div><h3>Ekip</h3><p>Kim kaç çağrıyı üstlendi ve ne kadar sürede yanıt verdi${onayVar?", kaç siparişi onayladı":""}</p></div></div>
    ${pr.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Kişi</th><th class="s">Üstlendiği çağrı</th><th class="s">Ort. yanıt</th><th class="s">Kapattığı çağrı</th>${onayVar?`<th class="s">Onayladığı sipariş</th><th class="s">Reddettiği</th>`:""}</tr></thead><tbody>${pr.map(p=>`<tr><td><b>${esc(p.ad)}</b></td><td class="s">${say(p.ustlenen)}</td><td class="s sik">${dkY(p.yanit)}</td><td class="s">${say(p.kapatan)}</td>${onayVar?`<td class="s">${say(p.onay)}</td><td class="s">${+p.ret?say(p.ret):"—"}</td>`:""}</tr>`).join("")}</tbody></table></div>`:bosDurum("garson","Henüz kişi bazında kayıt yok","Garsonlar çağrıları “Üstlen” ile aldıkça ve siparişleri onayladıkça burada görünür.")}</div>`;
  // Ürünler (en yavaştan)
  const ur=r.urun||[],gor=H.tumUrun?ur:ur.slice(0,12);
  const urunHtml=`<div class="kart sifir"><div class="kart-bas"><div><h3>Ürünler</h3><p>En yavaş hazırlanandan başlayarak · ${say(ur.length)} ürün</p></div>${ur.length>12?`<button class="btn kucuk ince" data-e="hzTum">${H.tumUrun?"İlk 12'yi göster":"Tümünü göster"}</button>`:""}</div>
    ${ur.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>#</th><th>Ürün</th><th class="s">Kalem</th><th class="s">Ortalama</th><th class="s">Ortanca</th><th class="s">10'da 9</th></tr></thead><tbody>${gor.map((u,i)=>`<tr><td class="not">${i+1}</td><td><b>${esc(u.ad||("#"+u.urun_id))}</b><span class="alt">${esc(ISTASYON[u.istasyon]||u.istasyon||"")}${+u.olculen<+u.kalem?` · ${say(u.olculen)}/${say(u.kalem)} kalemde ölçüldü`:""}</span></td><td class="s">${say(u.kalem)}</td><td class="s sik">${dkY(u.ort)}${u.ort!=null&&+u.ort>hh?` <span class="rozet kritik">${ik("uyari")}hedef üstü</span>`:""}</td><td class="s sik">${dkY(u.medyan)}</td><td class="s sik">${dkY(u.p90)}</td></tr>`).join("")}</tbody></table></div>`:bosDurum("menu","Ölçülen ürün yok","")}</div>`;
  return ust+`<div class="izgara i4">${k1}${k2}${k3}${k4}</div><div class="bosluk"></div>${saatHtml}
   <div class="izgara i2 hizala">${istHtml}${cagriHtml}</div><div class="bosluk"></div>${ekipHtml}<div class="bosluk"></div>${urunHtml}
   <p class="not">Süreler mutfak ve garson ekranındaki işaretlerden hesaplanır. Bekleme: sipariş mutfağa düştü → “Başla”. Hazırlık: “Başla” → “Hazır” (ürünlerde, mutfağın kalemi işaretlediği an). Misafirin beklediği: sipariş verildi → “Servis edildi” (yoksa “Hazır”). Onaylı siparişlerde mutfak süresi garson onayından başlar. Çağrı yanıtı: çağrı geldi → biri “Üstlen”e bastı (üstlenilmeden kapatıldıysa kapanış anı). İptal edilen siparişler ve 4 saati aşan ölçümler sayılmaz. Hedefler: hazırlık ${hh} dk, çağrı yanıtı ${hy} dk.</p>`;
 }});
EYLEM.hzAralik=el=>{P.hz.aralik=el.dataset.a;ciz(true);hizmetYukle().then(()=>ciz(true))};
EYLEM.hzTum=()=>{P.hz.tumUrun=!P.hz.tumUrun;ciz(true)};
EYLEM.hzCsv=()=>{const v=P.hz.veri;if(!v||!v.r)return;const b=x=>x==null?"":x;
  csv(`paceqr-hizmet-urunler-${v.b}_${v.s}.csv`,[["urun_id","urun","istasyon","kalem","olculen","ort_dk","ortanca_dk","p90_dk"]].concat((v.r.urun||[]).map(u=>[u.urun_id,u.ad||"",u.istasyon||"",u.kalem,u.olculen,b(u.ort),b(u.medyan),b(u.p90)])))};
EYLEM.hzHedef=()=>{const a=ayar();
  modal(`<h3>Hizmet hedefleri</h3><p class="alt-yazi">Hizmet hızı raporu ve garson ekranındaki “gecikti” uyarısı bu sürelere göre çalışır. Boş bırakırsanız varsayılan kullanılır.</p>
   <div class="form2"><div class="alan"><label class="et" for="hzHH">Hazırlık hedefi (dakika)</label><input id="hzHH" type="number" min="1" max="240" step="1" inputmode="numeric" value="${esc(a.hedef_hazirlik==null?"":a.hedef_hazirlik)}" placeholder="15"></div>
    <div class="alan"><label class="et" for="hzHY">Çağrı yanıt hedefi (dakika)</label><input id="hzHY" type="number" min="1" max="60" step="1" inputmode="numeric" value="${esc(a.hedef_yanit==null?"":a.hedef_yanit)}" placeholder="3"></div></div>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" data-e="hzHedefKaydet">Kaydet</button></div>`);
};
EYLEM.hzHedefKaydet=async el=>{
  const hh=$("hzHH").value.trim(),hy=$("hzHY").value.trim();
  if(hh!==""&&!(+hh>=1&&+hh<=240)){bildir("Hazırlık hedefi 1 ile 240 dakika arasında olmalı",true);return}
  if(hy!==""&&!(+hy>=1&&+hy<=60)){bildir("Çağrı yanıt hedefi 1 ile 60 dakika arasında olmalı",true);return}
  try{
    await islem(el,()=>rpc("isletme_ayar_kaydet",{p_ayarlar:{hedef_hazirlik:hh===""?null:Math.round(+hh),hedef_yanit:hy===""?null:Math.round(+hy)}}),"Hedefler kaydedildi");
    await isletmeTazele();modalKapat();P.hz.veri=null;ciz(true);await hizmetYukle();ciz(true);
  }catch(e){}
};

// =====================================================================
// ÇALIŞANLAR VE MAAŞLAR
// =====================================================================
P.cl={sekme:"liste",ay:buAy(),liste:null,odeme:null,hesaplar:null,ayk:null,pasif:false};
const MAAS_TIP={aylik:"Aylık",gunluk:"Günlük",saatlik:"Saatlik"};
const MAAS_TUR={maas:"Maaş",avans:"Avans",prim:"Prim",mesai:"Fazla mesai",kesinti:"Kesinti",diger:"Diğer ödeme"};
const POZISYON=["Müdür","Şef","Aşçı","Aşçı yardımcısı","Garson","Komi","Barista","Kasiyer","Bulaşıkçı","Temizlik","Kurye"];
async function calisanYukle(){
  const ay=P.cl.ay;
  try{const [l,o,h]=await Promise.all([sorgu(C.sb.from("calisanlar").select("*").eq("isletme_id",C.isletmeId).order("ad")),
      sorgu(C.sb.from("maas_odemeleri").select("*").eq("isletme_id",C.isletmeId).eq("donem",ay).order("tarih",{ascending:false})),
      P.cl.hesaplar?Promise.resolve(P.cl.hesaplar):rpc("personel_listesi").catch(()=>[])]);
    P.cl.liste=l||[];P.cl.odeme=o||[];P.cl.ayk=ay;P.cl.hesaplar=h||[]}
  catch(e){hataGoster(e);P.cl.liste=P.cl.liste||[];P.cl.odeme=P.cl.odeme||[]}
}
function bordro(c){
  const o=(P.cl.odeme||[]).filter(x=>x.calisan_id===c.id),t=k=>topla(o.filter(x=>x.tur===k),"tutar");
  const baz=c.maas_tipi==="aylik"&&c.maas!=null?+c.maas:null,odenen=t("maas")+t("avans"),ek=t("prim")+t("mesai")+t("diger"),kes=t("kesinti");
  const kalan=baz==null?null:Math.max(0,baz-kes-odenen);
  let durum=baz==null?(odenen+ek>0?"kayit":"yok"):kalan<=0.001?"odendi":odenen>0?"kismen":"odenmedi";
  if((durum==="odenmedi"||durum==="kismen")&&P.cl.ay===buAy()&&c.odeme_gunu&&new Date().getDate()>+c.odeme_gunu)durum="gecikti";
  return {o,baz,odenen,ek,kes,kalan,durum,toplam:odenen+ek};
}
const BD={odendi:["Ödendi","ok"],kismen:["Kısmen ödendi","bilgi"],odenmedi:["Ödenmedi",""],gecikti:["Ödeme günü geçti","uyari"],kayit:["Ödeme girildi",""],yok:["Ödeme yok",""]};
sayfa("calisanlar",{baslik:"Çalışanlar ve maaşlar",ikon:"calisan",roller:["yonetici"],
 yukle:calisanYukle,
 ciz:()=>{
  const L=P.cl;if(!L.liste)return yukleniyor();
  const aktif=L.liste.filter(c=>c.aktif),gor=L.pasif?L.liste:aktif;
  const bordroL=L.liste.filter(c=>c.aktif||(L.odeme||[]).some(o=>o.calisan_id===c.id)).map(c=>({c,b:bordro(c)}));
  const yuk=topla(aktif.filter(c=>c.maas_tipi==="aylik"),"maas"),odenen=topla(L.odeme||[],x=>x.tur==="kesinti"?0:x.tutar),kalan=topla(bordroL,x=>x.b.kalan||0);
  const hesapAd=id=>{const h=(L.hesaplar||[]).find(x=>x.user_id===id);return h?h.email:""};
  const ust=`<div class="sayfa-bas"><div><h2>Çalışanlar ve maaşlar</h2><p>Çalışan kartları, maaş bilgisi ve aylık ödeme takibi. Girilen her maaş, avans, prim ve mesai ödemesi gelir-gider tablosuna gider olarak da yazılır.</p></div>
   <div class="btn-grup"><button class="btn" data-e="clCsv">${ik("indir")}CSV</button><button class="btn" data-e="clOde" ${aktif.length?"":"disabled"}>${ik("odeme")}Ödeme gir</button><button class="btn ana" data-e="clYeni">${ik("arti")}Çalışan ekle</button></div></div>
   <div class="izgara i4">
    <div class="stat"><span class="et">${ik("calisan")}Aktif çalışan</span><span class="deger">${aktif.length}</span><span class="alt">${L.liste.length-aktif.length?`${L.liste.length-aktif.length} ayrılan`:"Ayrılan yok"}</span></div>
    <div class="stat"><span class="et">${ik("finans")}Aylık maaş yükü</span><span class="deger">${tl(yuk)}</span><span class="alt">Aylık maaşlı çalışanların toplamı</span></div>
    <div class="stat"><span class="et">${ik("odeme")}${ayAd(L.ay)} ödenen</span><span class="deger">${tl(odenen)}</span><span class="alt">${(L.odeme||[]).length} ödeme kaydı</span></div>
    <div class="stat"><span class="et">${ik("saat")}Kalan maaş</span><span class="deger">${tl(kalan)}</span><span class="alt">${bordroL.filter(x=>x.b.durum==="gecikti").length?`<span class="rozet uyari">${bordroL.filter(x=>x.b.durum==="gecikti").length} kişinin ödeme günü geçti</span>`:"Aylık maaşlılarda"}</span></div></div>
   <div class="bosluk"></div>
   <div class="sekmeler" role="tablist">${[["liste","Çalışanlar",aktif.length],["bordro","Maaş takibi",null]].map(t=>`<button role="tab" class="${L.sekme===t[0]?"on":""}" data-e="clSekme" data-s="${t[0]}">${t[1]}${t[2]!=null?`<span class="say">${t[2]}</span>`:""}</button>`).join("")}</div>`;
  if(L.sekme==="liste"){
    return ust+`<div class="araclar"><label class="secim"><input type="checkbox" data-d="clPasif" ${L.pasif?"checked":""}> İşten ayrılanları da göster</label></div>
     ${gor.length?`<div class="kart sifir"><div class="tablo-kap"><table class="tablo"><thead><tr><th>Çalışan</th><th>Telefon</th><th>İşe giriş</th><th class="s">Maaş</th><th class="s">Ödeme günü</th><th>Panel hesabı</th><th>Durum</th><th></th></tr></thead><tbody>${gor.map(c=>`<tr><td><button type="button" class="urun-ad bos-dugme" data-e="clDuzen" data-id="${esc(c.id)}"><span class="ph">${esc((c.ad||"?").charAt(0).toLocaleUpperCase("tr"))}</span><span><b>${esc(c.ad)}</b><span class="alt">${esc(c.pozisyon||"—")}</span></span></button></td>
       <td class="sik">${c.telefon?`<a href="tel:${esc(String(c.telefon).replace(/[^0-9+]/g,""))}">${esc(c.telefon)}</a>`:"—"}</td><td class="sik">${c.ise_giris?tarih(yerel(c.ise_giris)):"—"}</td>
       <td class="s sik">${c.maas!=null?`${tl(c.maas)} <span class="alt">${MAAS_TIP[c.maas_tipi]||""}</span>`:"—"}</td><td class="s">${c.odeme_gunu?`Ayın ${c.odeme_gunu}. günü`:"—"}</td>
       <td>${c.user_id?esc(hesapAd(c.user_id)||"Bağlı"):`<span class="not">Yok</span>`}</td><td>${c.aktif?`<span class="rozet ok">Çalışıyor</span>`:`<span class="rozet">Ayrıldı${c.cikis?" · "+tarih(yerel(c.cikis)):""}</span>`}</td>
       <td class="s sik">${c.aktif?`<button class="btn kucuk" data-e="clOde" data-id="${esc(c.id)}">Ödeme gir</button> `:""}<button class="btn kucuk ince ikon" data-e="clDuzen" data-id="${esc(c.id)}" aria-label="Düzenle">${ik("kalem")}</button></td></tr>`).join("")}</tbody></table></div></div>`
     :`<div class="kart">${bosDurum("calisan","Henüz çalışan eklenmedi","Çalışanlarınızı ekleyin; maaş ve avans ödemelerini aylık takip edin.",`<button class="btn ana" data-e="clYeni">${ik("arti")}Çalışan ekle</button>`)}</div>`}
     <p class="not">Çalışan kartı panele giriş hesabından ayrıdır: maaş takibi için herkesi ekleyebilirsiniz. Panele girmesi gerekenleri <a href="#kullanicilar">Kullanıcılar</a> sayfasından davet edin.</p>`;
  }
  return ust+`<div class="araclar">${donemSecici(L.ay,"clAy",false)}${L.ay!==buAy()?`<button class="btn kucuk ince" data-e="clBuAy">Bu aya dön</button>`:""}</div>
   ${L.ayk!==L.ay?yukleniyor():bordroL.length?`<div class="kart sifir"><div class="tablo-kap"><table class="tablo"><thead><tr><th>Çalışan</th><th class="s">Aylık maaş</th><th class="s">Ödenen (maaş + avans)</th><th class="s">Prim, mesai</th><th class="s">Kesinti</th><th class="s">Kalan</th><th>Durum</th><th></th></tr></thead><tbody>${bordroL.map(({c,b})=>`<tr><td><b>${esc(c.ad)}</b><span class="alt">${esc(c.pozisyon||"")}${c.odeme_gunu?` · ödeme günü ${c.odeme_gunu}`:""}</span></td>
     <td class="s sik">${b.baz!=null?tl(b.baz):`<span class="not">${c.maas!=null?tl(c.maas)+" "+(MAAS_TIP[c.maas_tipi]||"").toLocaleLowerCase("tr"):"—"}</span>`}</td><td class="s sik">${tl(b.odenen)}</td><td class="s sik">${b.ek?tl(b.ek):"—"}</td><td class="s sik">${b.kes?"−"+tl(b.kes):"—"}</td><td class="s sik"><b>${b.kalan==null?"—":tl(b.kalan)}</b></td>
     <td>${(([t,s])=>`<span class="rozet ${s}">${t}</span>`)(BD[b.durum])}</td><td class="s sik">${c.aktif?`<button class="btn kucuk ${b.kalan>0?"ana":""}" data-e="clOde" data-id="${esc(c.id)}" ${b.kalan>0?`data-tutar="${b.kalan}"`:""}>Ödeme gir</button>`:""}</td></tr>`).join("")}</tbody>
     <tfoot><tr><td>Toplam</td><td class="s">${tl(topla(bordroL,x=>x.b.baz||0))}</td><td class="s">${tl(topla(bordroL,x=>x.b.odenen))}</td><td class="s">${tl(topla(bordroL,x=>x.b.ek))}</td><td class="s">${tl(topla(bordroL,x=>x.b.kes))}</td><td class="s">${tl(kalan)}</td><td colspan="2"></td></tr></tfoot></table></div></div>`
   :`<div class="kart">${bosDurum("calisan","Bu ay için kayıt yok","Önce çalışan ekleyin.")}</div>`}
   <div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>${ayAd(L.ay)} ödemeleri</h3><p>Her kayıt gelir-gider tablosuna "Personel maaşları" gideri olarak da yazılır (kesinti hariç)</p></div></div>
    ${(L.odeme||[]).length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>Çalışan</th><th>Tür</th><th>Yöntem</th><th>Açıklama</th><th class="s">Tutar</th><th></th></tr></thead><tbody>${L.odeme.map(o=>{const c=L.liste.find(x=>x.id===o.calisan_id)||{};return `<tr><td class="sik">${tarih(yerel(o.tarih))}</td><td>${esc(c.ad||"—")}</td><td><span class="rozet ${o.tur==="kesinti"?"":"bilgi"}">${esc(MAAS_TUR[o.tur]||o.tur)}</span></td><td>${esc(o.yontem||"—")}</td><td class="not">${esc(o.aciklama||"")}</td><td class="s sik"><b>${o.tur==="kesinti"?"−":""}${tl(o.tutar)}</b></td><td class="s"><button class="btn kucuk ince ikon" data-e="clOdemeSil" data-id="${esc(o.id)}" aria-label="Sil">${ik("cop")}</button></td></tr>`}).join("")}</tbody></table></div>`:bosDurum("odeme","Bu ay ödeme girilmedi","")}</div>
   <p class="not">Bu takip işletme içi kayıt içindir. SGK, vergi ve resmi bordro için muhasebecinizin hesabı esastır.</p>`;
 }});
EYLEM.clSekme=el=>{P.cl.sekme=el.dataset.s;ciz(true)};
DEGIS.clPasif=el=>{P.cl.pasif=el.checked;ciz(true)};
EYLEM.clAy=el=>{P.cl.ay=ayEkle(P.cl.ay,+el.dataset.n);ciz(true);calisanYukle().then(()=>ciz(true))};
EYLEM.clBuAy=()=>{P.cl.ay=buAy();ciz(true);calisanYukle().then(()=>ciz(true))};
EYLEM.clYeni=()=>calisanModal(null);
EYLEM.clDuzen=el=>{const c=(P.cl.liste||[]).find(x=>x.id===el.dataset.id);if(c)calisanModal(c)};
EYLEM.clOde=el=>maasModal(el.dataset.id,el.dataset.tutar);
EYLEM.clOdemeSil=el=>{const o=(P.cl.odeme||[]).find(x=>x.id===el.dataset.id);if(!o)return;const c=(P.cl.liste||[]).find(x=>x.id===o.calisan_id)||{};
  onay("Ödeme kaydı silinsin mi?",`${c.ad||""} · ${MAAS_TUR[o.tur]||o.tur} · ${tl(o.tutar)}. Gelir-gider tablosundaki karşılığı da silinir.`,"Sil",async()=>{await sorgu(C.sb.from("maas_odemeleri").delete().eq("id",o.id));bildir("Ödeme kaydı silindi");await calisanYukle();ciz(true)})};
EYLEM.clCsv=()=>{const L=P.cl;csv(`paceqr-calisanlar-${L.ay}.csv`,[["ad","pozisyon","telefon","eposta","ise_giris","cikis","maas_tipi","maas","odeme_gunu","durum","donem","odenen_maas_avans","prim_mesai","kesinti","kalan"]]
  .concat((L.liste||[]).map(c=>{const b=bordro(c);return [c.ad,c.pozisyon||"",c.telefon||"",c.eposta||"",c.ise_giris||"",c.cikis||"",MAAS_TIP[c.maas_tipi]||"",c.maas==null?"":c.maas,c.odeme_gunu||"",c.aktif?"çalışıyor":"ayrıldı",L.ay,b.odenen,b.ek,b.kes,b.kalan==null?"":b.kalan]})))};
function calisanModal(c){
  const yeni=!c;c=c||{ad:"",pozisyon:"",telefon:"",eposta:"",user_id:null,ise_giris:ymd(new Date()),cikis:null,maas_tipi:"aylik",maas:"",odeme_gunu:"",notlar:"",aktif:true};
  const hs=P.cl.hesaplar||[];
  const m=modal(`<h3>${yeni?"Çalışan ekle":"Çalışanı düzenle"}</h3>
   <div class="form2"><div class="alan"><label class="et" for="caA">Ad soyad</label><input id="caA" maxlength="80" value="${esc(c.ad)}"></div>
    <div class="alan"><label class="et" for="caP">Pozisyon</label><input id="caP" list="caPL" maxlength="60" value="${esc(c.pozisyon||"")}" autocomplete="off"><datalist id="caPL">${POZISYON.map(p=>`<option value="${esc(p)}">`).join("")}</datalist></div></div>
   <div class="form2"><div class="alan"><label class="et" for="caT">Telefon</label><input id="caT" type="tel" maxlength="30" value="${esc(c.telefon||"")}"></div>
    <div class="alan"><label class="et" for="caE">E-posta</label><input id="caE" type="email" maxlength="120" value="${esc(c.eposta||"")}"></div></div>
   <div class="form3"><div class="alan"><label class="et" for="caMT">Maaş tipi</label><select id="caMT">${Object.entries(MAAS_TIP).map(([k,v])=>`<option value="${k}" ${c.maas_tipi===k?"selected":""}>${v}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="caM">Tutar (₺, net)</label><input id="caM" type="number" min="0" step="0.01" value="${esc(c.maas==null?"":c.maas)}"></div>
    <div class="alan"><label class="et" for="caG">Ödeme günü</label><input id="caG" type="number" min="1" max="31" value="${esc(c.odeme_gunu||"")}" placeholder="Örn. 5"></div></div>
   <div class="form3"><div class="alan"><label class="et" for="caI">İşe giriş</label><input id="caI" type="date" value="${esc(c.ise_giris||"")}"></div>
    <div class="alan"><label class="et" for="caC">Çıkış tarihi</label><input id="caC" type="date" value="${esc(c.cikis||"")}"></div>
    <div class="alan"><label class="et" for="caU">Panel hesabı</label><select id="caU"><option value="">Bağlı değil</option>${hs.map(h=>`<option value="${esc(h.user_id)}" ${c.user_id===h.user_id?"selected":""}>${esc(h.email)}</option>`).join("")}</select></div></div>
   <div class="alan"><label class="et" for="caN">Notlar</label><textarea id="caN" rows="2" maxlength="500" placeholder="Örn. izin günleri, IBAN için muhasebeye bakın">${esc(c.notlar||"")}</textarea></div>
   <label class="anahtar"><input type="checkbox" id="caAk" ${c.aktif?"checked":""}><i></i><span>Çalışıyor <span class="not">(kapatırsanız "işten ayrıldı" sayılır, geçmiş korunur)</span></span></label>
   <p class="hata-yazi" id="caH" role="alert"></p>
   <div class="modal-alt">${yeni?"":`<button class="btn tehlike" id="caSil" style="margin-right:auto">${ik("cop")}Sil</button>`}<button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="caKaydet">${yeni?"Ekle":"Kaydet"}</button></div>`,{genis:true});
  const q=id=>m.querySelector("#"+id),yaz=t=>{q("caH").textContent=t||""};
  q("caAk").onchange=e=>{if(!e.target.checked&&!q("caC").value)q("caC").value=ymd(new Date())};
  q("caKaydet").onclick=async e=>{
    const ad=q("caA").value.trim(),maasS=q("caM").value,gun=q("caG").value;
    if(!ad){yaz("Ad soyad yazın.");return}if(maasS!==""&&!(+maasS>=0)){yaz("Maaş tutarı geçersiz.");return}if(gun!==""&&!(+gun>=1&&+gun<=31)){yaz("Ödeme günü 1 ile 31 arasında olmalı.");return}
    const k={ad,pozisyon:q("caP").value.trim()||null,telefon:q("caT").value.trim()||null,eposta:q("caE").value.trim()||null,maas_tipi:q("caMT").value,maas:maasS===""?null:Math.round(+maasS*100)/100,
      odeme_gunu:gun===""?null:Math.round(+gun),ise_giris:q("caI").value||null,cikis:q("caC").value||null,user_id:q("caU").value||null,notlar:q("caN").value.trim()||null,aktif:q("caAk").checked};
    e.target.disabled=true;
    try{if(yeni)await sorgu(C.sb.from("calisanlar").insert(Object.assign({isletme_id:C.isletmeId},k)));else await sorgu(C.sb.from("calisanlar").update(k).eq("id",c.id));
      modalKapat();bildir(yeni?`${ad} eklendi`:`${ad} kaydedildi`);await calisanYukle();ciz(true)}catch(er){e.target.disabled=false;yaz(er.message)}
  };
  const sil=q("caSil");if(sil)sil.onclick=async()=>{
    try{const r=await C.sb.from("maas_odemeleri").select("id",{count:"exact",head:true}).eq("calisan_id",c.id);if(r.error)throw new Error(C.hataMesaji(r.error));
      if(r.count>0){yaz(`${c.ad} için ${r.count} ödeme kaydı var; geçmiş kaybolmasın diye silinemez. "Çalışıyor" anahtarını kapatarak işten ayrıldı olarak işaretleyin.`);return}
      onay("Çalışan silinsin mi?",`${c.ad} kalıcı olarak silinir.`,"Sil",async()=>{await sorgu(C.sb.from("calisanlar").delete().eq("id",c.id));bildir("Çalışan silindi");await calisanYukle();ciz(true)})}catch(er){yaz(er.message)}
  };
}
function maasModal(id,tutar){
  const L=P.cl,aktif=(L.liste||[]).filter(c=>c.aktif);if(!aktif.length){bildir("Önce çalışan ekleyin",true);return}
  let tur="maas";
  const m=modal(`<h3>Ödeme gir</h3><p class="alt-yazi">Maaş, avans, prim, fazla mesai ya da kesinti. Kesinti dışındaki ödemeler gelir-gider tablosuna gider olarak yazılır.</p>
   <div class="alan"><label class="et" for="moC">Çalışan</label><select id="moC">${aktif.map(c=>`<option value="${esc(c.id)}" ${c.id===id?"selected":""}>${esc(c.ad)}${c.pozisyon?" · "+esc(c.pozisyon):""}</option>`).join("")}</select></div>
   <div class="alan"><span class="et">Tür</span><div class="cipler" id="moT">${Object.entries(MAAS_TUR).map(([k,v])=>`<button type="button" class="cip${k===tur?" on":""}" data-t="${k}">${v}</button>`).join("")}</div></div>
   <div class="form3"><div class="alan"><label class="et" for="moU">Tutar (₺)</label><input id="moU" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(tutar?Math.round(+tutar*100)/100:"")}"></div>
    <div class="alan"><label class="et" for="moD">Dönem</label><input id="moD" type="month" value="${esc(L.ay)}"></div>
    <div class="alan"><label class="et" for="moTa">Ödeme tarihi</label><input id="moTa" type="date" value="${esc(ymd(new Date()))}"></div></div>
   <div class="form2"><div class="alan"><label class="et" for="moY">Yöntem</label><select id="moY">${["Havale / EFT","Nakit","Diğer"].map(y=>`<option>${y}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="moA">Açıklama</label><input id="moA" maxlength="200" placeholder="İsteğe bağlı"></div></div>
   <p class="ipucu" id="moBilgi"></p><p class="hata-yazi" id="moH" role="alert"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="moB">Kaydet</button></div>`);
  const q=x=>m.querySelector("#"+x);
  const bilgi=()=>{const c=(L.liste||[]).find(x=>x.id===q("moC").value);if(!c){q("moBilgi").textContent="";return}const b=bordro(c);
    q("moBilgi").innerHTML=c.maas_tipi==="aylik"&&c.maas!=null?`${esc(c.ad)}: aylık ${tl(c.maas)} · ${ayAd(L.ay)} ödenen ${tl(b.odenen)}${b.kes?` · kesinti ${tl(b.kes)}`:""} · kalan <b>${tl(b.kalan)}</b>`:`${esc(c.ad)}: ${c.maas!=null?tl(c.maas)+" "+(MAAS_TIP[c.maas_tipi]||"").toLocaleLowerCase("tr"):"maaş bilgisi girilmemiş"} · ${ayAd(L.ay)} toplam ödeme ${tl(b.toplam)}`};
  q("moC").onchange=()=>{bilgi();const c=(L.liste||[]).find(x=>x.id===q("moC").value);if(c&&tur==="maas"){const b=bordro(c);q("moU").value=b.kalan>0?Math.round(b.kalan*100)/100:""}};bilgi();if(!tutar)q("moC").onchange();
  q("moT").onclick=e=>{const b=e.target.closest("[data-t]");if(!b)return;tur=b.dataset.t;m.querySelectorAll("#moT .cip").forEach(c=>c.classList.toggle("on",c===b))};
  q("moB").onclick=async e=>{
    const u=+q("moU").value,d=q("moD").value,ta=q("moTa").value,y=q("moH");
    if(!(u>0)){y.textContent="Tutar 0'dan büyük olmalı.";return}if(!/^\d{4}-\d{2}$/.test(d)){y.textContent="Dönemi seçin.";return}if(!ta){y.textContent="Tarihi seçin.";return}
    e.target.disabled=true;
    try{await sorgu(C.sb.from("maas_odemeleri").insert({isletme_id:C.isletmeId,calisan_id:q("moC").value,donem:d,tur,tutar:Math.round(u*100)/100,tarih:ta,yontem:q("moY").value,aciklama:q("moA").value.trim()||null}));
      modalKapat();bildir(`${MAAS_TUR[tur]} kaydedildi${tur==="kesinti"?"":"; gider olarak da yazıldı"}`);if(d!==P.cl.ay)P.cl.ay=d;P.cl.sekme="bordro";await calisanYukle();if(P.aktif==="calisanlar")ciz(true);else git("calisanlar")}
    catch(er){e.target.disabled=false;y.textContent=er.message}
  };
}

// =====================================================================
// HESAP VE ABONELİK
// =====================================================================
P.hs={odeme:null,talep:null};
const AB_DURUM={pilot:["Pilot","bilgi"],deneme:["Deneme","uyari"],aktif:["Aktif","ok"],gecikmede:["Ödeme gecikti","uyari"],askida:["Askıda","kritik"],iptal:["İptal","koyu"]};
const ABO_ODEME={bekliyor:["Bekliyor","uyari"],odendi:["Ödendi","ok"],iade:["İade","bilgi"],iptal:["İptal",""]};
const TALEP={yeni:["Gönderildi","bilgi"],goruldu:["İnceleniyor","uyari"],tamam:["Tamamlandı","ok"],red:["Reddedildi",""]};
async function hesapYukle(){
  if(!yonetici())return;
  try{const [,o,t]=await Promise.all([abonelikYukle(),sorgu(C.sb.from("abonelik_odemeleri").select("*").eq("isletme_id",C.isletmeId).order("tarih",{ascending:false}).limit(60)),sorgu(C.sb.from("abonelik_talepleri").select("*").eq("isletme_id",C.isletmeId).order("olusturma",{ascending:false}).limit(30))]);
    P.hs.odeme=o||[];P.hs.talep=t||[]}
  catch(e){console.warn(e);P.hs.odeme=P.hs.odeme||[];P.hs.talep=P.hs.talep||[]}
}
const ucretYazi=p=>p.aylik_ucret!=null?`${tl(p.aylik_ucret)}<span class="not" style="font-size:13px;font-weight:600"> / ay</span>`:p.kod==="pilot"?"Ücretsiz":"Teklif ile";
sayfa("hesap",{baslik:"Hesabım ve abonelik",ikon:"hesap",
 yukle:hesapYukle,
 ciz:()=>{
  const u=P.kullanici||{},a=P.abonelik,pl=P.planlar||[],rol=C.rol;
  const profil=`<div class="kart"><div class="kart-bas"><div><h3>Profil</h3><p>Giriş bilgileriniz</p></div></div>
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px"><span class="avatar" style="width:52px;height:52px;font-size:20px">${esc((u.email||"?").charAt(0).toLocaleUpperCase("tr"))}</span><div><b style="font-size:16px">${esc(u.email||"")}</b><div class="not">${esc(ROLLER[rol]||rol||"")} · ${esc(AM.VENUE||"")}</div></div></div>
    <table class="tablo"><tbody><tr><td>Son giriş</td><td class="s">${u.last_sign_in_at?tarihSaat(u.last_sign_in_at):"—"}</td></tr><tr><td>Hesap açılışı</td><td class="s">${u.created_at?tarih(u.created_at):"—"}</td></tr><tr><td>E-posta onayı</td><td class="s">${u.email_confirmed_at?`<span class="rozet ok">Onaylı</span>`:`<span class="rozet uyari">Onaylanmadı</span>`}</td></tr></tbody></table>
    <div class="btn-grup" style="margin-top:14px"><button class="btn" data-e="sifreDegis">${ik("kilit")}Şifreyi değiştir</button><button class="btn" data-e="cikisHepsi">Tüm cihazlardan çıkış</button><button class="btn ince" data-e="cikis">${ik("cikis")}Çıkış yap</button></div></div>`;
  const ytListe=`<div class="kart"><div class="kart-bas"><div><h3>Yetkileriniz</h3><p>${esc(ROLLER[rol]||"")} rolü${P.subeler.length>1?` · ${esc(AM.VENUE||"")}`:""}</p></div></div><ul class="akis">${(C.YETKILER||[]).map(y=>{const v=yetki(y[0]);return `<li><span class="nok ${v?"ok":""}">${ik(v?"tik":"carpi")}</span><span>${esc(y[2])}</span></li>`}).join("")}${yonetici()?`<li><span class="nok ok">${ik("tik")}</span><span>Menü, fiyat, gelir-gider, çalışanlar, ayarlar, kullanıcılar ve şubeler</span></li>`:`<li><span class="nok">${ik("carpi")}</span><span>Menü, fiyat, gelir-gider, çalışanlar, ayarlar ve kullanıcılar (yalnızca yönetici)</span></li>`}</ul>
    <p class="not">Rolünüzü ve yetkilerinizi işletme yöneticiniz değiştirebilir.</p></div>`;
  if(!yonetici())return `<div class="sayfa-bas"><div><h2>Hesabım</h2><p>Giriş bilgileriniz ve yetkileriniz. PaceQR aboneliğini işletme yöneticiniz yönetir.</p></div></div><div class="izgara i2">${profil}${ytListe}</div>`;
  const ap=pl.find(p=>p.kod===(a&&a.plan))||{};
  const ab=a?AB_DURUM[a.durum]||[a.durum,""]:null;
  const kalan=a&&a.durum==="deneme"&&a.deneme_bitis?Math.ceil((yerel(a.deneme_bitis)-new Date())/864e5):null;
  return `<div class="sayfa-bas"><div><h2>Hesabım ve abonelik</h2><p>Profiliniz, PaceQR aboneliğinizin durumu, planlar ve ödeme geçmişi.</p></div></div>
   <div class="izgara i2">
    <div class="kart"><div class="kart-bas"><div><h3>PaceQR aboneliği</h3><p>${esc(AM.VENUE||"")}</p></div>${ab?`<span class="rozet ${ab[1]}">${esc(ab[0])}</span>`:""}</div>
     ${a?`<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:10px"><span style="font-family:var(--baslik);font-size:28px;font-weight:600">${esc(planAd(a.plan))}</span><span class="not">${a.aylik_ucret!=null?tl(a.aylik_ucret)+" / ay":a.durum==="pilot"?"Pilot dönemde ücret alınmıyor":ap.aylik_ucret!=null?tl(ap.aylik_ucret)+" / ay":"Ücret teklif ile belirlenir"}</span></div>
      <table class="tablo"><tbody><tr><td>Başlangıç</td><td class="s">${a.baslangic?tarih(yerel(a.baslangic)):"—"}</td></tr>
      ${a.durum==="deneme"?`<tr><td>Deneme bitişi</td><td class="s">${a.deneme_bitis?`${tarih(yerel(a.deneme_bitis))} <span class="rozet ${kalan<=7?"uyari":""}">${kalan>0?kalan+" gün kaldı":"süre doldu"}</span>`:"—"}</td></tr>`:""}
      ${a.donem_bitis?`<tr><td>Dönem sonu</td><td class="s">${tarih(yerel(a.donem_bitis))}</td></tr>`:""}${a.notlar?`<tr><td>Not</td><td class="s">${esc(a.notlar)}</td></tr>`:""}</tbody></table>`
      :`<p class="not">Abonelik bilgisi bulunamadı. PaceQR ekibiyle iletişime geçin.</p>`}
     <div class="uyari-serit bilgi" style="margin:14px 0 0">${ik("bilgi")}<span>Abonelik ödemesi bu panelden alınmaz ve kart bilgisi istenmez. Plan değişikliği ve fatura için talebiniz PaceQR ekibine iletilir; ekip sizinle iletişime geçer.</span></div></div>
    ${profil}</div>
   <div class="bosluk"></div>
   <div class="kart"><div class="kart-bas"><div><h3>Planlar</h3><p>İhtiyacınıza uygun planı seçip talep gönderin</p></div></div>
    ${pl.filter(p=>p.aktif!==false).length?`<div class="planlar">${pl.filter(p=>p.aktif!==false).map(p=>{const sec=a&&a.plan===p.kod;const oz=Array.isArray(p.ozellikler)?p.ozellikler:[];
      return `<div class="plan${sec?" secili":""}"><h4>${esc(p.ad)}${sec?` <span class="rozet nar">Mevcut plan</span>`:""}</h4><div class="fiyat">${ucretYazi(p)}</div>${p.aciklama?`<p class="not" style="margin:0">${esc(p.aciklama)}</p>`:""}
       <ul>${oz.map(o=>`<li>${ik("tik")}<span>${esc(o)}</span></li>`).join("")}</ul>${sec?`<button class="btn" disabled>Mevcut planınız</button>`:`<button class="btn ${p.kod==="profesyonel"?"ana":""}" data-e="planTalep" data-k="${esc(p.kod)}">Bu planı iste</button>`}</div>`}).join("")}</div>`:bosDurum("platform","Plan listesi yüklenemedi","")}</div>
   <div class="bosluk"></div>
   <div class="izgara i2">
    <div class="kart sifir"><div class="kart-bas"><div><h3>Abonelik ödemeleri</h3><p>PaceQR'a yapılan ödemelerin kaydı</p></div></div>
     ${(P.hs.odeme||[]).length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>Dönem</th><th>Durum</th><th>Belge</th><th class="s">Tutar</th></tr></thead><tbody>${P.hs.odeme.map(o=>{const d=ABO_ODEME[o.durum]||[o.durum,""];return `<tr><td class="sik">${tarih(yerel(o.tarih))}</td><td>${esc(o.donem||"—")}</td><td><span class="rozet ${d[1]}">${d[0]}</span></td><td class="not">${esc(o.belge_no||o.yontem||"—")}</td><td class="s"><b>${tl(o.tutar)}</b></td></tr>`}).join("")}</tbody></table></div>`
      :bosDurum("odeme","Henüz ödeme kaydı yok",a&&a.durum==="pilot"?"Pilot dönemde ücret alınmıyor.":"Ödeme yapıldığında burada listelenir.")}</div>
    <div class="kart sifir"><div class="kart-bas"><div><h3>Taleplerim</h3><p>Plan değişikliği talepleri</p></div></div>
     ${(P.hs.talep||[]).length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>İstenen plan</th><th>Not</th><th>Durum</th></tr></thead><tbody>${P.hs.talep.map(t=>{const d=TALEP[t.durum]||[t.durum,""];return `<tr><td class="sik">${tarihSaat(t.olusturma)}</td><td><b>${esc(planAd(t.istenen_plan))}</b></td><td class="not">${esc(t.aciklama||"")}</td><td><span class="rozet ${d[1]}">${d[0]}</span></td></tr>`}).join("")}</tbody></table></div>`
      :bosDurum("posta","Talep yok","Bir plan seçtiğinizde talebiniz burada görünür.")}</div>
   </div><div class="bosluk"></div>
   <div class="izgara i2">${ytListe}<div class="kart"><div class="kart-bas"><div><h3>Veri ve gizlilik</h3><p>İşletmenizin verisi size aittir</p></div></div>
    <p style="margin-top:0">Menü, masa, sipariş ve bildirim verilerinin tamamını tek dosya olarak indirebilirsiniz. Misafirlerden ad, telefon ya da e-posta istenmez; müşteri oturumları anonimdir.</p>
    <div class="btn-grup"><button class="btn" data-e="yedekAl">${ik("indir")}Verilerimi indir</button><a class="btn ince" href="gizlilik.html" target="_blank" rel="noopener">Gizlilik ve KVKK</a></div></div></div>`;
 }});
EYLEM.sifreDegis=()=>yeniSifreModal(false);
EYLEM.cikisHepsi=()=>onay("Tüm cihazlardan çıkış yapılsın mı?","Bu hesapla açık olan tüm panel, garson ve mutfak ekranlarından çıkış yapılır. Şifrenizin başkasında olduğundan şüpheleniyorsanız önce şifrenizi değiştirin.","Hepsinden çıkış yap",async()=>{await C.sb.auth.signOut({scope:"global"});location.replace(PANEL_URL)});
EYLEM.planTalep=el=>{
  const p=(P.planlar||[]).find(x=>x.kod===el.dataset.k);if(!p)return;
  const m=modal(`<h3>${esc(p.ad)} planını iste</h3><p class="alt-yazi">Talebiniz PaceQR ekibine iletilir. Ödeme bu ekranda alınmaz; ekip fiyat ve geçiş tarihini sizinle konuşur.</p>
   <div class="alan"><label class="et" for="ptA">Not (isteğe bağlı)</label><textarea id="ptA" rows="3" maxlength="500" placeholder="Örn. şube sayımız 2, ocak başında geçmek istiyoruz"></textarea></div><p class="hata-yazi" id="ptH"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="ptB">Talep gönder</button></div>`);
  m.querySelector("#ptB").onclick=async e=>{e.target.disabled=true;try{await rpc("plan_talebi",{p_plan:p.kod,p_aciklama:m.querySelector("#ptA").value.trim()});modalKapat();bildir("Talebiniz PaceQR ekibine iletildi");await hesapYukle();ciz(true)}catch(er){e.target.disabled=false;m.querySelector("#ptH").textContent=er.message}};
};

// =====================================================================
// PLATFORM YÖNETİMİ (yalnızca PaceQR ekibi)
// =====================================================================
P.pf={liste:null,talep:null,odeme:null,ara:""};
async function platformYukle(){
  try{const [l,t,o]=await Promise.all([rpc("platform_isletmeler"),sorgu(C.sb.from("abonelik_talepleri").select("*").order("olusturma",{ascending:false}).limit(200)),sorgu(C.sb.from("abonelik_odemeleri").select("*").order("tarih",{ascending:false}).limit(500)),
      P.planlar&&P.planlar.length?null:sorgu(C.sb.from("planlar").select("*").order("sira")).then(p=>{P.planlar=p||[]})]);
    P.pf.liste=l||[];P.pf.talep=t||[];P.pf.odeme=o||[]}
  catch(e){hataGoster(e);P.pf.liste=P.pf.liste||[];P.pf.talep=P.pf.talep||[];P.pf.odeme=P.pf.odeme||[]}
}
sayfa("platform",{baslik:"Platform yönetimi",ikon:"platform",
 yukle:platformYukle,
 ciz:()=>{
  const F=P.pf;if(!F.liste)return yukleniyor();
  const l=F.liste,ara=F.ara.trim().toLocaleLowerCase("tr"),gor=l.filter(i=>!ara||((i.ad||"")+" "+(i.slug||"")+" "+(i.yonetici_eposta||"")).toLocaleLowerCase("tr").includes(ara));
  const say2=d=>l.filter(i=>i.durum===d).length,mrr=topla(l.filter(i=>i.durum==="aktif"),"aylik_ucret");
  const yakin=l.filter(i=>i.durum==="deneme"&&i.deneme_bitis&&(yerel(i.deneme_bitis)-new Date())/864e5<=7).length,bekleyen=F.talep.filter(t=>t.durum==="yeni").length;
  const isAd=id=>(l.find(i=>i.id===id)||{}).ad||"—";
  return `<div class="sayfa-bas"><div><h2>Platform yönetimi</h2><p>PaceQR'ı kullanan tüm işletmeler, abonelikleri ve plan talepleri. Bu sayfayı yalnızca PaceQR ekibi görür. Ödeme kayıtları kayıt defteridir; buradan para çekilmez.</p></div><button class="btn ince ikon" data-e="pfYenile" aria-label="Yenile">${ik("yenile")}</button></div>
   <div class="izgara i4">
    <div class="stat"><span class="et">${ik("platform")}İşletme</span><span class="deger">${l.length}</span><span class="alt">${say2("pilot")} pilot · ${say2("deneme")} deneme</span></div>
    <div class="stat"><span class="et">${ik("tik")}Aktif abonelik</span><span class="deger">${say2("aktif")}</span><span class="alt">${say2("gecikmede")+say2("askida")?`${say2("gecikmede")} gecikmede · ${say2("askida")} askıda`:"Gecikme yok"}</span></div>
    <div class="stat"><span class="et">${ik("finans")}Aylık tekrarlayan gelir</span><span class="deger">${tl(mrr)}</span><span class="alt">Aktif aboneliklerin aylık ücreti</span></div>
    <div class="stat"><span class="et">${ik("posta")}Bekleyen talep</span><span class="deger">${bekleyen}</span><span class="alt">${yakin?`${yakin} işletmenin denemesi 7 gün içinde bitiyor`:"Yakında biten deneme yok"}</span></div></div>
   <div class="bosluk"></div>
   <div class="kart sifir"><div class="kart-bas"><div><h3>İşletmeler</h3><p>${l.length} işletme</p></div><input type="search" placeholder="İşletme, bağlantı adı ya da e-posta ara" value="${esc(F.ara)}" data-i="pfAra" style="max-width:280px" aria-label="İşletmelerde ara"></div>
    <div class="tablo-kap" id="pfTablo">${pfTablo(gor)}</div></div>
   <div class="bosluk"></div>
   <div class="izgara i2">
    <div class="kart sifir"><div class="kart-bas"><div><h3>Plan talepleri</h3><p>${bekleyen} yeni</p></div></div>
     ${F.talep.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>İşletme</th><th>İstenen</th><th>Not</th><th>Durum</th></tr></thead><tbody>${F.talep.map(t=>`<tr><td class="sik">${tarihSaat(t.olusturma)}</td><td><b>${esc(isAd(t.isletme_id))}</b></td><td>${esc(planAd(t.istenen_plan))}</td><td class="not">${esc(t.aciklama||"")}</td><td><select data-d="pfTalep" data-id="${esc(t.id)}" style="width:auto">${Object.entries(TALEP).map(([k,v])=>`<option value="${k}" ${t.durum===k?"selected":""}>${v[0]}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div>`:bosDurum("posta","Talep yok","")}</div>
    <div class="kart sifir"><div class="kart-bas"><div><h3>Son abonelik ödemeleri</h3><p>Elle girilen kayıtlar</p></div></div>
     ${F.odeme.length?`<div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>İşletme</th><th>Dönem</th><th>Durum</th><th class="s">Tutar</th></tr></thead><tbody>${F.odeme.slice(0,30).map(o=>{const d=ABO_ODEME[o.durum]||[o.durum,""];return `<tr><td class="sik">${tarih(yerel(o.tarih))}</td><td>${esc(isAd(o.isletme_id))}</td><td>${esc(o.donem||"—")}</td><td><span class="rozet ${d[1]}">${d[0]}</span></td><td class="s">${tl(o.tutar)}</td></tr>`}).join("")}</tbody></table></div>`:bosDurum("odeme","Ödeme kaydı yok","")}</div></div>`;
 }});
function pfTablo(gor){
  if(!gor.length)return bosDurum("ara","İşletme bulunamadı","");
  return `<table class="tablo"><thead><tr><th>İşletme</th><th>Yönetici</th><th>Plan</th><th>Durum</th><th>Bitiş</th><th class="s">Aylık</th><th class="s">Masa</th><th class="s">Personel</th><th class="s">Sipariş (30 gün)</th><th>Son sipariş</th><th></th></tr></thead><tbody>${gor.map(i=>{const d=AB_DURUM[i.durum]||[i.durum||"Yok",""];const bit=i.durum==="deneme"?i.deneme_bitis:i.donem_bitis;
    return `<tr><td><b>${esc(i.ad)}</b><span class="alt">${esc(i.slug)} · ${tarih(i.olusturma)}</span></td><td class="not">${esc(i.yonetici_eposta||"—")}</td><td>${esc(planAd(i.plan))}</td><td><span class="rozet ${d[1]}">${esc(d[0])}</span>${i.bekleyen_talep?` <span class="rozet nar">${i.bekleyen_talep} talep</span>`:""}</td>
     <td class="sik">${bit?tarih(yerel(bit)):"—"}</td><td class="s sik">${i.aylik_ucret!=null?tl(i.aylik_ucret):"—"}</td><td class="s">${i.masa}</td><td class="s">${i.personel}</td><td class="s">${say(i.siparis_30g)}</td><td class="sik">${i.son_siparis?once(Date.parse(i.son_siparis)):"—"}</td>
     <td class="s"><button class="btn kucuk" data-e="pfDuzen" data-id="${esc(i.id)}">Yönet</button></td></tr>`}).join("")}</tbody></table>`;
}
YAZ.pfAra=el=>{P.pf.ara=el.value;clearTimeout(P.pf.z);P.pf.z=setTimeout(()=>{const a=P.pf.ara.trim().toLocaleLowerCase("tr"),t=$("pfTablo");if(t)t.innerHTML=pfTablo(P.pf.liste.filter(i=>!a||((i.ad||"")+" "+(i.slug||"")+" "+(i.yonetici_eposta||"")).toLocaleLowerCase("tr").includes(a)))},150)};
EYLEM.pfYenile=async()=>{await platformYukle();ciz(true)};
DEGIS.pfTalep=async el=>{el.disabled=true;try{await sorgu(C.sb.from("abonelik_talepleri").update({durum:el.value}).eq("id",el.dataset.id));const t=P.pf.talep.find(x=>x.id===el.dataset.id);if(t)t.durum=el.value;bildir("Talep durumu güncellendi")}catch(e){hataGoster(e)}finally{el.disabled=false}};
EYLEM.pfDuzen=el=>{
  const i=(P.pf.liste||[]).find(x=>x.id===el.dataset.id);if(!i)return;const pl=P.planlar||[];
  const od=(P.pf.odeme||[]).filter(o=>o.isletme_id===i.id);
  const m=modal(`<h3>${esc(i.ad)} · abonelik</h3><p class="alt-yazi">${esc(i.slug)} · yönetici ${esc(i.yonetici_eposta||"—")} · ${i.masa} masa · son 30 günde ${say(i.siparis_30g)} sipariş</p>
   <div class="form2"><div class="alan"><label class="et" for="pfP">Plan</label><select id="pfP">${pl.map(p=>`<option value="${esc(p.kod)}" ${i.plan===p.kod?"selected":""}>${esc(p.ad)}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="pfD">Durum</label><select id="pfD">${Object.entries(AB_DURUM).map(([k,v])=>`<option value="${k}" ${i.durum===k?"selected":""}>${v[0]}</option>`).join("")}</select></div></div>
   <div class="form3"><div class="alan"><label class="et" for="pfDB">Deneme bitişi</label><input id="pfDB" type="date" value="${esc(i.deneme_bitis||"")}"></div>
    <div class="alan"><label class="et" for="pfDo">Dönem sonu</label><input id="pfDo" type="date" value="${esc(i.donem_bitis||"")}"></div>
    <div class="alan"><label class="et" for="pfU">Aylık ücret (₺)</label><input id="pfU" type="number" min="0" step="0.01" value="${esc(i.aylik_ucret==null?"":i.aylik_ucret)}" placeholder="Plan fiyatı"></div></div>
   <div class="alan"><label class="et" for="pfN">Not</label><input id="pfN" maxlength="300" value="${esc(i.notlar||"")}"></div>
   <div class="modal-alt"><button class="btn" data-e="kapat">Kapat</button><button class="btn ana" id="pfK">Aboneliği kaydet</button></div>
   <hr class="ayrac"><h4 style="margin:0 0 8px">Ödeme kaydı ekle</h4><p class="ipucu" style="margin-top:0">Havale ya da fatura ile alınan ödemeyi kayda geçirmek içindir; bu ekrandan para çekilmez.</p>
   <div class="form3"><div class="alan"><label class="et" for="poT">Tarih</label><input id="poT" type="date" value="${esc(ymd(new Date()))}"></div><div class="alan"><label class="et" for="poD">Dönem</label><input id="poD" type="month" value="${esc(buAy())}"></div><div class="alan"><label class="et" for="poU">Tutar (₺)</label><input id="poU" type="number" min="0" step="0.01" value="${esc(i.aylik_ucret==null?"":i.aylik_ucret)}"></div></div>
   <div class="form3"><div class="alan"><label class="et" for="poS">Durum</label><select id="poS">${Object.entries(ABO_ODEME).map(([k,v])=>`<option value="${k}" ${k==="odendi"?"selected":""}>${v[0]}</option>`).join("")}</select></div><div class="alan"><label class="et" for="poY">Yöntem</label><select id="poY">${["Havale / EFT","Kart","Nakit","Diğer"].map(y=>`<option>${y}</option>`).join("")}</select></div><div class="alan"><label class="et" for="poB">Belge / fatura no</label><input id="poB" maxlength="60"></div></div>
   <p class="hata-yazi" id="pfH"></p><div class="btn-grup"><button class="btn" id="poK">Ödeme kaydını ekle</button></div>
   ${od.length?`<div class="tablo-kap" style="margin-top:12px"><table class="tablo"><thead><tr><th>Tarih</th><th>Dönem</th><th>Durum</th><th class="s">Tutar</th></tr></thead><tbody>${od.map(o=>`<tr><td>${tarih(yerel(o.tarih))}</td><td>${esc(o.donem||"—")}</td><td>${(ABO_ODEME[o.durum]||[o.durum])[0]}</td><td class="s">${tl(o.tutar)}</td></tr>`).join("")}</tbody></table></div>`:""}`,{genis:true});
  const q=x=>m.querySelector("#"+x),yaz=t=>{q("pfH").textContent=t||""};
  q("pfK").onclick=async e=>{e.target.disabled=true;const u=q("pfU").value;
    try{await sorgu(C.sb.from("abonelikler").upsert({isletme_id:i.id,plan:q("pfP").value,durum:q("pfD").value,deneme_bitis:q("pfDB").value||null,donem_bitis:q("pfDo").value||null,aylik_ucret:u===""?null:Math.round(+u*100)/100,notlar:q("pfN").value.trim()||null,guncelleme:new Date().toISOString()},{onConflict:"isletme_id"}));
      modalKapat();bildir(`${i.ad}: abonelik kaydedildi`);await platformYukle();if(i.id===C.isletmeId)await abonelikYukle();ciz(true)}catch(er){e.target.disabled=false;yaz(er.message)}};
  q("poK").onclick=async e=>{const u=+q("poU").value;if(!(u>=0)||q("poU").value===""){yaz("Tutarı yazın.");return}e.target.disabled=true;
    try{await sorgu(C.sb.from("abonelik_odemeleri").insert({isletme_id:i.id,tarih:q("poT").value||ymd(new Date()),donem:q("poD").value||null,tutar:Math.round(u*100)/100,durum:q("poS").value,yontem:q("poY").value,belge_no:q("poB").value.trim()||null}));
      modalKapat();bildir("Ödeme kaydı eklendi");await platformYukle();ciz(true)}catch(er){e.target.disabled=false;yaz(er.message)}};
};
