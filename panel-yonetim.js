// PaceQR · İşletme paneli · yönetim sayfaları
// Menü, stok, şubeler, masalar ve QR, kullanıcılar, ayarlar, denetim kaydı.
// panel.js'ten sonra yüklenir; onun yardımcılarını (sayfa, EYLEM, modal, rpc, sorgu, grafik…) kullanır.
"use strict";

// =====================================================================
// ORTAK YARDIMCILAR
// =====================================================================
const KATL=()=>AM.KAT&&AM.KAT.length?AM.KAT:(AM.CATS||[]).map((ad,id)=>({id,ad,istasyon:id===4?"bar":"mutfak"}));
const katAd=id=>{const k=KATL().find(k=>k.id===+id);return k?k.ad:"Kategorisiz"};
const kisalt=(s,n)=>{s=String(s||"");return s.length>n?s.slice(0,n-1).trimEnd()+"…":s};
const esikStok=()=>Math.max(0,ayar().stok_uyari==null?3:+ayar().stok_uyari);
function stokDurum(x){const st=+x.st||0;if(x.off)return ["kapali","Satışa kapalı",""];if(st<=0)return ["bitti","Tükendi","kritik"];if(st<=esikStok())return ["az","Azaldı","uyari"];return ["var","Yeterli",""]}
// Resmi tarayıcıda küçült (JPEG). Logoda şeffaf zemin beyaz olur.
function kucult(f,max,beyaz){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const k=Math.min(1,(max||800)/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));const g=c.getContext("2d");if(beyaz){g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height)}g.drawImage(im,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):no(new Error("Resim okunamadı")),"image/jpeg",.84);URL.revokeObjectURL(im.src)};im.onerror=()=>no(new Error("Resim okunamadı; JPEG ya da PNG deneyin."));im.src=URL.createObjectURL(f)})}
const qrAdres=m=>{const u=new URL("musteri-menu.html",location.href);return u.origin+u.pathname+`?isletme=${encodeURIComponent(slug())}&masa=${m.no}&k=${m.anahtar}`};
function qrSvg(metin,boy){const q=qrcode(0,"M");q.addData(metin);q.make();return q.createSvgTag({cellSize:boy||4,margin:2,scalable:true})}
async function kopyala(metin){try{await navigator.clipboard.writeText(metin);bildir("Kopyalandı")}catch(e){bildir("Kopyalanamadı; bağlantıyı elle seçip kopyalayın",true)}}
EYLEM.kopyala=el=>kopyala(el.dataset.metin||"");
EYLEM.yok=()=>{};
// Ürün maliyetleri (yalnızca yönetici görür)
P.maliyet=null;
async function maliyetYukle(zorla){
  if(!yonetici())return;if(P.maliyet&&!zorla)return;
  try{const r=await sorgu(C.sb.from("urun_maliyetleri").select("urun_id,maliyet").eq("isletme_id",C.isletmeId));P.maliyet=new Map(r.map(x=>[+x.urun_id,+x.maliyet]))}
  catch(e){console.warn(e);P.maliyet=P.maliyet||new Map()}
}
const maliyet=id=>P.maliyet&&P.maliyet.has(+id)?P.maliyet.get(+id):null;
const marj=(p,m)=>m==null||!(p>0)?null:(p-m)/p*100;
const marjSinif=x=>x>=65?"iyi":x>=45?"orta":"zayif";
const marjHtml=(p,m)=>{const x=marj(p,m);return x==null?`<span class="not">—</span>`:`<span class="marj ${marjSinif(x)}">%${say(x,0)}</span>`};
// İşletme bilgisini sunucudan tazele ve ekranı yeniden çiz
async function isletmeTazele(){await C.isletmeYenile();tazele();navCiz()}

// =====================================================================
// MENÜ (ürünler, fiyat, maliyet, alerjen, resim; sağda canlı müşteri önizlemesi)
// =====================================================================
P.mn={ara:"",kat:"tum"};
function menuSayac(){
  const ms=V.menu,e=esikStok();
  return {tum:ms.length,satista:ms.filter(x=>!x.off&&(+x.st||0)>0).length,kapali:ms.filter(x=>x.off).length,
    tukenen:ms.filter(x=>!x.off&&(+x.st||0)<=0).length,az:ms.filter(x=>!x.off&&(+x.st||0)>0&&(+x.st||0)<=e).length,
    maliyetsiz:yonetici()&&P.maliyet?ms.filter(x=>maliyet(x.id)==null).length:0,
    yasal:ms.filter(x=>yasalEksik(x).some(e=>e!=="enerji")).length,enerjisiz:ms.filter(x=>!x.off&&yasalEksik(x).includes("enerji")).length};
}
// Satıştaki üründe eksik yasal bilgi (bileşen, alerjen, enerji); satışa kapalı ürün sayılmaz
const yasalEksik=x=>x.off||!window.PQ_YASAL?[]:PQ_YASAL.eksikler(x);
function menuCipler(){
  const s=menuSayac(),f=P.mn.kat;
  const l=[["tum","Tümü",s.tum],...KATL().map(k=>[String(k.id),k.ad,V.menu.filter(x=>+x.c===k.id).length]),["kapali","Satışa kapalı",s.kapali],["tukenen","Tükenen",s.tukenen]];
  if(s.maliyetsiz)l.push(["maliyetsiz","Maliyeti girilmemiş",s.maliyetsiz]);
  if(s.yasal)l.push(["yasal","Ürün bilgisi eksik",s.yasal]);
  return l.map(c=>`<button class="cip${f===c[0]?" on":""}" data-e="menuFiltre" data-f="${esc(c[0])}">${esc(c[1])} · ${c[2]}</button>`).join("");
}
function menuSatir(x){
  const d=stokDurum(x),m=maliyet(x.id),mal=yonetici()&&P.maliyet,alg=(x.a||[]);
  const ek=[x.rc?`${ik("yildiz","yildiz")} ${say(x.r,1)} (${x.rc})`:"",alg.length?`<span title="${esc(alg.map(k=>AM.ALG[k]||k).join(", "))}">${alg.length} alerjen</span>`:"",...yasalEksik(x).filter(e=>e!=="enerji").map(e=>`<span class="rozet uyari">${esc(PQ_YASAL.EKSIK_AD[e])} eksik</span>`),x.ic?"bileşen var":"",x.kcal!=null&&x.kcal!==""?esc(x.kcal)+" kcal":"",x.alk===true?"alkol":"",x.dom===true?"domuz kaynaklı":"",yeniGun(x)!=null?`<span class="rozet nar">Yeni</span>`:"",x.sef===true?`<span class="rozet koyu">Şefin önerisi</span>`:"",x.ai?`<span title="${esc(kisalt(x.ai,200))}">asistan notu</span>`:""].filter(Boolean).join(" · ");
  return `<tr><td><button type="button" class="urun-ad bos-dugme" data-e="urunDuzen" data-id="${x.id}"><span class="ph">${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:ik("tabak")}</span><span style="min-width:0"><b>${esc(x.n)}</b><span class="alt">${esc(kisalt(x.d||"",70))||"&nbsp;"}</span>${ek?`<span class="alt urun-ek">${ek}</span>`:""}</span></button></td>
   <td class="s sik"><b>${tl(x.p)}</b></td>
   ${mal?`<td class="s sik">${m==null?`<button class="btn kucuk ince" data-e="urunDuzen" data-id="${x.id}">Maliyet gir</button>`:`${tl(m)}<br>${marjHtml(+x.p,m)}`}</td>`:""}
   <td class="s sik">${d[2]?`<span class="rozet ${d[2]}">${esc(x.st)} · ${d[1]}</span>`:`<span class="sayi">${esc(x.st==null?"—":x.st)}</span>`}</td>
   <td class="s"><label class="anahtar" title="Satışta"><input type="checkbox" data-d="urunSatis" data-id="${x.id}" ${x.off?"":"checked"} aria-label="${esc(x.n)} satışta"><i></i></label></td>
   <td class="s"><button class="btn kucuk ince ikon" data-e="urunDuzen" data-id="${x.id}" aria-label="${esc(x.n)} düzenle">${ik("kalem")}</button></td></tr>`;
}
function menuListe(){
  const ara=P.mn.ara.trim().toLocaleLowerCase("tr"),f=P.mn.kat,s=menuSayac(),mal=yonetici()&&P.maliyet;
  const uy=x=>(!ara||(x.n+" "+(x.d||"")+" "+(x.t||[]).join(" ")+" "+(x.ic||"")).toLocaleLowerCase("tr").includes(ara))&&
    (f==="tum"||(f==="kapali"&&x.off)||(f==="tukenen"&&!x.off&&(+x.st||0)<=0)||(f==="maliyetsiz"&&maliyet(x.id)==null)||(f==="yasal"&&yasalEksik(x).some(e=>e!=="enerji"))||String(x.c)===f);
  const ks=KATL(),ids=new Set(ks.map(k=>k.id));
  const gruplar=ks.map(k=>({k,ur:V.menu.filter(x=>+x.c===k.id&&uy(x))}));
  const diger=V.menu.filter(x=>!ids.has(+x.c)&&uy(x));if(diger.length)gruplar.push({k:{id:null,ad:"Kategorisi olmayan"},ur:diger});
  const ml=V.menu.map(x=>marj(+x.p,maliyet(x.id))).filter(x=>x!=null),ort=ml.length?ml.reduce((a,b)=>a+b,0)/ml.length:null;
  let h=`<div class="izgara i4" style="margin-bottom:6px">
   <div class="stat"><span class="et">${ik("menu")}Ürün</span><span class="deger">${s.tum}</span><span class="alt">${s.satista} ürün satışta</span></div>
   <button type="button" class="stat" data-e="menuFiltre" data-f="tukenen"><span class="et">${ik("stok")}Tükenen</span><span class="deger">${s.tukenen}</span><span class="alt">${s.az?s.az+" üründe stok azaldı":"Azalan stok yok"}</span></button>
   <button type="button" class="stat" data-e="menuFiltre" data-f="kapali"><span class="et">${ik("kilit")}Satışa kapalı</span><span class="deger">${s.kapali}</span><span class="alt">Menüde "Tükendi" görünür</span></button>
   <div class="stat"><span class="et">${ik("finans")}Ortalama kâr marjı</span><span class="deger">${ort==null?"—":"%"+say(ort,0)}</span><span class="alt">${mal?(s.maliyetsiz?s.maliyetsiz+" ürünün maliyeti girilmemiş":"Tüm ürünlerin maliyeti girili"):"Maliyet girince hesaplanır"}</span></div></div>
   ${V.menu.length?yasalKart(s):""}`;
  if(!V.menu.length)return h+`<div class="kart">${bosDurum("menu","Menünüz boş","İlk ürününüzü ekleyin; müşteri menüsünde ve mutfak ekranında hemen görünür.",`<button class="btn ana" data-e="urunYeni">${ik("arti")}Yeni ürün</button>`)}</div>`;
  const bulunan=gruplar.reduce((t,g)=>t+g.ur.length,0);
  if(!bulunan)return h+`<div class="kart">${bosDurum("ara","Eşleşen ürün yok","Aramayı ya da filtreyi değiştirin.")}</div>`;
  h+=gruplar.filter(g=>g.ur.length||(f==="tum"&&!ara&&g.k.id!=null)).map(g=>`<div class="kategori-bas"><h3>${esc(g.k.ad)}</h3><span class="rozet">${g.ur.length} ürün</span>${g.k.id==null?"":g.k.istasyon==="bar"?`<span class="rozet bilgi">Bar</span>`:`<span class="rozet">Mutfak</span>`}${g.k.id!=null?`<button class="btn kucuk ince" style="margin-left:auto" data-e="urunYeni" data-k="${g.k.id}">${ik("arti")}Bu kategoriye ekle</button>`:""}</div>
   ${g.ur.length?`<div class="kart sifir"><div class="tablo-kap"><table class="tablo menu-tablo"><colgroup><col><col style="width:88px">${mal?`<col style="width:112px">`:""}<col style="width:112px"><col style="width:76px"><col style="width:52px"></colgroup><thead><tr><th>Ürün</th><th class="s">Fiyat</th>${mal?`<th class="s">Maliyet · marj</th>`:""}<th class="s">Stok</th><th class="s">Satışta</th><th></th></tr></thead><tbody>${g.ur.map(menuSatir).join("")}</tbody></table></div></div>`:`<p class="not" style="margin:0 0 6px">Bu kategoride ürün yok.</p>`}`).join("");
  return h;
}
function yasalKart(s){
  const tamam=!s.yasal;
  return `<div class="kart yasal-kart${tamam?" tamam":""}"><div class="yasal-kart-ic"><div><h3>${ik(tamam?"tik":"uyari")}Menüde zorunlu ürün bilgisi</h3>
   <p>${tamam?"Satıştaki tüm ürünlerde bileşen listesi ve alerjen bilgisi var.":`Satıştaki <b>${s.yasal}</b> üründe bileşen listesi ya da alerjen işareti eksik. Bileşen bilgisi <b>31 Aralık 2026</b>'dan itibaren zorunlu.`}
   ${s.enerjisiz?` ${s.enerjisiz} üründe enerji (kcal) yok; küçük işletmeler için <b>31 Aralık 2027</b>'ye kadar süre var.`:""}
   Karekodlu menü kullandığınız için kasaya ya da girişe karekod duyurusunu asın ve cihazı olmayan misafirler için basılı listeyi hazır tutun.</p></div>
   <div class="btn-grup">${s.yasal?`<button class="btn" data-e="menuFiltre" data-f="yasal">${ik("ara")}Eksikleri göster</button>`:""}<button class="btn" data-e="basiliMenu">${ik("yazdir")}Basılı menü (PDF)</button><button class="btn" data-e="qrDuyuru">${ik("yazdir")}Karekod duyurusu</button></div></div></div>`;
}
const bugunYazi=()=>new Date().toLocaleDateString("tr-TR",{day:"2-digit",month:"2-digit",year:"numeric"});
EYLEM.basiliMenu=()=>{if(!window.PQ_YASAL)return;$("baski").innerHTML=PQ_YASAL.basiliMenu({venue:AM.VENUE||"",kategoriler:KATL().map(k=>({id:k.id,ad:k.ad})),menu:V.menu,fiyat:tl,tarih:bugunYazi()});setTimeout(()=>print(),120)};
EYLEM.qrDuyuru=()=>{if(!window.PQ_YASAL)return;$("baski").innerHTML=PQ_YASAL.duyuru({venue:AM.VENUE||""});setTimeout(()=>print(),120)};
function menuParcalari(){const l=$("menuListe");if(l)l.innerHTML=menuListe();const c=$("menuCipler");if(c)c.innerHTML=menuCipler()}
sayfa("menu",{baslik:"Menü",ikon:"menu",roller:["yonetici"],
 yukle:()=>maliyetYukle(),
 ciz:()=>`<div class="sayfa-bas"><div><h2>Menü</h2><p>Ürünler, fiyatlar, resimler, alerjenler ve maliyetler. Her değişiklik müşteri menüsüne ve mutfak ekranına anında yansır; sağdaki telefon müşterinin gördüğü canlı menüdür.</p></div>
   <div class="btn-grup"><button class="btn" data-e="kategoriDuzen">${ik("ayar")}Kategoriler</button><button class="btn" data-e="topluFiyat">${ik("finans")}Toplu fiyat</button><button class="btn" data-e="menuCsv">${ik("indir")}CSV</button><button class="btn ana" data-e="urunYeni">${ik("arti")}Yeni ürün</button></div></div>
   <div class="menu-duzen"><div style="min-width:0">
    <div class="araclar"><input type="search" placeholder="Ürün, açıklama ya da etiket ara" value="${esc(P.mn.ara)}" data-i="menuAra" style="max-width:300px" aria-label="Menüde ara"><div class="cipler" id="menuCipler">${menuCipler()}</div></div>
    <div id="menuListe">${menuListe()}</div></div>
    <aside class="onizleme" aria-label="Canlı önizleme"><div class="telefon"><iframe id="onizlemeCerceve" src="${esc(menuAdres(true))}" title="Müşteri menüsü önizlemesi" loading="lazy"></iframe></div>
     <p class="not" style="text-align:center;margin-top:10px">Canlı önizleme · <a href="${esc(menuAdres(true))}" target="_blank" rel="noopener">yeni sekmede aç</a> · <a href="#" data-e="onizlemeYenile">yenile</a></p></aside></div>`,
 yerinde:menuParcalari,yazarkenDe:true
});
YAZ.menuAra=el=>{P.mn.ara=el.value;clearTimeout(P.mnZ);P.mnZ=setTimeout(()=>{const l=$("menuListe");if(l)l.innerHTML=menuListe()},150)};
EYLEM.menuFiltre=el=>{P.mn.kat=P.mn.kat===el.dataset.f&&el.dataset.f!=="tum"?"tum":el.dataset.f;menuParcalari()};
EYLEM.onizlemeYenile=()=>{const f=$("onizlemeCerceve");if(f)f.src=f.src};
EYLEM.urunYeni=el=>urunFormu(null,el.dataset.k);
EYLEM.urunDuzen=el=>{const x=urun(el.dataset.id);if(x)urunFormu(x)};
DEGIS.urunSatis=async el=>{
  const id=+el.dataset.id,x=urun(id);if(!x)return;const off=!el.checked;el.disabled=true;
  try{await sorgu(C.sb.from("menu_urunleri").update({veri:Object.assign({},x,{off})}).eq("isletme_id",C.isletmeId).eq("id",id));bildir(`"${x.n}" ${off?"satışa kapatıldı":"satışa açıldı"}`);await C.yenile()}
  catch(e){el.checked=!off;hataGoster(e)}finally{el.disabled=false}
};
// Öne çıkarma (menü verisinde): vurgu (kartta kısa not, ≤60), yeni ("YYYY-AA-GG", 30 gün "Yeni" rozeti), sef (Şefin önerisi),
// ai (menü asistanı için ayrıntı, ≤600). Menü verisi herkese açıktır. "Yeni" kuralı asistan.js'teki yeniMi ile aynı.
const YENI_GUN=30;
function yeniGun(x){if(!x||typeof x.yeni!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.yeni))return null;const g=(Date.now()-Date.parse(x.yeni+"T00:00:00"))/864e5;return g>-2&&g<YENI_GUN?g:null}
function urunYorumHtml(l){return l.length?`<ul class="yorum-liste">${l.map(r=>`<li><span class="rozet nar">${ik("yildiz","yildiz")} ${esc(r.puan)}</span> “${esc(kisalt(r.not,160))}” <span class="not">${esc(tarihSaat(r.zaman))}</span></li>`).join("")}</ul>`:`<p class="ipucu">Son 90 günde bu ürünü puanlayan misafirlerden yazılı yorum yok.</p>`}
async function urunYorumlari(id){
  const r=await sorgu(C.sb.from("olaylar").select("veri,zaman").eq("isletme_id",C.isletmeId).eq("tur","rating").gte("zaman",Date.now()-90*864e5).order("zaman",{ascending:false}).limit(400));
  return (r||[]).map(o=>{const v=o.veri||{},it=v.items||{},p=it[id]!=null?it[id]:it[String(id)];return p!=null&&String(v.note||"").trim()?{puan:+p,not:String(v.note).trim(),zaman:o.zaman}:null}).filter(Boolean).slice(0,3);
}
// "Yanına iyi gider": ürün başına en fazla 3 öneri (menü verisinde "yi"); müşteri menüsü sepete eklerken ve sepette gösterir
function yiSecenek(x,secili){
  const diger=V.menu.filter(y=>+y.id!==+x.id),kat=KATL(),gr=kat.map(k=>[k,diger.filter(y=>+y.c===+k.id)])
    .concat([[{ad:"Diğer"},diger.filter(y=>!kat.some(k=>+k.id===+y.c))]]).filter(g=>g[1].length);
  return gr.map(([k,l])=>`<optgroup label="${esc(k.ad)}">${l.map(y=>`<option value="${y.id}" ${+y.id===+secili?"selected":""}>${esc(y.n)}</option>`).join("")}</optgroup>`).join("");
}
// Son 60 günde aynı masa açılışında (yoksa aynı siparişte) birlikte sipariş edilen ürünler, en sık olandan
async function yiOner(id){
  const l=await sorgu(C.sb.from("siparisler").select("veri,acilis_id").eq("isletme_id",C.isletmeId).gte("olusturma",new Date(Date.now()-60*864e5).toISOString()).order("olusturma",{ascending:false}).limit(4000));
  const grup=new Map();
  (l||[]).forEach(r=>{const v=r.veri||{},k=r.acilis_id||v.id;if(!k||v.status==="cancelled")return;const g=grup.get(k)||new Set();(v.items||[]).forEach(i=>{if(!i.x&&i.id!=null)g.add(+i.id)});grup.set(k,g)});
  const say=new Map(),top=new Map();
  grup.forEach(g=>{g.forEach(u=>top.set(u,(top.get(u)||0)+1));if(!g.has(id))return;g.forEach(u=>{if(u!==id)say.set(u,(say.get(u)||0)+1)})});
  return [...say].filter(([u,n])=>n>=2&&urun(u)).sort((a,b)=>b[1]-a[1]||(top.get(b[0])||0)-(top.get(a[0])||0)||a[0]-b[0]).slice(0,3).map(([u,n])=>({id:u,n:urun(u).n,masa:n}));
}
// Ürün seçenekleri (SQL 15): {ad, tip:"tek"|"cok", z:zorunlu, ops:[{ad, f:ek fiyat}]}
const SEC_HAZIR={"Boy":{ad:"Boy",tip:"tek",z:true,ops:[{ad:"Küçük",f:0},{ad:"Orta",f:0},{ad:"Büyük",f:0}]},
  "Şeker":{ad:"Şeker",tip:"tek",z:true,ops:[{ad:"Şekersiz",f:0},{ad:"Az şekerli",f:0},{ad:"Orta",f:0},{ad:"Şekerli",f:0}]},
  "Pişirme":{ad:"Pişirme",tip:"tek",z:true,ops:[{ad:"Az pişmiş",f:0},{ad:"Orta",f:0},{ad:"İyi pişmiş",f:0}]},
  "Ekstra":{ad:"Ekstra",tip:"cok",z:false,ops:[{ad:"Ekstra peynir",f:0},{ad:"Ekstra sos",f:0}]}};
const secOpYazi=o=>o.ad+(+o.f>0?" = "+String(+o.f).replace(".",","):"");
function secGrupHtml(g){g=g||{};return `<div class="sec-grup" style="border:1px solid var(--cizgi,#ddd);border-radius:10px;padding:10px;margin-bottom:8px">
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="sgAd" maxlength="40" value="${esc(g.ad||"")}" placeholder="Grup adı (ör. Boy)" aria-label="Seçenek grubu adı" style="flex:1;min-width:140px">
  <select class="sgTip" aria-label="Seçim türü"><option value="tek" ${g.tip!=="cok"?"selected":""}>Tek seçim</option><option value="cok" ${g.tip==="cok"?"selected":""}>Birden çok seçim</option></select>
  <label class="secim"><input type="checkbox" class="sgZ" ${g.z?"checked":""}>Zorunlu</label><button type="button" class="btn kucuk ince" data-sec-sil aria-label="Grubu sil">${ik("cop")}</button></div>
  <textarea class="sgOps" rows="3" maxlength="900" placeholder="Her satıra bir seçenek&#10;Küçük&#10;Büyük = 20" aria-label="Seçenekler" style="margin-top:8px;width:100%">${esc((g.ops||[]).map(secOpYazi).join("\n"))}</textarea></div>`}
function secOku(mdl){const liste=[];
  for(const el of mdl.querySelectorAll("#fSec .sec-grup")){
    const ad=el.querySelector(".sgAd").value.trim(),ops=[];
    for(const sat of el.querySelector(".sgOps").value.split("\n").map(t=>t.trim()).filter(Boolean)){
      const m=/^(.*?)(?:\s*[=+]\s*(\d+(?:[.,]\d+)?)\s*(?:₺|tl)?)?$/i.exec(sat),oa=(m?m[1]:sat).trim(),f=m&&m[2]?Math.round(parseFloat(m[2].replace(",","."))*100)/100:0;
      if(!oa)return {hata:`"${sat}" satırında seçenek adı yok.`};
      if(ops.some(o=>o.ad.toLocaleLowerCase("tr")===oa.toLocaleLowerCase("tr")))return {hata:`"${ad||"Seçenek"}" grubunda "${oa}" iki kez yazılmış.`};
      ops.push({ad:oa.slice(0,40),f})}
    if(!ad&&!ops.length)continue;
    if(!ad)return {hata:"Her seçenek grubuna bir ad verin (ör. Boy)."};
    if(!ops.length)return {hata:`"${ad}" grubuna en az bir seçenek yazın.`};
    if(ops.length>15)return {hata:`"${ad}" grubunda en fazla 15 seçenek olabilir.`};
    liste.push({ad:ad.slice(0,40),tip:el.querySelector(".sgTip").value==="cok"?"cok":"tek",z:el.querySelector(".sgZ").checked,ops})}
  if(liste.length>8)return {hata:"En fazla 8 seçenek grubu olabilir."};
  return {liste}}
// Yasal ürün bilgisi (yasal.js, SQL 21): bileşenlerde geçen alerjen/alkol/domuz sözcüklerinden öneri, alerjen ↔ "içermez" dışlaması
function yasalFormBagla(mdl){
  const Y=window.PQ_YASAL,yazi=$("fIcYazi"),a0=$("fA0");if(!yazi)return;
  const guncelle=()=>{
    if(!Y){yazi.textContent="";return}
    const o=Y.oner($("fIc").value),sec=new Set([...mdl.querySelectorAll(".fA:checked")].map(i=>i.value));
    const eksA=o.a.filter(k=>!sec.has(k)),eksAlk=o.alk&&!$("fAlk").checked,eksDom=o.dom&&!$("fDom").checked;
    if(!o.a.length&&!o.alk&&!o.dom){yazi.innerHTML="";return}
    const bul=o.a.map(k=>`${esc((o.soz[k]||[])[0]||"")} → ${esc(AM.ALG[k]||k)}`).concat(o.alk?["alkol"]:[],o.dom?["domuz"]:[]);
    yazi.innerHTML=eksA.length||eksAlk||eksDom
      ?`${ik("uyari")} Bileşenlerde geçenler: ${bul.join(", ")}. İşaretlenmemiş: <b>${esc(eksA.map(k=>AM.ALG[k]||k).concat(eksAlk?["Alkol"]:[],eksDom?["Domuz kaynaklı"]:[]).join(", "))}</b>. <button type="button" class="btn kucuk ince" id="fYasalIsaretle">Önerileri işaretle</button> <span class="not">Öneri sözcüklere göredir; doğruluğunu siz kontrol edin.</span>`
      :`${ik("tik")} Bileşenlerde geçen alerjenler işaretli.`;
  };
  mdl.addEventListener("input",e=>{if(e.target.id==="fIc")guncelle()});
  mdl.addEventListener("change",e=>{const t=e.target;
    if(t.classList&&t.classList.contains("fA")&&t.checked)a0.checked=false;
    if(t===a0&&a0.checked)mdl.querySelectorAll(".fA:checked").forEach(i=>{i.checked=false});
    if(t.classList&&t.classList.contains("fA")||t===a0||t.id==="fAlk"||t.id==="fDom")guncelle()});
  mdl.addEventListener("click",e=>{if(!e.target.closest("#fYasalIsaretle")||!Y)return;const o=Y.oner($("fIc").value);
    mdl.querySelectorAll(".fA").forEach(i=>{if(o.a.includes(i.value))i.checked=true});if(o.a.length)a0.checked=false;
    if(o.alk)$("fAlk").checked=true;if(o.dom)$("fDom").checked=true;guncelle()});
  guncelle();
}
function urunFormu(x,varsayilanKat){
  const yeni=!x;
  x=x||{id:V.menu.reduce((m,y)=>Math.max(m,+y.id||0),0)+1,c:varsayilanKat!=null&&varsayilanKat!==""?+varsayilanKat:(KATL()[0]||{id:0}).id,n:"",d:"",p:"",st:20,off:false,a:[],t:[]};
  const m0=maliyet(x.id),st0=x.st;let img=x.img||"";
  const mdl=modal(`<h3>${yeni?"Yeni ürün":"Ürünü düzenle"}</h3>
   <div style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap">
    <div><div class="resim-on" id="fImgOn">${img?`<img src="${esc(img)}" alt="">`:ik("tabak")}</div>
     <div class="btn-grup" style="margin-top:8px"><label class="btn kucuk" style="cursor:pointer">${ik("arti")}Resim<input type="file" id="fImg" accept="image/*" hidden></label><button type="button" class="btn kucuk ince" id="fImgSil" ${img?"":"hidden"}>Kaldır</button></div></div>
    <div style="flex:1;min-width:240px">
     <div class="alan"><label class="et" for="fN">Ürün adı</label><input id="fN" maxlength="80" value="${esc(x.n)}" required></div>
     <div class="${yonetici()?"form3":"form2"}">
      <div class="alan"><label class="et" for="fP">Satış fiyatı (₺)</label><input id="fP" type="number" min="0" step="0.5" inputmode="decimal" value="${esc(x.p)}" data-i="fMarj"></div>
      ${yonetici()?`<div class="alan"><label class="et" for="fM">Maliyet (₺)</label><input id="fM" type="number" min="0" step="0.01" inputmode="decimal" value="${m0==null?"":esc(m0)}" data-i="fMarj" placeholder="İsteğe bağlı"></div>`:""}
      <div class="alan"><label class="et" for="fS">Stok (porsiyon)</label><input id="fS" type="number" min="0" step="1" inputmode="numeric" value="${esc(x.st==null?"":x.st)}"></div>
     </div><p class="ipucu" id="fMarjYazi" style="margin:-6px 0 8px"></p></div></div>
   <div class="form2">
    <div class="alan"><label class="et" for="fC">Kategori</label><select id="fC">${KATL().map(k=>`<option value="${k.id}" ${k.id===+x.c?"selected":""}>${esc(k.ad)}${k.istasyon==="bar"?" (bar)":""}</option>`).join("")}</select></div>
    <div class="alan"><label class="et" for="fT">Etiketler</label><input id="fT" value="${esc((x.t||[]).join(", "))}" placeholder="hafif, vejetaryen, acı"><p class="ipucu">Virgülle ayırın. Menü asistanı öneri yaparken kullanır.</p></div>
   </div>
   <div class="alan"><label class="et" for="fD">Açıklama</label><textarea id="fD" maxlength="240" rows="2" placeholder="Müşteri menüsünde ürün adının altında görünür">${esc(x.d||"")}</textarea></div>
   <div class="alan"><span class="et">Yanına iyi gider</span>
    <div class="form3 yi-sec">${[0,1,2].map(i=>`<select class="fYi" aria-label="Yanına iyi gider, ${i+1}. öneri"><option value="">—</option>${yiSecenek(x,(x.yi||[])[i])}</select>`).join("")}</div>
    <p class="ipucu" id="fYiYazi">Müşteri bu ürünü sepete ekleyince ve sepetinde bu ürünler önerilir; en fazla 3 ürün. Tükenen ya da müşterinin alerjisine uymayan öneri gösterilmez.</p>
    ${yeni?"":`<button type="button" class="btn kucuk ince" id="fYiOner">${ik("yildiz")}Siparişlere göre öner</button>`}</div>
   ${yonetici()?`<div class="alan"><span class="et">Seçenekler (boy, şeker, ekstra…)</span><div id="fSec">${(x.sec||[]).map(secGrupHtml).join("")}</div>
    <div class="btn-grup">${Object.keys(SEC_HAZIR).map(k=>`<button type="button" class="btn kucuk ince" data-sec-hazir="${k}">${ik("arti")}${esc(k)}</button>`).join("")}<button type="button" class="btn kucuk ince" data-sec-hazir="">${ik("arti")}Boş grup</button></div>
    <p class="ipucu">Müşteri ürünü sepete eklerken seçer. Her satıra bir seçenek yazın; ek ücret varsa "Büyük = 20" gibi. "Zorunlu" grupta müşteri seçmeden sepete ekleyemez. Fiyat sunucuda hesaplanır; stok ürün başınadır.</p></div>`:""}
   <div class="alan yasal-bolum"><span class="et">Ürün bilgisi: içindekiler, alerjenler, enerji</span>
    <p class="ipucu">Yasal zorunluluk (Gıda Etiketleme ve Tüketicileri Bilgilendirme Yönetmeliği): bileşen listesi 31 Aralık 2026'dan, enerji 31 Aralık 2027'den itibaren; alerjenler zaten zorunlu. Müşteri menüsünde, basılı menüde ve menü asistanında gösterilir.</p>
    <div class="alan"><label class="et" for="fIc">İçindekiler (bileşenler)</label><textarea id="fIc" maxlength="1000" rows="3" placeholder="Örn. dana kıyma, soğan, ekmek içi (buğday unu), yumurta, tuz, karabiber">${esc(x.ic||"")}</textarea>
     <p class="ipucu">Yemeğin içindeki her şeyi yazın. Alerjen, alkol ve domuz kaynaklı bileşenler müşteri menüsünde kendiliğinden kalın görünür.</p><p class="ipucu yasal-oneri" id="fIcYazi" aria-live="polite"></p></div>
    <div class="form2">
     <div class="alan"><label class="et" for="fK">Enerji (kcal / porsiyon)</label><input id="fK" type="number" min="0" max="5000" step="1" inputmode="numeric" value="${esc(x.kcal==null?"":x.kcal)}" placeholder="Örn. 450"><p class="ipucu">Bir porsiyonun toplam kalorisi. Her bileşenin gramı × 100 gramdaki kalorisi ÷ 100, toplanır.</p></div>
     <div class="alan"><label class="et" for="fPor">Porsiyon miktarı</label><input id="fPor" maxlength="30" value="${esc(x.por||"")}" placeholder="Örn. 250 g ya da 330 ml"><p class="ipucu">İsteğe bağlı; enerjinin yanında görünür.</p></div>
    </div>
    <div class="alan"><span class="et">Alerjenler (yönetmelikteki 14 alerjen)</span><div class="alerjen">${Object.entries(AM.ALG).map(([k,ad])=>`<label class="secim"><input type="checkbox" class="fA" value="${k}" ${(x.a||[]).includes(k)?"checked":""}>${esc(ad)}</label>`).join("")}</div>
     <label class="secim"><input type="checkbox" id="fA0" ${x.a0===true&&!(x.a||[]).length?"checked":""}>Bu ürün 14 alerjenden hiçbirini içermez</label>
     <p class="ipucu">Hiçbiri işaretli değilse müşteri menüsünde "Alerjen bilgisi için personele sorun" yazar. Alerjen bilgisi işletmenin sorumluluğundadır; "Alerjiniz varsa personele söyleyin" uyarısı her zaman görünür.</p></div>
    <div class="alan"><span class="et">Ayrıca belirtilmesi gerekenler</span>
     <label class="secim"><input type="checkbox" id="fAlk" ${x.alk===true?"checked":""}>Alkol içerir</label>
     <label class="secim"><input type="checkbox" id="fDom" ${x.dom===true?"checked":""}>Domuz kaynaklı bileşen içerir</label></div>
   </div>
   ${yonetici()?`<div class="alan one-cikar"><span class="et">Öne çıkarma ve menü asistanı</span>
    <div class="form2">
     <div class="alan"><label class="et" for="fVurgu">Kartta kısa not</label><input id="fVurgu" maxlength="60" value="${esc(x.vurgu||"")}" placeholder="Örn. Gerçek Antep fıstığından"><p class="ipucu">Müşteri menüsünde ürün kartında tek satır olarak görünür.</p></div>
     <div class="alan"><span class="et">Rozetler</span>
      <label class="secim"><input type="checkbox" id="fYeni" ${yeniGun(x)!=null?"checked":""}>Yeni ürün <span class="not">${yeniGun(x)!=null?`(${Math.max(1,Math.ceil(YENI_GUN-yeniGun(x)))} gün daha görünür)`:`(${YENI_GUN} gün "Yeni" rozeti)`}</span></label>
      <label class="secim"><input type="checkbox" id="fSef" ${x.sef===true?"checked":""}>Şefin önerisi</label></div>
    </div>
    <div class="alan"><label class="et" for="fAi">Menü asistanı için ayrıntı</label><textarea id="fAi" maxlength="600" rows="3" placeholder="Örn. Bu hafta menüye girdi. Gerçek Antep fıstığıyla yapıyoruz, hamuru elde açılıyor; iki kişi paylaşabilir.">${esc(x.ai||"")}</textarea>
     <p class="ipucu">Menü asistanı öneri yaparken ve "bunda ne var?", "acı mı?" gibi soruları cevaplarken bu bilgiyi kullanır; ürün ayrıntısında da görünür. Menü bilgileri herkese açıktır: gizli tarif, maliyet ya da kişisel bilgi yazmayın.</p></div>
    ${yeni?"":`<div class="alan"><span class="et">Misafir yorumları</span><div id="fYorum"><p class="ipucu">Yorumlar yükleniyor…</p></div></div>`}
   </div>`:""}
   <label class="anahtar"><input type="checkbox" id="fOn" ${x.off?"":"checked"}><i></i><span>Satışta <span class="not">(kapalıysa menüde "Tükendi" görünür, sipariş alınmaz)</span></span></label>
   <p class="hata-yazi" id="fHata" role="alert"></p>
   <div class="modal-alt">${yeni?"":`<button class="btn tehlike" data-e="urunSil" data-id="${x.id}" style="margin-right:auto">${ik("cop")}Sil</button>`}<button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="fKaydet">${yeni?"Ürünü ekle":"Kaydet"}</button></div>`,{genis:true});
  YAZ.fMarj();yasalFormBagla(mdl);
  if($("fYorum"))urunYorumlari(+x.id).then(l=>{const k=$("fYorum");if(k)k.innerHTML=urunYorumHtml(l)}).catch(er=>{const k=$("fYorum");if(k)k.innerHTML=`<p class="ipucu">Yorumlar okunamadı: ${esc(er.message||er)}</p>`});
  mdl.addEventListener("click",ev=>{const h=ev.target.closest("[data-sec-hazir]"),d=ev.target.closest("[data-sec-sil]");
    if(h){const k=$("fSec");if(k.children.length>=8){$("fHata").textContent="En fazla 8 seçenek grubu eklenebilir.";return}k.insertAdjacentHTML("beforeend",secGrupHtml(SEC_HAZIR[h.dataset.secHazir]||{ad:"",tip:"tek",z:false,ops:[]}));const a=k.lastElementChild.querySelector(h.dataset.secHazir?".sgOps":".sgAd");if(a)a.focus()}
    if(d)d.closest(".sec-grup").remove()});
  const on=$("fImgOn"),sil=$("fImgSil");
  $("fImg").onchange=async e=>{const f=e.target.files[0];if(!f)return;on.innerHTML=`<div class="cark"></div>`;
    try{img=await C.resimYukle(await kucult(f,800),x.id);on.innerHTML=`<img src="${esc(img)}" alt="">`;sil.hidden=false}catch(er){on.innerHTML=img?`<img src="${esc(img)}" alt="">`:ik("tabak");hataGoster(er)}e.target.value=""};
  sil.onclick=()=>{img="";on.innerHTML=ik("tabak");sil.hidden=true};
  if($("fYiOner"))$("fYiOner").onclick=async ev=>{const b=ev.currentTarget,y=$("fYiYazi");b.disabled=true;y.textContent="Siparişler inceleniyor…";
    try{const l=await yiOner(+x.id),sec=[...mdl.querySelectorAll(".fYi")];
      if(!l.length){y.textContent="Son 60 günde bu ürünle birlikte yeterince sipariş yok. Önerileri elle seçebilirsiniz.";return}
      sec.forEach((e,i)=>{e.value=l[i]?String(l[i].id):""});
      y.textContent=`Son 60 günde ${x.n||"bu ürün"} ile en çok birlikte sipariş edilenler: ${l.map(o=>`${o.n} (${o.masa} masa)`).join(", ")}. Kaydetmeyi unutmayın.`}
    catch(er){y.textContent="Siparişler okunamadı: "+(er.message||er)}finally{b.disabled=false}};
  $("fKaydet").onclick=async ev=>{
    const btn=ev.currentTarget,yaz=t=>{$("fHata").textContent=t||""};yaz("");
    const n=$("fN").value.trim(),pS=$("fP").value,p=Number(pS),stS=$("fS").value,mS=$("fM")?$("fM").value.trim():"",kS=$("fK").value;
    if(!n){yaz("Ürün adını yazın.");$("fN").focus();return}
    if(pS===""||!(p>=0)){yaz("Satış fiyatını yazın.");$("fP").focus();return}
    if(mS!==""&&!(+mS>=0)){yaz("Maliyet geçersiz.");return}
    if(stS!==""&&!(+stS>=0)){yaz("Stok 0 ya da daha büyük olmalı.");return}
    const secO=$("fSec")?secOku(mdl):null;if(secO&&secO.hata){yaz(secO.hata);return}
    const g=yeni?{}:(urun(x.id)||x); // en güncel sunucu verisi (stok bu arada satışla değişmiş olabilir)
    const veri=Object.assign({},g,{id:x.id,n,d:$("fD").value.trim(),p:Math.round(p*100)/100,c:+$("fC").value,off:!$("fOn").checked,
      a:[...mdl.querySelectorAll(".fA:checked")].map(i=>i.value).concat((g.a||[]).filter(k=>!(k in AM.ALG))),
      t:$("fT").value.split(",").map(s=>s.trim()).filter(Boolean).slice(0,10),ic:$("fIc").value.trim(),img});
    const yi=[...new Set([...mdl.querySelectorAll(".fYi")].map(e=>+e.value).filter(v=>v>0&&v!==+x.id))].slice(0,3);
    if(yi.length)veri.yi=yi;else delete veri.yi;
    if(secO){if(secO.liste.length)veri.sec=secO.liste;else delete veri.sec}
    if(kS!==""&&!(+kS>=0&&+kS<=5000)){yaz("Enerji 0 ile 5000 kcal arasında olmalı.");$("fK").focus();return}
    if(kS!=="")veri.kcal=Math.round(+kS);else delete veri.kcal;
    {const por=$("fPor").value.trim().slice(0,30);if(por)veri.por=por;else delete veri.por}
    veri.ic=veri.ic.slice(0,1000);
    if($("fA0").checked&&!veri.a.length)veri.a0=true;else delete veri.a0;
    if($("fAlk").checked)veri.alk=true;else delete veri.alk;
    if($("fDom").checked)veri.dom=true;else delete veri.dom;
    if(!veri.ic)delete veri.ic;if(!veri.img)delete veri.img;
    if($("fAi")){
      const vu=$("fVurgu").value.trim().slice(0,60),ai=$("fAi").value.trim().slice(0,600);
      if(vu)veri.vurgu=vu;else delete veri.vurgu;
      if(ai)veri.ai=ai;else delete veri.ai;
      if($("fSef").checked)veri.sef=true;else delete veri.sef;
      // Yeni rozeti: işaret sürerken ilk tarih korunur (30 gün ondan sayılır); yeniden işaretlenince bugünden başlar
      if($("fYeni").checked){if(yeniGun(g)==null)veri.yeni=ymd(new Date())}else delete veri.yeni;
    }
    const stY=stS===""?null:Math.round(+stS);
    // Stok sayısı sunucunundur (SQL 13): yeni üründe ilk stok yazılır; var olan üründe değiştiyse sayım olarak stok_toplu ile
    if(yeni){veri.st=stY==null?0:stY;veri.r=0;veri.rc=0}
    const stSay=!yeni&&stY!=null&&String(stY)!==String(st0==null?"":st0);
    btn.disabled=true;
    try{
      if(yeni)await sorgu(C.sb.from("menu_urunleri").insert({isletme_id:C.isletmeId,id:x.id,veri}));
      else await sorgu(C.sb.from("menu_urunleri").update({veri}).eq("isletme_id",C.isletmeId).eq("id",x.id));
      if(stSay)await rpc("stok_toplu",{p_liste:[{id:+x.id,st:stY}],p_neden:"sayim",p_aciklama:"Ürün formundan"});
      if(yonetici()){
        if(mS!==""&&+mS!==m0){await sorgu(C.sb.from("urun_maliyetleri").upsert({isletme_id:C.isletmeId,urun_id:x.id,maliyet:Math.round(+mS*100)/100,guncelleme:new Date().toISOString()},{onConflict:"isletme_id,urun_id"}));if(P.maliyet)P.maliyet.set(x.id,Math.round(+mS*100)/100)}
        else if(mS===""&&m0!=null){await sorgu(C.sb.from("urun_maliyetleri").delete().eq("isletme_id",C.isletmeId).eq("urun_id",x.id));if(P.maliyet)P.maliyet.delete(x.id)}
      }
      modalKapat();bildir(yeni?`"${n}" menüye eklendi`:`"${n}" kaydedildi`);await C.yenile();
    }catch(er){btn.disabled=false;yaz(er.message)}
  };
}
YAZ.fMarj=()=>{
  const y=$("fMarjYazi");if(!y)return;const p=+$("fP").value,mS=$("fM")?$("fM").value:"";
  if(!yonetici()){y.textContent="";return}
  if(mS===""||!(p>0)){y.textContent="Maliyeti girerseniz birim kâr ve marj hesaplanır. Maliyeti yalnızca yöneticiler görür.";return}
  const m=+mS,x=marj(p,m),a=ayar(),kdv=+a.kdv||0,net=a.kdv_dahil!==false&&kdv>0?p/(1+kdv/100):p;
  y.innerHTML=`Birim kâr <b>${tl(p-m)}</b> · marj <span class="marj ${marjSinif(x)}">%${say(x,0)}</span>${net!==p?` · KDV hariç fiyat ${tl(net)}, marj %${say((net-m)/net*100,0)}`:""}`;
};
EYLEM.urunSil=el=>{
  const x=urun(el.dataset.id);if(!x)return;
  onay("Ürün silinsin mi?",`"${x.n}" menüden kaldırılır. Geçmiş siparişler ve raporlar korunur. Geçici olarak kaldırmak için "Satışta" anahtarını kapatmanız yeterli.`,"Ürünü sil",async()=>{
    await sorgu(C.sb.from("menu_urunleri").delete().eq("isletme_id",C.isletmeId).eq("id",+x.id));
    if(yonetici()&&maliyet(x.id)!=null){try{await sorgu(C.sb.from("urun_maliyetleri").delete().eq("isletme_id",C.isletmeId).eq("urun_id",+x.id));P.maliyet.delete(+x.id)}catch(e){console.warn(e)}}
    bildir(`"${x.n}" silindi`);await C.yenile();
  });
};
EYLEM.kategoriDuzen=()=>{
  let ks=KATL().map(k=>({id:k.id,ad:k.ad,istasyon:k.istasyon||"mutfak"}));
  const sayi=id=>V.menu.filter(x=>+x.c===id).length;
  const m=modal(`<h3>Kategoriler</h3><p class="alt-yazi">Sıra, müşteri menüsündeki sıradır. İstasyon, siparişin mutfak ekranında hangi bölüme (mutfak ya da bar) düşeceğini belirler. İçinde ürün olan kategori silinemez.</p>
   <div id="katListe" class="kat-liste"></div><button type="button" class="btn kucuk" id="katEkle" style="margin-top:6px">${ik("arti")}Kategori ekle</button>
   <p class="hata-yazi" id="katHata"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="katKaydet">Kaydet</button></div>`,{odaksiz:true});
  const yeniden=()=>{m.querySelector("#katListe").innerHTML=ks.map((k,i)=>`<div class="kat-sat"><input value="${esc(k.ad)}" maxlength="40" data-k="${i}" aria-label="Kategori adı"><select data-s="${i}" aria-label="İstasyon"><option value="mutfak"${k.istasyon!=="bar"?" selected":""}>Mutfak</option><option value="bar"${k.istasyon==="bar"?" selected":""}>Bar</option></select><span class="not">${sayi(k.id)} ürün</span><button type="button" class="btn kucuk ikon ince" data-y="${i}" ${i?"":"disabled"} aria-label="Yukarı taşı">↑</button><button type="button" class="btn kucuk ikon ince" data-a="${i}" ${i<ks.length-1?"":"disabled"} aria-label="Aşağı taşı">↓</button><button type="button" class="btn kucuk ikon ince" data-x="${i}" ${sayi(k.id)?'disabled title="İçinde ürün var"':""} aria-label="Sil">${ik("cop")}</button></div>`).join("")};
  yeniden();
  m.addEventListener("input",e=>{const i=e.target.dataset.k;if(i!=null)ks[+i].ad=e.target.value});
  m.addEventListener("change",e=>{const i=e.target.dataset.s;if(i!=null)ks[+i].istasyon=e.target.value});
  m.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
    if(d.y!=null){const i=+d.y;[ks[i-1],ks[i]]=[ks[i],ks[i-1]];yeniden()}
    else if(d.a!=null){const i=+d.a;[ks[i+1],ks[i]]=[ks[i],ks[i+1]];yeniden()}
    else if(d.x!=null){ks.splice(+d.x,1);yeniden()}});
  m.querySelector("#katEkle").onclick=()=>{ks.push({id:Math.max(-1,...ks.map(k=>k.id),...KATL().map(k=>k.id),...V.menu.map(x=>+x.c||0))+1,ad:"Yeni kategori",istasyon:"mutfak"});yeniden();const l=m.querySelectorAll("#katListe input");l[l.length-1].select()};
  m.querySelector("#katKaydet").onclick=async e=>{
    const h=m.querySelector("#katHata");if(!ks.length){h.textContent="En az bir kategori olmalı.";return}if(ks.some(k=>!k.ad.trim())){h.textContent="Kategori adı boş olamaz.";return}
    e.target.disabled=true;
    try{const i=C.isletme||{};await rpc("isletme_ayarla",{p_ad:i.ad||AM.VENUE||"",p_alt_baslik:i.alt_baslik||"",p_kategoriler:ks.map(k=>({id:k.id,ad:k.ad.trim(),istasyon:k.istasyon})),p_google_place_id:i.google_place_id||""});
      await isletmeTazele();modalKapat();bildir("Kategoriler kaydedildi");cizPlanla(0)}
    catch(er){e.target.disabled=false;h.textContent=er.message}
  };
};
EYLEM.topluFiyat=()=>{
  const m=modal(`<h3>Fiyatları toplu güncelle</h3><p class="alt-yazi">Seçtiğiniz kategorideki ürünlerin fiyatı yüzde olarak artırılır ya da azaltılır (azaltmak için eksi yazın). Yeni fiyatlar yalnızca bundan sonraki siparişlere uygulanır.</p>
   <div class="form3"><div class="alan"><label class="et" for="tfK">Kategori</label><select id="tfK"><option value="tum">Tüm ürünler</option>${KATL().map(k=>`<option value="${k.id}">${esc(k.ad)}</option>`).join("")}</select></div>
   <div class="alan"><label class="et" for="tfY">Değişim (%)</label><input id="tfY" type="number" step="0.5" value="10"></div>
   <div class="alan"><label class="et" for="tfR">Yuvarlama</label><select id="tfR"><option value="0">Yok (kuruşlu)</option><option value="1">Tam liraya</option><option value="5" selected>5 ₺'ye</option><option value="10">10 ₺'ye</option></select></div></div>
   <div id="tfOn" class="tablo-kap" style="max-height:300px;overflow:auto;margin:0"></div><p class="hata-yazi" id="tfH"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="tfB">Fiyatları güncelle</button></div>`,{genis:true});
  const hesap=()=>{const k=$("tfK").value,y=+$("tfY").value||0,r=+$("tfR").value;
    return V.menu.filter(x=>k==="tum"||String(x.c)===k).map(x=>{let p=(+x.p||0)*(1+y/100);p=r?Math.max(r,Math.round(p/r)*r):Math.round(p*100)/100;return {x,p:Math.max(0,p)}})};
  const goster=()=>{const l=hesap();$("tfOn").innerHTML=l.length?`<table class="tablo"><thead><tr><th>Ürün</th><th class="s">Şimdi</th><th class="s">Yeni</th></tr></thead><tbody>${l.map(a=>`<tr><td>${esc(a.x.n)}</td><td class="s">${tl(a.x.p)}</td><td class="s"><b>${tl(a.p)}</b></td></tr>`).join("")}</tbody></table>`:bosDurum("menu","Bu kategoride ürün yok","")};
  ["tfK","tfY","tfR"].forEach(id=>{m.querySelector("#"+id).addEventListener("input",goster);m.querySelector("#"+id).addEventListener("change",goster)});goster();
  m.querySelector("#tfB").onclick=async e=>{
    const l=hesap().filter(a=>a.p!==+a.x.p);if(!l.length){$("tfH").textContent="Değişecek fiyat yok.";return}
    e.target.disabled=true;let n=0;
    try{for(const a of l){const g=urun(a.x.id)||a.x;await sorgu(C.sb.from("menu_urunleri").update({veri:Object.assign({},g,{p:a.p})}).eq("isletme_id",C.isletmeId).eq("id",+a.x.id));n++}
      modalKapat();bildir(`${n} ürünün fiyatı güncellendi`);await C.yenile()}
    catch(er){e.target.disabled=false;$("tfH").textContent=`${n} ürün güncellendi, sonra hata oluştu: ${er.message}`}
  };
};
EYLEM.menuCsv=()=>csv(`paceqr-menu-${ymd(new Date())}.csv`,[["id","kategori","urun","aciklama","fiyat","maliyet","marj_yuzde","stok","satista","alerjenler","icindekiler","kcal","etiketler","puan","puan_sayisi","kart_notu","yeni","sefin_onerisi","asistan_notu"]]
  .concat(V.menu.map(x=>{const m=maliyet(x.id),mj=marj(+x.p,m);return [x.id,katAd(x.c),x.n,x.d||"",x.p,m==null?"":m,mj==null?"":Math.round(mj),x.st,x.off?"hayır":"evet",(x.a||[]).map(k=>AM.ALG[k]||k).join(", "),x.ic||"",x.kcal==null?"":x.kcal,(x.t||[]).join(", "),x.rc?x.r:"",x.rc||0,x.vurgu||"",yeniGun(x)!=null?x.yeni:"",x.sef===true?"evet":"",x.ai||""]})));

// =====================================================================
// STOK TAKİBİ
// =====================================================================
P.st={sekme:"urun",ara:"",filtre:"tum",hareket:null,hFiltre:"tum",hUrun:""};
const NEDEN={satis:["Satış","bilgi"],iade:["İptal iadesi",""],giris:["Giriş","ok"],gunluk:["Günlük porsiyon","ok"],sayim:["Sayım","koyu"],fire:["Fire","kritik"],duzeltme:["Düzeltme",""]};
const nedenAnahtar=h=>h.neden==="satis"&&+h.degisim>0?"iade":h.neden;
async function stokHareketYukle(){
  try{P.st.hareket=await sorgu(C.sb.from("stok_hareketleri").select("id,urun_id,urun_adi,degisim,sonra,neden,aciklama,kim_rol,zaman").eq("isletme_id",C.isletmeId).order("zaman",{ascending:false}).limit(500));P.st.hHata=null}
  catch(e){P.st.hareket=P.st.hareket||[];P.st.hHata=e.message}
}
DINLE.push(k=>{if(k==="menu"&&P.aktif==="stok"){clearTimeout(P.st.z);P.st.z=setTimeout(()=>stokHareketYukle().then(()=>cizPlanla(0)),1500)}});
function stokOzet(){
  const ms=V.menu,e=esikStok(),bas=bugunBas(),h=P.st.hareket||[];
  const satis=h.filter(x=>x.neden==="satis"&&Date.parse(x.zaman)>=bas).reduce((s,x)=>s-(+x.degisim||0),0);
  const fire=h.filter(x=>x.neden==="fire"&&Date.parse(x.zaman)>=Date.now()-30*864e5);
  const deger=yonetici()&&P.maliyet?ms.reduce((s,x)=>s+Math.max(0,+x.st||0)*(maliyet(x.id)||0),0):null;
  const fireDeger=yonetici()&&P.maliyet?fire.reduce((s,x)=>s+Math.abs(+x.degisim||0)*(maliyet(x.urun_id)||0),0):null;
  return `<div class="izgara i4">
   <button type="button" class="stat" data-e="stokFiltre" data-f="bitti"><span class="et">${ik("stok")}Tükenen</span><span class="deger">${ms.filter(x=>!x.off&&(+x.st||0)<=0).length}</span><span class="alt">Satışta olup stoğu biten</span></button>
   <button type="button" class="stat" data-e="stokFiltre" data-f="az"><span class="et">${ik("uyari")}Azalan</span><span class="deger">${ms.filter(x=>!x.off&&(+x.st||0)>0&&(+x.st||0)<=e).length}</span><span class="alt">${e} porsiyon ve altı (eşik Ayarlar'da)</span></button>
   <div class="stat"><span class="et">${ik("siparis")}Bugün satılan</span><span class="deger">${say(satis)}</span><span class="alt">porsiyon, stoktan düşen</span></div>
   ${deger!=null?`<div class="stat"><span class="et">${ik("finans")}Stok değeri</span><span class="deger">${tl(deger)}</span><span class="alt">Maliyet üzerinden${fireDeger?` · 30 günde fire ${tl(fireDeger)}`:""}</span></div>`
    :`<div class="stat"><span class="et">${ik("cop")}Fire (30 gün)</span><span class="deger">${say(fire.reduce((s,x)=>s+Math.abs(+x.degisim||0),0))}</span><span class="alt">porsiyon</span></div>`}</div>`;
}
function stokUrunTablo(){
  const S=P.st,ara=S.ara.trim().toLocaleLowerCase("tr"),e=esikStok();
  const l=V.menu.filter(x=>(!ara||x.n.toLocaleLowerCase("tr").includes(ara))&&(S.filtre==="tum"||stokDurum(x)[0]===S.filtre)).sort((a,b)=>{const o={bitti:0,az:1,var:2,kapali:3};return o[stokDurum(a)[0]]-o[stokDurum(b)[0]]||(+a.st||0)-(+b.st||0)});
  if(!V.menu.length)return bosDurum("stok","Menüde ürün yok","Önce menüye ürün ekleyin.");
  if(!l.length)return bosDurum("ara","Bu filtrede ürün yok","");
  const mal=yonetici()&&P.maliyet;
  return `<div class="kart sifir"><div class="tablo-kap"><table class="tablo"><thead><tr><th>Ürün</th><th>Kategori</th><th class="s">Stok</th><th>Durum</th>${mal?`<th class="s">Değer</th>`:""}<th class="s">İşlem</th></tr></thead><tbody>${l.map(x=>{const d=stokDurum(x),m=maliyet(x.id);
    return `<tr><td><div class="urun-ad"><span class="ph">${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:ik("tabak")}</span><b>${esc(x.n)}</b></div></td><td>${esc(katAd(x.c))}</td>
     <td class="s"><b class="sayi" style="font-size:16px">${esc(x.st==null?"—":x.st)}</b>${x.gp!=null?`<span class="alt">günlük ${esc(x.gp)}</span>`:""}</td><td>${d[2]?`<span class="rozet ${d[2]}">${d[1]}</span>`:d[0]==="kapali"?`<span class="rozet">${d[1]}</span>`:`<span class="not">${d[1]}</span>`}</td>
     ${mal?`<td class="s sik">${m==null?`<span class="not">—</span>`:tl(Math.max(0,+x.st||0)*m)}</td>`:""}
     <td class="s sik"><button class="btn kucuk ikon" data-e="stokHizli" data-id="${x.id}" data-n="-1" aria-label="${esc(x.n)} stoğunu 1 azalt" ${(+x.st||0)<=0?"disabled":""}>−</button> <button class="btn kucuk ikon" data-e="stokHizli" data-id="${x.id}" data-n="1" aria-label="${esc(x.n)} stoğunu 1 artır">+</button> <button class="btn kucuk" data-e="stokModal" data-id="${x.id}" data-n="giris">Giriş</button> <button class="btn kucuk" data-e="stokModal" data-id="${x.id}" data-n="sayim">Sayım</button> <button class="btn kucuk ince" data-e="stokModal" data-id="${x.id}" data-n="fire">Fire</button></td></tr>`}).join("")}</tbody></table></div></div>`;
}
function stokHareketTablo(){
  const S=P.st,h=S.hareket;if(!h)return yukleniyor("Hareketler yükleniyor…");
  if(S.hHata)return bosDurum("uyari","Hareketler yüklenemedi",esc(S.hHata));
  const l=h.filter(x=>(S.hFiltre==="tum"||nedenAnahtar(x)===S.hFiltre)&&(!S.hUrun||String(x.urun_id)===S.hUrun));
  if(!l.length)return bosDurum("stok","Hareket yok","Satış, giriş, sayım ve fire kayıtları burada listelenir.");
  return `<div class="kart sifir"><div class="tablo-kap" style="max-height:640px;overflow:auto"><table class="tablo"><thead><tr><th>Zaman</th><th>Ürün</th><th>Hareket</th><th class="s">Değişim</th><th class="s">Sonra</th><th>Kim</th><th>Açıklama</th></tr></thead><tbody>${l.map(x=>{const n=NEDEN[nedenAnahtar(x)]||[x.neden,""],d=+x.degisim||0;
    return `<tr><td class="sik">${tarihSaat(x.zaman)}</td><td>${esc((urun(x.urun_id)||{}).n||x.urun_adi||("#"+x.urun_id))}</td><td><span class="rozet ${n[1]}">${esc(n[0])}</span></td><td class="s sik"><b style="color:${d<0?"var(--kritik)":"var(--ok)"}">${d>0?"+":""}${d}</b></td><td class="s">${esc(x.sonra==null?"—":x.sonra)}</td><td>${esc(ROLLER[x.kim_rol]||({musteri:"Müşteri siparişi",sistem:"Sistem"})[x.kim_rol]||x.kim_rol||"—")}</td><td class="not">${esc(x.aciklama||"")}</td></tr>`}).join("")}</tbody></table></div></div><p class="not">Son ${h.length} hareket gösteriliyor.</p>`;
}
function stokGovde(){
  const S=P.st;
  if(S.sekme==="urun")return `<div class="araclar"><input type="search" placeholder="Ürün ara" value="${esc(S.ara)}" data-i="stokAra" style="max-width:260px" aria-label="Stokta ara"><div class="cipler">${[["tum","Tümü"],["bitti","Tükenen"],["az","Azalan"],["var","Yeterli"],["kapali","Satışa kapalı"]].map(c=>`<button class="cip${S.filtre===c[0]?" on":""}" data-e="stokFiltre" data-f="${c[0]}">${c[1]}</button>`).join("")}</div></div><div id="stokTablo">${stokUrunTablo()}</div>`;
  const ad=new Map();(S.hareket||[]).forEach(x=>ad.set(String(x.urun_id),(urun(x.urun_id)||{}).n||x.urun_adi||("#"+x.urun_id)));
  return `<div class="araclar"><div class="cipler">${[["tum","Tümü"],["satis","Satış"],["giris","Giriş"],["gunluk","Günlük"],["sayim","Sayım"],["fire","Fire"],["duzeltme","Düzeltme"],["iade","İptal iadesi"]].map(c=>`<button class="cip${S.hFiltre===c[0]?" on":""}" data-e="stokHFiltre" data-f="${c[0]}">${c[1]}</button>`).join("")}</div>
   <select data-d="stokHUrun" style="width:auto;max-width:240px" aria-label="Ürüne göre süz"><option value="">Tüm ürünler</option>${[...ad.entries()].sort((a,b)=>a[1].localeCompare(b[1],"tr")).map(([id,n])=>`<option value="${esc(id)}" ${S.hUrun===id?"selected":""}>${esc(n)}</option>`).join("")}</select>
   <span class="sag"></span><button class="btn" data-e="stokHareketCsv">${ik("indir")}CSV</button><button class="btn ince ikon" data-e="stokHYenile" aria-label="Yenile">${ik("yenile")}</button></div>${stokHareketTablo()}`;
}
sayfa("stok",{baslik:"Stok takibi",ikon:"stok",roller:["yonetici"],yetki:"stok",
 yukle:async()=>{await Promise.all([stokHareketYukle(),maliyetYukle()])},
 ciz:()=>`<div class="sayfa-bas"><div><h2>Stok takibi</h2><p>Siparişte stok kendiliğinden düşer; iptal edilen kalem geri eklenir. Mal kabulü, sayım ve fireyi buradan girin; her hareket kimin yaptığıyla kaydedilir.</p></div>
   <div class="btn-grup"><a class="btn" href="mutfak.html" target="_blank" rel="noopener">${ik("mutfak")}Mutfak ekranı</a><button class="btn" data-e="stokToplu" data-n="sayim">${ik("tik")}Toplu sayım</button><button class="btn" data-e="stokToplu" data-n="gunluk">${ik("saat")}Günü başlat</button><button class="btn ana" data-e="stokModal" data-n="giris">${ik("arti")}Stok girişi</button></div></div>
   <div id="stokOzet">${stokOzet()}</div><div class="bosluk"></div>
   <div class="sekmeler" role="tablist">${[["urun","Ürünler"],["hareket","Hareketler"]].map(t=>`<button role="tab" class="${P.st.sekme===t[0]?"on":""}" data-e="stokSekme" data-s="${t[0]}">${t[1]}</button>`).join("")}</div>
   <div id="stokGovde">${stokGovde()}</div>`,
 yerinde:()=>{const o=$("stokOzet");if(o)o.innerHTML=stokOzet();if(P.st.sekme==="urun"){const t=$("stokTablo");if(t)t.innerHTML=stokUrunTablo()}else{const g=$("stokGovde");if(g&&!mesgul())g.innerHTML=stokGovde()}},yazarkenDe:true
});
EYLEM.stokSekme=el=>{P.st.sekme=el.dataset.s;ciz(true)};
EYLEM.stokFiltre=el=>{P.st.sekme="urun";P.st.filtre=P.st.filtre===el.dataset.f?"tum":el.dataset.f;ciz(true)};
EYLEM.stokHFiltre=el=>{P.st.hFiltre=el.dataset.f;const g=$("stokGovde");if(g)g.innerHTML=stokGovde()};
DEGIS.stokHUrun=el=>{P.st.hUrun=el.value;const g=$("stokGovde");if(g)g.innerHTML=stokGovde()};
EYLEM.stokHYenile=async el=>{el.disabled=true;await stokHareketYukle();el.disabled=false;ciz(true)};
YAZ.stokAra=el=>{P.st.ara=el.value;clearTimeout(P.st.az);P.st.az=setTimeout(()=>{const t=$("stokTablo");if(t)t.innerHTML=stokUrunTablo()},150)};
EYLEM.stokHizli=async el=>{
  const id=+el.dataset.id,n=+el.dataset.n,x=urun(id);
  await islem(el,()=>rpc("stok_hareketi",{p_urun:id,p_degisim:n,p_neden:"duzeltme",p_aciklama:"Hızlı düzeltme"}),s=>`${x?x.n:"Ürün"}: stok ${s}`).catch(()=>{});
  await C.yenile();
};
EYLEM.stokHareketCsv=()=>{const h=P.st.hareket||[];csv(`paceqr-stok-hareketleri-${ymd(new Date())}.csv`,[["zaman","urun","hareket","degisim","sonra","kim","aciklama"]].concat(h.map(x=>[tarihSaat(x.zaman),(urun(x.urun_id)||{}).n||x.urun_adi||x.urun_id,(NEDEN[nedenAnahtar(x)]||[x.neden])[0],x.degisim,x.sonra,ROLLER[x.kim_rol]||x.kim_rol||"",x.aciklama||""])))};
EYLEM.stokModal=el=>stokModal(el.dataset.id,el.dataset.n);
// Günü başlat (günlük porsiyon) ve toplu sayım: tek işlemde birçok ürünün stoğu yeni değere ayarlanır
EYLEM.stokToplu=el=>topluStokModal(el.dataset.n);
function topluStokModal(tur){
  if(!V.menu.length){bildir("Menüde ürün yok",true);return}
  const gunluk=tur==="gunluk",l=V.menu.slice().sort((a,b)=>(+a.c||0)-(+b.c||0)||String(a.n).localeCompare(String(b.n),"tr"));
  const gpVar=l.some(x=>x.gp!=null),varsayilanYaz=gunluk&&yonetici();
  const m=modal(`<h3>${gunluk?"Günü başlat: günlük porsiyon":"Toplu sayım"}</h3>
   <p class="alt-yazi">${gunluk?"Gün başında hazırladığınız porsiyon sayısını yazın; stok bu sayıya ayarlanır (üstüne eklenmez). Boş bıraktığınız ürün değişmez.":"Saydığınız miktarı yazın; stok bu sayıya ayarlanır ve fark hareketlere “sayım” olarak düşer. Değişmeyen ürün kaydedilmez."}</p>
   ${gunluk&&!gpVar?`<p class="ipucu">${varsayilanYaz?"Sayıları bir kez girip aşağıdaki kutuyu işaretlerseniz her gün hazır gelir.":"Yönetici her ürün için varsayılan günlük porsiyon kaydedebilir; o zaman sayılar burada hazır gelir."}</p>`:""}
   <div class="toplu-liste"><table class="tablo"><thead><tr><th>Ürün</th><th class="s">Şu an</th><th class="s">${gunluk?"Bugün":"Sayılan"}</th></tr></thead><tbody>${l.map(x=>`<tr><td>${esc(x.n)}<span class="alt">${esc(katAd(x.c))}${x.off?" · satışa kapalı":""}</span></td><td class="s">${esc(x.st==null?"—":x.st)}</td><td class="s"><input type="number" min="0" max="100000" step="1" inputmode="numeric" data-id="${x.id}" value="${gunluk?(x.gp!=null?esc(x.gp):""):esc(x.st==null?"":x.st)}" aria-label="${esc(x.n)}: ${gunluk?"bugünkü porsiyon":"sayılan miktar"}"></td></tr>`).join("")}</tbody></table></div>
   ${varsayilanYaz?`<label class="secim"><input type="checkbox" id="tsVar" ${gpVar?"":"checked"}> <span>Bu sayıları her ürünün varsayılan günlük porsiyonu olarak kaydet</span></label>`:""}
   <p class="not" id="tsOzet"></p><p class="hata-yazi" id="tsH" role="alert"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="tsB">${gunluk?"Stokları ayarla":"Sayımı kaydet"}</button></div>`,{genis:true,odaksiz:true});
  const topla=()=>{const d=[],gp=[];let hata=null;
    m.querySelectorAll("input[data-id]").forEach(i=>{if(i.value.trim()==="")return;const v=+i.value,x=urun(i.dataset.id);if(!x)return;
      if(!Number.isInteger(v)||v<0||v>100000){hata=hata||`${x.n}: 0 ile 100.000 arasında tam sayı yazın.`;return}
      if(v!==(+x.st||0))d.push({id:+x.id,st:v});
      if(gunluk&&(x.gp==null||+x.gp!==v))gp.push({id:+x.id,gp:v})});
    return {d,gp,hata}};
  const ozet=()=>{const t=topla();m.querySelector("#tsOzet").textContent=t.hata?"":t.d.length?`${t.d.length} üründe stok değişecek`:"Henüz değişen stok yok"};
  m.querySelector(".toplu-liste").addEventListener("input",ozet);ozet();
  m.querySelector("#tsB").onclick=async e=>{
    const t=topla(),h=m.querySelector("#tsH"),kutu=m.querySelector("#tsVar"),gpYaz=!!(kutu&&kutu.checked&&t.gp.length);
    if(t.hata){h.textContent=t.hata;return}
    if(!t.d.length&&!gpYaz){h.textContent=gunluk?"Değişecek stok yok.":"Sayım mevcut stokla aynı; değişiklik yok.";return}
    e.target.disabled=true;
    try{
      const n=t.d.length?await rpc("stok_toplu",{p_liste:t.d,p_neden:gunluk?"gunluk":"sayim",p_aciklama:null}):0;
      const g=gpYaz?await rpc("gunluk_porsiyon_ayarla",{p_liste:t.gp}):0;
      modalKapat();bildir(`${gunluk?"Günlük porsiyon":"Sayım"}: ${n} ürünün stoğu güncellendi${g?` · ${g} ürüne varsayılan kaydedildi`:""}`);
      await C.yenile();await stokHareketYukle();cizPlanla(0);
    }catch(er){e.target.disabled=false;h.textContent=er.message}};
}
function stokModal(id,neden){
  if(!V.menu.length){bildir("Menüde ürün yok",true);return}
  let n=neden||"giris";const x=id!=null&&id!==""?urun(id):null;
  const et={giris:"Gelen miktar (porsiyon)",sayim:"Sayılan miktar (porsiyon)",fire:"Fire miktarı (porsiyon)",duzeltme:"Değişim (artırmak için +, azaltmak için −)"};
  const m=modal(`<h3>Stok hareketi</h3><p class="alt-yazi">Mal kabulü, sayım ya da fire kaydı. Her hareket yapan kişiyle birlikte kaydedilir.</p>
   <div class="alan"><label class="et" for="shU">Ürün</label><select id="shU">${V.menu.slice().sort((a,b)=>a.n.localeCompare(b.n,"tr")).map(u=>`<option value="${u.id}" ${x&&+u.id===+x.id?"selected":""}>${esc(u.n)} (stok ${esc(u.st)})</option>`).join("")}</select></div>
   <div class="alan"><span class="et">Hareket türü</span><div class="cipler" id="shN">${[["giris","Stok girişi"],["sayim","Sayım"],["fire","Fire / zayi"],["duzeltme","Düzeltme"]].map(t=>`<button type="button" class="cip${t[0]===n?" on":""}" data-n="${t[0]}">${t[1]}</button>`).join("")}</div></div>
   <div class="form2"><div class="alan"><label class="et" for="shA" id="shAEt"></label><input id="shA" type="number" step="1" inputmode="numeric"></div><div class="alan"><span class="et">Sonuç</span><div id="shSonuc" style="padding:9px 0;font-weight:700">—</div></div></div>
   <div class="alan"><label class="et" for="shAc">Açıklama (isteğe bağlı)</label><input id="shAc" maxlength="200" placeholder="Örn. tedarikçi irsaliyesi, son kullanma tarihi geçti"></div>
   <p class="hata-yazi" id="shH" role="alert"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="shB">Kaydet</button></div>`,{odaksiz:true});
  const hesap=()=>{const u=urun(m.querySelector("#shU").value),v=m.querySelector("#shA").value;if(!u||v==="")return null;const a=Math.round(+v),st=+u.st||0;
    const d=n==="giris"?a:n==="fire"?-a:n==="sayim"?a-st:a;return {u,a,d,st,son:Math.max(0,st+d)}};
  const goster=()=>{m.querySelector("#shAEt").textContent=et[n];const h=hesap();m.querySelector("#shSonuc").innerHTML=h?`${h.st} → <b>${h.son}</b> <span class="not">(${h.d>0?"+":""}${h.d})</span>`:"—"};
  m.querySelector("#shN").onclick=e=>{const b=e.target.closest("[data-n]");if(!b)return;n=b.dataset.n;m.querySelectorAll("#shN .cip").forEach(c=>c.classList.toggle("on",c===b));goster();m.querySelector("#shA").focus()};
  m.querySelector("#shU").onchange=goster;m.querySelector("#shA").oninput=goster;goster();setTimeout(()=>m.querySelector("#shA").focus(),40);
  m.querySelector("#shB").onclick=async e=>{
    const h=hesap(),y=m.querySelector("#shH");
    if(!h){y.textContent="Miktarı yazın.";return}
    if((n==="giris"||n==="fire")&&h.a<=0){y.textContent="Miktar 0'dan büyük olmalı.";return}
    if(n==="sayim"&&h.a<0){y.textContent="Sayılan miktar eksi olamaz.";return}
    if(!h.d){y.textContent=n==="sayim"?"Sayım mevcut stokla aynı; değişiklik yok.":"Değişim 0 olamaz.";return}
    e.target.disabled=true;
    try{const son=await rpc("stok_hareketi",{p_urun:+h.u.id,p_degisim:h.d,p_neden:n,p_aciklama:m.querySelector("#shAc").value.trim()||null});
      modalKapat();bildir(`${h.u.n}: stok ${son}`);await C.yenile();await stokHareketYukle();cizPlanla(0)}
    catch(er){e.target.disabled=false;y.textContent=er.message}
  };
}

// =====================================================================
// ŞUBELER (birden çok işletme: geçiş, karşılaştırma, yeni şube açma)
// =====================================================================
// Sol üstteki işletme kutusu: şube seçimi
EYLEM.subeSec=()=>{
  if(!subeDegisir())return;
  const l=P.subeler.slice().sort((a,b)=>(b.id===C.isletmeId)-(a.id===C.isletmeId)||String(a.ad).localeCompare(String(b.ad),"tr"));
  modal(`<h3>${l.length>1?"Şube seçin":"Şubeler"}</h3><p class="alt-yazi">${l.length>1?"Panel, garson ve mutfak ekranları bu cihazda seçtiğiniz şubede çalışır. Başka cihazlar kendi şubesinde kalır.":"Şu an tek şubeniz var. Yeni şube açtığınızda buradan şubeler arasında geçebilirsiniz."}</p>
   <div class="sube-liste" role="list">${l.map(s=>{const bu=s.id===C.isletmeId;return `<button type="button" role="listitem" class="sube-sec${bu?" on":""}" data-e="subeGec" data-id="${esc(s.id)}"${bu?' aria-current="true"':""}><span class="logo">${subeHarf(s.ad)}</span><span class="ad"><b>${esc(s.ad)}</b><small>${esc(ROLLER[s.rol]||s.rol||"")}${s.plan?" · "+esc(planAd(s.plan)):""} · ${esc(s.slug)}</small></span>${bu?`<span class="rozet ok">${ik("tik")}Buradasınız</span>`:ik("sag","ok-ikon")}</button>`}).join("")}</div>
   <div class="modal-alt">${yonetici()?`<button class="btn" data-e="subelerGit">${ik("sube")}Şubeleri karşılaştır</button><button class="btn ana" data-e="sbYeni">${ik("arti")}Yeni şube aç</button>`:`<button class="btn" data-e="kapat">Kapat</button>`}</div>`,{odaksiz:true});
};
EYLEM.subelerGit=()=>{modalKapat();git("subeler")};
EYLEM.subeGec=async el=>{
  const id=el.dataset.id;if(!id||id===C.isletmeId){modalKapat();return}
  const s=P.subeler.find(x=>x.id===id)||{};
  document.querySelectorAll("[data-e=subeGec]").forEach(b=>b.disabled=true);
  bildir(`${s.ad||"Şube"} açılıyor…`);
  try{await C.subeSec(id)}catch(e){document.querySelectorAll("[data-e=subeGec]").forEach(b=>b.disabled=false);hataGoster(e)}
};

P.sb={aralik:"bugun",veri:null};
const SB_ARALIK=[["bugun","Bugün",1],["7","Son 7 gün",7],["30","Son 30 gün",30]];
async function subeRaporYukle(){
  const g=(SB_ARALIK.find(a=>a[0]===P.sb.aralik)||SB_ARALIK[0])[2],n=new Date(),b=ymd(gunEkle(n,-(g-1))),s=ymd(n),k=b+"/"+s;P.sb.veri={k,b,s};
  try{const [r]=await Promise.all([rpc("rapor_subeler",{p_bas:b,p_son:s}),subelerYukle()]);if(P.sb.veri.k===k)P.sb.veri={k,b,s,r:r||[]}}
  catch(e){if(P.sb.veri.k===k)P.sb.veri={k,b,s,hata:e.message}}
}
const PLAN_DURUM={pilot:["Pilot","bilgi"],deneme:["Deneme","bilgi"],aktif:["Aktif","ok"],gecikmede:["Gecikmede","uyari"],askida:["Askıda","kritik"],iptal:["İptal","kritik"]};
sayfa("subeler",{baslik:"Şubeler",ikon:"sube",roller:["yonetici"],
 yukle:subeRaporYukle,
 ciz:()=>{
  const v=P.sb.veri;
  const ust=`<div class="sayfa-bas"><div><h2>Şubeler</h2><p>Yönettiğiniz şubeler yan yana. Bir şubeye geçtiğinizde panel, garson ve mutfak ekranı bu cihazda o şubede çalışır.</p></div>
   <div class="btn-grup"><button class="btn" data-e="sbCsv" ${v&&v.r&&v.r.length?"":"disabled"}>${ik("indir")}CSV</button><button class="btn ana" data-e="sbYeni">${ik("arti")}Yeni şube aç</button></div></div>
   <div class="araclar"><div class="cipler">${SB_ARALIK.map(c=>`<button class="cip${P.sb.aralik===c[0]?" on":""}" data-e="sbAralik" data-a="${c[0]}">${c[1]}</button>`).join("")}</div><span class="sag not">${v&&v.b?(v.b===v.s?tarih(yerel(v.b)):`${tarih(yerel(v.b))} – ${tarih(yerel(v.s))}`):""}</span></div>`;
  if(!v||!v.r)return ust+(v&&v.hata?bosDurum("uyari","Yüklenemedi",esc(v.hata)):yukleniyor("Şubeler yükleniyor…"));
  const r=v.r,top=(k)=>r.reduce((t,x)=>t+(+x[k]||0),0);
  const ciro=top("ciro"),adisyon=top("adisyon"),tahsilat=top("tahsilat"),acik=top("acik_masa"),bekleyen=top("bekleyen_siparis"),cagri=top("acik_cagri"),masa=top("masa");
  const hz=r.filter(x=>x.ort_hazirlik_dk!=null);
  const enIyi=r.slice().sort((a,b)=>(+b.ciro)-(+a.ciro))[0];
  const k1=`<div class="stat"><span class="et">${ik("sube")}Şube</span><span class="deger">${say(r.length)}</span><span class="alt">${say(masa)} masa · şu an ${say(acik)} masa dolu</span></div>`;
  const k2=`<div class="stat"><span class="et">${ik("finans")}Toplam ciro</span><span class="deger">${tlk(ciro)}</span><span class="alt">${r.length>1&&enIyi&&+enIyi.ciro?`En yüksek: ${esc(enIyi.ad)} (${yuzde(+enIyi.ciro,ciro)})`:"İptal edilen kalemler hariç"}</span></div>`;
  const k3=`<div class="stat"><span class="et">${ik("siparis")}Adisyon</span><span class="deger">${say(adisyon)}</span><span class="alt">${adisyon?`Ortalama adisyon ${tl(ciro/adisyon)}`:"Bu aralıkta adisyon yok"}</span></div>`;
  const k4=`<div class="stat"><span class="et">${ik("zil")}Şu an bekleyen</span><span class="deger">${say(bekleyen+cagri)}</span><span class="alt">${say(bekleyen)} sipariş · ${say(cagri)} garson çağrısı (son 12 saat)</span></div>`;
  const grafikHtml=r.length>1?`<div class="kart"><div class="kart-bas"><div><h3>Şubelere göre ciro</h3><p>${esc(SB_ARALIK.find(a=>a[0]===P.sb.aralik)[1])} · toplam ${tl(ciro)}</p></div></div>
    ${yatayCubuk(r.slice().sort((a,b)=>(+b.ciro)-(+a.ciro)).map(x=>({ad:x.ad,deger:+x.ciro||0,etiket:tl(x.ciro),ipucu:`Ciro: ${tl(x.ciro)} (${yuzde(+x.ciro||0,ciro)})\nAdisyon: ${say(x.adisyon)}${+x.adisyon?` · ortalama ${tl((+x.ciro||0)/(+x.adisyon))}`:""}\nTahsilat: ${tl(x.tahsilat)}`})))}</div><div class="bosluk"></div>`:"";
  const satir=x=>{const bu=x.isletme_id===C.isletmeId,pd=PLAN_DURUM[x.durum];return `<tr${bu?' class="secili"':""}><td><b>${esc(x.ad)}</b>${bu?` <span class="rozet nar">Buradasınız</span>`:""}<span class="alt">${esc(x.slug)}${x.son_siparis?` · son sipariş ${once(Date.parse(x.son_siparis))}`:" · henüz sipariş yok"}</span></td>
    <td class="s sik">${tl(x.ciro)}${r.length>1&&ciro?`<span class="alt">${yuzde(+x.ciro||0,ciro)}</span>`:""}</td><td class="s">${say(x.adisyon)}</td><td class="s sik">${+x.adisyon?tl((+x.ciro||0)/(+x.adisyon)):"—"}</td><td class="s sik">${tl(x.tahsilat)}</td>
    <td class="s sik">${+x.iptal_tutar?tl(x.iptal_tutar):"—"}</td><td class="s sik">${dkY(x.ort_hazirlik_dk)}</td>
    <td class="s sik">${say(x.acik_masa)}/${say(x.masa)} masa${+x.bekleyen_siparis||+x.acik_cagri?`<span class="alt">${+x.bekleyen_siparis?`${say(x.bekleyen_siparis)} sipariş`:""}${+x.bekleyen_siparis&&+x.acik_cagri?" · ":""}${+x.acik_cagri?`${say(x.acik_cagri)} çağrı`:""}</span>`:""}</td>
    <td>${x.plan?esc(planAd(x.plan)):"—"}${pd?`<span class="alt">${pd[0]}</span>`:""}</td>
    <td class="s">${bu?"":`<button class="btn kucuk" data-e="subeGec" data-id="${esc(x.isletme_id)}">Geç</button>`}</td></tr>`};
  const tablo=`<div class="kart sifir"><div class="kart-bas"><div><h3>Karşılaştırma</h3><p>Ciro ve adisyon seçili aralıkta; masa ve bekleyen işler şu an</p></div></div>
   <div class="tablo-kap"><table class="tablo"><thead><tr><th>Şube</th><th class="s">Ciro</th><th class="s">Adisyon</th><th class="s">Ort. adisyon</th><th class="s">Tahsilat</th><th class="s">İptal</th><th class="s">Ort. hazırlık</th><th class="s">Şu an</th><th>Abonelik</th><th></th></tr></thead>
   <tbody>${r.map(satir).join("")}</tbody>${r.length>1?`<tfoot><tr><td><b>Toplam</b></td><td class="s sik"><b>${tl(ciro)}</b></td><td class="s"><b>${say(adisyon)}</b></td><td class="s sik">${adisyon?tl(ciro/adisyon):"—"}</td><td class="s sik"><b>${tl(tahsilat)}</b></td><td class="s sik">${top("iptal_tutar")?tl(top("iptal_tutar")):"—"}</td><td class="s sik">${hz.length?dkY(hz.reduce((t,x)=>t+(+x.ort_hazirlik_dk)*(+x.siparis||1),0)/hz.reduce((t,x)=>t+(+x.siparis||1),0)):"—"}</td><td class="s sik">${say(acik)}/${say(masa)} masa</td><td></td><td></td></tr></tfoot>`:""}</table></div></div>`;
  const diger=P.subeler.filter(s=>s.rol!=="yonetici");
  const digerHtml=diger.length?`<div class="bosluk"></div><div class="kart sifir"><div class="kart-bas"><div><h3>Yönetici olmadığınız şubeler</h3><p>Bu şubelerde rolünüz farklı; raporlarını yalnızca yöneticileri görür</p></div></div>
   <div class="tablo-kap"><table class="tablo"><tbody>${diger.map(s=>`<tr><td><b>${esc(s.ad)}</b><span class="alt">${esc(s.slug)}</span></td><td>${esc(ROLLER[s.rol]||s.rol)}</td><td class="s">${s.id===C.isletmeId?`<span class="rozet nar">Buradasınız</span>`:`<button class="btn kucuk" data-e="subeGec" data-id="${esc(s.id)}">Geç</button>`}</td></tr>`).join("")}</tbody></table></div></div>`:"";
  const tekSube=r.length<2?`<div class="bosluk"></div><div class="bilgi-kutu"><b>Yeni şube nasıl açılır?</b> “Yeni şube aç” ile adını ve masa sayısını yazın. Menü, kategoriler, ürün maliyetleri ve ayarlar bu şubeden kopyalanır; stoklar şubeye özeldir. Personeli Kullanıcılar sayfasından her şubeye ayrı rolle ekleyebilirsiniz; aynı kişi bir şubede yönetici, diğerinde garson olabilir.</div>`:"";
  return ust+`<div class="izgara i4">${k1}${k2}${k3}${k4}</div><div class="bosluk"></div>${grafikHtml}${tablo}${digerHtml}${tekSube}
   <p class="not">Tarihler her şubenin kendi saat dilimine göredir. Ciro iptal edilen kalemleri içermez; tahsilat kasada alınan ödemelerdir. “Şu an” sütunu son 12 saatin açık masa, bekleyen sipariş ve çağrılarını gösterir. Abonelik bilgisi yalnızca gösterim içindir, ödeme alınmaz.</p>`;
 }});
EYLEM.sbAralik=el=>{P.sb.aralik=el.dataset.a;P.sb.veri=null;ciz(true);subeRaporYukle().then(()=>ciz(true))};
EYLEM.sbCsv=()=>{const v=P.sb.veri;if(!v||!v.r)return;
  csv(`paceqr-subeler-${v.b}_${v.s}.csv`,[["sube","baglanti","ciro","iptal","siparis","adisyon","tahsilat","ort_hazirlik_dk","masa","acik_masa","bekleyen_siparis","acik_cagri","plan","durum"]].concat(v.r.map(x=>[x.ad,x.slug,x.ciro,x.iptal_tutar,x.siparis,x.adisyon,x.tahsilat,x.ort_hazirlik_dk==null?"":x.ort_hazirlik_dk,x.masa,x.acik_masa,x.bekleyen_siparis,x.acik_cagri,x.plan||"",x.durum||""])))};
// Yeni şube: aktif şubeden menü, kategoriler, maliyetler ve ayarlar kopyalanabilir
EYLEM.sbYeni=()=>{
  if(!yonetici())return;
  const ad=AM.VENUE||"Bu şube",masa=(D.masaListesi||[]).length||10;
  modal(`<h3>Yeni şube aç</h3><p class="alt-yazi">Yeni şubenin yöneticisi siz olursunuz. Açtıktan sonra şubeye geçip masaların QR kodlarını basabilir, personeli ekleyebilirsiniz.</p>
   <div class="alan"><label class="et" for="sbAd">Şube adı</label><input id="sbAd" maxlength="80" placeholder="Örn. ${esc(ad)} Moda" autocomplete="off"></div>
   <div class="form2"><div class="alan"><label class="et" for="sbSlug">Bağlantı adı</label><input id="sbSlug" maxlength="40" placeholder="ornek-moda" autocomplete="off" spellcheck="false"><span class="not" id="sbOrnek">Müşteri menüsünün adresinde görünür.</span></div>
    <div class="alan"><label class="et" for="sbMasa">Masa sayısı</label><input id="sbMasa" type="number" min="1" max="300" step="1" inputmode="numeric" value="${masa}"></div></div>
   <label class="secim-kart on" id="sbKopK"><input type="checkbox" id="sbKop" checked><span><b>${esc(ad)} şubesinden kopyala</b><small>Menü (fiyat, resim, alerjen), kategoriler, ürün maliyetleri ve ayarlar (logo, renk, KDV, çalışma saatleri, sipariş onayı, hedefler) kopyalanır. Telefon, adres ve Wi-Fi bilgileri kopyalanmaz. Stoklar şubeye özeldir: günlük porsiyonu tanımlı ürünler o sayıyla, diğerleri 0 ile başlar.</small></span></label>
   <p class="not" style="margin:12px 0 0">Abonelik: aynı plan, 30 günlük deneme olarak görünür (ödeme alınmaz).</p>
   <p class="hata-yazi" id="sbH" role="alert"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" data-e="sbOlustur">Şubeyi aç</button></div>`);
  let elle=false;const a=$("sbAd"),sl=$("sbSlug"),o=()=>{$("sbOrnek").innerHTML=sl.value?`Menü adresi: …?isletme=<b>${esc(sl.value)}</b>`:"Müşteri menüsünün adresinde görünür."};
  a.oninput=()=>{if(!elle){sl.value=slugYap(a.value);o()}};
  sl.oninput=()=>{elle=true;const x=slugYap(sl.value);if(x!==sl.value)sl.value=x;o()};
  $("sbKop").onchange=e=>$("sbKopK").classList.toggle("on",e.target.checked);
};
EYLEM.sbOlustur=async el=>{
  const h=$("sbH"),p={p_ad:$("sbAd").value.trim(),p_slug:$("sbSlug").value.trim(),p_masa_sayisi:Math.round(+$("sbMasa").value||0),p_kopyala:$("sbKop").checked};h.textContent="";
  if(!p.p_ad){h.textContent="Şube adını yazın.";$("sbAd").focus();return}
  if(!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(p.p_slug)){h.textContent="Bağlantı adı 3-40 karakter olmalı; küçük harf, rakam ve tire kullanın.";$("sbSlug").focus();return}
  if(!(p.p_masa_sayisi>=1&&p.p_masa_sayisi<=300)){h.textContent="Masa sayısı 1 ile 300 arasında olmalı.";$("sbMasa").focus();return}
  el.disabled=true;
  try{
    const id=await rpc("sube_olustur",p);
    await subelerYukle();if(P.aktif==="subeler"){P.sb.veri=null;subeRaporYukle().then(()=>ciz(true))}navCiz();
    modal(`<h3>${esc(p.p_ad)} açıldı</h3><p class="alt-yazi">${p.p_kopyala?"Menü, kategoriler, maliyetler ve ayarlar kopyalandı. ":""}${p.p_masa_sayisi} masa hazır. Şubeye geçip Masalar sayfasından QR kodlarını basabilir, Kullanıcılar sayfasından personel ekleyebilirsiniz.</p>
     <div class="modal-alt"><button class="btn" data-e="kapat">Burada kal</button><button class="btn ana" data-e="subeGec" data-id="${esc(id)}">${esc(p.p_ad)} şubesine geç</button></div>`,{odaksiz:true});
  }catch(e){el.disabled=false;h.textContent=e.message}
};

// =====================================================================
// MASALAR VE QR KODLARI
// =====================================================================
P.ms={liste:null};
async function masalarYukle(){
  // select("*"): bölge ve kapasite sütunları (Güncelleme 8) varsa gelir, yoksa sayfa yine çalışır
  try{const [l]=await Promise.all([sorgu(C.sb.from("masalar").select("*").eq("isletme_id",C.isletmeId).order("no")),masaListesiYukle(true)]);P.ms.liste=l||[]}
  catch(e){P.ms.liste=P.ms.liste||[];hataGoster(e)}
}
sayfa("masalar",{baslik:"Masalar ve QR kodları",ikon:"qr",roller:["yonetici"],
 yukle:masalarYukle,
 ciz:()=>{
  const l=P.ms.liste;if(!l)return yukleniyor();
  const durum=no=>(D.masaListesi||[]).find(x=>+x.no===+no)||{};
  const dolu=l.filter(m=>{const o=masaOzeti(m.no);return o.os.length||o.onay.length||durum(m.no).acilis_id}).length,kapali=l.filter(m=>m.siparise_acik===false).length,tel=(D.masaListesi||[]).reduce((s,m)=>s+(+m.cihaz||0),0);
  const bolgeVar=l.length&&("bolge" in l[0]),bl=[...new Set(l.map(m=>m.bolge).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"tr")),kap=l.reduce((s,m)=>s+(+m.kapasite||0),0);
  return `<div class="sayfa-bas"><div><h2>Masalar ve QR kodları</h2><p>Her masanın QR kodunda tahmin edilemeyen bir anahtar var; numarayı değiştirerek başka masaya sipariş verilemez. QR'ı yenilerseniz eski kod çalışmaz, yenisini yazdırıp masaya koyun.</p></div>
   <div class="btn-grup"><button class="btn" data-e="masaEkle">${ik("arti")}Masa ekle</button>${bolgeVar?`<button class="btn" data-e="masaToplu" ${l.length?"":"disabled"}>${ik("salon")}Bölge ve kapasite</button>`:""}<button class="btn ana" data-e="qrHepsi" ${l.length?"":"disabled"}>${ik("yazdir")}Tüm QR kartlarını yazdır</button></div></div>
   <div class="izgara i4" style="margin-bottom:18px">
    <div class="stat"><span class="et">${ik("qr")}Masa</span><span class="deger">${l.length}</span><span class="alt">${bl.length?`${bl.length} bölge${kap?` · ${kap} kişilik`:""}`:kap?`${kap} kişilik oturma`:"QR kodlu masa"}</span></div>
    <a class="stat" href="#salon"><span class="et">${ik("salon")}Şu an dolu</span><span class="deger">${dolu}</span><span class="alt">Doluluk ${yuzde(dolu,l.length)}</span></a>
    <div class="stat"><span class="et">${ik("kilit")}Siparişe kapalı</span><span class="deger">${kapali}</span><span class="alt">${kapali?"Bu masalardan sipariş alınmaz":"Tüm masalar açık"}</span></div>
    <div class="stat"><span class="et">${ik("telefon")}Bağlı telefon</span><span class="deger">${tel}</span><span class="alt">Menüyü şu an açık tutan</span></div></div>
   ${l.length?`<div class="kart sifir"><div class="tablo-kap"><table class="tablo"><thead><tr><th>Masa</th>${bolgeVar?`<th>Bölge</th><th>Kapasite</th>`:""}<th>Şu an</th><th>Siparişe açık</th><th class="s">QR kod</th></tr></thead><tbody>${l.map(m=>{const o=masaOzeti(m.no),d=durum(m.no);
    return `<tr><td><b>Masa ${m.no}</b></td>${bolgeVar?`<td><input class="kucuk-girdi" maxlength="40" list="bolgeListe" value="${esc(m.bolge||"")}" placeholder="Örn. Bahçe" data-d="masaBolge" data-no="${m.no}" aria-label="Masa ${m.no} bölgesi"></td><td><input class="kucuk-girdi" type="number" min="1" max="60" value="${esc(m.kapasite||"")}" placeholder="—" data-d="masaKapasite" data-no="${m.no}" aria-label="Masa ${m.no} kapasitesi (kişi)"></td>`:""}<td>${o.onay.length?`<span class="rozet nar">Onay bekliyor</span> `:""}${o.os.length?`<span class="rozet bilgi">Dolu</span> <span class="not">${tl(o.toplam)}</span> ${odRozet(o.odeme)}`:d.acilis_id?`<span class="rozet">Oturum açık</span>${d.cihaz?` <span class="not">${d.cihaz} telefon</span>`:""}`:`<span class="not">Boş</span>`}</td>
     <td><label class="anahtar"><input type="checkbox" data-d="masaAcik" data-no="${m.no}" ${m.siparise_acik!==false?"checked":""} aria-label="Masa ${m.no} siparişe açık"><i></i></label></td>
     <td class="s sik"><button class="btn kucuk" data-e="qrGoster" data-no="${m.no}">${ik("qr")}Göster</button> <button class="btn kucuk" data-e="qrTek" data-no="${m.no}">${ik("yazdir")}Yazdır</button> <button class="btn kucuk ince" data-e="qrYenile" data-no="${m.no}">${ik("yenile")}Yenile</button> <button class="btn kucuk ince ikon" data-e="masaSil" data-no="${m.no}" aria-label="Masa ${m.no} sil">${ik("cop")}</button></td></tr>`}).join("")}</tbody></table></div></div>${bolgeVar?`<datalist id="bolgeListe">${bl.map(b=>`<option value="${esc(b)}">`).join("")}</datalist>`:""}`
   :`<div class="kart">${bosDurum("qr","Henüz masa yok","Masa ekleyin; her masa için QR kod kendiliğinden oluşur.",`<button class="btn ana" data-e="masaEkle">${ik("arti")}Masa ekle</button>`)}</div>`}
   <div class="uyari-serit bilgi" style="margin-top:18px">${ik("bilgi")}<span>QR kartlarını A4 kâğıda iki sütun halinde basın, lamine edip masaya yapıştırın. Müşteri telefonla okutunca menü o masaya bağlı açılır; garson çağırma ve hesap isteme de o masadan gelir.</span></div>`;
 }});
const masaBul=no=>(P.ms.liste||[]).find(x=>+x.no===+no);
function qrYazdir(liste){const v=AM.VENUE||"",b=$("baski");b.innerHTML=liste.map(m=>`<div class="qk"><h4>${esc(v)}${m.bolge?" · "+esc(m.bolge):""}</h4><div class="m">Masa ${m.no}</div>${qrSvg(qrAdres(m),4)}<p>Menü ve sipariş için telefon kameranızla okutun</p>${window.PQ_YASAL?`<p class="yasal">${esc(PQ_YASAL.DUYURU_KISA)}</p>`:""}<small>PaceQR</small></div>`).join("");setTimeout(()=>print(),120)}
EYLEM.qrHepsi=()=>qrYazdir(P.ms.liste||[]);
EYLEM.qrTek=el=>{const m=masaBul(el.dataset.no);if(m)qrYazdir([m])};
EYLEM.qrGoster=el=>{
  const m=masaBul(el.dataset.no);if(!m)return;const a=qrAdres(m);
  modal(`<h3>Masa ${m.no} QR kodu</h3><div style="max-width:260px;margin:4px auto 10px">${qrSvg(a,6)}</div><p class="not" style="word-break:break-all;text-align:center">${esc(a)}</p>
   <div class="modal-alt"><button class="btn" data-e="kopyala" data-metin="${esc(a)}">Bağlantıyı kopyala</button><a class="btn" href="${esc(a)}" target="_blank" rel="noopener">${ik("dis")}Menüyü aç</a><button class="btn" data-e="qrTek" data-no="${m.no}">${ik("yazdir")}Yazdır</button><button class="btn ana" data-e="kapat">Kapat</button></div>`,{odaksiz:true});
};
EYLEM.qrYenile=el=>{const no=+el.dataset.no;onay(`Masa ${no} QR kodu yenilensin mi?`,"Eski QR kod hemen çalışmaz olur. Yenisini yazdırıp masaya koymanız gerekir. QR'ın fotoğrafı başkasının elindeyse ya da kart kaybolduysa kullanın.","QR'ı yenile",async()=>{await rpc("masa_qr_yenile",{p_no:no});await masalarYukle();bildir(`Masa ${no}: yeni QR hazır`);ciz(true);setTimeout(()=>EYLEM.qrGoster({dataset:{no}}),60)})};
EYLEM.masaSil=el=>{const no=+el.dataset.no;onay(`Masa ${no} silinsin mi?`,"Masanın QR kodu çalışmaz olur. Açık adisyonu olan masa silinemez. Geçmiş siparişler ve raporlar korunur.","Masayı sil",async()=>{await rpc("masa_sil",{p_no:no});await masalarYukle();bildir(`Masa ${no} silindi`);ciz(true)})};
DEGIS.masaAcik=async el=>{const no=+el.dataset.no,ac=el.checked;el.disabled=true;try{await rpc("masa_siparis_durumu",{p_no:no,p_acik:ac});const m=masaBul(no);if(m)m.siparise_acik=ac;bildir(`Masa ${no} ${ac?"siparişe açıldı":"siparişe kapatıldı"}`);masaListesiYukle(true)}catch(e){el.checked=!ac;hataGoster(e)}finally{el.disabled=false}};
// Bölge ve kapasite: satırda yazınca kaydedilir (boş bırakmak kaldırır)
DEGIS.masaBolge=async el=>{const no=+el.dataset.no,v=el.value.trim(),m=masaBul(no);if(m&&(m.bolge||"")===v)return;el.disabled=true;
  try{await rpc("masa_bilgi_ayarla",{p_nolar:[no],p_bolge:v,p_kapasite:null});if(m)m.bolge=v||null;bildir(v?`Masa ${no}: bölge "${v}"`:`Masa ${no}: bölge kaldırıldı`);masaListesiYukle(true);cizPlanla(0)}
  catch(e){el.value=m&&m.bolge||"";hataGoster(e)}finally{el.disabled=false}};
DEGIS.masaKapasite=async el=>{const no=+el.dataset.no,m=masaBul(no),v=el.value===""?0:Math.round(+el.value);
  if(!(v>=0&&v<=60)){bildir("Kapasite 1 ile 60 kişi arasında olmalı",true);el.value=m&&m.kapasite||"";return}
  if(m&&(+m.kapasite||0)===v)return;el.disabled=true;
  try{await rpc("masa_bilgi_ayarla",{p_nolar:[no],p_bolge:null,p_kapasite:v});if(m)m.kapasite=v||null;bildir(v?`Masa ${no}: ${v} kişilik`:`Masa ${no}: kapasite kaldırıldı`);masaListesiYukle(true);cizPlanla(0)}
  catch(e){el.value=m&&m.kapasite||"";hataGoster(e)}finally{el.disabled=false}};
// "1-8, 12" → [1,…,8,12]
function masaAraligi(metin){
  const out=new Set();let gecersiz=null;
  String(metin||"").replace(/\s*[-–]\s*/g,"-").split(/[,;\s]+/).filter(Boolean).forEach(t=>{let r;
    if(/^\d+$/.test(t))out.add(+t);
    else if((r=/^(\d+)-(\d+)$/.exec(t))){let a=+r[1],b=+r[2];if(a>b)[a,b]=[b,a];if(b-a<=500){for(let i=a;i<=b;i++)out.add(i)}else gecersiz=t}
    else gecersiz=t});
  return {nolar:[...out].sort((a,b)=>a-b),gecersiz};
}
EYLEM.masaToplu=()=>{
  const l=P.ms.liste||[],olanlar=new Set(l.map(m=>+m.no)),bl=[...new Set(l.map(m=>m.bolge).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"tr"));
  const m=modal(`<h3>Bölge ve kapasite</h3><p class="alt-yazi">Birden çok masaya aynı bölgeyi (Salon, Bahçe, Teras…) ya da kişi kapasitesini verin. Garson ekranı ve salon görünümü masaları bölgelere göre gruplar. Boş bıraktığınız alan değişmez.</p>
   <div class="alan"><label class="et" for="tbM">Masalar</label><input id="tbM" placeholder="Örn. 1-8, 12, 15" autocomplete="off"><p class="ipucu" id="tbOn">Masa numaralarını virgülle, aralıkları tireyle yazın.</p></div>
   <div class="form2"><div class="alan"><label class="et" for="tbB">Bölge</label><input id="tbB" maxlength="40" list="tbBL" placeholder="Değişmesin"><datalist id="tbBL">${bl.map(b=>`<option value="${esc(b)}">`).join("")}</datalist></div>
    <div class="alan"><label class="et" for="tbK">Kapasite (kişi)</label><input id="tbK" type="number" min="1" max="60" placeholder="Değişmesin"></div></div>
   <label class="secim"><input type="checkbox" id="tbSil"> <span>Seçili masaların bölge ve kapasitesini kaldır</span></label>
   <p class="hata-yazi" id="tbH" role="alert"></p><div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="tbU">Uygula</button></div>`);
  const sec=()=>{const r=masaAraligi(m.querySelector("#tbM").value),olan=r.nolar.filter(n=>olanlar.has(n)),yok=r.nolar.filter(n=>!olanlar.has(n));
    m.querySelector("#tbOn").textContent=r.gecersiz?`Anlaşılmayan: "${r.gecersiz}"`:r.nolar.length?`${olan.length} masa seçildi${yok.length?` · böyle masa yok: ${yok.slice(0,6).join(", ")}${yok.length>6?"…":""}`:""}`:"Masa numaralarını virgülle, aralıkları tireyle yazın.";
    return {r,olan}};
  m.querySelector("#tbM").oninput=sec;
  m.querySelector("#tbSil").onchange=e=>{["#tbB","#tbK"].forEach(q=>m.querySelector(q).disabled=e.target.checked)};
  m.querySelector("#tbU").onclick=async e=>{
    const {r,olan}=sec(),h=m.querySelector("#tbH"),sil=m.querySelector("#tbSil").checked,b=m.querySelector("#tbB").value.trim(),kv=m.querySelector("#tbK").value,k=kv===""?null:Math.round(+kv);
    if(r.gecersiz){h.textContent="Masa listesini kontrol edin.";return}
    if(!olan.length){h.textContent="En az bir var olan masa yazın.";return}
    if(!sil&&k!=null&&!(k>=1&&k<=60)){h.textContent="Kapasite 1 ile 60 kişi arasında olmalı.";return}
    if(!sil&&!b&&k==null){h.textContent="Bölge ya da kapasite yazın.";return}
    e.target.disabled=true;
    try{const n=await rpc("masa_bilgi_ayarla",{p_nolar:olan,p_bolge:sil?"":(b||null),p_kapasite:sil?0:k});await masalarYukle();modalKapat();bildir(`${n} masa güncellendi`);ciz(true)}
    catch(er){e.target.disabled=false;h.textContent=er.message}};
};
EYLEM.masaEkle=()=>{
  const l=P.ms.liste||[],enb=l.reduce((m,x)=>Math.max(m,+x.no),0);
  const m=modal(`<h3>Masa ekle</h3><p class="alt-yazi">Toplam masa sayısını yazın; 1'den bu sayıya kadar eksik olan masalar eklenir, var olanlar değişmez. Şu an ${l.length} masa var${enb?` (en büyük numara ${enb})`:""}.</p>
   <div class="alan"><label class="et" for="meS">Masa sayısı</label><input id="meS" type="number" min="1" max="300" value="${Math.min(300,enb+5||10)}"></div><p class="hata-yazi" id="meH"></p>
   <div class="modal-alt"><button class="btn" data-e="kapat">Vazgeç</button><button class="btn ana" id="meB">Masaları ekle</button></div>`);
  m.querySelector("#meB").onclick=async e=>{const n=Math.round(+m.querySelector("#meS").value);if(!(n>=1&&n<=300)){m.querySelector("#meH").textContent="1 ile 300 arasında bir sayı yazın.";return}
    e.target.disabled=true;try{const k=await rpc("masalari_ekle",{p_sayi:n});await masalarYukle();modalKapat();bildir(k?`${k} masa eklendi`:"Eklenecek yeni masa yok");ciz(true)}catch(er){e.target.disabled=false;m.querySelector("#meH").textContent=er.message}};
};

// =====================================================================
// KULLANICILAR VE YETKİLER (panele giriş yapan personel hesapları)
// =====================================================================
P.ku={liste:null,davet:null,ytTaslak:null};
// Rollere göre yetkiler (sunucuda SQL 11 aynı kuralları uygular). Liste ve varsayılanlar canli.js'te (C.YETKILER).
// Kasa / garson / mutfak için şubenin yöneticisi açıp kapatır; yönetici her şeyi yapar.
const YT_ROLLER=["kasa","garson","mutfak"];
const YT_SABIT=["Menü, fiyat ve maliyet","Gelir-gider, çalışanlar ve maaşlar","Masalar, QR kodları ve ayarlar","Kullanıcılar, yetkiler ve denetim kaydı","Şubeler ve PaceQR aboneliği"];
const ytKayitli=()=>(C.isletme&&C.isletme.ayarlar&&C.isletme.ayarlar.yetkiler)||{};
function ytMatris(kaynak){const m={};YT_ROLLER.forEach(r=>{m[r]={};(C.YETKILER||[]).forEach(y=>{const v=kaynak&&kaynak[r]&&kaynak[r][y[0]];m[r][y[0]]=typeof v==="boolean"?v:C.yetkiVarsayilan(r,y[0])})});return m}
const ytAyni=(a,b)=>YT_ROLLER.every(r=>(C.YETKILER||[]).every(y=>a[r][y[0]]===b[r][y[0]]));
const ytVarsayilanMi=m=>ytAyni(m,ytMatris({}));
function yetkiKart(){
  if(!C.YETKILER)return "";
  const m=P.ku.ytTaslak||ytMatris(ytKayitli()),kirli=!!P.ku.ytTaslak,sayi=r=>(P.ku.liste||[]).filter(p=>p.rol===r).length;
  let grup="";
  const satir=C.YETKILER.map(y=>{const g=y[1]!==grup?(grup=y[1],`<tr class="yt-grup"><th colspan="5" scope="colgroup">${esc(y[1])}</th></tr>`):"";
    return g+`<tr><td><b>${esc(y[2])}</b><span class="alt">${esc(y[3])}</span></td><td class="var" title="Yönetici her şeyi yapar">✓</td>${YT_ROLLER.map(r=>{const on=m[r][y[0]],v=C.yetkiVarsayilan(r,y[0]);
      return `<td class="${on!==v?"fark":""}" title="Varsayılan: ${v?"açık":"kapalı"}"><label class="anahtar"><input type="checkbox" data-d="ytHucre" data-r="${r}" data-k="${esc(y[0])}" ${on?"checked":""} aria-label="${esc(ROLLER[r])}: ${esc(y[2])}"><i></i></label></td>`}).join("")}</tr>`}).join("");
  const sabit=`<tr class="yt-grup"><th colspan="5" scope="colgroup">Yalnızca yönetici</th></tr>`+YT_SABIT.map(a=>`<tr><td>${esc(a)}</td><td class="var">✓</td>${YT_ROLLER.map(()=>`<td class="yok">—</td>`).join("")}</tr>`).join("");
  return `<div class="kart" id="yetkiKart"><div class="kart-bas"><div><h3>Rollere göre yetkiler</h3><p>Kasa, garson ve mutfak için yetkileri açıp kapatın${P.subeler.length>1?`; yalnızca <b>${esc(AM.VENUE||"")}</b> şubesinde geçerlidir, yeni açılan şube bu tabloyu kopyalar`:""}. Kaydettiğiniz anda açık ekranlardaki düğmeler güncellenir. Sunucu da aynı kuralları uygular; ekrandan gizlemek tek önlem değildir.</p></div>
   <button class="btn kucuk ince" data-e="ytVarsayilan" ${ytVarsayilanMi(m)?"disabled":""}>Varsayılana dön</button></div>
   <div class="tablo-kap"><table class="tablo yetki"><thead><tr><th scope="col">Yetki</th><th scope="col">Yönetici</th>${YT_ROLLER.map(r=>`<th scope="col">${esc(ROLLER[r])}<span class="alt">${sayi(r)} kişi</span></th>`).join("")}</tr></thead><tbody>${satir}${sabit}</tbody></table></div>
   <p class="not yt-not">Noktalı hücreler varsayılandan farklı. Personel sipariş kalemlerini (ürün, adet, fiyat) değiştiremez; düzeltmeyi yönetici yapar. Her değişiklik denetim kaydına yazılır.</p>
   <div class="kaydet-cubugu" id="ytCubuk" ${kirli?"":"hidden"}><span>Yetki tablosunda kaydedilmemiş değişiklik var</span><button class="btn kucuk" data-e="ytVazgec">Vazgeç</button><button class="btn kucuk ana" data-e="ytKaydet">Kaydet</button></div></div>`;
}
DEGIS.ytHucre=el=>{
  const r=el.dataset.r,k=el.dataset.k,m=P.ku.ytTaslak||ytMatris(ytKayitli());m[r][k]=el.checked;
  P.ku.ytTaslak=ytAyni(m,ytMatris(ytKayitli()))?null:m;
  const td=el.closest("td");if(td)td.classList.toggle("fark",el.checked!==C.yetkiVarsayilan(r,k));
  const c=$("ytCubuk");if(c)c.hidden=!P.ku.ytTaslak;
  const v=document.querySelector('[data-e="ytVarsayilan"]');if(v)v.disabled=ytVarsayilanMi(m);
};
EYLEM.ytVarsayilan=()=>{const m=ytMatris({});P.ku.ytTaslak=ytAyni(m,ytMatris(ytKayitli()))?null:m;ciz(true)};
EYLEM.ytVazgec=()=>{P.ku.ytTaslak=null;ciz(true)};
EYLEM.ytKaydet=async el=>{const m=P.ku.ytTaslak;if(!m)return;
  try{const v=await islem(el,()=>rpc("yetki_matrisi_kaydet",{p_matris:m}),"Yetki tablosu kaydedildi; açık ekranlar güncelleniyor");
    if(C.isletme){const a=Object.assign({},C.isletme.ayarlar||{});if(v&&Object.keys(v).length)a.yetkiler=v;else delete a.yetkiler;C.isletme.ayarlar=a;AM.AYAR=a}
    P.ku.ytTaslak=null;ciz(true)}catch(e){}
};
async function kullaniciYukle(){
  try{const [l,d]=await Promise.all([rpc("personel_listesi"),sorgu(C.sb.from("personel_davetleri").select("email,rol,olusturma").eq("isletme_id",C.isletmeId).order("olusturma",{ascending:false}))]);P.ku.liste=l||[];P.ku.davet=d||[]}
  catch(e){hataGoster(e);P.ku.liste=P.ku.liste||[];P.ku.davet=P.ku.davet||[]}
}
const kayitAdresi=()=>PANEL_URL+"?kayit=1";
sayfa("kullanicilar",{baslik:"Kullanıcılar ve yetkiler",ikon:"yetki",roller:["yonetici"],
 yukle:kullaniciYukle,korunsun:()=>!!P.ku.ytTaslak,vazgec:()=>{P.ku.ytTaslak=null},
 ciz:()=>{
  const K=P.ku;if(!K.liste)return yukleniyor();const ben=P.kullanici&&P.kullanici.id;
  const rolSec=(p)=>`<select data-d="kuRol" data-id="${esc(p.user_id)}" style="width:auto" aria-label="${esc(p.email)} rolü">${Object.entries(ROLLER).map(([k,v])=>`<option value="${k}" ${p.rol===k?"selected":""}>${v}</option>`).join("")}</select>`;
  return `<div class="sayfa-bas"><div><h2>Kullanıcılar ve yetkiler</h2><p>Panele, garson ve mutfak ekranlarına giriş yapan hesaplar. Her kişi kendi e-postası ve şifresiyle girer; ne görebileceğini rolü belirler.${P.subeler.length>1?` Bu liste yalnızca <b>${esc(AM.VENUE||"")}</b> şubesi içindir; aynı kişi başka şubede farklı rolle çalışabilir.`:""}</p></div></div>
   <div class="izgara i21">
    <div class="kart sifir"><div class="kart-bas"><div><h3>Hesaplar</h3><p>${K.liste.length} kullanıcı</p></div></div>
     <div class="tablo-kap"><table class="tablo"><thead><tr><th>E-posta</th><th>Rol</th><th>Son giriş</th><th></th></tr></thead><tbody>${K.liste.map(p=>`<tr><td><b>${esc(p.email)}</b>${p.user_id===ben?` <span class="rozet nar">Siz</span>`:""}</td><td>${rolSec(p)}</td><td class="sik">${p.son_giris?once(Date.parse(p.son_giris)):"Hiç girmedi"}</td><td class="s">${p.user_id===ben?"":`<button class="btn kucuk ince tehlike" data-e="kuCikar" data-id="${esc(p.user_id)}" data-eposta="${esc(p.email)}">Çıkar</button>`}</td></tr>`).join("")}</tbody></table></div>
     ${K.davet.length?`<div class="kart-bas" style="padding:16px 20px 0"><div><h3>Bekleyen davetler</h3><p>Bu e-postalarla hesap açılıp onaylanınca işletmenize kendiliğinden bağlanır</p></div></div><div class="tablo-kap"><table class="tablo"><tbody>${K.davet.map(d=>`<tr><td>${esc(d.email)}</td><td><span class="rozet">${esc(ROLLER[d.rol]||d.rol)}</span></td><td class="not sik">${once(Date.parse(d.olusturma))}</td><td class="s"><button class="btn kucuk ince" data-e="davetIptal" data-eposta="${esc(d.email)}">İptal et</button></td></tr>`).join("")}</tbody></table></div>`:""}</div>
    <div><div class="kart"><div class="kart-bas"><div><h3>Personel davet et</h3><p>E-posta ve rol yazın</p></div></div>
     <div class="alan"><label class="et" for="kuE">E-posta</label><input id="kuE" type="email" placeholder="ornek@eposta.com" autocomplete="off"></div>
     <div class="alan"><label class="et" for="kuR">Rol</label><select id="kuR">${Object.entries(ROLLER).map(([k,v])=>`<option value="${k}" ${k==="garson"?"selected":""}>${v}</option>`).join("")}</select></div>
     <button class="btn ana" data-e="kuDavet" style="width:100%">Davet et</button><p class="hata-yazi" id="kuH" role="alert"></p>
     <hr class="ayrac"><p class="not" style="margin:0 0 8px"><b>Personel nasıl katılır?</b> Bu bağlantıdan davet ettiğiniz e-postayla hesap açar, e-postasına gelen onay bağlantısına tıklar ve giriş yapar; işletmenize kendiliğinden bağlanır.</p>
     <div class="btn-grup"><input readonly value="${esc(kayitAdresi())}" style="flex:1;min-width:0;font-size:12.5px" aria-label="Kayıt bağlantısı"><button class="btn kucuk" data-e="kopyala" data-metin="${esc(kayitAdresi())}">Kopyala</button></div></div></div>
   </div><div class="bosluk"></div>
   ${yetkiKart()}`;
 }});
EYLEM.kuDavet=async el=>{
  const e=$("kuE").value.trim(),r=$("kuR").value,h=$("kuH");h.textContent="";
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){h.textContent="Geçerli bir e-posta yazın.";return}
  try{const s=await islem(el,()=>rpc("personel_davet",{p_email:e,p_rol:r}));
    bildir(s==="eklendi"?`${e} ${ROLLER[r]} olarak eklendi; hemen giriş yapabilir`:`${e} davet edildi. Kayıt bağlantısından bu e-postayla hesap açınca bağlanır.`);
    await kullaniciYukle();ciz(true)}catch(er){h.textContent=er.message}
};
DEGIS.kuRol=async el=>{const p=(P.ku.liste||[]).find(x=>x.user_id===el.dataset.id);if(!p)return;const eski=p.rol,yeni=el.value;el.disabled=true;
  try{await rpc("personel_rol",{p_user:p.user_id,p_rol:yeni});p.rol=yeni;bildir(`${p.email}: ${ROLLER[yeni]}`)}catch(e){el.value=eski;hataGoster(e)}finally{el.disabled=false}};
EYLEM.kuCikar=el=>onay("Kullanıcı çıkarılsın mı?",`${el.dataset.eposta} artık ${P.subeler.length>1?"bu şubenin":"bu işletmenin"} paneline, garson ve mutfak ekranlarına giremez. Hesabı silinmez; isterseniz tekrar davet edebilirsiniz.`,"Çıkar",async()=>{await rpc("personel_cikar",{p_user:el.dataset.id});await kullaniciYukle();bildir("Kullanıcı çıkarıldı");ciz(true)});
EYLEM.davetIptal=el=>onay("Davet iptal edilsin mi?",`${el.dataset.eposta} için bekleyen davet silinir.`,"Daveti iptal et",async()=>{await sorgu(C.sb.from("personel_davetleri").delete().eq("isletme_id",C.isletmeId).eq("email",el.dataset.eposta));await kullaniciYukle();bildir("Davet iptal edildi");ciz(true)});

// =====================================================================
// AYARLAR VE ÖZELLEŞTİRME
// =====================================================================
P.ay={form:null,kirli:false};
const RENKLER=[["#bf3a2b","Nar"],["#3b2a22","Espresso"],["#8a5a2b","Tarçın"],["#556b2f","Zeytin"],["#0f766e","Turkuaz"],["#1f5f8b","Deniz"],["#4c3f91","Mürdüm"],["#b8860b","Hardal"],["#1d1613","Siyah"]];
const GUN_SIRA=["1","2","3","4","5","6","0"];
function ayarFormu(){
  const i=C.isletme||{},a=ayar();
  return {ad:i.ad||AM.VENUE||"",alt:i.alt_baslik||"",place:i.google_place_id||"",logo:a.logo||"",renk:a.renk||"",karsilama:a.karsilama||"",
    telefon:a.telefon||"",adres:a.adres||"",instagram:a.instagram||"",web:a.web||"",wifi_ad:a.wifi_ad||"",wifi_sifre:a.wifi_sifre||"",
    kdv:a.kdv==null?10:+a.kdv,kdv_dahil:a.kdv_dahil!==false,fis_notu:a.fis_notu||"",puan_goster:a.puan_goster!==false,asistan_goster:a.asistan_goster!==false,
    stok_uyari:a.stok_uyari==null?3:+a.stok_uyari,siparis_onay:["ilk","hepsi"].includes(a.siparis_onay)?a.siparis_onay:"yok",onay_tutar:a.onay_tutar==null||+a.onay_tutar===0?"":+a.onay_tutar,
    hesap_alma:a.hesap_alma==="kasa"?"kasa":"masa",google_yorum:a.google_yorum!==false,saatler:(()=>{const k=JSON.parse(JSON.stringify(a.saatler||{}));Object.values(k).forEach(x=>{if(x&&x.bit==="24:00")x.bit="00:00";if(x&&x.bas==="24:00")x.bas="00:00"});return k})()};
}
function ayarKirli(){if(P.ay.kirli)return;P.ay.kirli=true;const b=$("ayCubuk");if(b)b.hidden=false}
const ayGirdi=(k,et,tip,ek)=>`<div class="alan"><label class="et" for="ay_${k}">${et}</label><input id="ay_${k}" type="${tip||"text"}" value="${esc(P.ay.form[k])}" data-i="ay" data-k="${k}" ${ek||""}></div>`;
const ayAnahtar=(k,et,acik)=>`<label class="anahtar" style="display:flex;margin:4px 0 12px"><input type="checkbox" data-d="ayC" data-k="${k}" ${P.ay.form[k]?"checked":""}><i></i><span>${et}${acik?`<br><span class="not">${acik}</span>`:""}</span></label>`;
sayfa("ayarlar",{baslik:"Ayarlar",ikon:"ayar",roller:["yonetici"],
 yukle:kartYukle,
 korunsun:()=>P.ay.kirli,vazgec:()=>{P.ay.kirli=false;P.ay.form=null},
 ciz:()=>{
  if(!P.ay.form||!P.ay.kirli)P.ay.form=ayarFormu();const f=P.ay.form,s=f.saatler;
  const bolum=(id,baslik,aciklama,ic)=>`<section class="kart" id="ay-${id}"><div class="kart-bas"><div><h3>${baslik}</h3>${aciklama?`<p>${aciklama}</p>`:""}</div></div>${ic}</section>`;
  return `<div class="sayfa-bas"><div><h2>Ayarlar ve özelleştirme</h2><p>İşletme bilgileri, menünün görünümü, çalışma saatleri, vergi ve menü seçenekleri. Kaydettiğiniz anda müşteri menüsüne, mutfak ve garson ekranlarına yansır.</p></div><a class="btn" href="${esc(menuAdres(true))}" target="_blank" rel="noopener">${ik("telefon")}Menüyü önizle</a></div>
  <div class="ayar-duzen"><nav class="ayar-nav" aria-label="Ayar bölümleri">${[["isletme","İşletme"],["gorunum","Görünüm"],["iletisim","İletişim ve Wi-Fi"],["saatler","Çalışma saatleri"],["menu","Müşteri menüsü"],["hesap","Hesap ve ödeme"],["onay","Sipariş onayı"],["vergi","Vergi ve fiş"],["veri","Yedek ve ekranlar"]].map(x=>`<a href="#ayarlar" data-e="ayGit" data-b="${x[0]}">${x[1]}</a>`).join("")}</nav>
  <div style="min-width:0">
  ${bolum("isletme","İşletme bilgileri","Menünün üstünde ve tüm ekranlarda görünen ad",`<div class="form2">${ayGirdi("ad","İşletme adı","text",'maxlength="80"')}${ayGirdi("alt","Alt başlık","text",'maxlength="120" placeholder="Örn. Nilüfer · Ev yemekleri"')}</div>
    ${ayGirdi("place","Google Place ID (isteğe bağlı)","text",'placeholder="ChIJ…" spellcheck="false"')}<p class="ipucu" style="margin-top:-8px">Dolu olursa "Google'da yorum yazın" düğmesi doğrudan işletmenizin Google yorum penceresini açar; boşsa Google Haritalar'da işletme adı ve adresiyle arama açılır. Ayarı "Hesap ve ödeme" bölümünden açıp kapatabilirsiniz.</p>
    <p class="not" style="margin:12px 0 0">Menü bağlantı adı: <b>${esc(slug())}</b> · Kategorileri <a href="#menu">Menü</a> sayfasından düzenleyin.</p>`)}
  ${bolum("gorunum","Görünüm","Logo, marka rengi ve karşılama mesajı müşteri menüsünde kullanılır",`<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:14px"><div class="resim-on" id="ayLogo" style="border-radius:14px">${f.logo?`<img src="${esc(f.logo)}" alt="Logo">`:ik("site")}</div>
     <div><div class="btn-grup"><label class="btn kucuk" style="cursor:pointer">${ik("arti")}Logo yükle<input type="file" accept="image/*" data-d="ayLogo" hidden></label>${f.logo?`<button class="btn kucuk ince" data-e="ayLogoSil">Kaldır</button>`:""}</div><p class="ipucu">Kare ya da yatay, en az 256 piksel önerilir. Şeffaf zemin beyaz olur.</p></div></div>
    <div class="alan"><span class="et">Marka rengi</span><div class="renkler">${RENKLER.map(r=>`<button type="button" class="renk${f.renk.toLowerCase()===r[0]?" on":""}" style="background:${r[0]}" data-e="ayRenk" data-r="${r[0]}" title="${r[1]}" aria-label="${r[1]}"></button>`).join("")}<input type="color" value="${esc(f.renk||"#bf3a2b")}" data-d="ayRenkSec" aria-label="Özel renk" style="width:44px;height:34px;padding:2px;cursor:pointer"><button type="button" class="btn kucuk ince" data-e="ayRenk" data-r="">Varsayılan</button></div><p class="ipucu">Seçili: ${f.renk?`<b>${esc(f.renk)}</b>`:"varsayılan"} · Menüdeki düğmeler ve vurgular bu renkte olur.</p></div>
    <div class="alan"><label class="et" for="ay_karsilama">Karşılama mesajı</label><textarea id="ay_karsilama" maxlength="200" rows="2" data-i="ay" data-k="karsilama" placeholder="Örn. Hoş geldiniz! Siparişiniz hazırlanınca telefonunuza bildirim gelir.">${esc(f.karsilama)}</textarea></div>`)}
  ${bolum("iletisim","İletişim ve Wi-Fi","Müşteri menüsünün altındaki bilgi bölümünde görünür; boş bırakılanlar gösterilmez",`<div class="form2">${ayGirdi("telefon","Telefon","tel",'maxlength="30" placeholder="0 (224) 000 00 00"')}${ayGirdi("instagram","Instagram kullanıcı adı","text",'maxlength="60" placeholder="isletmeniz"')}</div>
    ${ayGirdi("adres","Adres","text",'maxlength="200"')}${ayGirdi("web","Web sitesi","url",'maxlength="200" placeholder="https://"')}
    <div class="form2">${ayGirdi("wifi_ad","Wi-Fi ağ adı","text",'maxlength="60"')}${ayGirdi("wifi_sifre","Wi-Fi şifresi","text",'maxlength="60" autocomplete="off"')}</div><p class="ipucu" style="margin-top:-8px">Wi-Fi şifresi menüde herkese görünür; misafir ağınızın şifresini yazın.</p>`)}
  ${bolum("saatler","Çalışma saatleri","Menüde \"Şu an açık / kapalı\" bilgisi ve raporlardaki açık saatler için",`<div class="saatler">${GUN_SIRA.map(g=>{const x=s[g]||{acik:true,bas:"09:00",bit:"23:00"};return `<div class="gun"><b>${GUNLER[+g]}</b><label class="anahtar"><input type="checkbox" data-d="aySaat" data-g="${g}" data-a="acik" ${x.acik!==false?"checked":""}><i></i><span>${x.acik!==false?"Açık":"Kapalı"}</span></label><input type="time" value="${esc(x.bas||"09:00")}" data-d="aySaat" data-g="${g}" data-a="bas" aria-label="${GUNLER[+g]} açılış" ${x.acik===false?"disabled":""}><input type="time" value="${esc(x.bit||"23:00")}" data-d="aySaat" data-g="${g}" data-a="bit" aria-label="${GUNLER[+g]} kapanış" ${x.acik===false?"disabled":""}></div>`}).join("")}</div>
    <div class="btn-grup" style="margin-top:12px"><button class="btn kucuk" data-e="aySaatKopya">Pazartesi saatlerini tüm günlere uygula</button></div><p class="ipucu">Kapanış açılıştan önceyse gece yarısını geçtiği kabul edilir (örn. 10:00–02:00).</p>`)}
  ${bolum("menu","Müşteri menüsü","Menüde hangi bölümlerin görüneceği",`${ayAnahtar("puan_goster","Ürün puanlarını göster","Misafirlerin verdiği yıldızlar ürünlerin yanında görünür")}${ayAnahtar("asistan_goster","Menü asistanını göster","\"Ne yesem?\" önerileri (pilot özellik)")}
    <div class="alan" style="max-width:260px"><label class="et" for="ay_stok_uyari">Az stok eşiği (porsiyon)</label><input id="ay_stok_uyari" type="number" min="0" max="999" value="${esc(f.stok_uyari)}" data-i="ay" data-k="stok_uyari"><p class="ipucu">Stok bu sayıya inince panelde ve mutfakta uyarı çıkar.</p></div>`)}
  ${bolum("hesap","Hesap ve ödeme","İşletmenizde hesabın nerede alındığı. Seçtiğiniz anda müşteri menüsündeki ödeme seçenekleri buna göre değişir; bildirimler garson, mutfak ve panele düşer.",`<div class="secenekler" role="radiogroup" aria-label="Hesap alma şekli">${[["masa","Masadan ödeme","Garson masada hesap alır. Misafir menüde \"Hesabı iste\" der; kart ödemesi bağlıysa \"Kartla öde\" de çıkar (varsayılan)."],["kasa","Kasadan ödeme","Misafir kasaya gelip öder. Menüde \"Kasada öde\" der, kasaya haber düşer; kart ödemesi bağlıysa \"Kartla öde\" de çıkar."]].map(o=>`<label class="secim-kart${f.hesap_alma===o[0]?" on":""}"><input type="radio" name="ayHesap" value="${o[0]}" data-d="ayHesap" ${f.hesap_alma===o[0]?"checked":""}><span><b>${o[1]}</b><small>${o[2]}</small></span></label>`).join("")}</div>
    <div class="kart-odeme">${kartOdemeHtml()}</div>
    <div style="margin-top:12px">${ayAnahtar("google_yorum","Ödemeden sonra Google yorum düğmesini göster","Hesap isteyen ya da ödeyen misafire \"Google'da yorum yazın\" düğmesi çıkar. Google'a otomatik puan gönderilmez.")}</div>`)}
  ${bolum("onay","Sipariş onayı","Masadan uzakta okutulan ya da kopyalanan QR'dan gelen siparişlere karşı. Seçtiğiniz durumda sipariş mutfağa gitmeden garson onayına düşer; garson masaya bakıp onaylar ya da reddeder. Reddedilen siparişin stoğu geri eklenir ve misafire bildirilir.",`<div class="secenekler" role="radiogroup" aria-label="Sipariş onayı">${[["yok","Kapalı","Siparişler doğrudan mutfağa gider (varsayılan)."],["ilk","Masanın ilk siparişi","Yeni oturan masanın ilk siparişini garson onaylar, sonrakiler doğrudan gider. Garson masayı önceden “onaylı” da açabilir."],["hepsi","Tüm siparişler","Her sipariş garson onayından geçer. Yoğun saatlerde mutfağa gidişi geciktirebilir."]].map(o=>`<label class="secim-kart${f.siparis_onay===o[0]?" on":""}"><input type="radio" name="ayOnay" value="${o[0]}" data-d="ayOnay" ${f.siparis_onay===o[0]?"checked":""}><span><b>${o[1]}</b><small>${o[2]}</small></span></label>`).join("")}</div>
    <div class="alan" style="max-width:320px;margin-top:14px"><label class="et" for="ay_onay_tutar">Tutar sınırı (₺, isteğe bağlı)</label><input id="ay_onay_tutar" type="number" min="0" max="1000000" step="1" value="${esc(f.onay_tutar)}" data-i="ay" data-k="onay_tutar" placeholder="Örn. 2000"><p class="ipucu">Bu tutarı aşan sipariş, yukarıdaki seçim ne olursa olsun onaya düşer. Boş bırakırsanız sınır yok.</p></div>`)}
  ${bolum("vergi","Vergi ve fiş","Raporlardaki KDV hariç tutarlar ve adisyon notu için. PaceQR mali belge düzenlemez; fiş ve fatura kasanızdan kesilir.",`<div class="form2"><div class="alan"><label class="et" for="ay_kdv">KDV oranı (%)</label><input id="ay_kdv" type="number" min="0" max="50" step="1" value="${esc(f.kdv)}" data-i="ay" data-k="kdv"></div><div class="alan"><span class="et">Fiyatlar</span>${ayAnahtar("kdv_dahil","Menü fiyatlarına KDV dahil","")}</div></div>
    <div class="alan"><label class="et" for="ay_fis_notu">Adisyon notu</label><input id="ay_fis_notu" maxlength="160" value="${esc(f.fis_notu)}" data-i="ay" data-k="fis_notu" placeholder="Örn. Bizi tercih ettiğiniz için teşekkürler"><p class="ipucu">Garson ekranındaki adisyon özetinin altında görünür.</p></div>`)}
  ${bolum("veri","Yedek ve ekranlar","",`<div class="dikkat bilgi"><span class="ik">${ik("indir")}</span><span><b>Tüm verilerin yedeği</b><small>Menü, masalar, ayarlar, ürün maliyetleri, çalışanlar, gelir-gider, siparişler ve bildirimler tek dosyada. Haftada bir indirmeniz önerilir.</small></span><button class="btn kucuk" data-e="yedekAl">Yedek indir</button></div>
    ${CANLI?`<div class="dikkat bilgi" style="margin-top:8px"><span class="ik">${ik("yenile")}</span><span><b>Yedekten geri yükle</b><small>Yanlışlıkla silinen ürünü, masayı ya da kaydı, değişen fiyatı veya ayarı yedekteki haline döndürür. Önce neyin değişeceğini görürsünüz.</small></span><label class="btn kucuk" style="cursor:pointer">Yedek dosyası seç<input type="file" accept=".json,application/json" data-d="yedekDosya" hidden></label></div>`:""}
    <table class="tablo" style="margin-top:8px"><tbody>${[["Mutfak ekranı (tablet)","mutfak.html"],["Garson ve kasa ekranı (telefon)","garson.html"],["İşletme paneli","panel.html"],["Personel kayıt bağlantısı","panel.html?kayit=1"]].map(x=>{const u=new URL(x[1],location.href).href;return `<tr><td>${esc(x[0])}</td><td class="not" style="word-break:break-all">${esc(u)}</td><td class="s sik"><button class="btn kucuk" data-e="kopyala" data-metin="${esc(u)}">Kopyala</button> <a class="btn kucuk ince" href="${esc(u)}" target="_blank" rel="noopener">Aç</a></td></tr>`}).join("")}</tbody></table>`)}
  <div class="kaydet-cubugu" id="ayCubuk" ${P.ay.kirli?"":"hidden"}><span>Kaydedilmemiş değişiklikler var</span><button class="btn kucuk" data-e="ayVazgec">Vazgeç</button><button class="btn kucuk ana" data-e="ayKaydet">Kaydet</button></div>
  </div></div>`;
 }});
// ---------- Kartla online ödeme (SQL 18): işletmenin kendi iyzico hesabı ----------
// Anahtarlar yalnızca sunucuda saklanır; panel kayıtlı anahtarın son 4 hanesini görür. Bu bölüm genel "Kaydet"ten ayrı kaydedilir.
P.ay.kart=null;
async function kartYukle(){if(!CANLI){P.ay.kart={yok:true};return}
  try{const [a,l]=await Promise.all([rpc("odeme_ayar_getir"),rpc("online_odemeler_liste",{p_limit:10}).catch(()=>[])]);
    P.ay.kart={a,liste:Array.isArray(l)?l:[],ortam:a.ortam||"test",aktif:!!a.aktif,api:"",gizli:"",sonuc:null}}
  catch(e){P.ay.kart={hata:e.message}}}
const KART_DURUM={odendi:["Ödendi","ok"],cakisma:["İade gerekebilir","uyari"],bekliyor:["Bekliyor","bilgi"],basarisiz:["Tamamlanmadı","kritik"],iptal:["Vazgeçildi","bilgi"]};
function kartOdemeHtml(){const k=P.ay.kart;
  const bas=`<h4 style="margin:16px 0 4px">Kartla online ödeme</h4><p class="ipucu" style="margin:0 0 10px">Misafir menüden "Kartla öde" der, iyzico'nun güvenli sayfasında öder. Para doğrudan sizin iyzico hesabınıza, oradan banka hesabınıza geçer; PaceQR parayı tutmaz, komisyon almaz. iyzico'nun komisyonu kendi sözleşmenize göre kesilir.</p>`;
  if(!k)return bas+yukleniyor();
  if(k.yok)return bas+`<div class="dikkat bilgi"><span class="ik">${ik("odeme")}</span><span><b>Demo modu</b><small>Kart ödemesi canlı panelde bağlanır.</small></span></div>`;
  if(k.hata)return bas+`<div class="dikkat uyari"><span class="ik">${ik("uyari")}</span><span><b>Ödeme ayarı yüklenemedi</b><small>${esc(k.hata)}</small></span></div>`;
  const a=k.a||{},acik=a.kurulu&&a.aktif;
  const durum=acik?`<div class="dikkat ${a.ortam==="test"?"uyari":"bilgi"}"><span class="ik">${ik("odeme")}</span><span><b>iyzico bağlı · ${a.ortam==="test"?"Test modu (gerçek para çekilmez)":"Canlı"}</b><small>Menüde "Kartla öde" gerçek kart ödemesi. Ödenen ürünler adisyonda kendiliğinden "ödendi" olur.</small></span></div>`
    :`<div class="dikkat uyari"><span class="ik">${ik("odeme")}</span><span><b>Kart ödemesi bağlı değil</b><small>Menüde online ödeme seçeneği görünmez; misafir hesabı garsondan ya da kasadan öder. iyzico anahtarlarınızı girip açınca menüde "Kartla öde" çıkar.</small></span></div>`;
  const sonuc=k.sonuc?`<p class="ipucu" role="status" style="color:${k.sonuc.ok?"var(--ok,#15803d)":"var(--kritik,#b91c1c)"}">${esc(k.sonuc.mesaj)}</p>`:"";
  return bas+durum+`<div class="form2" style="margin-top:12px"><div class="alan"><span class="et">Ödeme kuruluşu</span><select disabled aria-label="Ödeme kuruluşu"><option>iyzico</option></select></div>
    <div class="alan"><span class="et">Ortam</span><div class="btn-grup" role="radiogroup" aria-label="Ortam">${[["test","Test"],["canli","Canlı"]].map(o=>`<label class="secim-kart${k.ortam===o[0]?" on":""}" style="padding:6px 12px"><input type="radio" name="ayKartOrtam" value="${o[0]}" data-d="ayKartOrtam" ${k.ortam===o[0]?"checked":""}><span><b>${o[1]}</b></span></label>`).join("")}</div></div></div>
    <div class="form2"><div class="alan"><label class="et" for="ayKartApi">API anahtarı</label><input id="ayKartApi" autocomplete="off" spellcheck="false" data-i="ayKart" data-k="api" value="${esc(k.api)}" placeholder="${a.api_son?"Kayıtlı: ••••"+esc(a.api_son)+" (değiştirmek için yazın)":k.ortam==="test"?"sandbox-…":""}"></div>
    <div class="alan"><label class="et" for="ayKartGizli">Gizli anahtar</label><input id="ayKartGizli" type="password" autocomplete="new-password" spellcheck="false" data-i="ayKart" data-k="gizli" value="${esc(k.gizli)}" placeholder="${a.gizli_var?"Kayıtlı (değiştirmek için yazın)":""}"></div></div>
    <label class="anahtar" style="display:flex;margin:4px 0 12px"><input type="checkbox" data-d="ayKartAktif" ${k.aktif?"checked":""}><i></i><span>Menüde kartla ödemeyi aç<br><span class="not">Kapalıyken menüde online ödeme seçeneği görünmez.</span></span></label>
    <div class="btn-grup"><button class="btn kucuk ana" data-e="ayKartKaydet">Ödeme ayarını kaydet</button><button class="btn kucuk" data-e="ayKartDene" ${a.kurulu?"":"disabled"}>Bağlantıyı dene</button></div>${sonuc}
    <p class="ipucu">Anahtarlar iyzico panelinde Ayarlar &gt; Firma Ayarları'nda. Önce <a href="https://sandbox-merchant.iyzipay.com" target="_blank" rel="noopener">iyzico test hesabıyla</a> deneyin (test kartı 5528 7900 0000 0008, CVC 123). Anahtarlar yalnızca sunucuda saklanır, bu ekranda bile tekrar gösterilmez. Kart kaydetme için iyzico'dan kart saklama özelliğini açtırın.</p>
    ${k.liste.length?`<div class="tablo-kap" style="margin-top:8px"><table class="tablo"><thead><tr><th>Zaman</th><th>Masa</th><th class="s">Tutar</th><th>Durum</th><th>iyzico no</th></tr></thead><tbody>${k.liste.map(o=>{const d=KART_DURUM[o.durum]||[o.durum,"bilgi"];return `<tr><td class="sik">${tarihSaat(o.zaman)}${o.ortam==="test"?' <span class="not">test</span>':""}</td><td>${esc(o.masa)}</td><td class="s">${tl(o.tutar)}</td><td><span class="rozet ${d[1]}" title="${esc(o.hata||"")}">${d[0]}</span></td><td class="not">${esc(o.ref||"—")}</td></tr>`}).join("")}</tbody></table></div>`:""}`;
}
function kartBolumCiz(){const b=document.querySelector("#ay-hesap .kart-odeme");if(b)b.innerHTML=kartOdemeHtml();else ciz(true)}
YAZ.ayKart=el=>{P.ay.kart[el.dataset.k]=el.value};
DEGIS.ayKartOrtam=el=>{P.ay.kart.ortam=el.value;kartBolumCiz()};
DEGIS.ayKartAktif=el=>{P.ay.kart.aktif=el.checked};
const KART_KAYIT_HATA={anahtar_eksik:"Açmak için API anahtarı ve gizli anahtar gerekli.",anahtar_gecersiz:"Anahtar boşluk içeremez ve en fazla 200 karakter olabilir."};
EYLEM.ayKartKaydet=async el=>{const k=P.ay.kart;el.disabled=true;
  try{const a=await rpc("odeme_ayar_kaydet",{p_saglayici:"iyzico",p_ortam:k.ortam,p_api_key:k.api.trim()||null,p_gizli:k.gizli.trim()||null,p_aktif:!!k.aktif});
    k.a=a;k.api="";k.gizli="";k.aktif=!!a.aktif;k.sonuc=null;await isletmeTazele();
    bildir(a.aktif?`Kartla ödeme açıldı (${a.ortam==="test"?"test modu":"canlı"})`:"Ödeme ayarı kaydedildi; kartla ödeme kapalı");kartBolumCiz()}
  catch(e){const m=Object.keys(KART_KAYIT_HATA).find(x=>String(e.message).includes(x));bildir(m?KART_KAYIT_HATA[m]:e.message,true)}
  finally{if(document.body.contains(el))el.disabled=false}};
EYLEM.ayKartDene=async el=>{const k=P.ay.kart;el.disabled=true;const t=el.textContent;el.textContent="Deneniyor…";
  try{const r=await C.sb.functions.invoke("odeme",{body:{islem:"dene"}});let d=r.data;if(typeof d==="string")try{d=JSON.parse(d)}catch(x){d={}}
    k.sonuc=r.error?{ok:false,mesaj:"Ödeme sunucusuna ulaşılamadı."}:{ok:!!(d&&d.ok),mesaj:(d&&d.mesaj)||"Bilinmeyen yanıt"}}
  catch(e){k.sonuc={ok:false,mesaj:"Ödeme sunucusuna ulaşılamadı."}}
  finally{el.textContent=t;kartBolumCiz()}};
EYLEM.ayGit=el=>{const b=$("ay-"+el.dataset.b);if(b)b.scrollIntoView({behavior:"smooth",block:"start"})};
YAZ.ay=el=>{P.ay.form[el.dataset.k]=el.type==="number"?(el.value===""?"":+el.value):el.value;ayarKirli()};
DEGIS.ayC=el=>{P.ay.form[el.dataset.k]=el.checked;ayarKirli()};
DEGIS.ayHesap=el=>{P.ay.form.hesap_alma=el.value;document.querySelectorAll("#ay-hesap .secim-kart").forEach(k=>k.classList.toggle("on",k.contains(el)));ayarKirli()};
DEGIS.ayOnay=el=>{P.ay.form.siparis_onay=el.value;document.querySelectorAll("#ay-onay .secim-kart").forEach(k=>k.classList.toggle("on",k.contains(el)));ayarKirli()};
DEGIS.aySaat=el=>{const g=el.dataset.g,a=el.dataset.a,s=P.ay.form.saatler;s[g]=s[g]||{acik:true,bas:"09:00",bit:"23:00"};
  if(a==="acik"){s[g].acik=el.checked;const sat=el.closest(".gun");sat.querySelectorAll("input[type=time]").forEach(i=>i.disabled=!el.checked);el.nextElementSibling.nextElementSibling.textContent=el.checked?"Açık":"Kapalı"}else s[g][a]=el.value;ayarKirli()};
EYLEM.aySaatKopya=()=>{const s=P.ay.form.saatler,p=s["1"]||{acik:true,bas:"09:00",bit:"23:00"};GUN_SIRA.forEach(g=>{s[g]=Object.assign({},p)});ayarKirli();P.ay.kirli=true;ciz(true)};
EYLEM.ayRenk=el=>{P.ay.form.renk=el.dataset.r;ayarKirli();ciz(true)};
DEGIS.ayRenkSec=el=>{P.ay.form.renk=el.value;ayarKirli();ciz(true)};
DEGIS.ayLogo=async el=>{const f=el.files[0];if(!f)return;const on=$("ayLogo");if(on)on.innerHTML=`<div class="cark"></div>`;
  try{P.ay.form.logo=await C.resimYukle(await kucult(f,512,true),"logo");ayarKirli();ciz(true);bildir("Logo yüklendi; kaydetmeyi unutmayın")}catch(e){hataGoster(e);ciz(true)}};
EYLEM.ayLogoSil=()=>{P.ay.form.logo="";ayarKirli();ciz(true)};
EYLEM.ayVazgec=()=>{P.ay.kirli=false;P.ay.form=null;ciz(true)};
EYLEM.yedekAl=async el=>{el.disabled=true;const t=el.textContent;el.textContent="Hazırlanıyor…";try{const n=await C.yedekIndir();bildir(`Yedek indirildi: ${n.siparis} sipariş, ${n.menu} ürün, ${n.masa} masa`)}catch(e){hataGoster(e)}finally{el.disabled=false;el.textContent=t}};
// Yedekten geri yükleme (sunucuda SQL 12, yalnızca yönetici): önce deneme ile neyin değişeceği gösterilir,
// "Geri yükle" denince şimdiki durumun yedeği indirilir ve seçilen bölümler tek işlemde uygulanır
const YG_BOLUM=[
 ["menu","Menü","Ürün adı, fiyatı, açıklaması, kategorisi, alerjenleri ve resmi. Silinen ürün geri gelir. Stok, puan ve tükendi bugünkü gibi kalır.",y=>Array.isArray(y.menu_urunleri)&&y.menu_urunleri.length>0,true],
 ["ayarlar","Ayarlar ve kategoriler","İşletme adı, alt başlık, kategoriler, logo, renk, saatler, KDV, sipariş onayı, Wi-Fi ve yetki tablosu.",y=>!!(y.isletme_kaydi&&typeof y.isletme_kaydi==="object"),true],
 ["maliyet","Ürün maliyetleri","Maliyet ve marj hesabındaki ürün maliyetleri.",y=>Array.isArray(y.urun_maliyetleri),true],
 ["masalar","Masalar","Silinen masa eski QR koduyla geri gelir; bölge ve kapasite yedekteki gibi olur.",y=>Array.isArray(y.masalar)&&y.masalar.length>0,true],
 ["qr","Masaların QR kodları","Yanlışlıkla \"QR'ı yenile\" dendiyse basılı QR kodlar yeniden çalışır. QR'ı güvenlik için yenilediyseniz seçmeyin.",y=>Array.isArray(y.masalar)&&y.masalar.some(m=>m&&m.anahtar),false],
 ["kayitlar","Silinmiş kayıtlar","Silinen çalışan, maaş ödemesi ve gelir-gider kayıtları geri eklenir; var olan kayıtlara dokunulmaz.",y=>["calisanlar","maas_odemeleri","finans_kayitlari"].some(k=>Array.isArray(y[k])),true]];
const YG_AYAR={ad:"işletme adı",alt_baslik:"alt başlık",kategoriler:"kategoriler",google_place_id:"Google yorum kimliği",logo:"logo",renk:"renk",karsilama:"karşılama yazısı",
 telefon:"telefon",adres:"adres",instagram:"Instagram",web:"web sitesi",wifi_ad:"Wi-Fi adı",wifi_sifre:"Wi-Fi şifresi",kdv:"KDV oranı",kdv_dahil:"KDV dahil",
 saatler:"çalışma saatleri",puan_goster:"puanları göster",asistan_goster:"menü asistanı",fis_notu:"adisyon notu",stok_uyari:"stok uyarısı",
 siparis_onay:"sipariş onayı",hesap_alma:"hesap alma şekli",google_yorum:"Google yorum düğmesi",onay_tutar:"onay tutarı",hedef_hazirlik:"hazırlık hedefi",hedef_yanit:"çağrı yanıtı hedefi",yetkiler:"yetki tablosu"};
P.yg=null;
DEGIS.yedekDosya=async el=>{const f=el.files&&el.files[0];el.value="";if(!f||!yonetici())return;
  if(f.size>20e6){bildir("Dosya çok büyük (en fazla 20 MB).",true);return}
  let y;try{y=JSON.parse(await f.text())}catch(e){bildir("Dosya okunamadı. PaceQR panelinden indirilen .json yedeğini seçin.",true);return}
  if(!y||typeof y!=="object"||y.uygulama!=="PaceQR"){bildir("Bu bir PaceQR yedeği değil.",true);return}
  if(String(y.isletme_id)!==String(C.isletmeId)){bildir(`Bu yedek başka bir işletmeye ya da şubeye ait${y.isletme?` (${y.isletme})`:""}. Yalnızca bu şubeden indirilen yedek geri yüklenebilir.`,true);return}
  const varl=YG_BOLUM.filter(b=>b[3](y)).map(b=>b[0]);
  if(!varl.length){bildir("Bu yedekte geri yüklenecek bir şey yok.",true);return}
  // Sunucuya yalnızca gereken kısımlar gider; siparişler ve bildirimler geri yüklenmez
  const g={uygulama:"PaceQR",surum:y.surum||1,tarih:y.tarih,isletme_id:y.isletme_id,isletme:y.isletme};
  ["isletme_kaydi","menu_urunleri","masalar","urun_maliyetleri","calisanlar","maas_odemeleri","finans_kayitlari"].forEach(k=>{if(y[k]!=null)g[k]=y[k]});
  P.yg={y:g,dosya:f.name,var:varl,sec:new Set(YG_BOLUM.filter(b=>b[4]&&varl.includes(b[0])).map(b=>b[0])),sil:false,onizleme:null,mesgul:false};
  const tarih=y.tarih&&!isNaN(new Date(y.tarih))?new Date(y.tarih).toLocaleString("tr-TR",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}):"tarihsiz";
  modal(`<h3>Yedekten geri yükle</h3><p class="alt-yazi"><b>${esc(f.name)}</b> · ${esc(tarih)} tarihli yedek${y.isletme?` · ${esc(y.isletme)}`:""}. "Geri yükle" demeden hiçbir şey değişmez.</p>
   <div class="yg-bolumler" id="ygBolumler"></div>
   <label class="secim" style="margin-top:10px"><input type="checkbox" data-d="ygSil"> <span>Yedekte olmayan ürünleri ve maliyetlerini sil (yedekten sonra eklenenler)</span></label>
   <div id="ygOnizleme"></div><p class="hata-yazi" id="ygH" role="alert"></p>
   <div class="modal-alt" id="ygAlt"></div>`,{genis:true,odaksiz:true,kapaninca:()=>{P.yg=null}});
  ygGuncelle();
};
function ygGuncelle(){const G=P.yg;if(!G||!$("ygBolumler"))return;
  $("ygBolumler").innerHTML=YG_BOLUM.map(b=>{const v=G.var.includes(b[0]),on=v&&G.sec.has(b[0]);
    return `<label class="secim-kart${on?" on":""}${v?"":" pasif"}"><input type="checkbox" data-d="ygSec" value="${b[0]}" ${on?"checked":""} ${v?"":"disabled"}><span><b>${esc(b[1])}</b><small>${v?esc(b[2]):"Bu yedekte yok."}</small></span></label>`}).join("");
  $("ygOnizleme").innerHTML=ygOnizlemeHtml();
  const o=G.onizleme;
  $("ygAlt").innerHTML=`<button class="btn" data-e="kapat">${o&&!o.degisiklik?"Kapat":"Vazgeç"}</button>`+
    (o&&o.degisiklik>0?`<button class="btn tehlike" data-e="ygUygula" ${G.mesgul?"disabled":""}>Geri yükle</button>`
      :o?"":`<button class="btn ana" data-e="ygDene" ${G.sec.size&&!G.mesgul?"":"disabled"}>${G.mesgul?"Hesaplanıyor…":"Değişiklikleri göster"}</button>`);
}
function ygOnizlemeHtml(){const G=P.yg,o=G&&G.onizleme;if(!o)return "";
  if(!o.degisiklik)return `<div class="dikkat bilgi" style="margin-top:12px"><span class="ik">${ik("tik")}</span><span><b>Fark yok</b><small>Seçtiğiniz bölümler yedekteki haliyle aynı; geri yüklenecek bir şey yok.</small></span></div>`;
  const liste=(l,f)=>l.slice(0,8).map(f).join(", ")+(l.length>8?` ve ${l.length-8} tane daha`:"");
  const s=[],mn=o.menu||{},ml=o.maliyet||{},ms=o.masalar||{},k=o.kayitlar||{};
  if(o.ayarlar&&o.ayarlar.alanlar&&o.ayarlar.alanlar.length)s.push(["Ayarlar",liste(o.ayarlar.alanlar,a=>esc(YG_AYAR[a]||a))]);
  if(mn.degisen&&mn.degisen.length)s.push(["Menüde değişecek",liste(mn.degisen,x=>esc(x.eski_ad||x.n)+(x.eski_ad&&x.n!==x.eski_ad?" → "+esc(x.n):"")+((x.alanlar||[]).includes("p")?` (${tl(x.p_eski)} → ${tl(x.p_yeni)})`:""))]);
  if(mn.eklenen&&mn.eklenen.length)s.push(["Menüye geri gelecek",liste(mn.eklenen,x=>esc(x.n))]);
  if(mn.silinen&&mn.silinen.length)s.push(["Menüden silinecek",liste(mn.silinen,x=>esc(x.n)),1]);
  if((ml.degisen||0)+(ml.eklenen||0))s.push(["Ürün maliyetleri",`${(ml.degisen||0)+(ml.eklenen||0)} ürünün maliyeti yedekteki gibi olacak`]);
  if(ml.silinen)s.push(["Maliyeti silinecek",`${ml.silinen} ürün`,1]);
  if(ms.eklenen&&ms.eklenen.length)s.push(["Geri gelecek masalar",liste(ms.eklenen,n=>"Masa "+n)]);
  if(ms.degisen&&ms.degisen.length)s.push(["Bölgesi ya da kapasitesi değişecek",liste(ms.degisen,n=>"Masa "+n)]);
  if(o.qr&&o.qr.degisen&&o.qr.degisen.length)s.push(["Eski QR koduna dönecek",liste(o.qr.degisen,n=>"Masa "+n)+". Bu masalarda şu an basılı olan yeni QR kodlar çalışmaz olur.",1]);
  const kl=[k.calisan?k.calisan+" çalışan":"",k.maas?k.maas+" maaş ödemesi":"",k.finans?k.finans+" gelir-gider kaydı":""].filter(Boolean);
  if(kl.length)s.push(["Geri gelecek kayıtlar",kl.join(", ")]);
  return `<div class="yg-onizleme"><b>${o.degisiklik} değişiklik</b>${mn.ayni?`<span class="not"> · menüde ${mn.ayni} ürün aynı kalacak</span>`:""}
   <ul>${s.map(x=>`<li${x[2]?' class="uyari"':""}><span>${esc(x[0])}</span>${x[1]}</li>`).join("")}</ul>
   <p class="not">Geri yüklemeden önce şimdiki durumun yedeği bilgisayarınıza indirilir; vazgeçerseniz o dosyayı geri yükleyebilirsiniz.</p></div>`;
}
DEGIS.ygSec=el=>{const G=P.yg;if(!G)return;if(el.checked)G.sec.add(el.value);else G.sec.delete(el.value);G.onizleme=null;$("ygH").textContent="";ygGuncelle()};
DEGIS.ygSil=el=>{const G=P.yg;if(!G)return;G.sil=el.checked;G.onizleme=null;$("ygH").textContent="";ygGuncelle()};
EYLEM.ygDene=async()=>{const G=P.yg;if(!G||!G.sec.size||G.mesgul)return;G.mesgul=true;$("ygH").textContent="";ygGuncelle();
  try{const r=await rpc("yedek_geri_yukle",{p_yedek:G.y,p_bolumler:[...G.sec],p_uygula:false,p_fazlalari_sil:G.sil});if(P.yg!==G)return;G.onizleme=r}
  catch(e){if(P.yg===G)$("ygH").textContent=e.message||String(e)}
  finally{G.mesgul=false;ygGuncelle()}};
EYLEM.ygUygula=async()=>{const G=P.yg;if(!G||!G.onizleme||G.mesgul)return;G.mesgul=true;$("ygH").textContent="";ygGuncelle();
  try{
    try{await C.yedekIndir("geri-yukleme-oncesi")}catch(e){throw new Error("Şimdiki durumun yedeği alınamadı, geri yükleme yapılmadı. İnternet bağlantınızı kontrol edip tekrar deneyin.")}
    const r=await rpc("yedek_geri_yukle",{p_yedek:G.y,p_bolumler:[...G.sec],p_uygula:true,p_fazlalari_sil:G.sil});
    P.yg=null;modalKapat();
    bildir(r&&r.degisiklik?`Yedek geri yüklendi: ${r.degisiklik} değişiklik. Şimdiki durumun yedeği indirildi.`:"Geri yüklenecek fark kalmamış.");
    P.maliyet=null;P.ay.form=null;P.ay.kirli=false;D.masaListesi=null;
    await Promise.all([C.isletmeYenile?C.isletmeYenile():null,C.yenile?C.yenile():null,masaListesiYukle(true),maliyetYukle(true)].map(p=>Promise.resolve(p).catch(()=>{})));
    ciz(true);
  }catch(e){if(P.yg===G){G.mesgul=false;$("ygH").textContent=e.message||String(e);ygGuncelle()}else hataGoster(e)}};
EYLEM.ayKaydet=async el=>{
  const f=P.ay.form,i=C.isletme||{};
  if(!String(f.ad).trim()){bildir("İşletme adı boş olamaz",true);return}
  if(f.renk&&!/^#[0-9a-f]{6}$/i.test(f.renk)){bildir("Renk kodu #RRGGBB biçiminde olmalı",true);return}
  if(f.kdv!==""&&!(+f.kdv>=0&&+f.kdv<=50)){bildir("KDV oranı 0 ile 50 arasında olmalı",true);return}
  if(f.onay_tutar!==""&&!(+f.onay_tutar>=0&&+f.onay_tutar<=1000000)){bildir("Onay tutarı 0 ile 1.000.000 ₺ arasında olmalı",true);return}
  if(f.web&&!/^https?:\/\//i.test(f.web))f.web="https://"+f.web;
  const bos=v=>{v=String(v==null?"":v).trim();return v===""?null:v};
  el.disabled=true;
  try{
    if(f.ad.trim()!==(i.ad||"")||f.alt.trim()!==(i.alt_baslik||"")||f.place.trim()!==(i.google_place_id||""))
      await rpc("isletme_ayarla",{p_ad:f.ad.trim(),p_alt_baslik:f.alt.trim(),p_kategoriler:null,p_google_place_id:f.place.trim()});
    await rpc("isletme_ayar_kaydet",{p_ayarlar:{logo:bos(f.logo),renk:bos(f.renk),karsilama:bos(f.karsilama),telefon:bos(f.telefon),adres:bos(f.adres),
      instagram:bos(String(f.instagram).replace(/^@/,"")),web:bos(f.web),wifi_ad:bos(f.wifi_ad),wifi_sifre:bos(f.wifi_sifre),kdv:f.kdv===""?null:+f.kdv,kdv_dahil:!!f.kdv_dahil,
      fis_notu:bos(f.fis_notu),puan_goster:!!f.puan_goster,asistan_goster:!!f.asistan_goster,stok_uyari:Math.max(0,Math.round(+f.stok_uyari||0)),saatler:f.saatler,
      siparis_onay:f.siparis_onay,hesap_alma:f.hesap_alma,google_yorum:!!f.google_yorum,onay_tutar:f.onay_tutar===""||+f.onay_tutar===0?null:Math.round(+f.onay_tutar)}});
    await isletmeTazele();P.ay.kirli=false;P.ay.form=null;bildir("Ayarlar kaydedildi; tüm ekranlara yansıdı");ciz(true);
  }catch(e){hataGoster(e)}finally{if(document.body.contains(el))el.disabled=false}
};

// =====================================================================
// DENETİM KAYDI
// =====================================================================
P.dn={liste:null,ara:"",tablo:"tum",gun:"30"};
const TABLO_AD={siparisler:"Sipariş",menu_urunleri:"Menü",masalar:"Masa",masa_acilislari:"Masa açılışı",personel:"Personel",isletmeler:"İşletme",olaylar:"Ödeme ve olay",
  finans_kayitlari:"Gelir-gider",calisanlar:"Çalışan",maas_odemeleri:"Maaş",urun_maliyetleri:"Maliyet",abonelikler:"Abonelik",abonelik_talepleri:"Plan talebi",yetkiler:"Yetkiler",yedek:"Yedek"};
const KIM_AD=r=>ROLLER[r]||({musteri:"Müşteri",sistem:"Sistem",platform:"PaceQR ekibi"})[r]||r||"—";
async function denetimYukle(){
  const g=+P.dn.gun||30;P.dn.liste=null;
  try{P.dn.liste=await sorgu(C.sb.from("denetim").select("zaman,kim_rol,tablo,kayit,ozet,eski,yeni").eq("isletme_id",C.isletmeId).gte("zaman",new Date(Date.now()-g*864e5).toISOString()).order("zaman",{ascending:false}).limit(1000));P.dn.hata=null}
  catch(e){P.dn.liste=[];P.dn.hata=e.message}
}
function denetimSuz(){const D2=P.dn,a=D2.ara.trim().toLocaleLowerCase("tr");return (D2.liste||[]).filter(d=>(D2.tablo==="tum"||d.tablo===D2.tablo)&&(!a||((d.ozet||"")+" "+KIM_AD(d.kim_rol)).toLocaleLowerCase("tr").includes(a)))}
function denetimTablo(){
  const D2=P.dn;if(!D2.liste)return yukleniyor();if(D2.hata)return bosDurum("uyari","Yüklenemedi",esc(D2.hata));
  const l=denetimSuz();if(!l.length)return bosDurum("denetim","Kayıt yok","Bu aralıkta ya da aramada kayıt bulunamadı.");
  return `<div class="kart sifir"><div class="tablo-kap" style="max-height:70vh;overflow:auto"><table class="tablo"><thead><tr><th>Zaman</th><th>Kim</th><th>Alan</th><th>Ne oldu</th></tr></thead><tbody>${l.slice(0,600).map((d,i)=>`<tr class="tikla" data-e="denetimAc" data-i="${(D2.liste||[]).indexOf(d)}"><td class="sik">${tarihSaat(d.zaman)}</td><td class="sik">${esc(KIM_AD(d.kim_rol))}</td><td class="sik"><span class="rozet">${esc(TABLO_AD[d.tablo]||d.tablo)}</span></td><td>${esc(d.ozet)}</td></tr>`).join("")}</tbody></table></div></div><p class="not">${l.length} kayıt${l.length>600?" (ilk 600 gösteriliyor; aramayı daraltın)":""}</p>`;
}
sayfa("denetim",{baslik:"Denetim kaydı",ikon:"denetim",roller:["yonetici"],
 yukle:denetimYukle,
 ciz:()=>{const D2=P.dn,tablolar=[...new Set((D2.liste||[]).map(d=>d.tablo))];
  return `<div class="sayfa-bas"><div><h2>Denetim kaydı</h2><p>Sipariş durumu, ödeme, iptal, adisyon kapanışı, fiyat, stok, masa ve QR, personel, gelir-gider ve maaş değişiklikleri kimin yaptığıyla kaydedilir. Kayıtlar silinemez ve değiştirilemez.</p></div></div>
   <div class="araclar"><input type="search" placeholder="Ara (örn. Masa 12, fiyat, iptal)" value="${esc(D2.ara)}" data-i="dnAra" style="max-width:300px" aria-label="Denetim kaydında ara">
    <select data-d="dnTablo" style="width:auto" aria-label="Alana göre süz"><option value="tum">Tüm alanlar</option>${tablolar.map(t=>`<option value="${esc(t)}" ${D2.tablo===t?"selected":""}>${esc(TABLO_AD[t]||t)}</option>`).join("")}</select>
    <select data-d="dnGun" style="width:auto" aria-label="Zaman aralığı">${[["1","Son 24 saat"],["7","Son 7 gün"],["30","Son 30 gün"],["90","Son 90 gün"],["365","Son 1 yıl"]].map(x=>`<option value="${x[0]}" ${D2.gun===x[0]?"selected":""}>${x[1]}</option>`).join("")}</select>
    <span class="sag"></span><button class="btn" data-e="dnCsv">${ik("indir")}CSV</button><button class="btn ince ikon" data-e="dnYenile" aria-label="Yenile">${ik("yenile")}</button></div>
   <div id="dnTablo">${denetimTablo()}</div>`},
 yerinde:()=>{},yazarkenDe:true
});
YAZ.dnAra=el=>{P.dn.ara=el.value;clearTimeout(P.dn.z);P.dn.z=setTimeout(()=>{const t=$("dnTablo");if(t)t.innerHTML=denetimTablo()},180)};
DEGIS.dnTablo=el=>{P.dn.tablo=el.value;const t=$("dnTablo");if(t)t.innerHTML=denetimTablo()};
DEGIS.dnGun=async el=>{P.dn.gun=el.value;ciz(true);await denetimYukle();ciz(true)};
EYLEM.dnYenile=async()=>{await denetimYukle();ciz(true)};
EYLEM.dnCsv=()=>csv(`paceqr-denetim-${ymd(new Date())}.csv`,[["zaman","kim","alan","ozet"]].concat(denetimSuz().map(d=>[tarihSaat(d.zaman),KIM_AD(d.kim_rol),TABLO_AD[d.tablo]||d.tablo,d.ozet||""])));
function jsonKisa(v){if(v==null)return "—";if(typeof v==="object")v=JSON.stringify(v);return kisalt(String(v),140)}
EYLEM.denetimAc=el=>{
  const d=(P.dn.liste||[])[+el.dataset.i];if(!d)return;
  const e=d.eski&&typeof d.eski==="object"?d.eski:{},y=d.yeni&&typeof d.yeni==="object"?d.yeni:{};
  const anahtar=[...new Set([...Object.keys(e),...Object.keys(y)])].filter(k=>JSON.stringify(e[k])!==JSON.stringify(y[k]));
  cekmece("Kayıt ayrıntısı",`<p class="not" style="margin-top:0">${tarihSaat(d.zaman)} · ${esc(KIM_AD(d.kim_rol))} · ${esc(TABLO_AD[d.tablo]||d.tablo)}${d.kayit?` · #${esc(kisalt(d.kayit,24))}`:""}</p><p><b>${esc(d.ozet)}</b></p>
   ${anahtar.length&&(d.eski||d.yeni)?`<div class="tablo-kap" style="margin:0"><table class="tablo"><thead><tr><th>Alan</th><th>Önce</th><th>Sonra</th></tr></thead><tbody>${anahtar.slice(0,60).map(k=>`<tr><td class="sik"><b>${esc(k)}</b></td><td class="not" style="word-break:break-word">${esc(jsonKisa(e[k]))}</td><td style="word-break:break-word">${esc(jsonKisa(y[k]))}</td></tr>`).join("")}</tbody></table></div>`:`<p class="not">Ayrıntılı alan bilgisi yok.</p>`}`);
};
