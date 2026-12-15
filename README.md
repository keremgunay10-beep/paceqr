# PaceQR

QR menü ve sipariş sistemi. Veriler Supabase'te, site GitHub Pages'te: https://paceqr.com (eski `keremgunay10-beep.github.io/paceqr/` adresleri buraya yönlenir).

- `musteri-menu.html`: müşterinin masadaki QR ile açtığı menü
- `mutfak.html`: mutfak ekranı (personel girişi)
- `garson.html`: garson ve kasa ekranı (telefon): her masanın durumu (boş/dolu, kalemlerin mutfak durumu, ödeme durumu), çağrılar ve hesap istekleri, servise hazır siparişler, kasada ödeme ve adisyon kapatma. `garson.html#masa=12` doğrudan masayı açar
- `panel.html`: işletme paneli (e-posta ve şifreyle giriş; rol: yönetici, kasa, garson, mutfak). Ana ekran, salon, siparişler, ödemeler ve adisyonlar, menü (canlı telefon önizlemesiyle), stok takibi, gelir ve gider, satış raporları, doluluk analizi, çalışanlar ve maaşlar, kullanıcılar ve yetkiler, masalar ve QR kodları, ayarlar, denetim kaydı, hesap ve abonelik. Kod: `panel.js` (çekirdek, canlı sayfalar), `panel-yonetim.js` (menü, stok, masalar, kullanıcılar, ayarlar, denetim), `panel-analiz.js` (gelir-gider, raporlar, doluluk, çalışanlar, hesap), `panel.css`
- `panel.html?kayit=1`: yeni işletme ya da davet edilen personel için hesap açma
- `ayarlar.js`: Supabase adresi ve herkese açık (publishable) anahtar; `?ortam=test` ile test projesine geçilir
- `canli.js`: Supabase bağlantı katmanı
- `qrcode.js`: QR kodu üretici ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, MIT lisansı)
- `tanitim.html`: tanıtım sitesi

Paneldeki Ayarlar (renk, logo, karşılama mesajı, çalışma saatleri, Wi-Fi, puan ve asistan görünürlüğü) müşteri menüsüne anında yansır; menü ve stok değişiklikleri mutfak ve garson ekranlarına canlı düşer.

Abonelik bölümü yalnızca bilgi amaçlıdır: panelden ödeme alınmaz, kart bilgisi istenmez.

PaceQR para tutmaz ve mali belge üretmez: ödeme işletmenin kendi kasasında ya da POS cihazında alınır, garson ekranında yalnızca "ödendi" olarak işaretlenir.

`main` dalına gönderilen her değişiklik birkaç dakika içinde yayına girer.
