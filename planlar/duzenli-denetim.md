# Düzenli denetim

Haftada bir, işi yapmayan bağımsız bir denetçi bütün projeye bakar. Bulduklarını kart olarak açar ve önem sırasıyla bir rapora yazar. Rapor sahip panelinde görünür, özeti altyapı sahibine e-postayla gelir. Bölüm: Düzenli denetim (yirminci bölüm), kartlar 0420–0426.

Bu dosya tariftir. Kod yazılmadan önce yazıldı (kart 0420). Kararlar alındıkça güncellenir. "Karar bekliyor" yazan yerler kullanıcıya sorulmuş, cevaplanmamış sorulardır.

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
| Sebepsiz düşen testler | Hattın test başına sonuç geçmişi | Aynı kodda bir düşüp bir geçen test | 0421 |
| Yavaşlayan testler | Aynı geçmişteki süreler | Süresi artan ya da sınırına yaklaşan test | 0421 |
| Kural, kod ve belge uyumu | Kural dosyaları, kontrol tablosu, karar kayıtları, kod | Mekanik denetimlerin ve okumanın bulduğu uyumsuzluk | 0423 |

### Ölçütler

Öneri: bunlar ilk denetimden (kart 0426) sonra ölçüme göre ayarlanır.

- **Sebepsiz düşen test.** Son 8 haftada bir kez düşmüş, ama aynı kayıtta ya da onun test dosyasına ve içe aktardığı koda dokunmayan bir sonraki kayıtta geçmiş test. Yalnız süre aşımıyla düşen de bu sayılır.
  - Düşen testin hatası ve hattın kaydı kanıt olarak yazılır.
- **Yavaşlayan test.** İki koşuldan biri:
  - Son 4 haftadaki süre ortancası, önceki 4 haftanınkinden en az %50 ve en az 1 saniye fazla.
  - Ortancası kendi sınırının %60'ını geçmiş. Sınır birim testlerinde 15 sn, tarayıcı testlerinde 60 sn, eylemlerde dosyanın kendi sınırı.
- **Koruma kayıp.** Kayıttaki bozma uygulanınca beklenen test yeşil kalır.
  - Bozma uygulanamıyorsa (kod değişmiş) "kayıt bayat" olur.
  - Ortam hatası "ölçülemedi" olur. İkisi de koruma kaybı sayılmaz.
- **Kural uyumsuzluğu.** Mekanik denetimin kırmızısı ya da denetçinin okuyarak bulduğu, dosya ve satırla gösterilen ayrılık. Okuyarak bulunan "okuyarak bulundu" diye işaretlenir.

## Önem sırası

| Basamak | Ne | E-postada |
|---|---|---|
| 1 · Kritik | Koruma kayıp ve koruma yetki, veri ayrımı, ödeme, stok, vergi hesabı, yedek ya da gizli bilgi kuralının. Denetim çalışamadı. | Her zaman, başlıkta |
| 2 · Yüksek | Öteki korumaların kaybı. Son 4 haftada hattı en az iki kez durduran sebepsiz düşüş. | Her zaman |
| 3 · Orta | Sınırına yaklaşan test. Kural ve kod uyumsuzluğu. Bayat bozma kaydı. | Sayısı |
| 4 · Düşük | Bayat belge. Yalnız süresi artan test. | Sayısı |

Karar bekliyor: basamaklar ve e-postada nelerin söyleneceği.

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

Öneri (karar bekliyor):
- **Güvenlik ve yetki bulguları** (önem 1'in güvenlik kısmı) düzeltilene kadar yalnız sahip panelinde ve e-postada durur. Kartı düzeltmeyle birlikte depoya girer.
- **Öteki bulgular** kart olarak denetçinin dalına yazılır: `denetim/<yıl>-<hafta>`.
- **Ayrıntı yeri.** Herkese açık yerde (hat günlüğü, yüklenen dosya) yalnız sayılar durur, ayrıntı yazılmaz.

## Bulguların kart olarak girişi

- Her bulgu `isler/sablon.md`'ye uygun bir karttır:
  - **Amaç:** bulgu, nerede, nasıl bulundu;
  - **Kanıt:** hat kaydı, dosya ve satır, bozmanın kendisi;
  - **Olmazsa olmazlar ve bitti sayılır:** bulgunun türüne göre kalıp;
  - **Durum:** yapılacak.
- Numara, denetim anındaki ana dalın en büyük numarasından devam eder. Dal ana dala alınırken çakışan numara yeniden verilir.
- **Var olan kart.** Aynı bulguyu taşıyan açık kart varsa yeni kart açılmaz. Kartın "Notlar"ına tarihli bir satır eklenir, rapor o kartı gösterir. Eşleşme test adı, dosya ya da kuralla aranır. Emin olunamazsa yeni kart açılır ve "0xxx ile aynı olabilir" yazılır.
- **Nereye yazılır.** Kartlar denetçinin dalına yazılır. Ana dala kullanıcının onayıyla alınır.
  - Denetim ana dala yazmaz.
  - Kontrol hattını tetikleyen gönderim yapmaz: dal hattın çalışmadığı bir ad kalıbında olur ya da depoya hiç gönderilmez. Hangisi olacağı, çalışma yeri kararına bağlıdır.
- **Önceki hafta.** Raporda geçen haftaya göre her bulgu yeni, süren ya da düzelen olarak işaretlenir. Süren bulgu için yeni kart açılmaz.

## Raporun biçimi

Raporun tek biçimi vardır. Sahip panelinin ekranı ve e-posta onu okur (kart 0424, 0425). İçinde şunlar bulunur:
- **Kimlik:** hafta, başlangıç ve bitiş anı, denetlenen kayıt.
- **Sonuç:** tamam, yarıda kaldı ya da çalışamadı. Yarıda kaldıysa yapılmayanlar.
- **Bulgular:** her birinin önem basamağı, bakış türü, başlığı, kart numarası (yeni ya da var olan) ve durumu (yeni, süren, düzelen). Kanıt kısa yazı ve bağlantılarla verilir. Güvenlik bulgusunun ayrıntısı yalnız panelde durur.
- **Ölçümler:** bozulan koruma sayısı ve sonuçları, incelenen hat sayısı, mekanik denetim sayısı.
- **Maliyet:** süre ve ücret.

Raporda gizli bilgi, kişisel veri ve sitelerin verisi yoktur. Saklama süresi öneri olarak 52 hafta.

## Çalışma yeri

Karar bekliyor. Ölçümler ve tahminler aşağıda. "Ölçüldü" yazmayan her sayı tahmindir.

### Ölçülenler

- Kontrol hattı (GitHub Actions, `ubuntu-24.04`, 4 işlemci) son on yeşil çalışmada 60–87 dakika sürdü (2026-12-03/04, `gh run list`). Bu, bütün takımın bir kez çalışmasıdır.
- Gerçek veritabanlı bir birim test dosyası (`cekirdek/moduller/stok/testler/servis.test.ts`, 29 test) bu bilgisayarda tek başına 18,6 sn sürdü (2026-12-04).
- Hattın makinesi bu bilgisayardan 2–3 kat yavaş (kart 0133'ün ölçümü). Aynı dosya orada yaklaşık 40–55 sn sürer; bu bir tahmindir.

### Haftalık iş (tahmin)

| Parça | İş | Tahmini süre |
|---|---|---|
| Test geçmişi (0421) | Saklanmış sonuçları okumak | dakikadan az |
| Kural uyumu, mekanik (0423) | Betikler | birkaç dakika |
| Kural uyumu, okuma (0423) | Denetçinin okuması | denetçinin süresi |
| Bozma örneklemesi (0422) | Kurulum (bağımlılık, veritabanı) + 20 bozma × bir test dosyası | 10 dk + 20 × ~1 dk ≈ 30 dk |
| Tarayıcı bozması | Kurulum (derleme) + bozma başına derleme ve test | bozma başına 5–10 dk, örnekte en çok 2 |

Toplam: hattın bir çalışmasının yarısı ile tamamı arası, artı denetçinin okuma süresi. Denetçinin (Claude) ücreti ölçülmedi. İlk deneme çalışmasında ölçülür ve sınır ona göre konur.

### Seçenekler

| Seçenek | Artı | Eksi |
|---|---|---|
| **A. Hattın makinesi (GitHub Actions), haftalık zamanlanmış iş** | Hattın ortamı hazır, temiz makine | Günlük ve yüklenen dosyalar herkese açık: ayrıntı yazılamaz. Ücretli varsayılıyor. Denetçinin okuma kısmı için ayrıca bir Claude çalışması gerekir. |
| **B. Claude'un bulutta zamanlanmış görevi** | Bağımsız denetçi doğal olarak ayrı oturum. Kod okuyup kart yazabilir. | Ortamında veritabanı ve tarayıcı çalıştırabildiği ölçülmedi. Ücret Claude kullanımıdır. |
| **C. Ayrı küçük makine** (prova sunucusu gibi, ama ayrı) | Her şey kapalı kalır. Ortam bizim. Sunucuyla hiçbir şey paylaşmaz. | Kurulum ve bakım. Aylık sabit ücret (karar 0241'deki prova sunucusu ölçüsünde, fiyatı sağlayıcıdan bakılır). Claude kullanımı ayrıca. |
| **D. Birleşim: C'de ağır iş, denetçi C'de Claude ile** | C'nin artıları, tek yer | C'nin eksileri |

Prova sunucusu (kart 0411) seçenek değildir. Yedeklerin açma anahtarlarını tutar, üstünde başka iş çalışmaz (karar 0241). Bu bilgisayar da seçenek değildir: belleği ve işlemcisi başka projelerle paylaşılıyor.

**Öneri: C.** Depo herkese açık olduğu için ayrıntılı bulguların kapalı bir yerde üretilmesi gerekir. Kendi makinemizde ortam tam bizimdir: veritabanı, tarayıcı, sunucuya anahtarsızlık. B ancak ortamı ölçüldükten sonra seçenek olur.

## Gün ve saat

Öneri: pazar 03.00 (İstanbul). Haftanın hatları birikmiş olur, kullanıcı pazartesi sabahı raporu görür. Siteler denetimden etkilenmediği için gece penceresine bağlı değildir. Karar bekliyor.

## Örnek büyüklüğü

Öneri: haftada 20 bozma, bunların en çok 2'si tarayıcı.
- Seçim önem (kritik korumalar ağırlıklı) ve son denenme tarihine göredir. Her koruma en geç belirli bir sürede bir kez denenir; bu süre kayıt büyüdükçe hesaplanır.
- Seçenekler: 10, 20, 40.

Karar bekliyor.

## E-posta

- **Alıcı:** bekçilerle aynı (kullanıcı kararı, 2026-12-04). Sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241).
- **Gönderim:** sahip panelinin kendi Resend anahtarıyla. Ayrı alıcı ayarı yoktur.
- **Kapsam, öneri:** her hafta bir e-posta. Bulgusuz haftada "temiz" yazar, çünkü e-postanın gelmesi denetimin çalıştığını gösterir. Seçenek: yalnız yeni ya da önemli bulgu varsa. Karar bekliyor.
- **Rapor gelmezse:** beklenen gün geçip rapor gelmediyse bekçilerin uyarı yolu "denetim çalışmadı" uyarısını açar (kart 0425).
