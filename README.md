# PaceQR

QR menü ve sipariş sistemi. Veriler Supabase'te, site GitHub Pages'te.

- `musteri-menu.html`: müşterinin masadaki QR ile açtığı menü
- `mutfak.html`: mutfak ekranı (personel girişi)
- `garson.html`: garson ve kasa ekranı (telefon): çağrılar, servise hazır siparişler, masalar, kasada ödeme ve adisyon kapatma
- `panel.html`: işletme paneli (yalnızca yönetici): menü, masalar ve QR kartları, personel ve roller, günlük rapor, denetim kaydı, işletme ayarları
- `ayarlar.js`: Supabase adresi ve herkese açık (publishable) anahtar; `?ortam=test` ile test projesine geçilir
- `canli.js`: Supabase bağlantı katmanı
- `qrcode.js`: QR kodu üretici ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, MIT lisansı)
- `tanitim.html`: tanıtım sitesi

PaceQR para tutmaz ve mali belge üretmez: ödeme işletmenin kendi kasasında ya da POS cihazında alınır, garson ekranında yalnızca "ödendi" olarak işaretlenir.

`main` dalına gönderilen her değişiklik birkaç dakika içinde yayına girer.
