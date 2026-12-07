{
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const TL=n=>Math.round(n).toLocaleString('tr-TR')+' ₺';
const RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Canlı sipariş akışı ---------- */
const STEPS=[
  'Ayşe masadaki QR kodu okuttu, menü açıldı',
  'İki filtre kahve ve San Sebastian seçti, "şekersiz" notunu yazdı',
  'Sipariş anında mutfak ekranına düştü',
  'Mutfak "Hazırlanıyor" dedi, Ayşe telefonundan takip ediyor',
  'Sipariş hazır: Ayşe\'nin telefonuna haber gitti',
  'Ayşe kendi ürünlerini seçip "Hesabı iste" dedi',
  'Garson doğru tutarla geldi, kartla ödendi',
  'Ayşe yemekleri puanladı, menüdeki puan güncellendi'
];
const ph=$('#ph'),kt=$('#kt'),ol=$('#steps');
if(ph&&kt&&ol){
ol.innerHTML=STEPS.map((t,i)=>`<li><button type="button" data-i="${i}"><span class="n">${i+1}</span><span>${t}</span></button></li>`).join('');
const sb='<div class="sb"><span>14:32</span><span>5G ▮▮▮</span></div>';
const hd=(t,s)=>`<div class="hd"><b>${t}</b><span>${s}</span></div>`;
const it=(n,p,c,tags,st,out)=>`<div class="it${out?' out':''}"><i style="background:${c}"></i><div class="t"><b>${n}</b><span class="st">${st}</span><div>${tags.map(a=>`<span class="tag">${a}</span>`).join('')}</div></div><span class="p">${out?'Tükendi':p}</span></div>`;
const menu=()=>it('Filtre kahve','95 ₺','linear-gradient(135deg,#6b4a35,#2b1d15)',['Süt'],'★★★★★ 4,7')+it('San Sebastian','180 ₺','linear-gradient(135deg,#e9c58f,#9a5b2b)',['Süt','Yumurta','Gluten'],'★★★★★ 4,8')+it('Fıstıklı katmer','160 ₺','linear-gradient(135deg,#a9c27a,#5d7a32)',['Fıstık','Gluten'],'★★★★☆ 4,3',true);
const trk=k=>`<div class="sheet"><b>Siparişiniz</b><div class="trk" style="margin-top:8px"><div class="${k>=0?'ok':''}">Mutfağa iletildi</div><div class="${k>=1?'ok':''}">Hazırlanıyor</div><div class="${k>=2?'ok':''}">Hazır</div></div></div>`;
const bill=`<div class="sheet"><div class="ln"><span>2 × Filtre kahve · Ayşe</span><span>190 ₺</span></div><div class="ln"><span>San Sebastian · Ayşe</span><span>180 ₺</span></div><div class="ln" style="color:#9a8f86"><span>Tost · Can</span><span>165 ₺</span></div><div class="ln" style="color:#9a8f86"><span>Limonata · Can</span><span>110 ₺</span></div></div><div class="seg"><span class="on">Kendi ürünlerim</span><span>Eşit böl</span><span>Tamamı</span></div><div class="ln" style="border:0"><span>Sizin payınız</span><b>370 ₺</b></div>`;
const PH=[
  ()=>sb+hd('Çınaraltı Kafe','Masa 12 · Ayşe')+`<div class="bd"><div class="seg" style="grid-template-columns:repeat(3,1fr)"><span class="on">Kahveler</span><span>Tatlılar</span><span>Kahvaltı</span></div>${menu()}</div><div class="ft"><span>Garson çağır</span><span class="go">Sepet (0)</span></div>`,
  ()=>sb+hd('Sepetiniz','Masa 12 · Ayşe')+`<div class="bd"><div class="sheet"><div class="ln"><span>2 × Filtre kahve</span><span>190 ₺</span></div><div class="ln"><span>1 × San Sebastian</span><span>180 ₺</span></div></div><div class="sheet" style="font-size:12px"><b>Not:</b> şekersiz</div><div class="ln" style="border:0;font-weight:700"><span>Toplam</span><span>370 ₺</span></div></div><div class="ft"><span class="go">Siparişi gönder</span></div>`,
  ()=>sb+hd('Çınaraltı Kafe','Masa 12 · Ayşe')+`<div class="bd">${trk(0)}<p style="color:#7b6f66">Siparişiniz masa adisyonuna "Ayşe" adıyla eklendi.</p></div><div class="ft"><span>Garson çağır</span><span>Adisyon</span></div>`,
  ()=>sb+hd('Çınaraltı Kafe','Masa 12 · Ayşe')+`<div class="bd">${trk(1)}${menu()}</div><div class="ft"><span>Garson çağır</span><span>Adisyon</span></div>`,
  ()=>sb+hd('Çınaraltı Kafe','Masa 12 · Ayşe')+`<div class="bd"><div class="toast">Siparişiniz hazır, afiyet olsun!</div>${trk(2)}</div><div class="ft"><span>Garson çağır</span><span>Adisyon</span></div>`,
  ()=>sb+hd('Hesap','Masa 12 · ortak adisyon')+`<div class="bd">${bill}</div><div class="ft"><span class="go">Hesabı iste</span></div>`,
  ()=>sb+hd('Hesap','Masa 12 · ortak adisyon')+`<div class="bd"><div class="sheet"><b>Garson geliyor</b><p style="color:#7b6f66;margin-top:4px">370 ₺ · nakit, kart ya da yemek kartı</p></div><div class="toast">Ödendi · 370 ₺</div><p style="color:#7b6f66">Can'ın kalan payı: 275 ₺</p></div><div class="ft"><span class="go">Yemekleri puanla</span></div>`,
  ()=>sb+hd('Yemekleri puanla','Masa 12 · Ayşe')+`<div class="bd"><div class="sheet"><b>Filtre kahve</b><div class="stars">★★★★★</div></div><div class="sheet"><b>San Sebastian</b><div class="stars">★★★★★</div></div><p style="color:#7b6f66">Teşekkürler! Google'da da değerlendirmek ister misiniz?</p></div><div class="ft"><span class="go">Google'da değerlendir</span></div>`
];
const tk=(m,t,items,s,cls,hl,note)=>`<div class="tk${hl?' hl':''}"><div class="h"><span>Masa ${m}</span><span>${t}</span></div>${items.map(x=>`<div>${x}</div>`).join('')}${note?`<div class="nt">Not: ${note}</div>`:''}<span class="s ${cls}">${s}</span></div>`;
const KT=i=>{
  const t12=i<2?'':i===2?tk(12,'şimdi',['2 × Filtre kahve','1 × San Sebastian'],'Yeni','s-new',1,'şekersiz'):i===3?tk(12,'2 dk',['2 × Filtre kahve','1 × San Sebastian'],'Hazırlanıyor','s-prep',1,'şekersiz'):i===4?tk(12,'6 dk',['2 × Filtre kahve','1 × San Sebastian'],'Hazır','s-ready',1,'şekersiz'):'';
  const t4=tk(4,'7 dk',['1 × Menemen','2 × Çay'],i>=5?'Hazır':'Hazırlanıyor',i>=5?'s-ready':'s-prep');
  const t9=tk(9,'12 dk',['1 × Kaşarlı tost','1 × Limonata'],'Hazır','s-ready');
  const t7=tk('7 · Bar','3 dk',['2 × Türk kahvesi','1 × Ayran'],i>=4?'Hazır':'Yeni',i>=4?'s-ready':'s-new');
  const w3=i>=1&&i<=3?`<div class="ab hl"><b>🔔 Masa 3 · garson</b><br>Su / peçete</div>`:'';
  const a12=i<5?`<div class="ab"><b>Masa 12</b><br>Can · 275 ₺</div>`:i===5?`<div class="ab hl"><b>Masa 12 · hesap istendi</b><br>Ayşe · 370 ₺</div>`:i===6?`<div class="ab hl"><b>Masa 12</b><br>Ayşe ödedi · 370 ₺<br>Kalan 275 ₺</div>`:`<div class="ab"><b>Masa 12</b><br>Kalan 275 ₺<br><span style="color:#c9962f">★ 5 · San Sebastian</span></div>`;
  return `<div class="kh"><b>Mutfak ekranı</b><span>${i===2?'🔔 Yeni sipariş':'Canlı'} · 14:3${2+Math.min(i,7)}</span></div><div class="kgrid"><div class="tix">${t12}${t4}${t7}${t9}</div><div class="adi"><h4>Açık adisyonlar</h4>${w3}${a12}<div class="ab"><b>Masa 9</b><br>Servis edildi · 240 ₺</div></div></div>`;
};
let cur=0,playing=!RM,t0=0,raf=0;const DUR=3600;
const show=i=>{cur=(i+STEPS.length)%STEPS.length;ph.innerHTML=`<div class="fade" style="display:contents">${PH[cur]()}</div>`;kt.innerHTML=KT(cur);
  $$('.story li button').forEach((b,j)=>{if(j===cur)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  $('#live').textContent=`Adım ${cur+1}: ${STEPS[cur]}`;t0=performance.now();};
const tick=now=>{const p=Math.min(1,(now-t0)/DUR);$('#bar').style.width=(playing?p*100:0)+'%';if(playing&&p>=1)show(cur+1);raf=requestAnimationFrame(tick)};
const setPlay=v=>{playing=v;const b=$('#play');b.textContent=v?'Duraklat':'Oynat';b.setAttribute('aria-label',v?'Duraklat':'Oynat');t0=performance.now()};
ol.addEventListener('click',e=>{const b=e.target.closest('button');if(b){show(+b.dataset.i);setPlay(false)}});
$('#prev').onclick=()=>{show(cur-1);setPlay(false)};
$('#next').onclick=()=>{show(cur+1);setPlay(false)};
$('#play').onclick=()=>setPlay(!playing);
const stage=$('#canli');
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)cancelAnimationFrame(raf);else{cancelAnimationFrame(raf);t0=performance.now();raf=requestAnimationFrame(tick)}}));io.observe(stage)}else raf=requestAnimationFrame(tick);
show(0);setPlay(playing);
}

/* ---------- Zaman şeritleri ---------- */
const lanes=[
  {n:'Klasik servis',t:'60 dk',s:[['w','Sipariş',10],['e','Yemek ve sohbet',40],['w','Hesap',10]]},
  {n:'PaceQR ile',t:'52 dk',s:[['w','Menü',6],['e','Yemek ve sohbet',40],['w','Ödeme',6],['f','+8 dk',8]]}
];
const ln=$('#lanes');
if(ln)ln.innerHTML=lanes.map(l=>`<div class="lane"><div class="lh"><span>${l.n}</span><span class="t">${l.t}</span></div><div class="bar" role="img" aria-label="${l.n}: ${l.s.map(g=>g[1]+' '+g[2]+' dakika').join(', ')}">${l.s.map(g=>`<div class="sg ${g[0]}" style="width:${g[2]/60*100}%"><span>${g[1]}</span></div>`).join('')}</div></div>`).join('');

/* ---------- Özellik sekmeleri ---------- */
const ic={
 users:'<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M14 14.5c3.5-.5 7 1.5 7 5.5"/>',
 split:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/>',
 bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
 leaf:'<path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16z"/><path d="M4 20 14 10"/>',
 star:'<path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z"/>',
 menu:'<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 chef:'<path d="M7 14a4 4 0 1 1 2-7.5 4 4 0 0 1 6 0A4 4 0 1 1 17 14v6H7z"/><path d="M7 17h10"/>',
 chart:'<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/>',
 lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 note:'<path d="M5 3h10l4 4v14H5z"/><path d="M9 11h6M9 15h6"/>',
 cash:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
 cup:'<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h2a2 2 0 0 1 0 4h-2"/>',
 phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
 cloud:'<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>',
 g:'<circle cx="12" cy="12" r="9"/><path d="M12 12h6a6 6 0 1 1-1.8-4.3"/>'
};
const FE=[
 [['phone','Uygulamasız, üyeliksiz','Kamera açılır, menü gelir. Misafir yalnızca bir takma ad yazar; iPhone ve Android fark etmez.'],
  ['menu','Fotoğraflı, puanlı menü','Her üründe fotoğraf, fiyat, ortalama puan ve stok durumu. "Son 3 porsiyon" ve "Tükendi" anında görünür.'],
  ['users','Ortak masa adisyonu','Masadaki herkes kendi telefonundan aynı adisyona ekler; kimin neyi aldığı isimle görünür.'],
  ['leaf','Alerjilerim uyarısı','14 alerjen simge ve yazıyla. Misafir alerjilerini seçerse uygun olmayan ürünlerde "Size uygun değil" uyarısı çıkar.'],
  ['bell','Sebepli garson çağırma','Su, peçete, hesap yardımı, sipariş sorusu ya da masayı toplama; not eklenebilir, "Garson geliyor" onayı gelir.'],
  ['split','Hesabı bölme','Kendi ürünlerini seç, eşit böl ya da tamamını üstlen. Garson seçilen tutarla masaya gelir.']],
 [['chef','Canlı mutfak ekranı','Siparişler masa numarası, not ve alerji uyarısıyla sırayla düşer. Hazırlanıyor ve Hazır tek dokunuşla.'],
  ['cup','Bar ayrımı','İçecekler bar istasyonunda ayrı görünür; mutfak yalnızca kendi işini görür.'],
  ['bell','Sesli garson çağrısı','Çağrı, sebebiyle birlikte açık adisyonun içinde sesli uyarıyla görünür; "Gidildi" ile kapanır.'],
  ['box','Stok ve Tükendi','Gün başında porsiyon sayısını girersiniz, her siparişte sunucuda düşer. Biten ürün menüde anında kapanır.'],
  ['cash','Açık adisyonlar','Servis edilmiş, ödenmemiş masalar ayrı sütunda. Ödeme alınınca "Ödendi" işaretini yalnızca personel koyar.'],
  ['note','Ürün fotoğrafı yükleme','Ürün fotoğrafını mutfak ekranından yükleyin, menüde hemen görünsün.']],
 [['chart','Puanlar ve geçmiş','Hangi yemeğin kaç yıldız aldığını, misafir notlarını ve kapanan adisyonları görün.'],
  ['g','Google yorumu daveti','Puan veren her misafire işletmenizin Google sayfasında yorum bırakma bağlantısı gösterilir.'],
  ['lock','Güvenli masa bağlantısı','Her masanın tahmin edilemez bir anahtarı vardır; fiyatlar sunucuda hesaplanır, sahte sipariş engellenir.'],
  ['cloud','Bulutta, yedekli','Kurulum gerekmez, her cihazdan açılır. Mutfak ekranından tek dokunuşla yedek indirilir.'],
  ['star','Yönetmeliğe hazır menü','Alerjen bilgisi hazır, bileşen bilgisi 2026 sonu zorunluluğu için menüye eklenir.'],
  ['menu','İşletme paneli','Menü, masa ve QR yönetimi tek yerde. Pilot işletmelerle birlikte geliyor.','Pilotla']]
];
const fg=$('#fg');
const renderF=k=>{fg.innerHTML=FE[k].map(f=>`<div class="fc"><svg viewBox="0 0 24 24" aria-hidden="true">${ic[f[0]]}</svg><h3>${f[1]}${f[3]?` <span class="soon">${f[3]}</span>`:''}</h3><p class="mut">${f[2]}</p></div>`).join('');fg.setAttribute('aria-labelledby','tb-'+k)};
if(fg){renderF(0);const tabs=$$('[role=tab]');
 const sel=k=>{tabs.forEach((b,j)=>{b.setAttribute('aria-selected',j===k);b.tabIndex=j===k?0:-1});renderF(k)};
 tabs.forEach((b,k)=>{b.addEventListener('click',()=>sel(k));b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const n=(k+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;sel(n);tabs[n].focus();e.preventDefault()}})});}

/* ---------- Karşılaştırma ---------- */
const Y='<span class="y">✓</span> ',N='<span class="n">—</span> ';
const CMP=[
 ['Sipariş','Garsonu beklersiniz','Menüye bakılır, sipariş yine garsona',Y+'Misafir masadan verir'],
 ['Mutfağa iletim','Kâğıt fiş, el yazısı','Değişmez',Y+'Anında, not ve alerjiyle'],
 ['Biten ürün','"Maalesef kalmadı"','Menü elle güncellenir',Y+'Stok düşer, Tükendi olur'],
 ['Hesap bölme','Kasada hesap makinesi',N+'Yok',Y+'Kişi, eşit ya da tamamı'],
 ['Garson çağırma','El kaldırmak',N+'Yok',Y+'Sebebiyle, sesli uyarıyla'],
 ['Alerjen bilgisi','Garsona sorulur','Bazen yazılı',Y+'14 alerjen, kişisel uyarı'],
 ['Yemek puanı',N+'Yok',N+'Yok',Y+'Menüde, ürün başına']
];
const cb=$('#cmpb');if(cb)cb.innerHTML=CMP.map(r=>`<tr><th scope="row" style="font-weight:600;color:var(--mut)">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td class="us">${r[3]}</td></tr>`).join('');

/* ---------- Hesaplayıcı (kafe sunumuyla aynı model) ---------- */
const F=[['masa','Masa sayısı',5,40,1,15,''],['kisi','Masa başı kişi',1,6,.5,2.5,''],['harc','Kişi başı harcama',100,1000,25,300,' ₺'],['saat','Günlük yoğun saat',1,8,.5,3,' sa'],['sure','Yoğun saatte masa süresi',30,120,5,60,' dk'],['kaz','Masa başına kazanılan süre',2,20,1,8,' dk'],['dol','Boşalan masanın dolma oranı',10,100,5,50,'%'],['gun','Ayda açık gün',20,31,1,30,''],['mal','Ürün maliyeti',20,60,1,35,'%']];
const P=[{kaz:5,dol:30},{kaz:8,dol:50},{kaz:12,dol:70}],PN=['Temkinli senaryo','Orta senaryo','İyimser senaryo'];
const v={};F.forEach(f=>v[f[0]]=f[5]);
const fmt=(f,x)=>f[6]==='%'?'%'+x:String(x).replace('.',',')+f[6];
const fl=$('#fields');
if(fl){
fl.innerHTML=F.map(f=>`<div class="f"><label for="r-${f[0]}"><span>${f[1]}</span><output id="o-${f[0]}" for="r-${f[0]}"></output></label><input type="range" id="r-${f[0]}" min="${f[2]}" max="${f[3]}" step="${f[4]}" value="${f[5]}"></div>`).join('');
const calc=()=>{const s=Math.min(v.kaz,v.sure-5),T=v.sure;
 const ek=v.masa*v.saat*60*(1/(T-s)-1/T)*(v.dol/100),gc=ek*v.kisi*v.harc,ac=gc*v.gun,k=ac/1.10*(1-v.mal/100);
 F.forEach(f=>{$('#o-'+f[0]).textContent=fmt(f,v[f[0]]);$('#r-'+f[0]).setAttribute('aria-valuetext',fmt(f,v[f[0]]))});
 $('#rl').innerHTML=[['Masa başına kazanılan süre',s+' dk'],['Günlük ek oturum',ek.toLocaleString('tr-TR',{maximumFractionDigits:1})],['Günlük ek ciro',TL(gc)],['Aylık ek ciro (KDV dahil)',TL(ac)],['KDV %10 ve maliyet %'+v.mal,'−'+TL(ac-k)]].map(r=>`<div class="ln"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('');
 $('#rt').textContent=TL(k)};
const mark=()=>{const i=P.findIndex(p=>p.kaz===v.kaz&&p.dol===v.dol);$$('.pre button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.p===i));$('#rsub').textContent=i<0?'Kendi senaryonuz':PN[i]};
F.forEach(f=>$('#r-'+f[0]).addEventListener('input',e=>{v[f[0]]=+e.target.value;mark();calc()}));
$$('.pre button').forEach(b=>b.addEventListener('click',()=>{Object.assign(v,P[+b.dataset.p]);F.forEach(f=>$('#r-'+f[0]).value=v[f[0]]);mark();calc()}));
calc();}

/* ---------- Form → WhatsApp ---------- */
const fm=$('#form');
if(fm)fm.addEventListener('submit',e=>{
 e.preventDefault();
 const g=id=>$('#'+id).value.trim(),m=$('#fmsg');m.className='msg';
 const tel=g('f-tel').replace(/\D/g,'');
 let err='';
 if(!g('f-isl'))err='İşletme adını yazın.';
 else if(!g('f-ad'))err='Adınızı yazın.';
 else if(tel.length<10)err='Geçerli bir telefon numarası yazın.';
 else if(!$('#f-kvkk').checked)err='Devam etmek için gizlilik bilgilendirmesini onaylayın.';
 if(err){m.textContent=err;m.classList.add('err');return}
 const txt=`Merhaba, PaceQR için görüşme istiyorum.\nİşletme: ${g('f-isl')}\nAd: ${g('f-ad')}\nTelefon: ${g('f-tel')}\nİlçe: ${g('f-ilce')}\nMasa sayısı: ${g('f-masa')}`+(g('f-not')?`\nNot: ${g('f-not')}`:'');
 const url='https://wa.me/905436060798?text='+encodeURIComponent(txt);
 const w=window.open(url,'_blank','noopener');
 if(!w)location.href=url;
 m.textContent='WhatsApp açıldı. Mesajı gönderdiğinizde en kısa sürede dönüş yapacağız. Açılmadıysa 0543 606 07 98 numarasını arayabilirsiniz.';m.classList.add('ok');
});
}
