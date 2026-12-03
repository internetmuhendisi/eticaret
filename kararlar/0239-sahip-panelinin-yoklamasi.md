# 0239 · Sitenin durum ucu ve sahip panelinin yoklaması

## Tarih

2026-12-03

## Karar

- **Durum ucu.** Sahip girişinin ilk ucu `GET /kapi/sahip/durum`tur. Oturum yoktur: istek bu siteye özel anahtarı taşır (`Authorization: Bearer`). Cevap yalnız sayı, tutar, kod ve andır. Biçimi sürümlüdür (`siteDurumuSemasi`, `bicim`): alan eklenebilir, kaldırılamaz; okuyan taraf tanımadığı alanı yok sayar.
- **Anahtar.** Sahip panelinin tek ana anahtarı vardır (`sahip_ana_anahtari`, rastgele, yenilenmez). Her sitenin anahtarı ondan türetilir: HMAC-SHA256(ana anahtar, "<ortam>:<kod adı>"). Yayın her seferinde türetip sitenin gizli bilgi klasörüne yazar ve kutuya bağlar. Sahip paneli aynı değeri kendi hesaplar. Anahtarı olmayan sitede sahip girişi kapalıdır.
- **Yol.** Sahip paneli sitelere ön kapıdan, sitenin geçerli adresiyle (asıl adres varsa o) sorar. Adı ön kapının kutusuna çözer, sertifikayı adla doğrular. Sitelerin ağlarına bağlanmaz.
- **Yoklama.** Beş dakikada bir. Aynı anda en çok 8 site, her istek 10 saniye zaman aşımıyla. Aynı anda tek yoklama çalışır (veritabanı kilidi). Panelden "hemen yenile" aynı işlevi çağırır. Son cevap ve anı sahip panelinin veritabanında (`site_durumlari`) saklanır, site cevap vermezse yerinde kalır.
- **Sonuçlar.** tamam, durum-ucu-yok (0.89.0'dan eski site, 404), reddedildi (401), bakımda (503), ulaşılamadı, geçersiz cevap.
- **Öteki kaynaklar.** Sahip panelinin kutusu iki klasörü salt okunur bağlar: yayın klasörü (`/srv/altyapi/yayin`: kayıt, etkin yayın, kimlik) ve okuma klasörü (`/srv/altyapi/okuma`). Okuma klasöründe gece betiğinin her çıkışta yazdığı yedek kaydı kopyası ve açılış kontrolünün son sonucu durur. Yedek klasörü yalnız köke açık kalır. Kayıtların biçimi ve kuralı sunucu denetimiyle ortak dosyadadır (`sahip-paneli/sunucu-kayitlari.ts`).
- **Parmak izi.** Yayın, kaydındaki çekirdek izini kutuya ortam değişkeniyle verir; durum ucu söyler.

## Neden

- Ana anahtardan türetme, sahip panelinin her sitenin gizli bilgi klasörünü okumasını gerektirmez. Bir sitenin anahtarı başka siteyi açmaz. Yeni site kurulunca sahip panelinde ayar gerekmez.
- Ön kapıdan sormak ağ ayrımını korur. Ziyaretçinin gördüğü yolu da ölçer: bakımdaki site bakımda görünür.
- Klasörü salt okunur bağlamak, sahip paneline sunucuda yazma ya da komut yetkisi vermez (karar 0236: panel yalnız gösterir).

## Düşünülen diğer yollar

- **Her siteye rastgele anahtar, sahip panelinin listesine kopya.** Seçilmedi: iki yerde aynı gizli değer ve her yeni sitede elle eşitleme gerekir.
- **Sahip panelinin sitelerin ağlarına bağlanması.** Seçilmedi: her site için yeni bağlantı, ayrım zayıflar.
- **Kayıtları bilgisayardaki komutun sahip paneline göndermesi.** Seçilmedi: bilgisayar kapalıyken bilgi eskir.
- **Yedek klasörünü doğrudan bağlamak.** Seçilmedi: klasörde yedeğin depo anahtarı ve açık anahtarlar durur.

## Sonuçları

- Ana anahtar yoksa site yayını durur: önce sahip paneli 0.89.0 ile yayınlanmalıdır. Ana anahtar yenilenirse her site yeniden yayınlanana kadar sorulamaz.
- Türetmede ana anahtar `openssl`'in komut satırında bir an görünür. Sunucuda yalnız kök ve yayın kullanıcısı vardır. Kabul edilen sınırdır.
- Okuma klasöründeki yedek kaydı gece betiğinin son çalışması kadar tazedir (gece işi ve elle yedek). Başka yoldan yazılan satır (prova) bir sonraki çalışmada görünür.
- Sunucu denetimi durum anahtarını yalnız 0.89.0 ve sonraki yayında ister.
- Panelin bilgisi en çok beş dakika gecikir.
