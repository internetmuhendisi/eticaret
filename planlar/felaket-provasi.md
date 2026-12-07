# Felaket provası

Ana sunucu tamamen kaybolmuş sayılır. Yeni, geçici bir sunucuda yalnız yedeklerden, depodan ve sunucu dışındaki kopyalardan bütün siteler ayağa kalkar: satıştaki mağaza dahil. Süre ölçülür, sonra geçici sunucu kaldırılır. Canlıdaki sitelere ve alan adlarına dokunulmaz.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Kartlar: 0444 (sunucuda tek kopyası olan bilgiler), 0054 (iki aşamalı giriş anahtarı), 0445 (yedeklerden sunucu kurma komutu), 0446 (prova).

Bu dosya tariftir, kod yazılmadan önce yazıldı (kart 0439). Kararları karar 0253'tedir.

## Varsayım

Ana sunucu (`altyapi-1`, cx33, Falkenstein) diskiyle birlikte kayboldu. Elde kalanlar:

| Kaynak | İçinde ne var | Nerede |
|---|---|---|
| Depo | Çekirdek, siteler, komutlar, karar ve kartlar, kurulum tarifleri | GitHub (herkese açık) |
| Asıl yedek deposu | Her sitenin ve sahip panelinin gece veritabanı yedeği, özeti, dosyaların kopyaları | Hetzner nesne deposu |
| İkinci kopya | Asıl deponun gece kopyası | Cloudflare R2, AB (karar 0226) |
| Bu bilgisayar | `.env`: Hetzner, Cloudflare, R2 anahtarları; yedeklerin açma anahtarları; ssh anahtarı | Altyapı sahibinin bilgisayarı |
| Prova sunucusu | Açma anahtarlarının kopyası, ikinci kopyayı okuyan anahtar | `altyapi-prova-1`, Nürnberg |
| Dış hizmetler | Resend, iyzico, Trendyol hesapları ve anahtarları | Kendi panellerinde |

**Yalnız sunucuda olan bilgiler** (kart 0444, karar 0259). Tam liste ve her birinin kaynağı `komutlar/sunucudaki-bilgiler.mts`'tedir; özeti:

| Bilgi | Felakette nereden gelir | Sonuç |
|---|---|---|
| Sitelerin ve sahip panelinin veritabanı şifresi | Yeniden üretilir | Açık bağlantılar düşer; kabul edilebilir |
| İki aşamalı giriş anahtarı, sahip panelinin ana anahtarı | Gizli kopya | Kurulu yöneticiler kendi kodlarıyla girer |
| Dışarıdan gelen anahtarlar (e-posta, ödeme, Trendyol, denetim) | Gizli kopya (ayrıca bilgisayarın `.env`'i) | Provada kurulmaz |
| Sitenin durum anahtarı | Ana anahtardan türetilir | Kayıp yok |
| Yayın kayıtları (`kayit.jsonl`, `etkin`), güncelleme kaydı | Gizli kopya | Son gecenin hâli; geceyle felaket arasındaki yayın kaybolur |
| Hata izleme verisi | Yedeklenmiyor | Geçmiş hatalar kaybolur |
| Yedek kaydı, bakım kaydı | Yedeklenmiyor | Geçmiş sonuçlar kaybolur; yedeklerin kendisi depoda |
| Ön kapının sertifikaları | Yeniden alınır | Kayıp yok |
| Zamanlayıcılar, ön kapı satırları, ağlar, betikler | Depodan yeniden kurulur | Kayıp yok |

Gizli kopya her gece ortam başına tek pakettir. Kendi anahtarıyla şifrelenir, asıl depoya ve ikinci kopyaya gider. Açma anahtarı yalnız altyapı sahibinin bilgisayarında (`~/.altyapi/yedek-anahtarlari/gizli-kopya.txt`) ve şifre yöneticisindedir.

## Hedefler

Karar 0253 (kullanıcı kararı):

- **En uzun kesinti: 4 saat.** Bu süre bütün sitelerin yeni sunucuda açılmasına ve asıl adreslerin ona çevrilmesine kadardır. İlk prova ölçer, hedef ona göre ayarlanır.
- **En çok veri kaybı.**
  - **Bugünkü durum.** Gece yedeği 00.00 UTC'de (03.00 Türkiye) alınır. Yani en kötü durumda 24 saatlik veri kaybolur. Satıştaki mağaza için bu, bir günün bütün siparişleri demektir.
  - **Karar.** Satıştaki mağazalarda veritabanı yedeği saatte bir alınır. Veri kaybı en çok 1 saat olur. Demolar ve sahip paneli gece yedeğinde kalır. Bu kart 0447'nin işidir: yedek düzeni değişir, karar 0207 ve 0240 ile tutarlı kalmalıdır.
  - **Seçilmeyen.** PostgreSQL'in sürekli kaydı (WAL) daha kısa pencere verir, ama yeni bir araç ve yeni bir prova ister.

## Adımlar

Sıra gerçek felakette ve provada aynıdır. Yalnız 4. ve 8. adımlar ayrılır. Her adım süresiyle yazılır.

1. **Sunucu açılır.** `pnpm sunucu-kur`'un parçalarıyla: ana sunucuyla aynı boy ve kurulum. Yeri ana sunucudan farklı bir Alman veri merkezidir (Nürnberg). Bu, bir veri merkezinin bütünüyle düşmesine de karşılıktır.
2. **Temel kurulum.** Docker, duvar, güvenlik güncellemeleri, `yonetici` kullanıcısı.
3. **Veritabanı ortamları ve sahip paneli.**
   - Sahip panelinin veritabanı gece yedeğinden gelir.
   - Sahip panelinin gizli bilgileri gizli kopyadan gelir (kart 0444, karar 0259).
4. **Gizli bilgiler.**
   - Yeniden üretilebilenler üretilir.
   - Üretilemeyenler gizli kopyadan gelir (kart 0444, karar 0259).
   - **Provada fark:** dış hizmet anahtarları kurulmaz (aşağıda, "Canlıya dokunmama").
5. **Her site için:**
   - en yeni sağlam yedek seçilir (asıl depo, olmazsa ikinci kopya);
   - veritabanı ve dosyalar geri yüklenir;
   - yedeğin anının özetiyle karşılaştırılır (karar 0240).
6. **Her sitenin çekirdeği.** Sitenin yayın kaydındaki çekirdek kaydından görüntü üretilir ve yayınlanır. Bu, eski sürümün yayın yoludur (karar 0252). Kayıt gizli kopyadan okunur (kart 0444, karar 0259).
7. **Hata izleme.** Boş kurulur. Siteler yeni gönderim adresini alır.
8. **Ön kapı ve adresler.**
   - Gerçek felakette asıl adresler ve deneme adresleri yeni sunucuya çevrilir (`pnpm alan-adi --onayli`, onayla). Toprak Atölye'nin asıl adresi altyapının alan adındadır (`seramik.eticaretmagazasi.com`), çevirmesi bizim elimizdedir. Kendi alan adı olan mağazada kaydı mağaza sahibi değiştirir.
   - Provada yalnız geçici adresler açılır (aşağıda).
9. **Doğrulama.** Her sitede:
   - sağlık ucu, vitrin ve panel girişi;
   - iki aşamalı giriş, kurulu yönetici hesabıyla;
   - veri özeti;
   - ardından sunucu denetimi.
10. **Gerçek felakette:**
    - bekçiler, gece yedeği ve prova sunucusunun hedefi yeni sunucuya bağlanır;
    - mağaza sahiplerine haber gider (`planlar/olay-ani.md`).

## Canlıya dokunmama (provada)

Geçici sunucuda satıştaki mağazanın gerçek verisi açılır. Oradan dış dünyaya hiçbir şey gitmemeli. Bu dikkat olarak bırakılmaz; anahtarın orada olmaması ya da yolun kapalı olması gerekir:
- **E-posta.** E-posta hizmetinin anahtarı kurulmaz. Gönderici olmayan site e-posta göndermez (karar 0225), müşterilere ve mağaza sahiplerine bir şey gitmez.
- **Ödeme ve Trendyol.** Ödeme kuruluşunun ve Trendyol'un anahtarları kurulmaz. Eklentilerin istekleri ağa çıkmaz. Trendyol stok eşitlemesi canlı mağazanın stoğunu ezemez.
- **Depo.** Asıl depoya ve ikinci kopyaya yalnız okuyan anahtarla erişilir. Geçici sunucu gece yedeği almaz.
- **Ana sunucu ve alan adı.** Geçici sunucuda ana sunucunun ssh anahtarı ve Cloudflare anahtarı bulunmaz.
- **Arama motorları.** Bütün sitelerde arama motorları kapalıdır (`noindex`).
- **Ölçüm.** Prova boyunca geçici sunucudan e-posta, ödeme ve Trendyol adreslerine bağlantı gitmediği duvar sayacıyla ölçülür. Canlının bekçi raporları kesintisiz yeşil kalır.

## Geçici adresler

Karar 0253: A seçildi (kullanıcı önce C'yi seçti, aynı gün A'ya döndü). Seçenekler:

| Seçenek | Nasıl | Canlı alan adına etkisi | Sertifika |
|---|---|---|---|
| A (seçildi) | Altyapının alan adında ayrı bir alt alan: `*.felaket.eticaretmagazasi.com` joker kaydı geçici sunucuya, kendi açıklamasıyla; prova bitince silinir | Var olan hiçbir kayıt değişmez, yalnız bir kayıt eklenip silinir. `pnpm alan-adi` başka açıklamalı kayda dokunmaz. Önce ve sonra okunur. | Gerçek Let's Encrypt; gerçek felaketteki akışın aynısı |
| B | IP'den ad üreten dış hizmet (sslip.io gibi) | Hiç kayıt yok | Let's Encrypt; dış hizmete bağımlı, ortak sınırlara takılabilir |
| C | Yalnız bu bilgisayardan zorla çözme | Hiç kayıt yok | Kendinden imzalı; sertifika adımı ölçülmez |

**A:** canlı kayıtlara dokunmadan gerçek akışı ölçer, sertifika adımı da denenir. Canlı sitelerin kayıtlarına dokunulmaz. Kayıt ekleme ve silme onaylı yapılır (karar 0202). Kayıt prova bitince silinir; silindiği ve var olan kayıtların değişmediği önce ve sonra okunarak ölçülür.

## Geçici sunucu

- **Boy (karar 0253).** Ana sunucuyla aynı: cx33, 4 çekirdek, 8 GB, Nürnberg.
- **Ücret.** Saatte 0,016 € artı IPv4 (Hetzner'den okundu, 2026-12-07). Dört saatlik prova 0,10 €'nun altında kalır.
- **Hesap sınırı.** Hetzner'in paylaşımlı çekirdek sınırı daha önce bir kez takıldı (kart 0411). Bugün hesapta 4+2 çekirdek var. 4 çekirdek daha açılabilir mi, açmadan önce ölçülür. Açılamıyorsa sınır artışını altyapı sahibi ister.
- **Kaldırma.** Prova bitince sunucu, diski, IP'leri ve duvarıyla kaldırılır. Silme koruması provada açılmaz. Kaldırıldığı Hetzner'den okunur.
- **Kişisel veri.** Satıştaki mağazanın verisi Almanya'da kalır (karar 0009). Prova bitince diskle birlikte silinir.

## Sıklık

Karar 0253 (kullanıcı kararı):
- İlk prova elle yapılır (kart 0446).
- Sonra üç ayda bir yapılır.
- Bekçiye "felaket provası 100 günden eski" kontrolü eklenir. Prova kendiliğinden başlamaz, çünkü ücretli bir sunucu açar ve onay ister.

## Hata izleme verisi

Karar 0253 (kullanıcı kararı): felakette kaybolabilir.
- Geçmiş hatalar olay notlarında özetlidir.
- Hata izlemenin kendi yedeği, saklanacak ve prova edilecek bir şey daha getirir.

## Yük

- Geçici sunucu yedekleri depodan okur. Ana sunucuya hiçbir istek gitmez.
- Bu bilgisayarda prova sürerken başka ağır iş çalışmaz: görüntü üretimi, test takımı ve tarayıcı tek tek çalışır.
- Görüntüler geçici sunucunun kendisinde üretilir: depo oradan okunur, bilgisayarın bağlantısına yük binmez. Ölçülerek seçilir (kart 0445).
