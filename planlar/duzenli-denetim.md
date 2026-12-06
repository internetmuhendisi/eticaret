# Düzenli denetim

Haftada bir, işi yapmayan bağımsız bir denetçi bütün projeye bakar. Bulduklarını kart olarak açar ve önem sırasıyla bir rapora yazar. Rapor sahip panelinde görünür, özeti altyapı sahibine e-postayla gelir. Bölüm: Düzenli denetim (yirminci bölüm), kartlar 0420–0426.

Bu dosya tariftir. Kod yazılmadan önce yazıldı (kart 0420), kararları karar 0249'dadır.

## Neden

Her kartta test, bağımsız kontrol ve bilerek bozma yapılıyor. Ama bunlar yalnız o kartın değiştirdiği yere bakıyor. Kart bittikten sonra şu üçünü bugün kimse düzenli ölçmüyor:
- kod değişince eski bir korumanın hâlâ yakalayıp yakalamadığı;
- bir testin ara sıra sebepsiz düşmesi ya da yavaşlaması;
- kuralla kodun zamanla ayrışması.

Kontrol tablosunun üç satırı bu boşluğu anlatır (`.claude/rules/kurallari-koruyan-kontroller.md`):
- "Gecelik tarama": kurulmadı;
- "Kendi kendini denetleme": yalnız kod denetimi için kurulu;
- "Belge ve bayatlık kontrolü": kısmen kurulu.

Bu bölüm üçünü haftalık denetimde birleştirir. "Gecelik" yerine "haftalık" kullanıcının seçimidir. "İhlal listesi" satırı bu bölümde değildir.

## Denetçinin baktığı dört şey

| Bakış | Girdi | Ne bulur | Kart |
|---|---|---|---|
| Korumaların bozulması | Korumaların kaydı (makinenin okuyabildiği; dosya, bozma, beklenen test) | Bozulunca testi hâlâ kırmızıya düşüyor mu | 0422 |
| Sebepsiz düşen testler | Hattın test başına sonuç geçmişi | Aynı kodda ya da düzeltilmeden bir düşüp bir geçen test | 0421 |
| Yavaşlayan testler | Aynı geçmişteki süreler | Süresi artan ya da sınırına yaklaşan test | 0421 |
| Kural, kod ve belge uyumu | Kural dosyaları, kontrol tablosu, karar kayıtları, kod | Mekanik denetimlerin ve okumanın bulduğu uyumsuzluk | 0423 |

### Ölçütler

Öneri: bunlar ilk denetimden (kart 0426) sonra ölçüme göre ayarlanır.

- **Sebepsiz düşen test.** Son 8 haftada bir kez düşmüş, sonra iki yoldan biriyle geçmiş test. Yalnız süre aşımıyla düşen de bu sayılır.
  - **Aynı kodda:** aynı kayıtta ya da onun test dosyasına ve içe aktardığı koda dokunmayan bir sonraki kayıtta geçmiş.
  - **Düzeltilmeden:** bir sonraki bilinen sonucunda geçmiş, arada düzeltme izi yok (karar 0250). İz şunlardan biridir: testin kendi dosyası, düşüşten önce geçtiği son kayıttan yeniden geçtiği kayda kadar değişmiş; düşüşle geçiş arasındaki bir kaydın iletisi düşen hattın numarasını ya da test dosyasının adını anıyor; düşüşten önceki geçişi pencerede yok. Tarayıcı testinde her kod değişikliği teste dokunduğu için ara sıra düşenler çoğu kez yalnız böyle görünür. Kodu düzelten ama ne hattı ne testi anan kayıt yanlış alarm verebilir; rapor türü yazar.
  - Hattın numarası ve kaydı kanıt olarak yazılır. Hata iletisi geçmişe girmez (kart 0421): testlerin rastgele şifrelerini taşıyabilir. İletisi hattın kendi günlüğünde, düşen tarayıcı testinin izi 14 gün hattın sonucunda durur.
- **Yavaşlayan test.** İki koşuldan biri:
  - Son 4 haftadaki süre ortancası, önceki 4 haftanınkinden en az %50 ve en az 1 saniye fazla.
  - Ortancası kendi sınırının %60'ını geçmiş. Sınır birim testlerinde 15 sn, tarayıcı testlerinde 60 sn, eylemlerde dosyanın kendi sınırı.
- **Koruma kayıp.** Kayıttaki bozma uygulanınca beklenen test yeşil kalır.
  - Bozma uygulanamıyorsa (kod değişmiş) "kayıt bayat" olur.
  - Ortam hatası "ölçülemedi" olur. İkisi de koruma kaybı sayılmaz.
- **Kural uyumsuzluğu.** Mekanik denetimin kırmızısı ya da denetçinin okuyarak bulduğu, dosya ve satırla gösterilen ayrılık. Okuyarak bulunan "okuyarak bulundu" diye işaretlenir.

### Testlerin geçmişi (kart 0421)

- **Kayıt.** Hat her çalışmada test başına adım, dosya, ad, sonuç, süre, sınır ve deneme yazar (`komutlar/test-gecmisi-yaz.mts`), sonucunda 90 gün saklar (`test-gecmisi-<hat>-<deneme>`). Adında `.env`'deki bir gizli değer geçen test yazılmaz.
- **Okuyucu.** `pnpm test-gecmisi` son 8 haftanın bütün hatlarını okur (sayı sınırı yok; `--en-cok` ile verilebilir), iki listeyi çıkarır, testi açık kartla eşleştirir. Hattı çalıştırmaz. Kaydı olmayan eski hatta günlükten okur: orada birim testlerinin yalnız düşenleri yazılıdır, düşen adımda öteki testler geçmiş sayılır. Okunan hat bir daha indirilmez: denetimde önbelleği GitHub'ın önbelleğinde durur, önbellek boşken okumaya 40 dakika verilir (karar 0251).
- **Dokunma.** Yalnız belge değiştiyse (`.md`, kart, karar, tarihçe, plan) kayıt teste dokunmaz. Birim testinde kod dosyası yalnız testin içe aktarma zincirindeyse dokunur, kod olmayan dosya (site klasörü, veritabanı değişikliği, paket) her zaman dokunur. Depoyu dosya olarak okuyan birim testinde (klasör gezen, `git ls-files`, içe aktarma zinciri taraması; "çekirdekte site adı geçmez" gibi) zincir sayılmaz, belge dışındaki her değişiklik, başka test dosyası dahil, dokunur. Tarayıcı, sahip paneli ve hız testleri bütün uygulamayı çalıştırır: başka test dosyası dışındaki her değişiklik dokunur. Bilgisayarda bulunamayan kayıt dokunmuş sayılır.
- **Yavaşlama.** Yalnız geçen denemelerin süresi sayılır, dönemde en az 3 ölçüm gerekir. Tarayıcı testinin sınırı testin kendi sınırıdır (`test.setTimeout` dahil). Birim testinde sınır ayarınkidir (15 sn), dosyanın kendi sınırı (`vi.setConfig`) kayda geçmez. Günlükten okunan eski hatta sınır yazılı değildir: o hat yalnız artışa sayılır. Ortancası sınırını aşan test kendi sınırını uzatmıştır, sınıra yakın sayılmaz.
- **Kart eşleşmesi.** Bütün kartlar (bitenler de) aranır. Kartın metninde testin yolu geçiyorsa kart adaydır. Dosyanın yalnız adı geçiyorsa, aday ancak depoda o adla tek test dosyası varsa olur. Adayın metninde testin adının başı (ilk 25 harf) da geçiyorsa eşleşme kesindir; bitmiş kart durumuyla yazılır ("0203 (bitti)"). Ad hiçbir adayda geçmiyorsa yalnız açık adaylar "olası" yazılır ("0192?"). Ara sıra düşen testin kartı testin yolunu ve adını yazar.

### Korumaların kaydı ve bozma örneklemesi (kart 0422)

- **Kayıt.** `denetim/korumalar.json`: kod, kart, alan, kural, korunan dosya, bozma (değiştirilecek metin ve yerine yazılan), beklenen test (dosya ve isteğe bağlı ad) ve ağırlık (hafif, veritabanı, tarayıcı). Bozma metnin kendisiyle yazılır, satır numarasıyla değil: kod yer değiştirse de bulunur. Kuralları `komutlar/korumalar.mts`, birim testi gerçek kaydı da denetler.
- **Bozma derlenmelidir.** Kullanılmayan içe aktarma bırakan bozma tarayıcı testinin derlemesini düşürür ve "ölçülemedi" olur. Bozma kodu derlenir bırakır.
- **Bozma ortamın geçmişine bağlı olmamalıdır.** Yerel veritabanında bir kez uygulanıp kalıcı olan bir izni kaldıran bozma yerelde hiçbir şeyi değiştirmez (`REVOKE CONNECT ON DATABASE postgres`); böyle bozma kayda girmez.
- **Örnekleme.** `pnpm bozma-orneklemesi` haftanın örneğini seçer: kritik alan üç kat ağırdır, uzun süredir denenmeyen ağırlaşır (en çok 90 gün), aynı hafta aynı örneği verir. Hafifler önce, tarayıcı bozmaları sona. Her bozmadan sonra dosya geri alınır ve kopyanın temiz kaldığı ölçülür; temiz kalmazsa örnekleme durur. Kırmızı sonuçta test bir kez de bozmasız çalışır: bozmasız da geçmeyen test "ölçülemedi"dir.
- **Sonuç ve günlük.** Kırmızı, koruma kayıp, kayıt bayat, ölçülemedi, yapılmadı (süre doldu). Günlüğe yalnız sayılar yazılır, kodlar ve sonuçlar rapor dosyasındadır.

### Kural, kod ve belge uyumu (kart 0423)

- **Mekanik denetimler** `pnpm belge-denetimi` ile çalışır (`komutlar/belge-denetimi.mts`, 10 saniye kadar), bulguları `sunucu/olusan/belge-denetimi.json`'a yazar, günlüğe yalnız sayıları:
  - `klasor-duzeni.md`'nin ağacındaki klasör ve dosyalar, modül listesindeki modüller;
  - kural dosyalarının `paths` kalıpları en az bir dosyayı göstermeli;
  - `CLAUDE.md`, kural dosyaları ve komut tarifleri ters tırnakla andıkları dosyayı göstermeli (göreli yol sonuyla eşleşir; yer tutucu ve ürün adı yol sayılmaz);
  - kontrol tablosunda her yayında çalıştığı ve kurulduğu yazılan kontrolün hattan çağrılması: ilk cümlesindeki komutlardan biri hattan (doğrudan ya da betik üzerinden), anılan dosyalardan biri hattın komutlarında ya da anılan bir test dosyası; hattın yorumları sayılmaz;
  - `CLAUDE.md` 200 satır;
  - karar kaydı yazıldığı hâliyle kalır, yalnız "yerine geçti" notu eklenebilir. Yazıldığı hâl, onu yazan kartın bitti kaydına (`/is-bitti`) kadarki son hâldir; bitti kaydı yoksa başka kartın ilk kaydına kadar;
  - belgede anılan `pnpm` komutu bir `package.json`'da olmalı;
  - bitmiş kartın "bitti sayılır" maddelerindeki dosya;
  - 12 sözcükten uzun aynı cümle iki ayrı kural dosyasında;
  - test dosyası tür kontrolünden geçmeli (`test.md`), klasör başına bir bulgu.
- **Okuyarak bulunanlar** `denetim/okuma-talimati.md`'ye göre: kural ve kodun ayrışması, kuralı tam görmeyen koruma, kodun gerisinde kalan belge, kopyalanıp ayrışmış kural.
- **Açık kartla eşleşme.** Bulgu, açık kartın metni bulgunun bütün anahtarlarını (dosya yolu, komut) içeriyorsa o kartla eşleşir; yeni kart açılmaz.

### Haftalık işin kendisi (kart 0424)

- **Komut.** `pnpm haftalik-denetim` (`komutlar/haftalik-denetim.mts`) dört parçayı sırayla çalıştırır: mekanik belge denetimi (en çok 5 dk), testlerin geçmişi (10 dk), denetçinin okuması (25 dk), bozma örneklemesi (kalan süre). Toplam 85 dakika; parça kendi sınırında takılırsa "çalışamadı", denetimin kalan süresi kestiyse "yarıda kaldı" olur.
- **Günlük.** Her parçanın çıktısı `sunucu/olusan/denetim/<parça>.log`'a gider. Ekrana iki satır düşer: parçaların sayıları ve raporun özeti. İş akışı bu çıktıyı dosyaya da yazar, `komutlar/gunluk-taramasi.mts` onu tarar: depodaki bir dosya yolu (iş akışının kendi komutları dışında), bir koruma kodu ya da raporun bir bulgu metni geçen satır ayrıntıdır.
- **Denetçi.** Claude Code, sürümü iş akışında sabit, `--bare` ile (kanca, hafıza ve proje ayarları yüklenmez), yalnız okuma araçlarıyla (Read, Grep, Glob), haftalık bütçe sınırıyla (varsayılan 5 ABD doları, ilk ölçümle ayarlanır). Ortamında yalnız kendi anahtarı vardır. Yönergesi `denetim/okuma-talimati.md`'den ve haftanın kuralından üretilir: o hafta en çok değişen dosyayı gösteren kural dosyası, yoksa haftanın sırasıyla dönen kural. Cevabı şemadan geçmezse okuma "çalışamadı" olur.
- **Önem.** Kritik alanın koruma kaybı kritik, öteki koruma kaybı yüksek, bayat bozma kaydı orta. Son 4 haftada en az iki kez düşen sebepsiz test yüksek, bir kez düşen orta. Sınırına yaklaşan test orta, yalnız süresi artan düşük. Belge denetiminin ve okumanın bulgusu kendi önemiyle (orta ya da düşük).
- **Geçen hafta.** Bulgu haftadan haftaya anahtarıyla tanınır. Geçen hafta olan bulgu "süren"dir, kartı geçen haftanınkidir. Geçen haftanın bu hafta görülmeyen bulgusu, onu bulan parça bu hafta çalıştıysa "düzelen"dir; bozmada ayrıca o koruma bu haftanın örneğinde kırmızıya düşmüş olmalıdır. Ölçülmeyen bulgu sürer.
- **Kartlar.** Yeni bulgu yeni kart alır, numara ana dalın en büyük numarasından sırayla. `pnpm denetim-dali --rapor <dosya>` raporu okuyup `denetim/<yıl>-<hafta>` dalını çalışma kopyasına ve ana dala dokunmadan yazar: güvenlik bulgusunun kartını yazmaz, bugün ana dalda olan numarayı yeniden verir, var olan karta bulguları tek bir "Notlar" satırı olarak ekler, aynı haftanın dalını ikinci kez yazmaz.
- **Gönderim.** `komutlar/denetim-raporu-gonder.mts` raporu şemadan geçirip sahip panelinin `/kapi/denetim/rapor` ucuna gönderir (kart 0425), yalnız https. Uç ayarlı değilse iş kırmızı olmaz.

## Önem sırası

| Basamak | Ne | E-postada |
|---|---|---|
| 1 · Kritik | Koruma kayıp ve koruma yetki, veri ayrımı, ödeme, stok, vergi hesabı, yedek ya da gizli bilgi kuralının. Denetim çalışamadı. | Her zaman, başlıkta |
| 2 · Yüksek | Öteki korumaların kaybı. Son 4 haftada hattı en az iki kez durduran sebepsiz düşüş. | Her zaman |
| 3 · Orta | Sınırına yaklaşan test. Kural ve kod uyumsuzluğu. Bayat bozma kaydı. | Sayısı |
| 4 · Düşük | Bayat belge. Yalnız süresi artan test. | Sayısı |

Basamaklar kullanıcının onayıyla (karar 0249).

## Bağımsızlık

- Denetçi o hafta iş yapan oturumun konuşmasını, hafızasını ve notlarını görmez.
- Yalnız şunları okur:
  - depoyu (kod, kurallar, kartlar, kararlar);
  - hattın kayıtlarını;
  - kendi önceki raporlarını.
- Tarif bu dosyadır. Denetçiye verilen yönerge bu dosyadan üretilir, ayrıca elle yazılmaz.
- Denetçi bulguları düzeltmez. Yalnız bulur, kanıtını yazar, kart açar.

## Sınırlar: sunucu, siteler, satıştaki mağaza

Kullanıcının koşulu: denetim sunucuyu ve siteleri yormaz, satıştaki mağazaya (bugün Toprak Atölye) dokunmaz. Teknik karar:
- **Ağır iş sunucuda çalışmaz.** Test takımları, bozmalar ve tarayıcı sunucuda çalışmaz. Sunucuya giden tek şey raporu gönderen tek istektir: sahip panelinin ucu, kart 0425.
- **Ortamda anahtar yoktur.** Denetimin ortamında sunucuya (SSH), sitelerin veritabanına, yedek deposuna, ödeme ya da e-posta hizmetine erişen anahtar yoktur. Erişemediği yere dokunamaz; bu yalnız disiplin olarak bırakılmaz, ortamın ayarı bozuk örnekle denetlenir (kart 0424).
  - Tek anahtar raporu gönderendir, başka hiçbir uca açılmaz.
- **Siteler açılmaz.** Testler denetimin kendi geçici veritabanında ve kendi geçici sitelerinde çalışır, hattaki gibi. Gerçek sitelerin adresine istek gitmez. İlk denetimde ön kapının günlüğünden ölçülür (kart 0426).
- **Tek ağır iş.** Aynı anda tek test takımı ya da tarayıcı çalışır.
- **Üst sınır.** Süre ve ücret sınırı dolunca denetim kalanı yapmaz ve raporuna "yarıda kaldı" ile yapılmayanları yazar.

## Depo herkese açık

Depo GitHub'da herkese açık (2026-12-04, `gh repo view`: `PUBLIC`). Üç sonucu var:
- Ana dala ya da depodaki bir dala yazılan her kart herkese açıktır.
- Hattın günlükleri ve yüklediği dosyalar herkese açıktır.
- Koruması kaybolmuş bir yetki ya da güvenlik bulgusu, düzeltilmeden önce herkesin okuyabileceği yere düşer.

Kullanıcının kararı (karar 0249):
- **Güvenlik ve yetki bulguları** (önem 1'in güvenlik kısmı) düzeltilene kadar yalnız sahip panelinde ve e-postada durur. Kartı düzeltmeyle birlikte depoya girer.
- **Öteki bulgular** kart olarak denetçinin dalına girer: `denetim/<yıl>-<hafta>`.
- **Ayrıntı yeri.** Herkese açık yere (hat günlüğü, depo) ayrıntı yazılmaz.

## Bulguların kart olarak girişi

- Her bulgu `isler/sablon.md`'ye uygun bir karttır:
  - **Amaç:** bulgu, nerede, nasıl bulundu;
  - **Kanıt:** hat kaydı, dosya ve satır, bozmanın kendisi;
  - **Olmazsa olmazlar ve bitti sayılır:** bulgunun türüne göre kalıp;
  - **Durum:** yapılacak.
- Numara, denetim anındaki ana dalın en büyük numarasından devam eder. Dal ana dala alınırken çakışan numara yeniden verilir.
- **Var olan kart.** Aynı bulguyu taşıyan açık kart varsa yeni kart açılmaz. Kartın "Notlar"ına tarihli bir satır eklenir, rapor o kartı gösterir. Eşleşme test adı, dosya ya da kuralla aranır. Emin olunamazsa yeni kart açılır ve "0xxx ile aynı olabilir" yazılır.
- **Nereye yazılır.** Kartların metni raporun içinde sahip paneline gider. Denetimin makinesi depoya yazmaz.
  - Bilgisayardaki bir komut raporu okuyup kartları `denetim/<yıl>-<hafta>` dalına yazar. Komutu kullanıcı ister.
  - Dal yerelde kalır, gönderilmez. Ana dala kullanıcının onayıyla alınır ve bir sonraki gönderimle gider; ayrı hat çalışması açılmaz.
- **Önceki hafta.** Raporda geçen haftaya göre her bulgu yeni, süren ya da düzelen olarak işaretlenir. Süren bulgu için yeni kart açılmaz.

## Raporun biçimi

Raporun tek biçimi vardır. Sahip panelinin ekranı ve e-posta onu okur (kart 0424, 0425). İçinde şunlar bulunur:
- **Kimlik:** hafta, başlangıç ve bitiş anı, denetlenen kayıt.
- **Sonuç:** tamam, yarıda kaldı ya da çalışamadı. Yarıda kaldıysa yapılmayanlar.
- **Bulgular:** her birinin önem basamağı, bakış türü, başlığı, kart numarası (yeni ya da var olan) ve durumu (yeni, süren, düzelen). Kanıt kısa yazı ve bağlantılarla verilir. Güvenlik bulgusunun ayrıntısı yalnız panelde durur.
- **Ölçümler:** bozulan koruma sayısı ve sonuçları, incelenen hat sayısı, mekanik denetim sayısı.
- **Maliyet:** süre ve ücret.

Raporda gizli bilgi, kişisel veri ve sitelerin verisi yoktur. Raporlar 52 hafta saklanır.

## Çalışma yeri

GitHub'ın zamanlanmış hattı (kullanıcı kararı, karar 0249). Önce ayrı küçük bir makine, sonra prova sunucusu düşünüldü. Kullanıcı yedek anahtarlarının durduğu makinede depodaki kodun çalışmasını kabul etmedi ve sunucu gerektirmeyen bir yer istedi.

- **Ayrı iş.** Denetim hattın ayrı bir iş akışıdır (`.github/workflows/`), pazar 00.00 UTC'de zamanlanır ve elle de başlar. Kontrol hattından ayrıdır, gönderimle tetiklenmez.
- **Anahtarsız.** Yedek açma anahtarları hiçbir yerde yoktur. Ana sunucuya, sitelerin veritabanına, ödeme ya da e-posta hizmetine erişen anahtar da yoktur.
- **İki gizli bilgi.** İşe yalnız raporu gönderen anahtar ve denetçinin (Claude) anahtarı verilir. Zamanlanmış iş yalnız ana dalda çalışır.
- **Yalnız okur.** İşin depo yetkisi yalnız okumadır (`contents: read`). Kartların metni raporla sahip paneline gider. Dal bilgisayardan, kullanıcının isteğiyle bir komutla kurulur.
- **Herkese açık günlük.**
  - Günlüğe yalnız sayılar yazılır. Test çıktısı ve denetçinin dökümü dosyaya gider, dosya yüklenmez. Tek istisna testlerin geçmişinin önbelleğidir (karar 0251).
  - Günlüğün üç satırı: parçaların sayıları, özet ve neden satırı. Neden satırında çalışamama nedenlerinin kodu (`<parça>:<kod>`), denetçinin harcaması, okunamayan hat sayısı ve kaybolan ya da bayat korumaların `denetim/korumalar.json`'daki sıra numarası vardır. Korumanın kodu yazılmaz (karar 0251).
  - Rapor doğrudan sahip panelinin ucuna gider.
  - İş bitince kendi günlüğünü tarar. Bulgunun ayrıntısını bulursa kırmızı biter ve raporda söyler; o çalışmanın günlüğü elle silinir.
- **Önce ölçülecek.** Denetçi, yaptığı işin dökümünü günlüğe basmadan yürüyor mu? Yürüyemiyorsa ayrı küçük makineye dönülür (kart 0424'ün ilk ölçümü).

### Ölçülenler

- Kontrol hattı (GitHub Actions, 4 işlemci) son on yeşil çalışmada 60–87 dakika sürdü (2026-12-03/04, `gh run list`).
- Gerçek veritabanlı bir birim test dosyası (`cekirdek/moduller/stok/testler/servis.test.ts`, 29 test) bu bilgisayarda tek başına 18,6 sn sürdü (2026-12-04).
- Denetimin kendi işi henüz ölçülmedi. Haftalık işin tahmini aşağıda.

### Haftalık iş (tahmin)

| Parça | İş | Tahmini süre |
|---|---|---|
| Test geçmişi (0421) | Saklanmış sonuçları okumak | dakikadan az |
| Kural uyumu, mekanik (0423) | Betikler | birkaç dakika |
| Kural uyumu, okuma (0423) | Denetçinin okuması | denetçinin süresi |
| Bozma örneklemesi (0422) | Kurulum + 20 bozma × bir test dosyası | 10 dk + 20 × 1–2 dk |
| Tarayıcı bozması | Derleme + test | bozma başına 5–15 dk, en çok 2 |

Toplam 90 dakikalık sınırın içinde beklenir. İlk denetimde ölçülür (kart 0426). Hattın dakikası (ücretli varsayılıyor) ve denetçinin (Claude) ücreti de ilk çalışmada ölçülür.

## Gün ve saat

Pazar 03.00 (İstanbul), 00.00 UTC (karar 0249). Haftanın hatları birikmiş olur. GitHub zamanlanmış işi yükte birkaç dakika geciktirebilir; rapor gelmedi uyarısı bu yüzden 6 saat bekler.

## Örnek büyüklüğü

Haftada 20 bozma, en çok 2'si tarayıcı (karar 0249).
- Seçim önem (kritik korumalar ağırlıklı) ve son denenme tarihine göredir. Her koruma en geç belirli bir sürede bir kez denenir; bu süre kayıt büyüdükçe hesaplanır.

## E-posta

- **Alıcı:** bekçilerle aynı (kullanıcı kararı, 2026-12-04). Sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241).
- **Gönderim:** sahip panelinin kendi Resend anahtarıyla. Ayrı alıcı ayarı yoktur.
- **Kapsam:** her hafta bir e-posta (karar 0249). Bulgusuz haftada "temiz" yazar, çünkü e-postanın gelmesi denetimin çalıştığını gösterir.
- **Rapor gelmezse:** beklenen gün geçip rapor gelmediyse bekçilerin uyarı yolu "denetim çalışmadı" uyarısını açar (kart 0425).
