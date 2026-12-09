# 0467 · Bilerek yapılan denemenin uyarısı deneme kuralına sayılmasın

**Öncelikli** (kullanıcı, 2026-12-09).

## Amaç

Güncelleme komutunun deneme kuralı (kart 0403, 0436; `onkosulHatalari`, `komutlar/guncelleme.mts`) hedef sürüm deneme sitesinde çalıştığı süre boyunca orada açılan her bekçi uyarısını sayıyor. Uyarı, bizim bilerek yaptığımız bir olay provasından gelse de sayılıyor. Kural tutarlı ama yanlış şeyi ölçüyor: sürümün kendisinin sorun çıkarıp çıkarmadığını değil, deneme sitesinde bir şey olup olmadığını ölçüyor.

2026-12-09 gecesi `pnpm site-guncelle siteler/toprak-atolye --surum=0.96.0` önkoşulda durdu. Örnek Mağaza 0.96.0'dayken bilerek yapılan provalar (kart 0440 hata yağmuru, kart 0443 olay provaları) beş uyarı açmıştı: iki hata-artisi, iki site-acik (503, bakımda), bir prova (açılamadı). Kullanıcıya göre Toprak Atölye'nin güncellemesi bu yüzden dört gecedir kayıyor.

## Olmazsa olmazlar

- Bilerek yapılan bir denemenin açtırdığı uyarı deneme kuralında sayılmaz.
- Böyle bir uyarı kayıtta görünmeye devam eder: önkoşulların çıktısında "sayılmadı" diye nedeniyle yazılır, bekçi kayıtlarından silinmez.
- Kullanıcının tarifi: olay notunda "bilerek deneme" yazan olayların uyarıları sayılmaz. Uyarı açılınca olaya bağlanıyor (kart 0441).
- Teknik karar kartta verilir ve karar kaydına yazılır. Bugün olayın kapanış notu beş serbest metin alanı (ne oldu, neden, yapılanlar, etkisi, açılan kartlar). "bilerek deneme" diye bir işaret ya da alan yok: kodda bu sözcükleri arayan bir şey bulunmadı (2026-12-09 ölçüldü). Serbest metinde arama yazım farkına açık. Olaya ayrı bir işaret (alan) koymak bunun yerine düşünülmeli.
- Olay henüz kapanmamışken (prova sürerken ya da notu yazılmamışken) uyarının nasıl sayılacağı belirlenir. Varsayılan: işaretsiz olayın uyarısı sayılır, güvenli yön budur.
- Bilerek denemeyle aynı pencerede gerçek bir sorun da çıkarsa o gizlenmemeli. İşaret yalnız o olaya bağlı uyarıları kapsar, başka uyarıyı kapsamaz.
- Kural bozuk örnekleriyle test edilir: işaretli olayın uyarısı sayılmaz, işaretsiz olayınki ve olaya bağlı olmayan uyarı sayılır, açık işaretsiz olayın uyarısı sayılır. Her bozma kırmızıya düşer.

## Sınırlar

- Kural 2026-12-09 gecesi değiştirilmedi (kullanıcı kararı); bu kart sonraki oturumda yapılır.
- Bekçinin uyarı açma ve kapama kuralına dokunulmaz; değişen yalnız güncellemenin önkoşulu.
- Geçmiş olayların notunu geriye dönük değiştirmek bu kartın işi değil. Gerekirse sunucu aracıyla işaretlenmesi ayrıca konuşulur.

## Bitti sayılır

- [x] Teknik karar (işaret mi, not metni mi; açık olay) karar kaydında (karar 0263: olayın alanı, açık uyarı sayılır).
- [x] Önkoşul işaretli olayın uyarısını saymıyor ve çıktıda "sayılmadı" diye nedeniyle yazıyor.
- [x] Bozuk örnekli testler `komutlar/testler/guncelleme.test.ts`'te; bozmalar kırmızı (yedi bozma; sorgu gerçek veritabanıyla `guncelleme-bekci-sorgusu.test.ts`).
- [ ] Olay işaretinin verildiği yer (panel ve sunucu aracı) testli; `kurallari-koruyan-kontroller.md` tablosu güncel.
- [ ] Kural sunucuda gerçek kayıtlarla bir kez ölçüldü: 7–9 Aralık prova uyarıları işaretli olaylarla sayılmıyor.

## Notlar

- 2026-12-09: Kural ve sorgu ana dala ayrı alındı. Sahip paneli ve metin dosyası çekirdeğin parmak izine girer: Toprak Atölye'nin 0.103.0 yayını (bu gece) bitmeden ana dala giremez (karar 0205). Sorgu alanı taşımayan sahip paneliyle de çalışır (sunucuda bir kez yalnız okuyarak ölçüldü: Örnek Mağaza'nın 7 uyarısı, işaretli 0).
- Kalan: alanın değişiklik dosyası (sahip paneli 0012, `kart-0467-sahip` dalında), servis, sunucu aracı ve paneldeki düğme 0.104.0 ile; sahip panelinin yayını; sunucuda gerçek kayıtlarla ölçüm. 7–9 Aralık provalarının olayları kapalı olduğu için işaretlenemez (karar 0263, "Sonuçları").

## Durum

çalışılıyor
