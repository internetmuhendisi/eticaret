# 0436 · site-guncelle'de hedef sürüm

## Amaç

`pnpm site-guncelle` bugün siteyi her zaman çekirdeğin şu anki sürümüne geçiriyor. Ana dala yeni bir sürüm girince, deneme sitesinde (Örnek Mağaza) 24 saatini doldurmuş sürüm gerçek mağazaya verilemiyor. 2026-12-07 gecesi Toprak Atölye bu yüzden güncellenemedi: çekirdek 0.96.0'daydı, Örnek Mağaza 0.94.0'da. 21. bölümde yeni sürümler çıkacak. Toprak Atölye, Örnek Mağaza'da 24 saatini doldurmuş sürüme (0.96.0) geçebilmeli (kullanıcı isteği, 2026-12-07).

## Olmazsa olmazlar

- Komut bir hedef sürüm alır (`--surum=<sürüm>`). Verilmezse bugünkü gibi çekirdeğin sürümü hedeftir.
- Hedef sürümün sunucuya giden çekirdeği, deneme sitesinde 24 saat çalışmış çekirdeğin aynısıdır: sürüm numarası ve parmak izi aynı olmalıdır (karar 0205). Bunun dışında bir çekirdek ana daldan kurulup gönderilmez.
- Önkoşullar, kimlik, hat, yedek, yayın, gözlem, geri dönüş, bildirim ve kayıt hedef sürüme göre çalışır. Aradaki sürümler, istekler ve "yedekten" değişiklikler sitenin sürümünden hedefe kadar sayılır, çekirdeğin sürümüne kadar değil.
- Hedef, sitenin sürümünden büyük ve çekirdeğin sürümünden büyük değildir. Sürüm notu olmayan ya da sunucuda kaydı bulunmayan sürüm hedef olamaz. Hata durumunda komut hiçbir şeye dokunmadan durur.
- Kimliğe yazılan sürüm hedeftir. Kimlikteki sürümün notu ana dalda vardır, sürüm notu testi geçer.
- Hangi yolun seçildiği karar kaydına yazılır: görüntünün sunucudaki kayıttan mı alındığı, eski kayıttan mı kurulduğu, eski sürümün veritabanı değişikliklerinin nasıl seçildiği.
- Kuralların testleri bozuk örnekleriyle yazılır, her biri bilerek bozularak kırmızıya düşürülür.

## Sınırlar

- Büyük sürüm geçişi bu kartta yapılmaz.
- Sürümün siteden siteye yayılması (kart 0404) ve bütün sitelerin yeni sürüme geçmesi (kart 0405) bu kartın işi değildir.
- Toprak Atölye'nin gerçek güncellemesi bu kartın sonunda yapılan ölçümdür. Güncelleme penceresi dışında yapılmaz.

## Bitti sayılır

- [x] `--surum` seçeneği ve kuralları testte, bozmalar kırmızı.
- [x] Hedef çekirdeğin parmak izi deneme sitesindekiyle aynı değilse komut durur (testte).
- [x] Karar kaydı yazıldı (0252), `planlar/komutlar.md` ve kontrol tablosu güncellendi.
- [ ] Ana dal o sırada daha yeni bir sürümdeyken Toprak Atölye `pnpm site-guncelle siteler/toprak-atolye --surum=0.96.0` ile 0.96.0'a geçti. Gözlem temiz geçti.

## Ölçümler

- Kullanıcı kararları (2026-12-07): deneme koşulu gevşemez. Bilerek bozulan prova uyarısı 0.94.0'ın döneminde açıldığı için 0.94.0 Toprak Atölye'ye verilmez. Toprak Atölye 9 Aralık gecesi 0.96.0'a geçer.
- 0.94.0 ile 0.96.0 arasında sitenin görüntüsüne giren fark: metinlere eklenen sahip paneli anahtarları, katalogun kullanım listesi, gizli bilgi kaydında sahip panelinin anahtarı. Site davranışını değiştiren fark yok (ölçüldü).
- Testler: hedefin kuralları, sürümün dönemi, bitmiş dönemde 24 saat ve uyarı penceresi (`guncelleme.test.ts`), yarım güncellemenin hedefi (`site-guncelle.test.ts`), eski sürümün yayın kuralları ve site klasörü karşılaştırması (`eski-surum-yayini.test.ts`). On altı bozma denendi, on beşi kırmızıya düştü. Dönemdeki başarısız kayıt süzgeci etkisiz çıktı ve kaldırıldı.
- Yerelde bir kez, Örnek Mağaza'nın gerçek kayıtlarıyla ölçüldü:
  - 0.94.0'ın dönemi 2026-12-04T17:55:08Z'de başlıyor ve sürüyor, kaydı 09d27f9d. 0.96.0'ın dönemi yok.
  - 09d27f9d'nin parmak izi sunucudaki kayıtla aynı (v1:10b2be9b9).
  - Toprak Atölye'nin site klasörü 09d27f9d ile ana dalda aynı.
  - Eski çekirdeğin kopyası açıldı, çevrimdışı kuruldu. Görüntü 48 saniyede o kayıttan üretildi, ikinci çağrıda yeniden üretilmedi. Kopya zorlamadan kaldırıldı.
- Bağımsız kontrolün altı bulgusu düzeldi, her biri bozularak denendi ve kırmızıya düştü:
  - Kimlik gönderildikten sonra komutun önerdiği `--surum` satırı "yeni değil" diye duruyordu. Geri dönülmüş güncellemenin seçeneksiz yeniden denenmesi hedefi sessizce çekirdeğe kaydırıyordu.
  - Eski sürümün kuralları ancak yayında ölçülüyordu (kimlik ve ücretli hat boşa gidebilirdi). Artık önkoşulda ölçülüyor.
  - Uyarı sorgusu 30 günle sınırlıydı. Bekçiden önceki dönem "uyarısız" görünüyordu.
  - Dönemin son dakikasındaki sorun ve aynı sürümün önceki dönemleri sayılmıyordu.
  - Hata yolunda eski çekirdeğin kopyası kalıyordu; iki yayın aynı kopyayı paylaşıyordu.
  - Bilgisayarda olmayan kayıt ve başka biçimdeki iz yanıltıcı hata veriyordu.
- Ortak ölçüm gerçek kayıtlarla ölçüldü: Toprak Atölye için 0.94.0 temiz. Örnek Mağaza'nın kendisi ve Örnek Mağaza'da yayınlanmamış 0.95.0 reddedildi. Hata yolunda kopya kalmadı.
- 2026-12-07: Kartın ilk hâli `sahip-paneli/sunucu-kayitlari.ts`'e `siteKaydi` alanını ekledi. Sahip panelinin kaynağı parmak izine girdiği için 0.96.0'ın izi değişti (v1:113f384d → v1:1646c00c). Örnek Mağaza'nın 0.96.0 yayını karar 0205'in kilidinde durdu (yayın 24, `yayin-basarisiz`; eski kutu çalışmaya devam etti). Alan yayın komutuna taşındı, dosya eski hâline döndü, iz yeniden v1:113f384d. Hattın bunu yakalaması kart 0437'de.
- Ölçülmedi: yayın komutunun eski sürüm yolunun sunucuda baştan sona çalışması. Bu ancak gerçek güncellemede ölçülür, ana dal o sırada hedeften yeni olmalıdır.

## Kaldığı yer (2026-12-07, oturum sonu)

- Ana dalda ve gönderildi: 3d260562, 3698362f (kart), 810034dc (Örnek Mağaza'nın kimliği 0.96.0). Hat 47735063759 yeşil.
- Örnek Mağaza güncellemesi `yayin-basarisiz` bitti (yayın 24): 810034dc'nin izi 0.96.0'ın asıl izinden farklıydı. Durum dosyası `sunucu/olusan/guncelleme/ornek-magaza.durum.json`'da; site 0.94.0'da çalışıyor, kimlik ana dalda 0.96.0. Güncelleme öncesi yedek alındı.
- Düzeltme `.claude/worktrees/0436-iz` kopyasında, dal `kart-0436-iz`, kaydedilmedi: `sahip-paneli/sunucu-kayitlari.ts` 9342bf01'deki hâline döndü, `siteKaydi` yalnız `komutlar/yayin.mts`'te. İz yeniden v1:113f384d (afa1d868 ile aynı, ölçüldü). Düzeltmeyle bütün birim takımı yeşil (405 dosya, 6171 test), denetimde hata yok. Kart 0437 açıldı.
- Sıradaki adımlar:
  1. Düzeltmeyi kaydet, ana dala al, gönder (kullanıcı onayı gerekir, ücretli hat).
  2. Hat yeşil olunca `pnpm site-guncelle siteler/ornek-magaza` çalıştır. Geri dönülmüş ya da yayını düşmüş güncellemede hedef korunur, komut 0.94.0'dan 0.96.0'a yeniden başlar; kimlik zaten 0.96.0.
  3. Toprak Atölye 0.96.0'a ancak Örnek Mağaza'da 24 saatten sonra geçer. 9 Aralık 02.00–05.00 (İstanbul) penceresi için Örnek Mağaza'nın 8 Aralık 23.00 UTC'den önce 0.96.0'da yayında olması gerekir.

- **2026-12-07, düzeltmeden sonra:** c3e38c71 gönderildi, hat 47760264598 yeşil. `pnpm site-guncelle siteler/ornek-magaza --onay=kimlik` ile Örnek Mağaza 0.94.0 → 0.96.0: yayın 25, 30 dakika gözlem temiz, sonuç `tamam`. Yayın kilidi bu kez durdurmadı (iz v1:113f384d).
- Hâlâ ölçülmedi: yayın komutunun eski sürüm yolu (`--surum`). Bu güncelleme hedefi çekirdeğin kendi sürümüydü (0.96.0); eski sürüm yolu ancak çekirdek hedeften ilerideyken çalışır.

## Durum

çalışılıyor
