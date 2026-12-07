# 0439 · Olay anının ve felaket provasının tarifi, taslağı ve kararları

## Amaç

Yirmi birinci bölüm, siteleri canlıda yaşatmanın son iki parçasını kurar. Bekçiler (karar 0241), hata izleme (karar 0036) ve gece yedek provası (karar 0248) çalışıyor. Ama bir şey bozulduğunda ne yapılacağı yazılı değil. Ana sunucunun tamamen kaybolması hiç denenmedi.

Bu kart kod yazılmadan önce iki tarifi, sahip panelindeki olay notları ekranının taslağını ve ürün kararlarını çıkarır. Kart 0420, 0397 ve 0384 de aynı yoldan gitti.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Bölümün ilk işi.

## Olmazsa olmazlar

- **Okunacaklar.**
  - Kararlar: 0031 (gizli bilgiler sunucuda, gece yedeğine girmez), 0036 (hata izleme), 0207 (dosya yedeği), 0226 (ikinci kopya), 0236 (sahip paneli), 0240 (yedeğin özeti), 0241 (bekçiler), 0244 (yedekten değişiklik), 0248 (prova sunucusu), 0252 (eski sürümün yayını).
  - `planlar/altyapi-haritasi.md`, `planlar/prova-sunucusu.md`.
  - Bölümün açık kartları (0430, 0050, 0054; liste aşağıda).
- **Olay anının tarifi** (`planlar/olay-ani.md`):
  - **Olay türleri.** En az şunlar: site düştü ya da yavaşladı, yedek ya da prova bozuldu, hata izleme ani bir artış gösterdi, sunucu kaynağı doldu (disk, bellek), satıştaki mağazada ödeme ya da sipariş durdu, gizli bilgi sızdı.
  - **Her tür için adımlar.** Neye bakılır, hangi komut çalışır, ne zaman geri dönülür (`pnpm geri-don`), ne zaman yedekten dönülür, kim karar verir. Altyapı sahibi tek kişidir; Claude'un yapabileceği ve yapamayacağı adımlar ayrı yazılır (geri alınamaz işler onaysız yapılmaz).
  - **Önem.** Satıştaki mağaza mı, demo mu; veri kaybı var mı. Önem adımların hızını ve mağaza sahibine haberi belirler.
  - **Mağaza sahibine haber.** Ne zaman (hangi önemde, kaç dakika sonra), hangi kanalla, hangi dille; kapanınca ne söylenir. Kişisel veri sızıntısında KVKK'nın bildirim yükümlülüğü ayrıca yazılır (hukuki doğruluk `planlar/yasal-sorular.md`'ye).
  - **Olay notu.** Kapanınca yazılan kısa not: ne oldu, ne zaman fark edildi, ne yapıldı, ne kadar sürdü, kim etkilendi, bir daha olmaması için açılan kartlar. Notun alanları ve yeri (sahip paneli).
  - **Bağlantılar.** Bekçi uyarısı ve hata izleme olayı tarifin hangi adımını başlatır; uyarıdan olay notuna nasıl gidilir.
- **Felaket provasının tarifi** (`planlar/felaket-provasi.md`):
  - **Varsayım.** Ana sunucu, diski ve üstündeki her şey kayboldu. Elde kalanlar: GitHub'daki depo, yedeklerin asıl deposu ve ikinci kopyası (R2), bu bilgisayardaki `.env`, prova sunucusu, Hetzner hesabı.
  - **Sunucuda tek kopyası olan her şeyin listesi** ve felakette kaynağı (kart 0444): gizli bilgiler, yayın kayıtları, sahip panelinin veritabanı, hata izleme verisi, ön kapının sertifikaları, zamanlayıcılar.
  - **Adımlar ve sıra.** Sunucu, veritabanı ortamları, sahip paneli, her site (yedeğin anı ve hangi kopyadan), ön kapı; her sitenin çekirdeği yayın kaydındaki kayıttan.
  - **Canlıya dokunmama.** Geçici sunucu canlıdaki sitelere, alan adlarına, ödeme kuruluşuna, Trendyol'a, müşterilere (e-posta) ulaşmaz. Bunun nasıl sağlandığı yazılır, disiplin olarak bırakılmaz: yalnız anahtarın orada olmaması ya da işin kapalı olması koruma sayılır.
  - **Geçici adresler.** Alan adı kayıtlarına dokunmadan nasıl açılacağı (seçenekler kararlarda).
  - **Ölçülecekler.** Toplam süre ve adım adım süre, veri kaybı penceresi (son yedekten bu yana), her sitenin sağlığı, vitrini, panel girişi, verinin yedeğin özetiyle aynılığı.
  - **Kişisel veri.** Satıştaki mağazanın verisi geçici sunucuya iner: sunucu Almanya'da açılır (karar 0009), prova bitince diskleriyle silinir, silindiği ölçülür.
  - **Yük.** Ana sunucuya ve depoya yükü; bu bilgisayarda aynı anda tek ağır iş.
- **Taslak.** Sahip panelinde olay notları ekranı, `planlar/tasarim-yonu/` altında ayrı bir dosyada. Var olan taslaklar değişmez. Telefon ve bilgisayar genişliğinde, açık ve koyu temada: olayların listesi, açık olay (adımlar, bağlı uyarılar, mağaza sahibine haber), kapanış notu formu, kapanmış olay, olay yok. Mağaza sahibine giden haberin taslağı (panel bildirimi ve e-posta) da çizilir.
- **Ürün kararları.** Seçenek olarak gösterilir, kullanıcıya sorulur:
  - Mağaza sahibine hangi olayda, ne kadar sonra, hangi kanalla haber verilir? Demo sitelerde haber yok mu?
  - Hata izlemede "ani artış"ın eşiği (son saatin olay sayısı, önceki günlerin aynı saatine göre).
  - Felakette kabul edilen en uzun kesinti ve en çok veri kaybı (bugünkü gece yedeğiyle veri kaybı penceresi 24 saate kadardır: ölçülür ve söylenir).
  - Geçici adresler: altyapı alan adının ayrı bir alt alanında geçici kayıtlar, IP'ye çözülen bir ad hizmeti ya da yalnız bu bilgisayardan zorla çözme. Her birinin canlı alan adına etkisi ve sertifika yolu yazılır.
  - Geçici sunucunun boyutu ve saatlik ücreti; provanın sıklığı (bir kez mi, düzenli mi).
  - Hata izleme verisi felakette kaybolabilir mi?

## Sınırlar

- Kod yazılmaz.
- Canlı sitelere, alan adlarına ve sunucuya dokunulmaz; ölçümler yalnız okur.
- Sunucu açılmaz, ücret doğuran hiçbir şey yapılmaz.

## Bitti sayılır

- [x] İki tarif `planlar/` altında yazılı, kullanıcı onayladı (2026-12-07).
- [x] Taslak çizildi, kullanıcı onayladı (2026-12-07).
- [x] Kararlar kullanıcıya soruldu, karar kaydına yazıldı (karar 0253).
- [x] Bölümün kartları tarifle tutarlı: 0440, 0442 ve 0446 kararlarla güncellendi, 0447 açıldı.

## Ölçümler

- **2026-12-07, kararlar.** Sekiz karar soruldu, karar 0253'e yazıldı. Geçici adreslerde kullanıcı önce "yalnız bu bilgisayardan" yolunu seçti, aynı gün joker kayda döndü.
- **Önerilere dayanak olan ölçümler:**
  - Hata izlemenin günlük olay sayısı Bugsink'ten yalnız sayı okunarak ölçüldü (son üç hafta). Toprak Atölye günde 0–16, Örnek Mağaza olağan günlerde 1–10, bilerek yapılan denemelerde 40–80.
  - Hetzner fiyatı API'den okundu: cx33 saatte 0,016 €.
  - Gece yedeğinin zamanlayıcısı 00.00 UTC'de (`sunucu/yedek/altyapi-yedek.timer`).
  - Toprak Atölye'nin asıl adresi altyapının alan adında (`seramik.eticaretmagazasi.com`).
- **Yeni kart.** 0447: satıştaki mağazada saatlik yedek (karar 0253).
- **Taslak.** `planlar/tasarim-yonu/olay.html`. Ekranlar:
  - olaylar: açık olay var ve yok;
  - açık olay ve mağaza sahibine haber penceresi;
  - kapanış notu: doldurulurken ve eksik alanla;
  - kapanmış olay;
  - mağaza sahibine giden haber: e-posta, site kapalıyken e-posta, mağazanın panelindeki bildirim.
- **Taslağın ölçümü.**
  - Biome temiz.
  - Her ekran ve hâl iki temada ve iki genişlikte ölçüldü (40 ölçüm): sayfa hatası, yana kayma, axe (WCAG 2.2 AA), 44 px. İlk ölçümde 2 kontrast hatası çıktı (koyu temada bilgi satırındaki bağlantı), düzeldi; son ölçümde 40/40 temiz.
  - Görüntülerde bulunup düzeltilenler: mağazanın panelindeki bildirim listesi dar sütuna sıkışıyordu; açık olayda bağlı uyarı sağ sütunda iki sütuna bölünüyordu; hata özetinin metni alanla çelişiyordu.
- **Onay.** Kullanıcı iki tarifi ve taslağı onayladı (2026-12-07). Kalan yok; kart `/is-bitti 0439`'a hazır.

## Durum

çalışılıyor
