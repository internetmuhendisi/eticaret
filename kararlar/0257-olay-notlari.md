# 0257 · Olay notlarının kaydı ve ekranı

## Tarih

2026-12-07

## Karar

Olaylar sahip panelinin veritabanında üç tablodadır (kart 0441): `olaylar`, bağlı bekçi uyarıları (`olay_uyarilari`) ve mağaza sahibine verilen haberlerin kaydı (`olay_haberleri`). Bekçinin uyarısı açılınca olay bekçinin işleminde kendiliğinden açılır ya da aynı tür ve yerdeki açık olaya bağlanır (anahtar `"<tür> <yer>"`, danışma kilidi ve kısmi tekil indeks). Elle de olay açılır (gizli bilgi ve bekçinin görmediği durumlar). Olay silinmez; kapanış notu (ne oldu, neden, ne yapıldı, etkisi, açılan kartlar) yazılmadan kapanmaz, kapanmış olay değişmez. Kurallar veritabanında da tetikleyiciyle tutulur.

- Kontrolün olay türü `kontrolunTuru`'dadır (`sahip-paneli/olaylar/kayit.ts`). Tarifin yedi türüne "koruma" eklendi: bekçilerin, zamanlayıcıların ve haftalık denetimin durması bir korumanın kaybıdır, satışı doğrudan durdurmaz.
- Önem önerisi bekçinin bildiği satış durumundan gelir: yerin durum ucu cevabı yoksa gerçek mağaza satışta sayılır (güvenli yön). Önem ekranda değiştirilebilir.
- Hata izleme sorunu olaya ayrıca bağlanmaz: ani artışı bekçinin "Hata artışı" kontrolü uyarı olarak açar (karar 0256), uyarı olaya bağlanır, e-postası sorunun adresini taşır.
- Değişiklik ekranın gördüğü sürümü gönderir; arada değişen olay `olay-degisti` ile çakışır. Not alanları e-posta ve telefona benzeyen yazıyı reddeder (`kisisel-veri`).
- Ekran Uyarılar'ın yolundan gider: açık olaylar ve son kapananlar (en çok 50, toplam yazılır) iki gruplu listedir, liste motoruna girmez. Olay sayfası taslağa göre adımlar, kapsam, bağlı uyarılar ve haberler; kapanış notu ayrı sayfadır.

## Neden

Olay anında yapılan iş kaybolmasın, sonradan aynı olay yeniden tartışılmasın diye tek kayıt gerekir. Uyarıdan kendiliğinden açılması olayın açılmasının unutulmasını önler; aynı anahtarda tek açık olay aynı arızanın birden çok olay olmasını önler. Sahip panelinde olaylar azdır (haftada birkaç), liste motorunun süzgeç ve sayfası gerekmez.

## Düşünülen diğer yollar

- Olayı yalnız elle açmak: olay anında unutulur, bekçinin uyarısıyla bağ kurulmaz.
- Her uyarıyı ayrı olay saymak: aynı arıza (disk dolu, site açılmıyor) birden çok kontrolde birden çok olay olur, not bölünür.
- Olaylar listesini liste motoruyla kurmak: haftada birkaç kayıt için süzgeç ve sayfa gereksiz; Uyarılar ekranıyla aynı biçim daha kolay okunur.
- Hata izleme sorununu ayrı bağlamak: Bugsink'in sorun kimliği saklanınca araç değişince bağ bozulur; uyarı zaten sorunu söyler.

## Sonuçları

- Olay tablosu yalnız büyür; temizliği yoktur (notlar silinmez). Bağlı uyarı 90 gün sonra silinince bağ uyarının kopyasıyla kalır.
- "Koruma" türü tarifin tablosunda yoktu; `planlar/olay-ani.md` ile birlikte okunur.
- Haberin kendisi (siteye giden yol) kart 0442'dedir; bu kart yalnız verilen haberin kaydını tutar.
