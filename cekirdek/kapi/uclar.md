# Uç belgesi

Kapıdaki her uç burada yazar (`.claude/rules/sunucu-arayuzu.md`). Yeni ya da değişen uç aynı değişiklikte buraya yazılır. Uygulamadaki her adresin burada olduğunu ve burada yazan her adresin uygulamada olduğunu `cekirdek/kapi/testler/uc-belgesi.test.ts` denetler. Kapının yapısı: karar 0024.

## Ortak kurallar

**Girişler.** Her adres dört girişten biriyle başlar: `/kapi/herkese-acik/`, `/kapi/musteri/`, `/kapi/yonetici/`, `/kapi/sahip/` (`cekirdek/kayitlar/kapi.ts`).

**Yanıt zarfı.** Her yanıt JSON'dur ve aynı biçimdedir.

```json
{ "basarili": true, "veri": { } }
{ "basarili": false, "hata": { "kod": "dogrulama", "ayrinti": [ ] } }
```

`ayrinti` yalnız gerekince vardır, kişisel veri ve iç hata mesajı taşımaz.

**Önbellek** (kart 0065, karar 0139). Zarfla dönen her yanıt, başarılı ve hatalı, her girişte `Cache-Control: no-store` taşır; değer `zarfOnbellegi` (`cekirdek/kapi/zarf.ts`). Ucun eklediği başlık bunu açamaz. Tek istisna dosya yanıtıdır (logo, ürün görseli, vitrin görseli, panel görseli): kendi süresini taşır (`public` ya da `private`, `dosyaOnbellekSuresi`); hatası zarfladır, önbelleksizdir. Tarayıcı bu uçlara `kapiyaIstek` ile istek gönderir (`cekirdek/kapi/istemci.ts`): okunmayan `no-store` gövdesi isteği bitmemiş bırakır.

**Hata kodları** (`cekirdek/kayitlar/kapi.ts`):

| Kod | HTTP | Ne zaman |
|---|---|---|
| `dogrulama` | 400 | Girdi şemadan geçmedi. Ayrıntı: `[{ "alan", "kod" }]`, `kod` Zod'un hata kodudur. |
| `oturum-yok` | 401 | Geçerli oturum yok: girişsiz, süresi dolmuş ya da kapanmış oturum. Ekran giriş sayfasına yönlendirir. |
| `giris-hatasi` | 401 | E-posta ya da şifre yanlış. Kayıtlı olmayan e-postayla cevabı aynıdır (karar 0042). |
| `yetki` | 403 | Oturum var ama istenen izin yok ya da istek başka bir adresten geldi (sahte istek). |
| `robot-dogrulamasi` | 403 | Robot cevabı yanlış, süresi dolmuş ya da kullanılmış. Ekran yeni soruyla bir kez daha dener (karar 0051). |
| `bulunamadi` | 404 | Kayıt yok. |
| `cakisma` | 409 | Kayıt başka biriyle çakışıyor. |
| `govde-cok-buyuk` | 413 | İsteğin gövdesi genel gövde sınırını (`govdeSinirlari.enCokBayt`, 2 MB) aşıyor; gövde okunmadı (kart 0289, karar 0221). |
| `is-kurali` | 422 | Girdi geçerli ama iş kuralı izin vermiyor. |
| `istek-siniri` | 429 | Sınır aşıldı. `Retry-After` başlığı kaç saniye sonra yeniden denenebileceğini söyler. |
| `sunucu-hatasi` | 500 | Beklenmeyen hata. Ayrıntı yoktur; hata maskelenip sunucu günlüğüne hata seviyesinde yazılır (karar 0025). |
| `hizmet-kullanilamiyor` | 503 | Uygulamanın dayandığı bir parça (veritabanı gibi) kapalı. |

**Girdi.** `GET`, `HEAD` ve `DELETE` isteklerinde girdi adres parametreleridir, ötekilerde JSON gövdedir. Şemada olmayan alan doğrulama hatasıdır.

**Gövde sınırı** (kart 0289, karar 0221). Dosya gövdesi almayan her ucun JSON ya da form gövdesi `govdeSinirlari.enCokBayt` (2 MB) ile okunur: bildirilen uzunluk aşıyorsa hiç okunmaz, bildirilmemişse okunurken sınır aşılınca kesilir; iki durumda da `govde-cok-buyuk` (413) döner, uç çağrılmaz. Sunucudaki ön kapı yükleme adresleri dışındaki her isteğe aynı sınırı küçük bir payla uygular; aşan istek kutuya ulaşmadan 413 alır, kapının yolunda aynı zarfla. Hata her uçta olabilir, uçların hata listelerinde ayrıca yazılmaz.

**Dosya gövdesi** (kart 0094, karar 0165). Dosya yükleyen uç `govde: "dosya"` ile yazılır: gövde dosyanın kendisidir (ham bayt, türü içerikten anlaşılır), uç girdiyi `{ "dosya" }` olarak alır. Gövde dosya sınırını (`dosyaSinirlari.enCokBayt`, 10 MB) aşarsa okunmadan (bildirilen uzunlukla) ya da okunurken kesilerek `dogrulama` (`dosya`, `cok-buyuk`) döner. Sunucudaki ön kapı yükleme adreslerinde aynı sınırı (küçük bir payla) ayrıca uygular; aşan istek kutuya ulaşmadan 413 alır (kapının yolunda `govde-cok-buyuk` zarfıyla, karar 0221); panel bunu dosyanın `cok-buyuk` hatasına çevirir.

**Dış kuruluşun dönüşü** (kart 0215, karar 0142). Ödeme kuruluşunun sunucudan bildirimi ve müşterinin tarayıcısıyla geri gönderdiği form `disKurulus` beyanıyla yazılır: yalnız herkese açık girişte ve `bildirim` sınırıyla. Başka siteden geldiği için sahte istek denetimi uygulanmaz, gövde JSON ya da form (`application/x-www-form-urlencoded`) olabilir, şemada olmayan alan yok sayılır. Uç çerez okumaz; doğruluğu imzadan ya da kuruluşa yapılan sorgudan kurar. Uç `Yonlendirme` döndürerek `303` ile sitenin kendi bir sayfasına yönlendirebilir (yanıt önbelleksizdir).

**İstek sınırı.** Her uç bir sınır seçer. Sayaç yöntem, adres ve istemci başınadır, süre dolunca sıfırlanır: aynı uca `HEAD` ve `GET` ayrı sayılır. IPv4 istemci tam adresiyle, IPv6 istemci adresinin ilk 64 bitiyle sayılır (karar 0041).

| Sınır | Sınır değeri |
|---|---|
| `genel` | 60 saniyede 120 istek |
| `siki` | 60 saniyede 5 istek (giriş, şifre sıfırlama gibi hassas uçlar) |
| `gorsel` | 60 saniyede 600 istek (ürün görseli: bir sayfa aynı uca onlarca kez gider) |
| `bildirim` | 60 saniyede 600 istek (ödeme kuruluşunun bildirimi ve dönüşü: sıradan sınırdan muaf, bol sınır yalnız taşkını durdurur) |
| `yukleme` | 60 saniyede 30 istek (dosya yükleme: her yükleme görseli yeniden kodlar) |

**İzin.** Herkese açık girişteki uçların izni `herkese-acik`tır. Öteki girişlerdeki uçlar yalnız o girişin iznini ister (`cekirdek/kayitlar/izinler.ts`, liste `cekirdek/moduller/ekip/izinler-ve-roller.md`). Kapı her istekte sırayla sahte isteğe, istek sınırına, oturuma, izne ve girdiye bakar: yetkisiz istek girdi hatası görmez. Uç, hesabın kimliğini ve iznin kapsamını kapıdan alır, girdiden almaz (karar 0040). Sahip girişinin izinleri yalnız sahip panelinin uçlarınındır (`site-durumu.gor`, `site-durumu.olay-haberi`, `site-durumu.destek-girisi`); hiçbir yönetici rolüne verilmez.

**Sahte istek.** Veri değiştiren her istekte (`GET`, `HEAD` ve `OPTIONS` dışında) kapı `Sec-Fetch-Site` ve `Origin` başlıklarını isteğin adresi ve şemasıyla karşılaştırır, tutmayana istek sınırını saymadan `yetki` döner. İki başlık da yoksa istek tarayıcıdan gelmemiştir ve geçer (karar 0039).

**Çerez.** Uç yanıta çerezi yalnız `cerezYaz` ile yazar. Oturum çerezleri `cekirdek/kapi/oturum-cerezi.ts` dosyasındadır, hatalı yanıtta da gider.

**Tema demosu** (kart 0116, karar 0127). Site ayarı `temaDemosu` açıkken ziyaretçi yalnız gezer: kapalı uç, sahte isteğe, sınıra ve girdiye bakmadan `bulunamadi` döner. Müşteri girişindeki her uç kapalıdır. Herkese açık her uç tanımında demodaki durumunu beyan eder (`temaDemosunda`, tür kontrolü ister): hesap, sipariş, yorum, bildirim ya da e-posta doğuran uç `kapali`, vitrinin okuduğu ve panelin kullandığı uç `acik`. Yönetici ve sahip uçları açıktır. Bugün kapalı herkese açık uçlar: `hesap-durumu`, `musteri-kayit`, `musteri-giris`, `musteri-cikis`, `musteri-sifre-sifirlama`, `musteri-sifre-yenile`, `stok-bildirimi`, `odeme`, `havale-bildirimi`, `siparis-takibi` (POST ve DELETE), `siparis-takibi/iade-talebi`, `siparis-takibi/iptal`, `kartla-odeme/donus`, `kartla-odeme/bildirim`, `kartla-odeme/taksitler`; listeyi `cekirdek/kapi/testler/tema-demosu.test.ts` denetler.

## Herkese açık

### GET /kapi/herkese-acik/hesap-durumu

Vitrinin hesap durumu (kart 0187, 0237). Sayfa başına bir kez sorulur (`cekirdek/vitrin/hesap-durumu.ts`). Girişsiz ziyaretçi hata değil başarılı bir cevap alır: tarayıcı konsoluna 401 düşmez. Oturum çerezi tarayıcı koduna kapalı olduğu için (HttpOnly) soru oturumsuz da gider. Oturum kapıdaki gibi okunur: kısa anahtarın süresi dolduysa yenilenir.

- İzin: `herkese-acik`. Sınır: `genel`. Tema demosunda kapalı.
- Girdi: yok (`hesapDurumuSemasi`, `cekirdek/moduller/musteri/semalar.ts`).
- Servis: `cekirdek/moduller/musteri/servis.ts` (`musteriHesabi`).
- Başarılı (200): `{ "basarili": true, "veri": { "girisli": false } }` ya da `{ "basarili": true, "veri": { "girisli": true, "eposta": "..." } }`, gerekirse yenilenen oturum çerezleri.
- Hatalar: yok.

### GET /kapi/herkese-acik/saglik

Uygulamanın ve veritabanının ayakta olup olmadığını ve çalışan çekirdek sürümünü söyler. Yayın komutu ve zamanlanmış kontroller siteyi bununla yoklar. Kişisel veri döndürmez.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: yok. Adres parametresi verilirse `dogrulama`.
- Servis: `cekirdek/izleme/saglik.ts`.

Başarılı (200):

```json
{ "basarili": true, "veri": { "uygulama": "ayakta", "veritabani": "ayakta", "cekirdekSurumu": "0.1.0" } }
```

Veritabanına ulaşılamazsa (503):

```json
{ "basarili": false, "hata": { "kod": "hizmet-kullanilamiyor", "ayrinti": { "uygulama": "ayakta", "veritabani": "kapali", "cekirdekSurumu": "0.1.0" } } }
```

Veritabanı 5 saniye içinde cevap vermezse yanıt 503 olur.

### GET /kapi/herkese-acik/logo

Mağazanın logosunu verir: mağaza sahibinin yüklediği logo, yoksa sitenin ilk logosu (`marka/` klasörü). Vitrin, panel ve e-posta logoyu bu adresten alır (kart 0073, karar 0059). Yanıt zarf değil, dosyanın kendisidir; hata yine zarfla döner.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: isteğe bağlı `s` (en çok 64 küçük harf onaltılık rakam). Yalnız önbelleği aşmak içindir, yanıtı değiştirmez; e-postadaki adres logonun özetini taşır. Başka parametre `dogrulama`.
- Servis: `cekirdek/moduller/magaza-ayarlari/logo.ts`.
- Başarılı (200): görselin kendisi. Başlıklar: `Content-Type` dosyanın içerikten bulunmuş türü (`image/png`, `image/jpeg`, `image/webp`), `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=300`, `ETag` içeriğin özeti.
- Aynı `ETag` ile gelen istek (`If-None-Match`) gövdesiz 304 alır. `HEAD` isteği aynı başlıkları gövdesiz alır.
- Logo yoksa (404): `{ "basarili": false, "hata": { "kod": "bulunamadi" } }`. Ekran mağaza adını yazı olarak gösterir.

### GET /kapi/herkese-acik/robots

Sitenin robots.txt'si (kart 0372, karar 0222). Arama motorları `/robots.txt` adresini ister, Next.js'in yönlendirmesi bu uca getirir (`cekirdek/uygulama/next.config.ts`). Yanıt zarf değil, metnin kendisidir.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: yok. Parametre `dogrulama`.
- Servis: `cekirdek/moduller/gorunurluk/arama-motoru.ts`.
- Başarılı (200): `text/plain; charset=utf-8`. Asıl adres arama motorlarına açıksa (`aramaMotorlarinaAcik`, tema demosu değil) site haritasını ve kapatılan yolları yazar; değilse bütün siteyi kapatır. Başlıklar logo ucuyla aynıdır (`Cache-Control: public, max-age=300`, `ETag`, 304).

### GET /kapi/herkese-acik/site-haritasi

Site haritası (kart 0372, karar 0222). `/sitemap.xml` dizini, `/site-haritasi/<tür>-<sıra>.xml` parçayı Next.js'in yönlendirmesiyle bu uca getirir. Yanıt zarf değil, XML'in kendisidir; hata zarfla döner.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: isteğe bağlı `parca` (en çok 40 harf, `<tür>-<sıra>.xml`). Verilmezse ve istek `/site-haritasi/<parça>` yoluyla geldiyse (Next.js'in yönlendirmesi sorgu eklemez) parça yoldan okunur; ikisi de yoksa dizin. Başka parametre `dogrulama`.
- Servis: `cekirdek/moduller/gorunurluk/site-haritasi.ts`.
- Başarılı (200): `application/xml; charset=utf-8`. Başlıklar logo ucuyla aynıdır.
- Asıl adres arama motorlarına kapalıysa, parçanın adı tanınmıyorsa ya da parça dizinde yoksa (404): `bulunamadi`.

### GET /kapi/herkese-acik/trendyol-fatura

Trendyol'a giden fatura bağlantısı (kart 0390, karar 0235): Trendyol siparişinin faturasının PDF'ini tahmin edilemez belirteçle verir. Trendyol bağlantıyı 10 yıl açık ister (kullanıcı kararı: herkese açık). Eklenti kapalıyken de açıktır; tema demosunda kapalıdır. Yanıt zarf değil, dosyanın kendisidir; hata yine zarfla döner.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: `b` belirteç (en çok 100 harf; 43 harflik base64url olmayan belirteç bulunamaz). Başka parametre `dogrulama`.
- Servis: `cekirdek/eklentiler/trendyol-baglantisi/fatura-baglantisi.ts`.
- Başarılı (200): faturanın PDF'i, siparişin panelin indirme ucuyla aynı başlıklarla (indirilir, `private, no-store`, `nosniff`).
- Belirteç yoksa, sipariş Trendyol'un değilse ya da faturanın dosyası yoksa (404): `bulunamadi`.

### GET /kapi/herkese-acik/urun-gorseli

Ürün görselinin bir boyutunu verir. Ürün kartı ve vitrin görseli bu adresten alır (kart 0109, karar 0085). Yanıt zarf değil, dosyanın kendisidir; hata yine zarfla döner.

- İzin: `herkese-acik`. Sınır: `gorsel`.
- Girdi: `o` galeri öğesinin kimliği, `b` boyutun adı (`kucuk`, `orta`, `buyuk`, `tam`; `cekirdek/kayitlar/gorsel.ts`). Başka parametre, kimlik biçiminde olmayan `o` ya da kayıtta olmayan boyut `dogrulama`.
- Servis: `cekirdek/moduller/urun/urun-gorseli.ts`.
- Yalnız vitrinde sayfası açılan ürünün (`vitrinKosulu`, sayfa yeri) silinmemiş galeri görselinin boyutu verilir. Özgün görsel ve dosya kimliğiyle başka dosya verilmez.
- Başarılı (200): görselin boyutu (WebP). Başlıklar logo ucuyla aynıdır: `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=300`, `ETag` içeriğin özeti; aynı `ETag` ile 304, `HEAD` gövdesiz.
- Görsel yoksa (404): `{ "basarili": false, "hata": { "kod": "bulunamadi" } }`. Olmayan öğe, video, silinmiş öğe ya da dosya, görünmeyen ürün ve eksik boyut aynı cevabı alır. Boyutun dosyası diskte yoksa ya da içeriği kayıttakinden farklıysa da 404 döner; hata her dosya için süreç başına bir kez kaydedilir.

### GET /kapi/herkese-acik/vitrin-gorseli

Vitrin bölümlerindeki, kategorilerdeki görselin ve markanın logosunun bir boyutunu verir (kart 0110, karar 0087; kart 0111, karar 0088). Kayan afiş, kampanya afişleri, geniş afiş, kategori kutuları, ürün vitrininin yan afişi ve marka logoları görseli bu adresten alır. Yanıt zarf değil, dosyanın kendisidir; hata yine zarfla döner.

- İzin: `herkese-acik`. Sınır: `gorsel`.
- Girdi: `d` görselin dosya kimliği, `b` boyutun adı (`kucuk`, `orta`, `buyuk`, `tam`). Başka parametre, kimlik biçiminde olmayan `d` ya da kayıtta olmayan boyut `dogrulama`.
- Servis: `cekirdek/moduller/duzen/gorsel.ts`.
- Yalnız vitrinde kullanılan görsel verilir: geçerli düzende çizilen bir bölümün başvurduğu görsel, silinmemiş bir kategorinin görseli ya da silinmemiş bir markanın logosu. Gizli ya da geçersiz bölümün görseli, mağaza logosu, ürün görseli ve dosya deposundaki öteki dosyalar bu adresle açılmaz; özgün görsel verilmez.
- Başarılı (200) ve 304: ürün görseli ucuyla aynı başlıklar.
- Görsel yoksa (404): `{ "basarili": false, "hata": { "kod": "bulunamadi" } }`. Kullanılmayan, silinmiş ya da okunamayan dosya ve eksik boyut aynı cevabı alır; okunamayan dosyanın hatası dosya başına bir kez kaydedilir.

### POST /kapi/herkese-acik/yonetici-giris

Girişin ilk aşaması: şifreyi doğrular, oturum değil ara adım açar (karar 0044). Girişi yapılmamış kişi izin taşıyamayacağı için herkese açık giriştedir (karar 0042).

- İzin: `herkese-acik`. Sınır: `siki`. Ayrıca yanlış denemeler hesap ve bağlantı başına sayılır (`girisDenemeSiniri`, `cekirdek/kayitlar/oturum.ts`).
- Girdi: `{ "eposta", "sifre" }` (`girisSemasi`, `cekirdek/moduller/oturum/semalar.ts`).
- Servis: `cekirdek/moduller/oturum/iki-asamali-giris.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "sonraki": "kod" | "kurulum" } }` ve ara adım çerezi. Oturum çerezi yazılmaz.
- Hatalar: `giris-hatasi` (yanlış e-posta ya da şifre), `istek-siniri` (`Retry-After` ile), `dogrulama` (e-posta biçimi, boş ya da çok uzun şifre, fazla alan, bozuk gövde), `yetki` (sahte istek).

### POST /kapi/herkese-acik/yonetici-kod

Girişin ikinci aşaması: zamanlı kod ya da yedek kod doğruysa oturum açar, ara adımı kapatır. Yetki ara adım çerezinden gelir (karar 0044).

- İzin: `herkese-acik`. Sınır: `siki`. Ayrıca yanlış kodlar hesap ve bağlantı başına sayılır (`ikiAsamaDenemeSiniri`).
- Girdi: `{ "kod" }` (`kodSemasi`).
- Servis: `cekirdek/moduller/oturum/iki-asamali-giris.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`, iki oturum çerezi ve ara adım çerezini silen başlık.
- Hatalar: `giris-hatasi` (yanlış ya da kullanılmış kod), `oturum-yok` (ara adım yok ya da süresi dolmuş), `is-kurali` (kurulum bitmemiş), `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/destek-girisi

Destek girişi sayfasının isteği (kart 0461, karar 0261): sahip panelinin verdiği tek kullanımlık anahtar geçerliyse ve erişim açıksa destek oturumu açar. Oturum iki aşamadan geçmiş sayılır (kimlik ve iki aşamalı giriş sahip panelinde), kesin son anı en çok bir saattir (`destekAyari.oturumEnCokSaniye`); yenileme onu geçmez. Giriş değişiklik kaydına girer (`destek-girisi.acildi`) ve tam yetkili yöneticilere (destek hesabı hariç, bildirim ayarına bakmadan) e-posta gider (`yonetici-destek-girisi`). Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "anahtar" }`.
- Servis: `cekirdek/moduller/ekip/destek.ts` (`destekGirisiniKullan`).
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve iki oturum çerezi.
- Hatalar: `is-kurali` (ayrıntısız: geçersiz, kullanılmış ya da süresi dolmuş anahtar; `destek-kapali`: erişim kapalı), `istek-siniri`, `dogrulama`, `yetki` (sahte istek), `bulunamadi` (tema demosu).

### POST /kapi/herkese-acik/yonetici-kurulum-onay

İki aşamalı girişin kurulumunu ilk kodla bitirir, yedek kodları bir kez döner, oturum açar. Yetki ara adım çerezinden gelir (karar 0044).

- İzin: `herkese-acik`. Sınır: `siki`. Ayrıca yanlış kodlar hesap ve bağlantı başına sayılır (`ikiAsamaDenemeSiniri`).
- Girdi: `{ "kod" }` (`kodSemasi`).
- Servis: `cekirdek/moduller/oturum/iki-asamali-giris.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "yedekKodlari": ["..."] } }`, iki oturum çerezi ve ara adım çerezini silen başlık.
- Hatalar: `giris-hatasi` (yanlış kod), `oturum-yok` (ara adım yok ya da süresi dolmuş), `is-kurali` (kurulum zaten bitmiş ya da kurulum ekranı açılmamış), `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/yonetici-cikis

Oturumu ve ara adımı kapatır, çerezleri siler. Rolü olmayan yönetici de çıkabilsin, süresi dolmuş oturumun çerezleri de silinsin diye izin istemez.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: yok. Oturum yoksa da 200 döner.
- Servis: `cekirdek/moduller/oturum/giris.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve çerezleri silen başlıklar.

### GET /kapi/herkese-acik/robot-sorusu

Kayıt formunun robot sorusunu verir. Tarayıcı arkada çözer, cevabı formla gönderir (karar 0051).

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: yok.
- Servis: `cekirdek/moduller/robot-korumasi/servis.ts`.
- Başarılı (200): imzalı soru. Kişisel veri taşımaz, biçimi robot koruması kütüphanesinindir.

### POST /kapi/herkese-acik/musteri-kayit

Müşteri hesabı açar, onayları kaydeder, hoş geldin e-postasını kuyruğa koyar, oturumu başlatır. Hepsi aynı veritabanı işlemindedir (karar 0051). KVKK aydınlatma metni onay değil bilgilendirmedir: girdide alanı yoktur, kayıt satırı metnin sürümüyle "verildi" yazılır (kart 0063, karar 0215).

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "eposta", "sifre", "uyelikOnayi": true, "pazarlamaIzni", "robotCevabi" }` (`kayitSemasi`, `cekirdek/moduller/musteri/semalar.ts`).
- Servis: `cekirdek/moduller/musteri/servis.ts`. Robot cevabı veritabanına bakılmadan önce denetlenir.
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve iki oturum çerezi.
- Hatalar: `cakisma` (e-posta kayıtlı; müşteriye söylenir, karar 0051), `robot-dogrulamasi`, `istek-siniri` (`Retry-After` ile), `dogrulama` (bozuk e-posta, kısa şifre, işaretlenmemiş zorunlu onay, fazla alan), `yetki` (sahte istek).

### POST /kapi/herkese-acik/sepet

Tarayıcıdaki sepetin vitrin verisini hesaplar (kart 0212, karar 0135). Sepet yalnız müşterinin tarayıcısındadır; uç birimleri ve adetleri alır, fiyatı, stoğu, kargoyu ve vergiyi sunucuda yeniden hesaplar. Hiçbir şey yazmaz, oturum istemez. Tema demosunda açıktır.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: `{ "kalemler": [{ "birim", "adet", "gorulenTutar"? }], "vergiBolgeleri"?: { "teslimat"?, "fatura"? } }` (`sepetSemasi`, `cekirdek/moduller/sepet/semalar.ts`); en çok 50 kalem, adet 1–999. Aynı birim iki kez gelirse adetleri toplanır; kimlik olmayan birim atılır. Ödeme adımı teslimat ve fatura adresinin bölgesini (`ulke`, `il`?, `postaKodu`?) verir, vergi ona göre hesaplanır (kart 0213, `vergiAdresi`). `kupon` müşterinin yazdığı kupon kodudur (kart 0312, en çok 30 harf): uygulanır ya da geçmeme nedeni döner; kişi başı sınır burada sayılmaz (uç oturumsuzdur), ödeme ucunda sayılır.
- Servis: hesap `cekirdek/moduller/sepet/hesap.ts` (`sepetiHesapla`), gösterim `cekirdek/vitrin/sepet/veri.ts` (`sepetGorunumu`).
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar", "adet", "gosterim", "kargo", "vergiDokumu", "kupon"?, "yazili", "odemeyeGecilebilir" } }`. `kupon` kod verildiyse vardır: `{ "durum": "uygulandi", "kod", "tur", "yaziliIndirim", "yaziliKargoIndirimi"? }` ya da `{ "durum": "gecmedi", "kod", "neden", "yaziliKalan"? }` (nedenler `kuponRedNedenleri`, `cekirdek/kayitlar/kampanya.ts`); satırın `kuponDisi: "indirimli"`'si kuponun indirimdeki ürüne geçmediğini söyler. Satırın uyarıları `cekirdek/kayitlar/sepet.ts` kaydındadır (`fiyat-degisti`, `stok-azaldi`, `en-az`, `en-cok`, `tukendi`, `kaldirildi`).
- Hatalar: `dogrulama` (bozuk girdi, sınır dışı adet, fazla kalem), `istek-siniri` (`Retry-After` ile), `yetki` (sahte istek).

### POST /kapi/herkese-acik/stok-bildirimi

Üye olmayan müşteri tükenmiş birim (basit ürünün birimi ya da birleşim) için "stoğa gelince haber ver" talebi bırakır (eklenti, kart 0144, karar 0117). Birim stoğa girince e-postasına bir kez haber gider. Aynı e-posta aynı birime bekleyen talep olarak bir kez yazılır; ikinci istek de başarı alır (adresin kayıtlı olup olmadığı belli olmaz).

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "birim", "eposta", "robotCevabi" }` (`stokBildirimiTalebiSemasi`, `cekirdek/eklentiler/stoga-gelince-haber-ver/semalar.ts`).
- Servis: `cekirdek/eklentiler/stoga-gelince-haber-ver/servis.ts`. Robot cevabı veritabanına bakılmadan önce denetlenir.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `bulunamadi` (eklenti kapalı; birim yok, silinmiş ya da ürünün sayfası açılmıyor), `oturum-yok` (mağaza sahibi üye olmayanın talebini kapattı: `stokBildirimiUyeOlmayan`), `is-kurali` (`talep-alinamaz`: birim satılabilir ya da ürünün stok takibi kapalı), `robot-dogrulamasi`, `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/odeme

Üye olmayan müşteri ödeme adımında "Siparişi onayla"ya basar (kart 0213, karar 0140): ödeme oturumu açılır, sepetin takibi açık birimleri stok ayırma süresi kadar ayrılır (`stokAyirmaSuresi`), isterse hesap açılır. Havale ve kapıda ödemede sipariş aynı işlemde oturumdan kurulur, stok düşer, ayırma siparişe geçer (kart 0214, karar 0141). Tutar sunucuda hesaplanır, tarayıcıdan gelmez; vergi teslimat ve fatura adresinin bölgesiyle (`vergiAdresi`). Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "eposta", "hesap": { "ac": false } | { "ac": true, "sifre", "uyelikOnayi" }, "bilgiler": { "odemeYontemi", "teslimat", "fatura", "not"?, "onBilgilendirmeOnayi", "mesafeliSatisOnayi", "pazarlamaIzni" }, "kalemler", "robotCevabi", "onceki"?, "gorulenToplam"?, "kupon"?, "gorulenMetinler"? }` (`misafirOdemeGirdisi`, `cekirdek/moduller/odeme/semalar.ts`). `onceki` müşterinin bir önceki onayının oturumudur: yalnız üye olmayanın oturumuysa silinir, ayırması serbest kalır. `gorulenToplam` müşterinin özette gördüğü toplamdır (kuruş): sunucunun toplamından farklıysa `sepet-degisti`; tutar olarak kullanılmaz. `gorulenMetinler: { "on-bilgilendirme"?, "mesafeli-satis"? }` müşterinin pencerede okuduğu iki metnin özetidir (mağaza bilgileriyle dolu metnin SHA-256'sı, ödeme sayfasının verisinden; kart 0369): verilince sunucunun onaya yazacağı kopyanın özetiyle karşılaştırılır, farklı ya da eksikse `is-kurali` ile alanın kodu `metin-degisti` (`bilgiler.onBilgilendirmeOnayi`, `bilgiler.mesafeliSatisOnayi`) döner, hiçbir şey yazılmaz. Onaylar yasal metnin geçerli sürümünün kimliğiyle ve kopyasıyla yazılır. `odemeYontemi`: `{ "yontem": "havale" }`, `{ "yontem": "kapida-odeme", "secenek": "nakit" | "kart" }` ya da `{ "yontem": "kart" }` (kartla ödeme eklentisi, kart 0215).
- Servis: `cekirdek/moduller/odeme/servis.ts` (`onayla`). Robot cevabı veritabanına bakılmadan önce denetlenir.
- Başarılı (200): `{ "basarili": true, "veri": { "oturum", "siparis" } }` (`siparis` siparişin numarası). Kartla ödemede sipariş henüz yoktur: `{ "basarili": true, "veri": { "oturum", "yonlendir" } }`, `yonlendir` müşterinin gideceği ödeme kuruluşu sayfası; erişim çerezi yazılmaz; sipariş alındı sayfasının erişim çerezi (`siparis-erisim`, yalnız `/siparis-alindi` yoluna, `cekirdek/kapi/siparis-cerezi.ts`); hesap açıldıysa iki oturum çerezi.
- Hatalar: `oturum-yok` (üye olmadan alışveriş kapalı: `uyeOlmadanAlisveris`), `dogrulama` (şemaya uymayan girdi; `telefon-gerekli`, `telefon-bicimi`, `fatura-adresi-gerekli`, `vergi-numarasi-bicimi`, `vergi-numarasi-kontrol`, `ulke-teslimat-disi`, bölge ve adres kodları), `is-kurali` (`sepet-bos`, `sepet-degisti`: sepet ödemeye geçilemez ya da müşterinin görmediği bir değişiklik var; `yontem-kapali`: seçilen ödeme yöntemi ya da seçeneği sitede kapalı ya da havalenin banka hesabı yok; `yontem-ulasilamadi`: kartla ödeme başlatılamadı, ayırma bırakıldı; `kupon-gecmedi`: `kupon` alanında, sunucunun yeniden doğruladığı kupon geçmedi, `neden` ve en az tutarda `kalan` ile, kart 0312), `cakisma` (`stok-ayrildi`: birimin stoğu başka bir ödemede ayrılmış ya da yetmiyor, birimle; `kupon-sinir-doldu`, `kupon-kullanildi`, `kupon-gecersiz`: kuponun kullanımı ayrılırken sınır doldu ya da kupon kapandı; ya da hesap açılırken e-posta kayıtlı), `robot-dogrulamasi`, `istek-siniri` (`Retry-After` ile), `yetki` (sahte istek), tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/kartla-odeme/donus

Ödeme kuruluşu müşterinin tarayıcısını ödeme sayfasından geri gönderir (kartla ödeme eklentisi, kart 0215, karar 0142): form, başka siteden, yalnız belirteçle. Ödemenin sonucu kuruluşa imzalı sorguyla sorulur; tarayıcıdan gelen başka hiçbir bilgi kullanılmaz. Ödendiyse sipariş "hazırlanıyor" ve tahsilatla kurulur (ikinci dönüş aynı siparişi bulur). Ödeme alındı ama sipariş kurulamadıysa (stok yok, fiyat değişti) ödeme aynı gün iptal edilir. Eklenti kapalıyken de başlatılmış ödemeyi tamamlar. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `bildirim`. Dış kuruluşun dönüşü (`disKurulus`).
- Girdi: `{ "token" }` (form; `donusSemasi`, `cekirdek/eklentiler/kartla-odeme/semalar.ts`).
- Servis: `cekirdek/eklentiler/kartla-odeme/servis.ts` (`tamamla`).
- Başarılı (303): sipariş kurulduysa `Location: /siparis-alindi` ve erişim çerezi (`siparis-erisim`); yoksa `Location: /odeme?kart=<sonuç>`, sonuç `reddedildi`, `yarida-kaldi`, `stok-yok`, `sepet-degisti` ya da `bilinmiyor` (`odemeDonusSonuclari`, `cekirdek/kayitlar/odeme.ts`).
- Hatalar: `dogrulama` (belirteç yok ya da biçimsiz), `istek-siniri`, tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/kartla-odeme/bildirim

Ödeme kuruluşunun sunucudan bildirimi (iyzico'nun webhook'u, ödeme formu biçimi). İmzası `X-IYZ-SIGNATURE-V3` başlığıyla gizli anahtardan doğrulanır; tutarsa dönüşle aynı tamamlama çalışır: müşteri dönmese de sipariş kurulur. Aynı bildirim iki kez gelse de sipariş bir kez kurulur. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `bildirim`. Dış kuruluşun dönüşü (`disKurulus`).
- Girdi: `{ "token", "paymentConversationId", "iyziEventType"?, "iyziPaymentId"?, "status"? }` (JSON; `bildirimSemasi`).
- Servis: `cekirdek/eklentiler/kartla-odeme/servis.ts` (`tamamla`), imza `iyzico.ts` (`bildirimiDogrula`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `yetki` (imza yok ya da tutmuyor, anahtar yok), `dogrulama`, `istek-siniri`, tema demosunda `bulunamadi`.

### GET /kapi/herkese-acik/kartla-odeme/taksitler

Ürün sayfasının taksit penceresi: birimin bir adedinin vergi dahil tutarıyla bankalara göre taksitler, mağaza sahibinin en çok taksit sayısına kadar. Tablo ödeme kuruluşundan gelir (kart numarasız), tutarlar sitenin biçimiyle yazılıdır. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: `?birim=<kimlik>` (`taksitlerSemasi`).
- Servis: `cekirdek/eklentiler/kartla-odeme/servis.ts` (`taksitTablosu`).
- Başarılı (200): `{ "basarili": true, "veri": { "enCok", "bankalar": [{ "banka", "aile", "taksitler": [{ "sayi", "aylik", "toplam" }] }] } }`.
- Hatalar: `bulunamadi` (eklenti kapalı, anahtar yok, mağaza sahibi satırı göstermiyor, birim satılamıyor), `hizmet-kullanilamiyor` (kuruluşa ulaşılamadı), `dogrulama`, `istek-siniri`, tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/havale-bildirimi

Üye olmayan müşteri havaleyle ödediğini bildirir (kart 0214, karar 0141): sipariş numarası ve siparişteki e-postayla. Bildirim siparişe yazılır; bildirimli sipariş süre dolunca kendiliğinden iptal olmaz (kullanıcı kararı). Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "numara", "eposta", "gonderen", "hesap", "tutar", "odemeTarihi", "not"?, "robotCevabi" }` (`misafirHavaleBildirimiGirdisi`, `cekirdek/moduller/siparis/havale-bildirimi-semalari.ts`). `hesap` mağazanın banka hesaplarından birinin kimliği; `tutar` sitenin para biçimiyle yazılı ("1.399,60"); `odemeTarihi` `YYYY-AA-GG`.
- Servis: `cekirdek/moduller/siparis/servis.ts`. Robot cevabı veritabanına bakılmadan önce denetlenir.
- Başarılı (200): `{ "basarili": true, "veri": { "numara" } }`.
- Hatalar: `bulunamadi` (numara ile e-posta eşleşmedi; siparişin var olup olmadığı belli olmaz), `is-kurali` (`havale-beklemiyor`: sipariş havale değil ya da ödeme beklemiyor; `bildirim-siniri`: siparişe en çok 5 bildirim), `dogrulama` (`numara-bicimi`, `tutar-okunamadi`, `tarih-bicimi`, `tarih-gecersiz`: siparişten önceki ya da ileri tarih, `hesap-yok`), `robot-dogrulamasi`, `istek-siniri`, `yetki` (sahte istek), tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/siparis-takibi

Üye olmayan müşteri siparişini numara ve siparişteki e-postayla bulur (kart 0238, karar 0150). Eşleşirse takip çerezi (`siparis-takip`, HttpOnly, Secure, 30 dakika) iki yola yazılır: takip sayfasının yolu `/siparis-takibi` ve takip uçlarının yolu `/kapi/herkese-acik/siparis-takibi` (kart 0239, karar 0151: tarayıcı çerezi yalnız yolunun altına gönderir; talep, iptal ve kapatma uçları anahtarı buradan okur); veritabanında anahtarın özeti durur. Takip sayfası siparişi bu çerezle kısaltılmış adresle gösterir (karar 0145). Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "numara", "eposta", "robotCevabi" }` (`siparisTakibiGirdisi`, `cekirdek/moduller/siparis/takip-semalari.ts`). Numara büyük ya da küçük harfle, boşluklu yazılabilir; e-posta harf büyüklüğü ayrımsız karşılaştırılır.
- Servis: `cekirdek/moduller/siparis/musteri.ts` (`takipBaslat`). Robot cevabı veritabanına bakılmadan önce denetlenir.
- Başarılı (200): `{ "basarili": true, "veri": { "numara" } }` ve takip çerezi.
- Hatalar: `bulunamadi` (numara ile e-posta eşleşmedi ya da siparişin kişisel bilgileri silinmiş; siparişin var olup olmadığı belli olmaz), `dogrulama` (`numara-bicimi`, e-posta), `robot-dogrulamasi`, `istek-siniri`, `yetki` (sahte istek), tema demosunda `bulunamadi`.

### DELETE /kapi/herkese-acik/siparis-takibi

Takibi kapatır (kart 0238): ortak bilgisayarda bakan müşteri "Başka bir sipariş sorgula"ya basınca çerezdeki anahtarın satırı silinir, takip çerezi silinir. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: yok (`z.strictObject({})`); anahtar takip çerezinden okunur.
- Servis: `cekirdek/moduller/siparis/musteri.ts` (`takipKapat`).
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve iki yolda süresi sıfır takip çerezi. Anahtar yoksa ya da bozuksa da başarılıdır.
- Hatalar: `istek-siniri`, `yetki` (sahte istek), tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/siparis-takibi/iade-talebi

Üye olmayan müşteri takip ettiği siparişte iade talebi açar (kart 0239, karar 0151). Sipariş yalnız takip çerezindeki anahtarla bulunur; anahtar yoksa, süresi dolduysa ya da girdideki numara anahtarın siparişi değilse bulunamadı. Kurallar üye ucuyla aynıdır. Robot cevabı veritabanına bakmadan önce denetlenir. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "numara", "kalemler": [{ "sira", "adet" }], "neden", "aciklama"?, "robotCevabi" }` (`takipIadeTalebiGirdisi`, `cekirdek/moduller/siparis/iade-talebi-semalari.ts`).
- Servis: `cekirdek/moduller/siparis/iade-talebi.ts` (`talepAc`); geçmişe "uye-olmayan-musteri" adıyla yazılır.
- Başarılı (200): `{ "basarili": true, "veri": { "numara", "talep" } }`.
- Hatalar: üye ucuyla aynı, ek olarak `robot-dogrulamasi`, `yetki` (sahte istek), tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/siparis-takibi/iptal

Üye olmayan müşteri takip ettiği siparişi, ayar izin veriyorsa, kendisi iptal eder (kart 0239). Sipariş takip anahtarıyla bulunur; kurallar üye ucuyla aynıdır. Robot cevabı önce denetlenir. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "numara", "gorulenDurum", "robotCevabi" }` (`takipIptaliGirdisi`).
- Servis: `iade-talebi.ts` (`musteriIptali`) → `iade.ts` (`iadeYap`).
- Başarılı (200): `{ "basarili": true, "veri": { "numara", "durum", "iade" } }`.
- Hatalar: üye ucuyla aynı, ek olarak `robot-dogrulamasi`, `yetki` (sahte istek), tema demosunda `bulunamadi`.

### POST /kapi/herkese-acik/musteri-giris

Şifre doğruysa müşteri oturumu açar. Müşterinin iki aşamalı girişi yoktur.

- İzin: `herkese-acik`. Sınır: `siki`. Ayrıca yanlış denemeler hesap ve bağlantı başına sayılır (`girisDenemeSiniri`, `cekirdek/kayitlar/oturum.ts`).
- Girdi: `{ "eposta", "sifre" }` (`girisSemasi`, `cekirdek/moduller/oturum/semalar.ts`).
- Servis: `cekirdek/moduller/musteri/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve iki oturum çerezi.
- Hatalar: `giris-hatasi` (yanlış e-posta ya da şifre), `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/musteri-cikis

Müşteri oturumunu kapatır, çerezleri siler. Süresi dolmuş oturumun çerezleri de silinsin diye izin istemez.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi: yok. Oturum yoksa da 200 döner.
- Servis: `cekirdek/moduller/oturum/giris.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve çerezleri silen başlıklar.

### POST /kapi/herkese-acik/musteri-sifre-sifirlama

Şifre yenileme bağlantısı ister. Kayıtlı olsa da olmasa da cevap aynıdır, her cevap en az aynı süreyi bekler; süre farkının sınırı karar 0052'de yazılı.

- İzin: `herkese-acik`. Sınır: `siki`. Ayrıca hesap başına 15 dakikalık ve günlük e-posta sınırı vardır (`sifreSifirlamaAyari`), dolunca cevap yine aynıdır.
- Girdi: `{ "eposta", "robotCevabi" }` (`sifirlamaIstekSemasi`, `cekirdek/moduller/oturum/semalar.ts`).
- Servis: `cekirdek/moduller/oturum/sifre-sifirlama.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `robot-dogrulamasi`, `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/musteri-sifre-yenile

Bağlantıdaki anahtarla yeni şifre belirler, bağlantıyı harcar, bütün oturumları kapatır, "şifreniz değişti" e-postasını kuyruğa koyar. Oturum açmaz (karar 0052).

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "anahtar", "sifre" }` (`sifreYenileSemasi`).
- Servis: `cekirdek/moduller/oturum/sifre-sifirlama.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `is-kurali` (geçersiz, kullanılmış ya da süresi dolmuş bağlantı), `istek-siniri` (`Retry-After` ile), `dogrulama` (kısa şifre gibi; bağlantı harcanmaz), `yetki` (sahte istek).

### POST /kapi/herkese-acik/yonetici-sifre-sifirlama

Müşterinin ucuyla aynı, yönetici hesaplarında çalışır.

- İzin: `herkese-acik`. Sınır: `siki`. Hesap başına e-posta sınırı aynıdır.
- Girdi: `{ "eposta", "robotCevabi" }` (`sifirlamaIstekSemasi`).
- Servis: `cekirdek/moduller/oturum/sifre-sifirlama.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `robot-dogrulamasi`, `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/yonetici-sifre-yenile

Müşterinin ucuyla aynı. Ayrıca yarım kalmış giriş adımlarını siler, değişiklik kaydına yazar. İki aşamalı girişe dokunmaz: yönetici yine kod girer (karar 0052).

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "anahtar", "sifre" }` (`sifreYenileSemasi`).
- Servis: `cekirdek/moduller/oturum/sifre-sifirlama.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `is-kurali` (geçersiz, kullanılmış ya da süresi dolmuş bağlantı), `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek).

### POST /kapi/herkese-acik/yonetici-davet-oku

Ekibe davetin kabul sayfası bağlantının davetini okur (kart 0275, karar 0179): davet edilen e-posta, roller ve ad (yalnız kurulumda hazırlanan mağaza sahibi davetinde, formda hazır gelir; panelin davetinde `null`, kart 0350, karar 0212). Davet bekliyor (kullanılmamış, geri alınmamış, süresi dolmamış) ve daveti gönderenin hesabı açık olmalıdır. Robot sorusu yoktur: anahtar 32 bayt rastgeledir. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "anahtar" }` (`davetOkuSemasi`).
- Servis: `cekirdek/moduller/ekip/davet.ts` (`davetiOku`).
- Başarılı (200): `{ "basarili": true, "veri": { "eposta", "roller": ["gorevli"] } }`.
- Hatalar: `is-kurali` (geçersiz, kullanılmış, süresi dolmuş ya da geri alınmış bağlantı, hepsi aynı), `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek), `bulunamadi` (tema demosunda).

### POST /kapi/herkese-acik/yonetici-davet-kabul

Daveti kabul eder (kart 0275, karar 0179): yönetici hesabı davetin e-postası, verilen ad ve şifre ve davetin rolleriyle açılır, bağlantı harcanır; iki aşamalı girişin kurulumu için ara adım açılır ve çerezine yazılır (`__Host-yonetici-giris-adimi`). Oturum açılmaz: ekran kurulum sayfasına geçer (karar 0044). Aynı anda iki kabulden biri geçer. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `siki`.
- Girdi: `{ "anahtar", "ad", "sifre" }` (`davetKabulSemasi`).
- Servis: `cekirdek/moduller/ekip/davet.ts` (`davetiKabulEt`).
- Başarılı (200): `{ "basarili": true, "veri": { "sonraki": "kurulum" } }`.
- Hatalar: `is-kurali` (geçersiz bağlantı, `davetiOku` ile aynı; `hesap-var`: e-postayla açık bir hesap var, davet harcanmaz), `istek-siniri` (`Retry-After` ile), `dogrulama`, `yetki` (sahte istek), `bulunamadi` (tema demosunda).

### GET /kapi/herkese-acik/siparis-takibi/fatura

Takip edilen siparişin faturasının PDF'i (kart 0268, karar 0170). Sipariş yalnız takip çerezindeki anahtarla bulunur (çerez takip uçlarının yoluna da yazılır); robot sorusu yoktur, anahtar numara ve e-postayla robot korumalı uçtan alınmıştır. Tema demosunda kapalıdır.

- İzin: `herkese-acik`. Sınır: `genel`.
- Girdi (sorgu): `numara` (`siparisAyrintisiSemasi`).
- Servis: `cekirdek/moduller/siparis/fatura.ts` (`dosyaOku`).
- Başarılı (200): PDF dosyası, indirilecek dosya olarak: `Content-Disposition: attachment; filename="fatura-<numara>.pdf"`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cache-Control: private, no-store`, `nosniff`.
- Hatalar: `bulunamadi` (takip anahtarı yok ya da süresi dolmuş, başka numara, dosyasız fatura), `dogrulama`, `istek-siniri`.

## Müşteri

### GET /kapi/musteri/hesabim

Müşterinin kendi hesabını döner. Kart 0187'ye kadar vitrin oturumu buradan soruyordu; bugün vitrin `GET /kapi/herkese-acik/hesap-durumu` ile sorar, girişsiz ziyaretçinin konsoluna 401 düşmez. Uç, müşteri girişi isteyen öteki istemciler için kalır.

- İzin: `musteri.kendi-hesabi.gor`. Sınır: `genel`.
- Girdi: yok. Kimlik yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/musteri/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "eposta": "..." } }`, gerekirse yenilenen oturum çerezleri.
- Hatalar: `oturum-yok`.

### GET /kapi/musteri/hesap-bilgileri

Hesap bilgileri ekranının verisi (kart 0237): e-posta ve kampanya izninin bugünkü hâli (en yeni onay satırı).

- İzin: `musteri.kendi-hesabi.gor`. Sınır: `genel`.
- Girdi: yok (`hesapBilgileriSemasi`, `cekirdek/moduller/musteri/semalar.ts`). Kimlik yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/musteri/servis.ts` (`hesapBilgileri`).
- Başarılı (200): `{ "basarili": true, "veri": { "eposta": "...", "pazarlamaIzni": true | false } }`.
- Hatalar: `oturum-yok`.

### POST /kapi/musteri/pazarlama-izni

Kampanya iznini verir ya da geri alır (kart 0237). Onaylar değiştirilemez, yeni satır yazılır (karar 0051); izin zaten istenen hâldeyse satır yazılmaz.

- İzin: `musteri.kendi-hesabi.degistir`. Sınır: `genel`.
- Girdi: `{ "verildi": true | false }` (`pazarlamaIzniSemasi`). Kimlik yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/musteri/servis.ts` (`pazarlamaIzniniDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": { "verildi": true | false } }`.
- Hatalar: `dogrulama`, `oturum-yok`.

### POST /kapi/musteri/sifre-degistir

Müşteri şifresini değiştirir (kart 0237). Şu anki şifre girişle aynı deneme sınırıyla doğrulanır. Şifre değişince hesabın bütün oturumları kapanır, bu cihaz için yeni oturum çerezi yazılır, müşteriye "şifreniz değişti" e-postası gider.

- İzin: `musteri.kendi-hesabi.degistir`. Sınır: `siki`.
- Girdi: `{ "mevcutSifre", "yeniSifre" }` (`sifreDegistirSemasi`). Kimlik yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/musteri/servis.ts` (`musteriSifreDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": {} }` ve yeni oturum çerezleri.
- Hatalar: `dogrulama` (`mevcutSifre` alanında `sifre-yanlis`; yeni şifre kurala uymuyor), `oturum-yok`, `istek-siniri` (deneme sınırı).

### GET /kapi/musteri/adresler

Müşterinin adres defteri (kart 0237, karar 0149): önce varsayılan teslimat adresi, sonra en yeni. Hesabım'ın Adreslerim ekranı ve ödeme adımının kayıtlı adres seçimi kullanır.

- İzin: `musteri.kendi-adresleri.gor`. Sınır: `genel`.
- Girdi: yok (`adreslerSemasi`, `cekirdek/moduller/musteri/adres-semalari.ts`). Kimlik yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/musteri/adres.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "adresler": [{ "kimlik", "baslik", "teslimat": { "ad", "soyad", "telefon"?, "adres": { "ulke", "il"?, "ilce"?, "adres", "postaKodu"? } }, "varsayilanTeslimat", "varsayilanFatura" }, ...] } }`.
- Hatalar: `oturum-yok`.

### POST /kapi/musteri/adres

Yeni adres (kart 0237, karar 0149). Varsayılanı olmayan türde ilk adres o türde varsayılan olur; işaretlenen tür öncekini bırakır.

- İzin: `musteri.kendi-adresleri.degistir`. Sınır: `genel`.
- Girdi: `{ "baslik", "teslimat", "varsayilanTeslimat", "varsayilanFatura" }` (`adresEkleSemasi`; teslimat ödeme adımının şemasıyla).
- Servis: `cekirdek/moduller/musteri/adres.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "adresler": [...] } }`: güncel liste.
- Hatalar: `dogrulama` (şema; `teslimat.telefon` alanında `telefon-gerekli`, `teslimat.adres.ulke` alanında `ulke-teslimat-disi`), `oturum-yok`, `is-kurali` (`adres-siniri`: kayıtlı adres sayısı sınırda).

### POST /kapi/musteri/adres-degistir

Adresin bütün alanlarını yeniden yazar (kart 0237). İşareti kaldırılan varsayılan tür boş kalır.

- İzin: `musteri.kendi-adresleri.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "baslik", "teslimat", "varsayilanTeslimat", "varsayilanFatura" }` (`adresDegistirSemasi`).
- Servis: `cekirdek/moduller/musteri/adres.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "adresler": [...] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `bulunamadi` (`adres-yok`: adres yok ya da başka müşterinin).

### POST /kapi/musteri/adres-sil

Adresi kalıcı siler (kart 0237, karar 0149). Varsayılan adres silinince kalanların en yenisi o türde varsayılan olur. Siparişlerdeki adres değişmez.

- İzin: `musteri.kendi-adresleri.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`adresSilSemasi`).
- Servis: `cekirdek/moduller/musteri/adres.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "adresler": [...] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `bulunamadi` (`adres-yok`).

### POST /kapi/musteri/adres-varsayilan

"Varsayılan yap" (kart 0237): adres verilen türlerde varsayılan olur, önceki varsayılan bırakılır.

- İzin: `musteri.kendi-adresleri.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "turler": ["teslimat" | "fatura", ...] }` (`adresVarsayilanSemasi`).
- Servis: `cekirdek/moduller/musteri/adres.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "adresler": [...] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `bulunamadi` (`adres-yok`).

### GET /kapi/musteri/yorum-izni

Müşteri bu ürüne yorum yazabilir mi (kart 0139, karar 0109). Ürün sayfasındaki "Yorum yaz" düğmesi formu açmadan önce sorar: sayfa çizilirken müşterinin oturumu okunamaz.

- İzin: `yorum.kendi.yaz`. Sınır: `genel`.
- Girdi: adres parametresi `urun` (ürünün kimliği; `yorumIzniSemasi`, `cekirdek/moduller/yorum/semalar.ts`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/yorum/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "izin": "yazabilir" | "satin-alma-gerekli" | "yorum-yazildi" } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `bulunamadi` (`urun-yok`: ürün yok ya da sayfası açılmıyor).

### POST /kapi/musteri/yorum

Müşterinin ürüne yorumu (kart 0139, karar 0109). Yorum onay bekler; mağaza onaylayınca yayınlanır. Görünen ad kayda kısaltılmış girer ("Ayşe Y."). Bir müşteri bir ürüne bir yorum yazar.

- İzin: `yorum.kendi.yaz`. Sınır: `siki`.
- Girdi: `{ "urun", "puan", "baslik"?, "metin", "ad", "robotCevabi" }` (`yorumGirdisi`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/yorum/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (şemaya uymayan girdi; `metin-gecersiz`), `robot-dogrulamasi`, `oturum-yok`, `bulunamadi` (`urun-yok`), `is-kurali` (`satin-alma-gerekli`: "Yalnız satın alanlar yorum yapabilir" açık ve müşteri ürünü satın almamış), `cakisma` (`yorum-yazildi`: müşterinin bu ürüne yorumu var), `istek-siniri`.

### GET /kapi/musteri/favoriler

Müşterinin favorileri (kart 0140, karar 0110). Vitrin girişli müşterinin favori durumunu sayfa yüklemesi başına bir kez, hesap durumundan sonra sorar; bütün favori düğmeleri cevabı paylaşır.

- İzin: `favori.kendi.gor`. Sınır: `genel`.
- Girdi: yok (`favorilerSemasi`, `cekirdek/moduller/favori/semalar.ts`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/favori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "favoriler": ["<ürün kimliği>", ...] } }`: yalnız vitrinde sayfası açılan ürünler, en yeni önce.
- Hatalar: `oturum-yok`.

### POST /kapi/musteri/favori

Ürünü favorilere ekler ya da çıkarır (kart 0140, karar 0110). Zaten favorideki ürünü eklemek ve favoride olmayanı çıkarmak bir şey değiştirmez.

- İzin: `favori.kendi.degistir`. Sınır: `genel`.
- Girdi: `{ "urun", "favoride" }` (`favoriSemasi`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/favori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "favoriler": [...] } }`: güncel liste.
- Hatalar: `dogrulama`, `oturum-yok`, `bulunamadi` (`urun-yok`: eklenen ürün yok ya da sayfası açılmıyor), `is-kurali` (`favori-siniri`: favori sayısı sitenin sınırında).

### POST /kapi/musteri/favori-birlestir

Üye olmayan müşterinin tarayıcısındaki listeyi giriş ya da kayıttan sonra hesabına birleştirir (kart 0140, karar 0110). Hesapta olan ürün ikinci kez eklenmez; sayfası açılmayan ürün atlanır; sınıra sığmayanlar (tarayıcıdaki en eskiler) eklenmez.

- İzin: `favori.kendi.degistir`. Sınır: `genel`.
- Girdi: `{ "urunler": ["<ürün kimliği>", ...] }`, en yeni önce, en çok 100 (`favoriBirlestirSemasi`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/favori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "favoriler": [...], "sigmayan": 0 } }`.
- Hatalar: `dogrulama`, `oturum-yok`.

### POST /kapi/musteri/odeme

Giriş yapmış müşterinin ödeme adımı (kart 0213, karar 0140): herkese açık ödeme ucuyla aynı, oturum ve sipariş müşterinin hesabına açılır (kart 0214). E-posta hesabındandır; pazarlama izni işaretlenirse hesabın onaylarına da yeni satır olarak yazılır (işaretsiz bırakmak var olan izni geri almaz).

- İzin: `odeme.kendi.baslat`. Sınır: `siki`.
- Girdi: `{ "bilgiler", "kalemler", "robotCevabi", "onceki"?, "gorulenToplam"?, "kupon"?, "gorulenMetinler"?, "adresiKaydet"? }` (`uyeOdemeGirdisi`). `gorulenMetinler` üye olmayanın ucundaki gibidir (`metin-degisti`). `adresiKaydet: { "baslik" }` verilirse teslimat adresi bu adla müşterinin adres defterine oturumla aynı işlemde yazılır; sınır doluysa ya da aynı adres kayıtlıysa yazılmaz, ödeme durmaz (kart 0237). Müşterinin kimliği yalnız kapıdan gelir; `onceki` müşterinin kendi oturumuysa ya da üye olmadan açılmış oturumsa (aynı sekmede giriş yapıp yeniden onaylayan müşteri) silinir, başka üyeninki silinmez.
- Servis: `cekirdek/moduller/odeme/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "oturum", "siparis" } }` ve sipariş alındı sayfasının erişim çerezi; kartla ödemede `{ "oturum", "yonlendir" }` (kart 0215), çerezsiz.
- Hatalar: herkese açık ödeme ucunun hataları (hesap açma ve `uyeOlmadanAlisveris` dışında), `oturum-yok`.

### POST /kapi/musteri/havale-bildirimi

Giriş yapmış müşteri kendi havale siparişi için ödediğini bildirir (kart 0214, karar 0141). Kurallar herkese açık uçla aynıdır; e-posta istenmez, sipariş yalnız müşterinin kendi hesabınınsa bulunur. Robot sorusu sorulmaz.

- İzin: `siparis.kendi.havale-bildir`. Sınır: `siki`.
- Girdi: `{ "numara", "gonderen", "hesap", "tutar", "odemeTarihi", "not"? }` (`uyeHavaleBildirimiGirdisi`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/siparis/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "numara" } }`.
- Hatalar: `bulunamadi` (sipariş yok ya da başka hesabın), `is-kurali` (`havale-beklemiyor`, `bildirim-siniri`), `dogrulama`, `oturum-yok`, `istek-siniri`.

### POST /kapi/musteri/iade-talebi

Giriş yapmış müşteri kendi siparişinde iade talebi açar (kart 0239, karar 0151). Talep yalnız teslim edilmiş ya da kısmen iade edilmiş siparişte, teslimden sonra iade talebi süresi (site ayarı `iadeTalebiSuresi`, gün; veritabanının saatiyle, son an kapalıdır) içinde açılır. Bir siparişte aynı anda en çok bir bekleyen talep olur. İade edilmiş ya da iadesi bekleyen adet ve onaylanmış ama iadesi yapılmamış talepteki adet istenemez; reddedilen talebin adedi yeniden istenebilir. Talep tutar belirlemez; geçmişe "iade-talebi-alindi" yazılır, siparişin durumu değişmez.

- İzin: `siparis.kendi.iade-talebi`. Sınır: `siki`.
- Girdi: `{ "numara", "kalemler": [{ "sira", "adet" }], "neden", "aciklama"? }` (`iadeTalebiFormuSemasi`). Neden müşterinin nedenlerindendir (`musteriIadeNedenleri`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/siparis/iade-talebi.ts` (`talepAc`).
- Başarılı (200): `{ "basarili": true, "veri": { "numara", "talep" } }`.
- Hatalar: `bulunamadi` (sipariş yok ya da başka hesabın), `is-kurali` (`talebe-kapali`: teslim edilmemiş; `sure-doldu`), `cakisma` (`talep-bekliyor`), `dogrulama` (alan `kalemler`: `kalem-yok`; alan `kalemler.<sıra>`: `kalem-yok`, `adet-fazla`), `oturum-yok`, `istek-siniri`.

### POST /kapi/musteri/siparis-iptali

Giriş yapmış müşteri kendi siparişini, "Müşterinin kendi iptali" ayarı (`musteriIptali`) izin veriyorsa, iptal eder (kart 0239). İptal kart 0235'in akışıdır (`iadeYap`, kaynak "musteri"): bütün ürünler stoğa döner, geçmişe "musteri-iptali" yazılır, kartla ödenmişse para kuruluştan döner (iade "bekliyor" kalabilir). Ödemesi alınmış ve parası kuruluştan dönmeyen sipariş (havale, "ödeme alındı") iptal edilmez (kullanıcı kararı). Ayar ve ödeme kuralı siparişin kilidi altında denetlenir.

- İzin: `siparis.kendi.iptal`. Sınır: `siki`.
- Girdi: `{ "numara", "gorulenDurum" }` (`musteriIptaliSemasi`).
- Servis: `iade-talebi.ts` (`musteriIptali`) → `iade.ts` (`iadeYap`).
- Başarılı (200): `{ "basarili": true, "veri": { "numara", "durum", "iade": "tamamlandi" | "bekliyor" | "basarisiz" } }`.
- Hatalar: `bulunamadi`, `cakisma` (`durum-degisti`, `iade-bekliyor`), `is-kurali` (`gecis-yok`; `iptal-kapali`: ayar ya da durum izin vermiyor; `iptal-magazadan`: ödeme alınmış, para elle döner), `oturum-yok`, `istek-siniri`.

### GET /kapi/musteri/son-teslimat

Giriş yapmış müşterinin en son siparişinin teslimat bilgisi (kart 0214, karar 0141): ödeme adımı onu "Son siparişimdeki adresi kullan" ile önerir.

- İzin: `odeme.kendi.baslat`. Sınır: `genel`.
- Girdi: yok. Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/moduller/siparis/servis.ts` (`sonTeslimat`).
- Başarılı (200): `{ "basarili": true, "veri": { "teslimat": { "ad", "soyad", "telefon"?, "adres" } | null } }`. Siparişi yoksa `null`.
- Hatalar: `oturum-yok`, `istek-siniri`.

### POST /kapi/musteri/stok-bildirimi

Giriş yapmış müşteri tükenmiş birim için "stoğa gelince haber ver" talebi bırakır (eklenti, kart 0144, karar 0117). E-posta müşterinin hesabındandır, girdiden alınmaz. Kurallar herkese açık uçla aynıdır; robot sorusu sorulmaz.

- İzin: `stok-bildirimi.kendi.iste`. Sınır: `genel`.
- Girdi: `{ "birim" }` (`uyeStokBildirimiTalebiSemasi`). Müşterinin kimliği yalnız kapıdan gelir.
- Servis: `cekirdek/eklentiler/stoga-gelince-haber-ver/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `bulunamadi` (eklenti kapalı; birim yok, silinmiş ya da ürünün sayfası açılmıyor), `is-kurali` (`talep-alinamaz`), `oturum-yok`, `dogrulama`, `istek-siniri`.

### GET /kapi/musteri/siparis-faturasi

Giriş yapmış müşterinin kendi siparişinin faturasının PDF'i (kart 0268, karar 0170). Sipariş yalnız kendi hesabıyla verilmişse bulunur; kimlik yalnız kapıdan gelir.

- İzin: `siparis.kendi.fatura`. Sınır: `genel`.
- Girdi (sorgu): `numara` (`siparisAyrintisiSemasi`).
- Servis: `cekirdek/moduller/siparis/fatura.ts` (`dosyaOku`).
- Başarılı (200): PDF dosyası, indirilecek dosya olarak (`GET /kapi/herkese-acik/siparis-takibi/fatura` ile aynı başlıklar).
- Hatalar: `bulunamadi` (başka müşterinin, üye olmadan verilmiş, dosyasız ya da olmayan sipariş), `dogrulama`, `oturum-yok`, `istek-siniri`.

## Yönetici

Yönetici uçları iki aşamalı girişten geçmiş oturum ister. Girişsiz istek `oturum-yok`, izni olmayan rol `yetki` alır.

### GET /kapi/yonetici/odeme-yontemleri

Panelin ödeme yöntemleri ve banka hesapları ekranlarının verisi (kart 0214, karar 0141): kayıttaki bütün yöntemler ayarın sırasıyla ve açık olup olmadıklarıyla (listede olmayan kapalı ve sonda), kapıda ödemenin seçenekleri, havalenin iptal süresi (gün) ve banka hesapları.

- İzin: `odeme-yontemi.gor`. Sınır: `genel`.
- Girdi: yok.
- Servis: `cekirdek/moduller/odeme/yontemler.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "yontemler": [{ "kod", "acik" }], "kapidaOdemeSecenekleri", "havaleIptalSuresi", "bankaHesaplari": [{ "kimlik", "banka", "sahip", "iban" }] } }`.

### POST /kapi/yonetici/odeme-yontemleri

Yöntemleri, sıralarını, kapıda ödemenin seçeneklerini ve havalenin iptal süresini birlikte kaydeder. Her değişen ayar değişiklik kaydına girer (`magaza-ayari.degisti`); aynı kalan girmez.

- İzin: `odeme-yontemi.degistir` (yalnız mağaza sahibi, kullanıcı kararı). Sınır: `genel`.
- Girdi: `{ "yontemler": [{ "kod", "acik" }], "kapidaOdemeSecenekleri", "havaleIptalSuresi" }` (`odemeYontemleriSemasi`, `cekirdek/moduller/odeme/yontem-semalari.ts`). Liste kayıttaki her yöntemi bir kez taşır; süre gün olarak yazılıdır.
- Başarılı (200): GET ile aynı veri.
- Hatalar: `dogrulama` (şemadan zod'un koduyla: boş seçenek listesi `kapidaOdemeSecenekleri` alanında `too_small`, tekrarlı seçenek ve yöntem listesi `custom`, boş süre `too_small`; kapı şemanın kendi iletisini taşımaz, kart 0285; alanın koduyla `en-az-bir-yontem`: müşterinin kullanabileceği yöntem kalmıyor, banka hesabı olmayan havale sayılmaz; `gun-gecersiz`; hiçbir ayar değişmez), `yetki`.

Ekran sıralamayı bu uçla değil, aşağıdaki sıralama ucuyla hemen kaydeder (kart 0224, karar 0144); bu uç sırayı yine kabul eder.

### POST /kapi/yonetici/odeme-yontemleri-sirala

Yalnız yöntemlerin sırasını kaydeder (kart 0224, karar 0144). Açık-kapalı bilgisi, kapıda ödemenin seçenekleri ve iptal süresi kayıtlı hâliyle kalır. Sitede görünmeyen yöntemin kayıtlı satırı sona korunur. Değişiklik kaydına girer (`magaza-ayari.degisti`); aynı sıra girmez.

- İzin: `odeme-yontemi.degistir`. Sınır: `genel`.
- Girdi: `{ "sira": [kod] }` (`odemeYontemleriSiralamaSemasi`): ekranın gördüğü bütün yöntemlerin kodu yeni sırasıyla.
- Başarılı (200): GET ile aynı veri.
- Hatalar: `cakisma` (`liste-degisti`: eksik, fazla ya da tekrarlı liste; sitedeki yöntemler değişti), `yetki`.

### POST /kapi/yonetici/banka-hesabi-ekle

Havalenin banka hesaplarına hesap ekler; numara IBAN olarak doğrulanır (`cekirdek/bolgeler/iban.ts`) ve boşluksuz saklanır.

- İzin: `odeme-yontemi.degistir`. Sınır: `genel`.
- Girdi: `{ "banka", "sahip", "iban" }` (`bankaHesabiSemasi`).
- Başarılı (200): GET ile aynı veri.
- Hatalar: `dogrulama` (alan `iban`: `iban-bicimi`, `iban-ulke`, `iban-uzunluk`, `iban-kontrol`, `iban-ayni`), `is-kurali` (`hesap-siniri`), `yetki`.

### POST /kapi/yonetici/banka-hesabi-degistir

- İzin: `odeme-yontemi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "banka", "sahip", "iban" }` (`bankaHesabiDegisikligiSemasi`).
- Başarılı (200): GET ile aynı veri.
- Hatalar: `bulunamadi`, ekleme ucunun `dogrulama` kodları, `yetki`.

### POST /kapi/yonetici/banka-hesabi-sil

- İzin: `odeme-yontemi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }`.
- Başarılı (200): GET ile aynı veri. Son hesap silinince havale ödeme adımında görünmez.
- Hatalar: `bulunamadi`, `is-kurali` (`son-yontem`: son hesap ve müşterinin kullanabileceği başka yöntem yok), `yetki`.

### POST /kapi/yonetici/banka-hesaplari-sirala

- İzin: `odeme-yontemi.degistir`. Sınır: `genel`.
- Girdi: `{ "sira": [kimlik] }`: ekranın gördüğü bütün hesaplar yeni sırasıyla.
- Başarılı (200): GET ile aynı veri.
- Hatalar: `cakisma` (`liste-degisti`: eksik, fazla ya da tekrarlı liste; arada hesap eklendi ya da silindi), `yetki`.

### GET /kapi/yonetici/siparisler

Panelin sipariş listesinin bir sayfası (kart 0234, karar 0145; kart 0258'de liste motoruna taşındı). Girdi ve yanıt panel sayfasınınkiyle aynıdır: liste tanımı (`siparisListesiTanimi`, `cekirdek/yonetim-paneli/siparisler/liste-tanimi.ts`) ve `siparisListesiVerisi` (`veri.ts`). Ekran aranan metni buraya gönderir, adrese yazmaz. Sayfa başına satır mağaza sahibinin `panelSayfaBoyu` ayarıdır. Aranan metin numara, e-posta ya da ad soyadda aranır (harf ayrımsız, `%` ve `_` joker değildir). Sekme sayıları ödeme yöntemi, tarih ve kargo firması süzgeçlerine uyar, aranan metinden ve durum süzgecinden bağımsızdır. `havaleBildirildi` yalnız ödeme bekleyen ve bildirimi olan siparişte doğrudur; `iadeTalebi` bekleyen iade talebi olan siparişte (kart 0239), `iadeBekliyor` sonucu beklenen iadesi olan siparişte, `talepOnaylandi` onaylanmış ve iadesi yapılmamış talebi olan (iadesi bitmemiş, iptal edilmemiş) siparişte, `iadeBasarisiz` son iadesi başarısız olan siparişte doğrudur (kart 0267). Tarih süzgeci siparişin oluşturulduğu günü sitenin saat dilimiyle sayar, iki uç dahil; hazır aralık isteğin geldiği güne göre çözülür (karar 0169).

- İzin: `siparis.gor`. Sınır: `genel`.
- Girdi (sorgu, `listeUcuSemasi`, `cekirdek/yonetim-paneli/liste/tanim.ts`): `durum` (`siparisDurumlari` ya da `bakilacak`: bildirilmiş havale, bekleyen iade talebi, sonucu beklenen iade, onaylanmış ve iadesi yapılmamış talep ya da başarısız iade), `tarih` (`bugun`, `son-7-gun`, `son-30-gun` ya da `YYYY-AA-GG_YYYY-AA-GG`, bir ucu boş olabilir), `odeme` (virgülle `siparisOdemeYontemleri`), `kargo` (virgülle, her biri ayrıca kodlanmış firma adı, en çok 50, her biri en çok 60 harf), `ara`, `sirala` (`siparisListesiSiralamalari`, varsayılan `en-yeni`), `sayfa`. Tanınmayan alan ya da değer `dogrulama` alır. Sınır dışı sayfa son sayfaya çekilir.
- Servis: `cekirdek/moduller/siparis/yonetim.ts` (`liste`).
- Başarılı (200): `{ "satirlar": [{ "numara", "durum", "zaman", "musteri", "uye", "odeme": { "yontem", "secenek" }, "tutar", "havaleBildirildi", "iadeTalebi", "iadeBekliyor", "talepOnaylandi", "iadeBasarisiz" }], "toplam", "sayfa", "sayfaSayisi", "sayfaBoyu", "sekmeSayilari": { "": hepsi, "<durum>": sayı, "bakilacak": sayı } }`. Zaman ve tutar sitenin biçimiyle yazıdır; müşteri kısa addır ("Deniz Y."), kişisel bilgisi silinmiş siparişte boştur.
- Hatalar: `dogrulama`, `yetki`.

### GET /kapi/yonetici/musteriler

Panelin müşteri listesinin bir sayfası (kart 0271, karar 0173). Yalnız üyeler (silinmiş hesap yok); üye olmadan verilen sipariş hiçbir müşteriye sayılmaz. Girdi ve yanıt panel sayfasınınkiyle aynıdır: liste tanımı (`musteriListesiTanimi`, `cekirdek/yonetim-paneli/musteriler/liste-tanimi.ts`) ve `musteriListesiVerisi` (`veri.ts`). Ekran aranan metni buraya gönderir, adrese yazmaz. Aranan metin e-postada ve adda aranır (harf ayrımsız, `%` ve `_` joker değildir). Ad son siparişin teslimat adıdır (kişisel bilgisi silinmemiş), yoksa varsayılan teslimat adresinin adı, yoksa boş. Sipariş sayısı ve toplam iptal edilmemiş siparişlerdendir, toplamdan tamamlanan iadeler düşülür. Kampanya izni en yeni pazarlama onayıdır. Kayıt tarihi sitenin saat dilimiyle sayılır, iki uç dahil.

- İzin: `musteri.gor`. Sınır: `genel`.
- Girdi (sorgu, `listeUcuSemasi`): `kayit` (`bugun`, `son-7-gun`, `son-30-gun` ya da `YYYY-AA-GG_YYYY-AA-GG`), `kampanya` (virgülle `var`, `yok`), `siparis` (virgülle `var`, `yok`), `ara`, `sirala` (`musteriListesiSiralamalari`, varsayılan `en-yeni`), `sayfa`. Tanınmayan alan ya da değer `dogrulama` alır. Sınır dışı sayfa son sayfaya çekilir.
- Servis: `cekirdek/moduller/musteri/yonetim.ts` (`liste`).
- Başarılı (200): `{ "satirlar": [{ "kimlik", "ad", "eposta", "kayit", "siparisSayisi", "toplam", "kampanyaIzni" }], "toplam", "sayfa", "sayfaSayisi", "sayfaBoyu", "sekmeSayilari": {} }`. Kayıt ve toplam sitenin biçimiyle yazıdır; ad yoksa boştur.
- Hatalar: `dogrulama`, `yetki`.

### POST /kapi/yonetici/musteri-notu

Mağazanın müşteri hakkındaki notu (kart 0271, karar 0173). Not yalnız panelde görünür, müşteriye hiçbir uçta gitmez; düzenlenmez. Değişiklik kaydına notun ve müşterinin kimliğiyle girer, metni girmez. Silinmiş ya da olmayan müşteriye not yazılmaz.

- İzin: `musteri.not`. Sınır: `genel`.
- Girdi: `{ "musteri", "metin" }` (`musteriNotuSemasi`, `cekirdek/moduller/musteri/panel-semalari.ts`; en çok `musteriPanelSinirlari.notEnCok` harf, düz metin).
- Başarılı (200): `{ "kimlik" }`.
- Hatalar: `bulunamadi`, `dogrulama`, `yetki`.

### POST /kapi/yonetici/musteri-notu-sil

Notu kalıcı siler. Başka müşterinin notu ya da olmayan not `bulunamadi` alır. Değişiklik kaydına metinsiz girer.

- İzin: `musteri.not`. Sınır: `genel`.
- Girdi: `{ "musteri", "not" }` (`musteriNotuSilSemasi`).
- Başarılı (200): `{ "silindi": true }`.
- Hatalar: `bulunamadi`, `dogrulama`, `yetki`.

### POST /kapi/yonetici/musteri-sifre-sifirlama

Müşterinin kendi e-postasına şifre sıfırlama bağlantısı gönderir (kart 0271): şifremi unuttum akışıyla aynı bağlantı ve aynı sınır (`sifreSifirlamaAyari`); mağaza şifreyi görmez. Değişiklik kaydına bağlantıyla aynı işlemde, e-postasız girer (`musteri.sifre-sifirlama-gonderildi`).

- İzin: `musteri.sifre-sifirlama`. Sınır: `genel`.
- Girdi: `{ "musteri" }` (`musteriKimligiSemasi`).
- Başarılı (200): `{ "sonuc": "gonderildi" }`.
- Hatalar: `bulunamadi` (olmayan ya da silinmiş hesap), `istek-siniri` (hesabın sıfırlama sınırı doldu), `hizmet-kullanilamiyor` (sitenin adresi yok), `dogrulama`, `yetki`.

### GET /kapi/yonetici/kuponlar

Panelin kupon listesinin bir sayfası (kart 0313, karar 0188): silinmemiş kuponlar, bugünkü durumlarıyla (etkin, zamanlanmış, süresi dolmuş, kapalı; veritabanının saatiyle `kuponDurumuSql`), arama (kod ve ad), durum sekmesi, sıralama ve sayfa. Kullanım, siparişe bağlı ve geri verilmemiş kullanımdır. Girdi ve yanıt panel sayfasınınkiyle aynıdır (liste tanımı `cekirdek/yonetim-paneli/kuponlar/liste-tanimi.ts`, `kuponListesiVerisi`).

- İzin: `kupon.gor`. Sınır: `genel`.
- Girdi: `?durum=&ara=&sirala=&sayfa=` (`listeUcuSemasi(kuponListesiTanimi)`).
- Servis: `cekirdek/moduller/kampanya/panel.ts` (`kuponPanelListesi`).
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar", "toplam", "sayfa", "sayfaSayisi", "sayfaBoyu", "sekmeSayilari" } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/kupon-ekle

Yeni kupon (kart 0313). Alanlar formun yazılışıyla metin gelir: indirim yüzdede tam sayı (1–99), tutarda sitenin para biçimiyle; en az sepet tutarı para biçimiyle; başlangıç ve bitiş sitenin saat diliminde yerel zaman (`"2026-12-01T09:00"`); sınırlar tam sayı. Boş metin "yok"tur. Kapsam `hepsi` değilse en az bir ürün ya da kategori (kimlikle, en çok 500, silinmemiş).

- İzin: `kupon.degistir`. Sınır: `genel`.
- Girdi: `{ "kupon": { "kod", "ad", "tur", "deger", "enAzTutar", "kapsam", "kapsamKayitlari", "baslangic", "bitis", "toplamSinir", "kisiBasiSinir", "indirimdeGecmez", "acik" } }` (`kuponEklemeSemasi`; metinleri `panelKuponGirdisi` çevirir, kuralları `kuponuDenetle`).
- Servis: `cekirdek/moduller/kampanya/servis.ts` (`ekle`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (alanın yoluyla: `kod-gecersiz`, `deger-gecersiz`, `tutar-okunamadi`, `tutar-sinir-disi`, `sayi-gecersiz`, `zaman-gecersiz`, `sure-ters`, `kapsam-bos`, `kapsam-sinir`, `kayit-yok`), `cakisma` (`kod-var`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/kupon-degistir

Kuponun değişikliği (kart 0313): yalnız verilen alanlar değişir; kapatma ve açma `acik` ile. İndirim (`deger`) türüyle (`tur`) birlikte verilir. `gorulen` ekranın gördüğü değişme anıdır: kupon arada değiştiyse `cakisma` (`kupon-degisti`) ve hiçbir şey yazılmaz. Kullanılmış kuponun kodu, türü, indirimi, kapsamı ve "indirimli ürünlerde geçmez"i değişmez (`kullanildi`, alanın yoluyla); süresi, sınırları, en az tutarı, adı ve açıklığı değişir. Aynı değerler hiçbir şey yazmaz. Verilen siparişler değişmez. Değişiklik kaydına değişen alanlar girer (`kupon.degisti`, ad girmez).

- İzin: `kupon.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "gorulen": "<ISO an>", "kupon": { ... } }` (`kuponDegisikligiSemasi`).
- Servis: `cekirdek/moduller/kampanya/servis.ts` (`degistir`).
- Başarılı (200): `{ "basarili": true, "veri": { "gorulen": "<yeni değişme anı>" } }`.
- Hatalar: `dogrulama` (eklemedekiler ve `kullanildi`), `bulunamadi`, `cakisma` (`kupon-degisti`, `kod-var`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/siparisler-toplu

Seçilen siparişlere toplu işlem (kart 0258, karar 0157): bugün `hazirlamaya-al`. Her sipariş tekil işlemle (`siparis-islemi`) aynı yoldan, kendi işleminde ve sırayla geçer: satır kilidi, ekranın gördüğü durum, geçiş ve ödeme yöntemi kuralı, geçmiş. Birinin hatası ötekileri durdurmaz.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "islem": "hazirlamaya-al", "siparisler": [{ "numara", "gorulenDurum" }] }` (`siparisTopluIslemiSemasi`): en az 1, en çok bir sayfa (100), her numara bir kez.
- Servis: `cekirdek/moduller/siparis/yonetim.ts` (`topluIslem`).
- Başarılı (200): `{ "islenen": [numara], "islenemeyen": [{ "anahtar": numara, "kod" }] }`. Kod tekil işlemin ayrıntı kodudur (`durum-degisti`, `gecis-yok`, `yontem-uymuyor`, `iade-bekliyor`) ya da `bulunamadi`; beklenmeyen hata kaydedilir ve `beklenmeyen` döner.
- Hatalar: `dogrulama` (boş, sınırı aşan ya da tekrarlı liste), `yetki`.

### POST /kapi/yonetici/siparisler-disa-aktar

Siparişleri CSV dosyasına aktarmayı başlatır (kart 0316, karar 0185); dosya arka planda (`siparis-disa-aktarma` işi) hazırlanır. Kapsam listenin süzgeçleridir (sipariş listesinin adresinin sorgusu: durum sekmesi, tarih, ödeme yöntemi, kargo firması, sıralama; arama ve sayfa yok sayılır) ya da seçilen siparişlerin numaraları. Satır düzeni her sipariş bir satır (`siparis`) ya da her ürün bir satırdır (`kalem`).

- İzin: `siparis.gor`. Sınır: `genel`.
- Girdi: `{ "kapsam": { "tur": "liste", "sorgu" } | { "tur": "secili", "numaralar": [numara] }, "duzen": "siparis" | "kalem" }` (`siparisDisaAktarmaSemasi`): seçili en az 1, en çok bir sayfa (100), her numara bir kez.
- Servis: `cekirdek/moduller/siparis/disa-aktarma.ts` (`baslat`).
- Başarılı (200): `{ "kimlik" }`.
- Hatalar: `dogrulama`, `is-kurali` (`siparis-yok`: kapsamda sipariş yok; `cok-fazla-siparis`: `siparisDisaAktarmaAyari.enCokSiparis`'i aşıyor), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/siparisler-disa-aktarma

Yöneticinin dışa aktarmasının durumu (kart 0316): kimlikle ya da kimliksiz (sonuncusu). Başka yöneticinin dışa aktarması yoktur (`null`).

- İzin: `siparis.gor`. Sınır: `genel`.
- Girdi: adres parametresi `kimlik` (isteğe bağlı).
- Servis: `cekirdek/moduller/siparis/disa-aktarma.ts` (`durum`).
- Başarılı (200): `{ "disaAktarma": { "kimlik", "durum": "hazirlaniyor" | "hazir" | "hatali", "duzen", "siparisSayisi", "indirildi" } | null }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/siparisler-disa-aktarma-indir

Hazır dosya, indirilecek dosya olarak (`siparisler-<gün>.csv`, `text/csv`, önbelleğe alınmaz; kart 0316). Yalnız isteyen yönetici indirir. Her indirme değişiklik kaydına `siparis.disa-aktarildi` ile girer (kapsam, düzen, sipariş sayısı; dosyanın içeriği girmez).

- İzin: `siparis.gor`. Sınır: `genel`.
- Girdi: adres parametresi `kimlik`.
- Servis: `cekirdek/moduller/siparis/disa-aktarma.ts` (`dosya`).
- Başarılı (200): dosyanın kendisi.
- Hatalar: `dogrulama`, `bulunamadi` (hazır değil, başkasının ya da saklama süresi dolmuş), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/rapor-csv

Raporun CSV dosyası, indirilecek dosya olarak (`text/csv`, önbelleğe alınmaz; kart 0317, 0318, karar 0195, 0196). Ekrandaki raporla aynı işlevlerden, bütün satırlarıyla: satış raporu (`satis-raporu-<ilk gün>-<son gün>.csv`: dönem, özet önceki dönemle, oran oran vergi, seri), ürün raporu (`rapor-urunler-…`: ürün ve birleşim başına adet, tutar, iade adedi), müşteri raporu (`rapor-musteriler-…`: özet ve üyeler) ve kupon raporu (`rapor-kuponlar-…`: özet ve kupon başına). Tutarlar simgesiz, binlik ayırıcısız sayıdır. Dönem geçersizse sitenin varsayılan dönemi (`raporVarsayilanDonem`). Müşteri raporu üyelerin adlarını taşır: her indirmesi değişiklik kaydına `rapor.musteriler-indirildi` ile girer (dönem ve satır sayısı; dosyanın içeriği girmez).

- İzin: `rapor.gor`. Sınır: `genel`.
- Girdi: adres parametreleri `rapor` (`satis`, `urunler`, `musteriler`, `kuponlar`; isteğe bağlı, varsayılan satış), `donem` (hazır dönem kodu ya da `YYYY-AA-GG_YYYY-AA-GG`, en çok 40 harf; isteğe bağlı), `karsilastir` (`0` kapatır; isteğe bağlı) ve `sirala` (ürün raporunda `tutar` ya da `adet`; isteğe bağlı).
- Servis: `cekirdek/moduller/rapor/` (`satis.ts`, `urun.ts`, `musteri.ts`, `kupon.ts`), dosya `csv.ts`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/fatura-yukle

Gövdedeki PDF'i faturanın belgesi olarak kaydeder (kart 0268, karar 0170). Belge yeniden kodlanmaz, olduğu gibi saklanır; tür içerikten anlaşılır (`%PDF-` imzası), en çok 5 MB (`belgeSinirlari`). Siparişe bağlanmaz: bağlama `siparis-fatura` ucuyla yapılır.

- İzin: `siparis.yonet`. Sınır: `yukleme`.
- Girdi: dosya gövdesi (`govde: "dosya"`, `dosyaGovdesiSemasi`).
- Servis: `cekirdek/moduller/dosya/servis.ts` (`belgeKaydet`).
- Başarılı (200): `{ "basarili": true, "veri": { "dosya": kimlik, "boyut": bayt } }`.
- Hatalar: `dogrulama` (`dosya` alanında `bos`, `cok-buyuk`, `tur-izinsiz`), `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/siparis-adresi

Siparişin teslimat ve fatura bilgilerini düzeltir (kart 0269, karar 0180): yalnız kargoya verilene kadar (ödeme bekleniyor, hazırlanıyor). Ekranın gördüğü durum ve bilgilerin özeti (`surum`) bugünkünden farklıysa çakışma. Ödeme adımının kurallarıyla doğrulanır (il ve ilçe, telefon biçimi ve zorunluluğu, teslimat ülkesi, kurumsal faturanın vergi numarası). Düzeltme verginin bölgesini değiştiriyor ve sitenin oranları iki bölgede aynı değilse reddedilir. Geçmişe "adres-duzeltildi", önceki ve yeni bilgiler `siparis_adres_duzeltmeleri`'ne, değişiklik kaydına değişen alanların adları; `eposta` işaretliyse müşteriye "Teslimat bilgileriniz güncellendi". Aynı bilgiler bir şey yazmaz.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "numara", "surum", "teslimat", "fatura", "eposta" }` (`siparisAdresiSemasi`).
- Servis: `cekirdek/moduller/siparis/adres-duzeltme.ts` (`siparisAdresServisi.duzelt`).
- Başarılı (200): `{ "basarili": true, "veri": { "numara", "degisti" } }`.
- Hatalar: `dogrulama` (alanın yoluyla; `telefon-gerekli`, `ulke-teslimat-disi`, vergi numarası), `bulunamadi`, `cakisma` (`adres-degisti`), `is-kurali` (`adres-duzeltilemez`, `kisisel-veri-silindi`, `vergi-bolgesi-degisir`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/siparis-fatura

Siparişin faturasını yazar: ekler ya da değiştirir (kart 0268, karar 0170). Ekran gördüğü faturayı (`gorulen`, yoksa `null`) gönderir; arada değiştiyse hiçbir şey yazılmaz. Yazma değişiklik kaydına girer (`siparis.fatura-yazildi`); değiştirilen dosya silinmiş işaretlenir. `eposta` doğruysa müşteriye "Faturanız hazır" e-postası faturayla aynı işlemde yazılır. Aynı fatura yeniden yazılmaz, kayda ve e-postaya girmez.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "numara", "gorulen": { "numara", "tarih", "dosya" } | null, "fatura": { "numara", "tarih", "dosya": kimlik | null }, "eposta": boolean }` (`siparisFaturasiSemasi`). Fatura numarası en çok 60 harf: harf, rakam, boşluk, nokta, tire, eğik çizgi; tarih takvim günü (`YYYY-AA-GG`).
- Servis: `cekirdek/moduller/siparis/fatura.ts` (`yaz`).
- Başarılı (200): `{ "numara", "fatura": { "numara", "tarih", "dosya": { "kimlik", "boyut" } | null } }`.
- Hatalar: `dogrulama` (alanın yolu ve kodu; `fatura.dosya` alanında `dosya-yok`: olmayan, silinmiş ya da belge olmayan dosya, `dosya-kullanimda`: başka siparişin faturası), `is-kurali` (`fatura.dosya` alanında `kisisel-veri-silindi`), `cakisma` (`fatura-degisti`), `bulunamadi`, `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/siparis-fatura-kaldir

Siparişin faturasını kaldırır (kart 0268): yanlış siparişe eklenen fatura. Ekranın gördüğü fatura gönderilir; dosya silinmiş işaretlenir, kaldırma değişiklik kaydına girer (`siparis.fatura-kaldirildi`).

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "numara", "gorulen": { "numara", "tarih", "dosya" } }` (`siparisFaturasiKaldirSemasi`).
- Servis: `cekirdek/moduller/siparis/fatura.ts` (`kaldir`).
- Başarılı (200): `{ "numara" }`.
- Hatalar: `cakisma` (`fatura-degisti`), `bulunamadi`, `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/siparis-faturasi

Siparişin faturasının PDF'i (kart 0268), indirilecek dosya olarak (`GET /kapi/herkese-acik/siparis-takibi/fatura` ile aynı başlıklar).

- İzin: `siparis.gor`. Sınır: `genel`.
- Girdi (sorgu): `numara` (`siparisAyrintisiSemasi`).
- Servis: `cekirdek/moduller/siparis/fatura.ts` (`dosyaOku`).
- Başarılı (200): PDF dosyası.
- Hatalar: `bulunamadi` (olmayan ya da dosyasız sipariş), `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/siparis

Bir siparişin ayrıntısı: sipariş satırı (erişim anahtarının özeti olmadan), kalemleri, geçmişi ve notları (en yeni önce, yazanın e-postası ya da sistem işleminin adıyla) ve havale bildirimleri.

- İzin: `siparis.gor`. Sınır: `genel`.
- Girdi (sorgu): `numara` (büyük küçük harf ve boşluk düzelir).
- Başarılı (200): `{ "siparis", "kalemler", "gecmis": [{ "zaman", "onceki", "sonraki", "neden", "yazan" }], "notlar": [{ "zaman", "tur", "metin", "yazan" }], "bildirimler", "iadeler": [{ "kimlik", "tur", "durum", "yontem", "tutar", "vergi_dokumu", "kalemler", "kargo_tutari", "stoga_konacak", "neden", "aciklama", "olusturma_zamani", "sonuc_zamani", "yazan" }] }` (iadeler kart 0235). Siparişin `onaylar`'ında ön bilgilendirme ve mesafeli satış onayı yasal metnin sürümünün kimliğini (`metinSurumu`) ve onaylanan dolu metnin kopyasının kimliğini (`metinKopyasi`, kart 0369'dan önceki siparişte yok) taşır; panelden girilen siparişte `beyan` yöneticinin kimliğidir.
- Hatalar: `bulunamadi`, `dogrulama`.

### POST /kapi/yonetici/siparis-islemi

Siparişin durum işlemi (`siparisIslemleri`, `cekirdek/kayitlar/siparis.ts`): `hazirlamaya-al` (kapıda ödeme, ödeme bekleniyor → hazırlanıyor), `kargoya-ver` (hazırlanıyor → kargoda), `kargo-duzelt` (kargoda kalır, firma ve takip numarası değişir), `teslim-edildi` (kargoda → teslim edildi; kapıda ödemede ödemenin alındığı an yazılır). Siparişin satırı kilitlenir; geçmişe kim, ne zaman, neden ile yazılır.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "numara", "islem", "gorulenDurum", "kargo"?: { "firma", "takipNumarasi"? } }` (`siparisIslemiSemasi`). `kargo` yalnız kargo işlemlerinde verilir; firma sipariş ayarlarındaki listedeki kimliktir.
- Başarılı (200): `{ "numara", "durum" }`.
- Hatalar: `cakisma` (`durum-degisti`: ekranın gördüğü durum artık geçerli değil; hiçbir şey yazılmaz), `is-kurali` (`gecis-yok`, `yontem-uymuyor`), `dogrulama` (`kargo-gerekli`, `kargo-fazla`, alan `kargo.firma`: `firma-yok`; `takip-numarasi-bicimi`), `bulunamadi`, `yetki`.

### POST /kapi/yonetici/siparis-havale-onayi

Havale siparişinin ödemesi alındı: ödeme bekleniyor → hazırlanıyor, ödemenin alındığı an yazılır. Onaylanan siparişi iptal taraması iptal etmez.

- İzin: `siparis.havale-onayla` (görevlide yok, kullanıcı kararı). Sınır: `genel`.
- Girdi: `{ "numara", "gorulenDurum" }` (`havaleOnayiSemasi`).
- Başarılı (200): `{ "numara", "durum" }`.
- Hatalar: işlem ucunun `cakisma`, `is-kurali` ve `bulunamadi` kodları, `yetki`.

### POST /kapi/yonetici/siparis-iadesi

Siparişin iptali ya da iadesi (kart 0235, karar 0147). İptal ödeme bekleniyor ve hazırlanıyor durumunda, iade teslim edildi ve kısmi iade durumunda yapılır; bütün ürünler ve kargo iptale girer. Tutar ve vergi siparişin saklanan değerlerinden hesaplanır (`iadeyiHesapla`, `cekirdek/moduller/siparis/iade-hesabi.ts`); siparişin kalanının tamamı seçildiyse ödenen kalan (taksit farkı dahil) iade edilir. Elle tutar hesaplananın yerine geçer, ödenen kalanı aşamaz. Kartla ödenen siparişte para ödeme kuruluşundan döner: kuruluş onaylayınca iade tamamlanır, reddederse iade başarısızdır ve sipariş değişmez, yanıt gelmezse iade bekler (tarama sonucu sorar). Öteki yöntemlerde para mağaza sahibince elle gönderilir, iade kaydedilince yapılmış sayılır (kullanıcı kararı). Tamamlanan iade siparişin durumunu (iptal, kısmi iade, iade edildi), seçildiyse stoğu (yalnız siparişin düşürdüğü adet), geçmişi ve değişiklik kaydını aynı işlemde yazar.

- İzin: `siparis.iade` (yalnız mağaza sahibi, kullanıcı kararı). Sınır: `genel`.
- Girdi: `{ "numara", "tur": "iptal" | "iade", "gorulenDurum", "kalemler": [{ "sira", "adet" }], "kargo", "tutar"?, "stogaKoy", "neden", "aciklama"? }` (`siparisIadesiSemasi`). `tutar` sitenin para biçimiyle yazıdır; iptalde ürün ve tutar yok sayılır.
- Başarılı (200): `{ "numara", "durum", "iade": "tamamlandi" | "bekliyor" | "basarisiz" }`.
- Hatalar: `cakisma` (`durum-degisti`; `iade-bekliyor`: kuruluşun yanıtını bekleyen iade var), `is-kurali` (`gecis-yok`; alan `tutar`: `tutar-fazla`, `odenmemis`), `dogrulama` (alan `kalemler.<sıra>`: `kalem-yok`, `adet-fazla`; alan `kargo`: `kargo-iade-edildi`; alan `kalemler`: `bos-iade`; alan `tutar`: `tutar-okunamadi`, `tutar-gecersiz`), `bulunamadi`, `yetki`.

### POST /kapi/yonetici/siparis-iadesi-yeniden

Kuruluşun yanıtını bekleyen iadeyi yeniden dener: reddedilen parçalar yeniden gönderilir, yanıtı gelmeyen parçalar gönderilmez (tarama sorar).

- İzin: `siparis.iade`. Sınır: `genel`.
- Girdi: `{ "numara" }` (`iadeYenidenDenemeSemasi`).
- Başarılı (200): siparis-iadesi ile aynı.
- Hatalar: `cakisma` (`iade-yok`: bekleyen iade yok), `yetki`.

### POST /kapi/yonetici/iade-talebi-karari

Müşterinin bekleyen iade talebini onaylar ya da müşteriye açıklamayla reddeder (kart 0239, karar 0151). Onay parayı geri ödemez: iade `siparis-iadesi` ile, girdisine talebin kimliği (`talep`) verilerek yapılır; talep onaylanmış olmalı ve ondan yürüyen ya da tamamlanmış başka iade olmamalıdır. Karar geçmişe ("iade-talebi-onaylandi", "iade-talebi-reddedildi") ve değişiklik kaydına yazılır; ret açıklaması kayda girmez, müşterinin sipariş sayfasında görünür.

- İzin: `siparis.iade` (yalnız mağaza sahibi). Sınır: `genel`.
- Girdi: `{ "numara", "talep", "karar": "onayla" }` ya da `{ "numara", "talep", "karar": "reddet", "retAciklamasi" }` (`iadeTalebiKarariSemasi`).
- Servis: `cekirdek/moduller/siparis/iade-talebi.ts` (`kararVer`).
- Başarılı (200): `{ "numara", "durum": "onaylandi" | "reddedildi" }`.
- Hatalar: `cakisma` (`talep-degisti`: talep artık bekliyor değil), `bulunamadi`, `dogrulama`, `yetki`.

### GET /kapi/yonetici/elle-siparis-urunleri

Elle siparişe eklenebilecek ürün birimleri (kart 0236, karar 0148): vitrin aramasının kuralıyla yalnız sayfası vitrinde açılan ürünler (en çok 10, en uygun önce), her birinin silinmemiş birimleri, sepetin hesabıyla fiyat ve satılabilirlik.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi (sorgu): `ara` (`elleSiparisAramaSemasi`).
- Servis: `cekirdek/moduller/siparis/elle.ts`.
- Başarılı (200): `{ "birimler": [{ "birim", "ad", "secim", "yaziliFiyat", "satilabilir" }] }`.
- Hatalar: `dogrulama` (boş arama), `yetki`.

### GET /kapi/yonetici/elle-siparis-musterileri

E-postasında aranan üye müşteriler (silinmiş hesap yok, en çok 10), her birinin son siparişindeki teslimat (kişisel bilgisi silinmemiş) adres önerisi olarak.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi (sorgu): `ara` (en az 3 harf, `elleSiparisMusteriAramasiSemasi`: e-postalar harf harf denenerek toplanmaz).
- Başarılı (200): `{ "musteriler": [{ "kimlik", "eposta", "sonTeslimat" }] }` (`sonTeslimat` yoksa `null`).
- Hatalar: `dogrulama` (3 harften kısa arama), `yetki`.

### POST /kapi/yonetici/elle-siparis-hesabi

Elle sipariş ekranının özeti: vitrinin sepet ucuyla aynı hesap ve görünüm (`sepetGorunumu`); teslimat ve fatura bölgesi verilirse vergi onlarla hesaplanır.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "kalemler": [{ "birim", "adet" }], "vergiBolgeleri"? }` (`sepetSemasi`).
- Başarılı (200): sepet ucuyla aynı.

### POST /kapi/yonetici/elle-siparis

Panelden sipariş kurar: vitrin siparişiyle aynı yoldan, oturum, stok ayırması ve sipariş tek işlemde (`odemeServisi.elleSiparisVer`). Tutar sunucunun hesabıdır; stok "yeterliyse düş" ile düşer, başka oturumların ayırmaları sayılır. Üye olmadan alışveriş ayarı bağlamaz. Havale ve kapıda ödemede sipariş "ödeme bekleniyor", "elden" ödemede "hazırlanıyor" açılır. Ön bilgilendirme formu ve mesafeli satış sözleşmesinin iletildiği yöneticinin beyanıdır, siparişin onaylarına beyan eden yöneticiyle yazılır; pazarlama izni verilmez. Geçmişe "panelden-olusturuldu" nedeniyle ve değişiklik kaydına (`siparis.panelden-olusturuldu`) siparişi giren yönetici yazılır.

- İzin: `siparis.yonet`; "elden" yöntemi ayrıca `siparis.elden-tahsil` ister (görevlide yok), yoksa `yetki`. Sınır: `genel`.
- Girdi: `{ "musteri": { "tur": "uye", "kimlik" } | { "tur": "misafir", "eposta" }, "kalemler", "bilgiler": { "odemeYontemi": { "yontem": "havale" } | { "yontem": "kapida-odeme", "secenek" } | { "yontem": "elden" }, "teslimat", "fatura", "not"?, "metinlerIletildi": true }, "gorulenToplam"?, "musteriyeEposta" }` (`elleSiparisSemasi`). `musteriyeEposta` müşteriye "Siparişiniz alındı" e-postasının gidip gitmeyeceğidir (kart 0240; panelde varsayılan işaretli); sonraki olayların e-postası her durumda gider.
- Başarılı (200): `{ "numara" }`.
- Hatalar: `is-kurali` (`sepet-degisti`, `sepet-bos`, `yontem-kapali`), `cakisma` (`stok-ayrildi`), `dogrulama` (alan `musteri.kimlik`: `musteri-yok`, seçilen üyenin hesabı silinmiş; şemanın alan hataları), `yetki`.

### POST /kapi/yonetici/siparis-notu

Siparişe not ekler. İç not (`ic`) yalnız panelde, müşteriye not (`musteri`) müşterinin sipariş ayrıntısında görünür ve notla aynı işlemde müşteriye e-postayla gider (kart 0240; kişisel bilgisi silinmiş siparişte gitmez). Not değiştirilemez.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "numara", "tur", "metin" }` (`siparisNotuSemasi`; en çok `siparisSinirlari.notEnCok` harf, düz metin).
- Başarılı (200): `{ "numara" }`.
- Hatalar: `bulunamadi`, `dogrulama`, `yetki`.

### GET /kapi/yonetici/siparis-ayarlari

Sipariş ayarları ekranının verisi: kargo firmaları (`kargoFirmalari`, mağaza ayarı) ve iptal ve iade ayarları (`musteriIptali`, `iadeTalebiSuresi`, `iadeKargosu`; kart 0239).

- İzin: `magaza-ayarlari.gor`. Sınır: `genel`.
- Girdi: yok.
- Servis: `cekirdek/moduller/siparis/ayarlar.ts`.
- Başarılı (200): `{ "kargoFirmalari": [{ "kimlik", "ad", "takipAdresi"? }] }`.

### POST /kapi/yonetici/siparis-ayarlari

Kargo firmaları listesini ekranın gördüğü hâlinden yeni hâline değiştirir. Liste kilidin içinde okunur; yeni firmaya kimlik servis verir. Değişiklik kaydına girer (`magaza-ayari.degisti`); aynı liste girmez.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "onceki": [kimlik], "firmalar": [{ "kimlik"?, "ad", "takipAdresi"? }] }` (`kargoFirmalariSemasi`). Takip adresi `https://` ile başlar ve `{takip}` işaretini tam bir kez taşır.
- Başarılı (200): GET ile aynı veri.
- Hatalar: `cakisma` (`liste-degisti`: arada firma eklendi ya da silindi), `dogrulama` (alan `firmalar.<sıra>.takipAdresi`: `takip-adresi-gecersiz`), `yetki`.

### POST /kapi/yonetici/iptal-ve-iade-ayarlari

Sipariş ayarlarının "İptal ve iade" bölümü (kart 0239): müşterinin kendi iptali, iade talebi süresi ve iade kargosunu kim öder birlikte kaydedilir. Değişen her ayar değişiklik kaydına girer (`magaza-ayari.degisti`); aynı değer girmez.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "musteriIptali": "kapali" | "odeme-bekleniyor" | "kargoya-verilene-kadar", "iadeTalebiSuresi": 1–365, "iadeKargosu": "magaza" | "musteri" }` (`iptalVeIadeAyarlariSemasi`).
- Başarılı (200): GET `/kapi/yonetici/siparis-ayarlari` ile aynı veri.
- Hatalar: `dogrulama` (alan `iadeTalebiSuresi`), `yetki`.

### POST /kapi/yonetici/fis-ayarlari

Sipariş ayarlarının "Sipariş fişi" bölümü (kart 0270): fişte fiyatların görünüp görünmediği. Değişirse değişiklik kaydına girer (`magaza-ayari.degisti`); aynı değer girmez.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "fisteFiyatlar": boolean }` (`fisAyarlariSemasi`).
- Başarılı (200): GET `/kapi/yonetici/siparis-ayarlari` ile aynı veri.
- Hatalar: `dogrulama`, `yetki`.

### POST /kapi/yonetici/yonetici-bildirim-ayarlari

Sipariş ayarlarının "Yönetici bildirimleri" bölümü (kart 0241, karar 0154): bildirimlerin gideceği adresler ve kapalı bildirimler birlikte kaydedilir. Adresler virgül, noktalı virgül ya da boşlukla ayrılır, küçük harfe çevrilir; boşsa bildirimler tam yetkili rolün yöneticilerine gider. Kapalı bildirimler sitede görünenlerden gelir (kartla ödemeye bağlı bildirimler yalnız eklenti açıkken); görünmeyenin kayıtlı hâli korunur. Değişiklik kaydına girer (`magaza-ayari.degisti`; adreslerin değeri yazılmaz).

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "alicilar": "<adresler, virgülle>", "kapalilar": ["yeni-siparis" | "havale-bildirimi" | "iade-talebi" | "iptal" | "stok" | "yorum" | "kartla-odeme-uyusmazligi" | "bekleyen-iade", …] }` (`yoneticiBildirimAyarlariSemasi`).
- Başarılı (200): GET `/kapi/yonetici/siparis-ayarlari` ile aynı veri (`yoneticiBildirimAlicilari`, `kapaliYoneticiBildirimleri` dahil).
- Hatalar: `dogrulama` (alan `alicilar`: `alici-siniri` en çok 5, `eposta-gecersiz`, `alici-tekrari`; alan `kapalilar`: `bildirim-yok` sitede görünmeyen bildirim), `yetki`.

### GET /kapi/yonetici/kargo-ayarlari

Panelin kargo ekranının verisi (kart 0212): kargo ücreti, ücretsiz kargo sınırı, kargoya verme süresi (iş günü) ve sınırın indirimden önceki mi sonraki mi tutara baktığı. Tutarlar kuruştur.

- İzin: `magaza-ayarlari.gor`. Sınır: `genel`.
- Girdi: yok. Adres parametresi verilirse `dogrulama`.
- Servis: `cekirdek/moduller/kargo/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kargoUcreti", "ucretsizKargoSiniri"?, "ucretsizKargoTutari", "kargoyaVermeSuresi" } }`. Sınır yoksa `ucretsizKargoSiniri` yoktur.

### POST /kapi/yonetici/magaza-bilgileri

Mağaza bilgileri ekranının kaydı (kart 0278, karar 0175): mağaza adı, iletişim e-postası ve telefonu, mağaza adresi, sosyal hesaplar ve satıcı bilgileri birlikte. Alanlar yazı olarak gelir, kuralları ayar şemasındadır (`magazaAyarSemasi`); boş yazı ayarı boşaltır, adresin ya da satıcı bilgilerinin bütün alanları boşsa ayar silinir. Telefon ülke içi yazılışla da girilir, uluslararası biçime çevrilir. Telefon, e-posta, adres ve satıcı bilgileri değişiklik kaydına değeri yazılmadan girer.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "magazaAdi", "iletisimEpostasi", "iletisimTelefonu", "magazaAdresi": { "ulke", "il", "ilce", "adres", "postaKodu" }, "sosyalHesaplar": [{ "site", "hesap" }], "saticiBilgileri": { "ulke", "isletmeTuru": "sirket" | "sahis", "unvan", "vergiDairesi", "vergiNumarasi", "mersisNumarasi", "ticaretSicilNumarasi", "kepAdresi" }, "anaSayfaAramaMotoru"?: { "aramaBasligi", "aramaAciklamasi" } }` (verilmezse değişmez, iki alan boşsa ayar silinir; hata `anaSayfaAramaMotoru.aramaBasligi` yoluyla, kart 0470) (`magazaBilgileriSemasi`, `cekirdek/moduller/magaza-ayarlari/semalar.ts`).
- Servis: `cekirdek/moduller/magaza-ayarlari/bilgiler.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (alanın yolu ve kodu: `magazaAdi` `too_small`, `too_big`, `magaza-adi-eposta` ("@") ya da `kayda-uygun-degil` (gizli anahtara benzeyen yazı); yazı alanlarında denetim karakteri `metin-gecersiz`; `magazaAdresi.ulke` ve `saticiBilgileri.ulke` `ulke-satis-disi`; `iletisimEpostasi` ve `saticiBilgileri.kepAdresi` `invalid_format`; `iletisimTelefonu` `telefon-bicimi`; `magazaAdresi.il`, `.ilce`, `.postaKodu` adres ve bölge kodları; `sosyalHesaplar.<sıra>.hesap` `invalid_format` ya da `kayda-uygun-degil`, `sosyalHesaplar` `sosyal-hesap-tekrar` ya da `too_big`; `saticiBilgileri.unvan` `too_small`, `.vergiNumarasi` `vergi-numarasi-bicimi` ya da `vergi-numarasi-kontrol`, `.mersisNumarasi` `mersis-numarasi-bicimi`, `.kepAdresi` `kep-adresi-bicimi`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/eposta-gonderen

E-postaların gönderen adı, yanıt adresi ve alt bilgiye eki (kart 0279, karar 0197). Boş yazı ayarı boşaltır (gönderen adı boşsa mağaza adı, yanıt adresi boşsa gönderen adresi). Gönderen adresi altyapı sahibinin ayarıdır, burada değişmez. Yanıt adresi ve ek değişiklik kaydına değeri yazılmadan girer.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "gonderenAdi", "yanitAdresi", "altBilgiEki" }` (`epostaGondereniSemasi`, `cekirdek/moduller/eposta/semalar.ts`).
- Servis: `epostaGondereniniKaydet` (`cekirdek/moduller/eposta/metin-servisi.ts`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (alanın adı ve kodu: `gonderenAdi` `too_big`, `gonderen-adi-eposta` ya da `kayda-uygun-degil`; `yanitAdresi` `invalid_format` ya da `too_big`; `altBilgiEki` `too_big`; denetim karakteri ya da tek satırlık alanda satır sonu `metin-gecersiz`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/eposta-metni

Bir e-postanın konusu, giriş ve kapanış metni (kart 0279, karar 0197). Metin köşeli parantezli bilgilerle ("[Müşteri adı]") yazı olarak gelir, sitenin dilinin bilgi adlarıyla parçalara çevrilir; varsayılanla aynı alan çekirdeğin metnine bağlı kalır. Değişiklik kuyrukta bekleyen e-postayı değiştirmez. Kayda metin girmez, değişen alanların adı girer (`eposta-metni.degisti`).

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "kod", "konu", "giris", "kapanis", "surum" }`: `kod` birimin kodu (`epostaMetinBirimleri`, `cekirdek/moduller/eposta/metin-birimleri.ts`), `surum` ekranın gördüğü sürüm (`epostaMetniSemasi`).
- Servis: `epostaMetniServisi(site).kaydet` (`cekirdek/moduller/eposta/metin-servisi.ts`).
- Başarılı (200): `{ "basarili": true, "veri": { "surum" } }`.
- Hatalar: `dogrulama` (alanın adı ve kodu: `konu` ve `giris` boşsa `too_small`; sınırı aşan `too_big`; denetim karakteri ya da konuda satır sonu `metin-gecersiz`; birimin kullanamadığı bilgi `bilinmeyen-bilgi`), `cakisma` (arada başka yazım), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/eposta-metni-varsayilan

E-postanın konusu, giriş ve kapanış metni çekirdeğin güncel metnine döner (kart 0279). Kayda `eposta-metni.varsayilana-dondu` girer.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "kod", "surum" }` (`epostaVarsayilaniSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "surum" } }`.
- Hatalar: `dogrulama`, `cakisma`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/eposta-onizleme

Formun kaydedilmemiş metinleriyle örnek siparişin e-postası (kart 0279): gönderimin işleviyle, sitenin temasıyla çizilir. Bilinmeyen bilgi yazı olarak görünür. Hiçbir şey yazmaz.

- İzin: `magaza-ayarlari.gor`. Sınır: `genel`.
- Girdi: `{ "kod", "konu", "giris", "kapanis" }` (`epostaOnizlemeSemasi`).
- Servis: `epostaOnizlemesi` (`cekirdek/moduller/eposta/onizleme.ts`), örnek `ornek.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "konu", "html" } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/eposta-denemesi

Formun metinleriyle örnek siparişin e-postası yöneticinin kendi adresine, kuyruktan (kart 0279). Metinler kayıt kuralından geçer.

- İzin: `magaza-ayarlari.degistir`. Sınır: `siki`.
- Girdi: `{ "kod", "konu", "giris", "kapanis" }` (`epostaOnizlemeSemasi`).
- Servis: `denemeEpostasiGonder` (`cekirdek/moduller/eposta/onizleme.ts`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`eposta-metni` ucunun alan kodları), `is-kurali` (`eposta-gidemez`: gönderici ya da gönderen adresi yok), `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/yasal-metin-yayinla

Yasal metnin yeni sürümü (kart 0368, karar 0217). Metin bilgi işaretleriyle gelir (`{bilgi}`, `{?bilgi}...{/}`), biçimli metin temizliğinden geçer, gösterilirken mağaza bilgileriyle dolar. Ekranın gördüğü sürüm son sürüm değilse hiçbir şey yazılmaz. Metin son sürümle aynıysa (not değişse de) yeni sürüm yazılmaz, `degisiklik-yok` döner. Sürüm vitrinde ve kayıtta (ödemede açılan hesap dahil) hemen geçerlidir; siparişin onayları kart 0369'da bağlanır. Eski onaylar kendi metnini gösterir. Kayda metin ve not girmez (`yasal-metin.yayinlandi`).

- İzin: `yasal-metin.degistir`. Sınır: `genel`.
- Girdi: `{ "kod", "gorulen", "sablon", "not"? }`: `kod` metnin kodu (`yasalMetinler`, `cekirdek/kayitlar/yasal-metinler.ts`), `gorulen` ekranın gördüğü sürümün kimliği (`yasalMetinYayinSemasi`, `cekirdek/moduller/yasal-metinler/semalar.ts`).
- Servis: `yasalMetniYayinla` (`cekirdek/moduller/yasal-metinler/panel.ts`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik", "sira" } }`.
- Hatalar: `dogrulama` (`sablon` boşsa `too_small`, sınırı aşarsa `too_big`, kayıtta olmayan bilgi `bilgi-bilinmiyor` ve `bilgi`, kapanmamış ya da iç içe koşullu parça `kosul-bozuk`, bloktan taşan koşullu parça `kosul-bloktan-tasiyor`, etiketin içindeki (bağlantı adresi) işaret `isaret-etikette`, son sürümle aynı metin `degisiklik-yok`; `not` sınırı aşarsa `too_big`), `cakisma` (arada başka sürüm), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/yasal-metin-sablona-don

Ülkenin bugünkü şablonu yeni sürüm olarak yayınlanır (kart 0368). Metin zaten bugünkü şablonsa hiçbir şey yazılmaz. Kayda `yasal-metin.sablona-donuldu` girer.

- İzin: `yasal-metin.degistir`. Sınır: `genel`.
- Girdi: `{ "kod", "gorulen", "not"? }` (`yasalMetinSablonaDonusSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik", "sira" } }`.
- Hatalar: `dogrulama`, `cakisma`, `bulunamadi` (sitenin ülkesinin şablonu yok), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/yasal-metin-surumu

Yasal metnin bir sürümü, sitenin bugünkü bilgileriyle dolu, geçerli olduğu aralıkla (kart 0368). Müşterinin onay anında gördüğü dolu metin onayın kopyasındadır.

- İzin: `yasal-metin.gor`. Sınır: `genel`.
- Girdi (sorgu): `kod`, `kimlik` (`yasalSurumOkumaSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "sira", "html", "baslangic", "bitis" } }` (`bitis` sonraki sürümün zamanı, son sürümde null).
- Hatalar: `dogrulama`, `bulunamadi` (başka metnin ya da olmayan sürüm), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/destek-erisimi

Destek erişiminin durumu ve destek girişleri (kart 0461, karar 0261): kullanılmış girişler en yeni önce, en çok 50; her birinde giriş ve bitiş anı, açık mı, neden ve destek hesabının oturum süresince yazdığı değişiklik sayısı.

- İzin: `ekip.gor`. Sınır: `genel`.
- Girdi: yok.
- Servis: `cekirdek/moduller/ekip/destek.ts` (`destekDurumu`, `destekGirisListesi`).
- Başarılı (200): `{ "basarili": true, "veri": { "acik", "oturumAcik", "girisler": [{ "kimlik", "giris", "bitis", "acik", "neden", "degisiklik" }] } }`.
- Hatalar: `oturum-yok`, `yetki`.

### POST /kapi/yonetici/destek-erisimi

Destek erişimini açar ya da kapatır (kart 0461, karar 0261). Kapatınca açık destek oturumları kapanır, kullanılmamış giriş anahtarları geçmez. Ayar değişiklik kaydına girer (`magaza-ayari.degisti`).

- İzin: `ekip.destek-erisimi`. Sınır: `genel`.
- Girdi: `{ "acik": boolean }` (`destekErisimiSemasi`, `cekirdek/moduller/ekip/destek-semalari.ts`).
- Servis: `cekirdek/moduller/ekip/destek.ts` (`destekErisiminiDegistir`).
- Başarılı (200): GET ile aynı veri, değişiklikten sonraki hâl.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/karsilama-goruldu

Panelin karşılaması bu hesaba gösterildi (kart 0459, karar 0262): ilk gösterimin anı bir kez yazılır, karşılama bir daha kendiliğinden görünmez. Destek hesabına ve daha önce görmüş hesaba hiçbir şey yazılmaz. Değişiklik kaydına girmez (hesabın kendi işaretidir).

- İzin: `ekip.kendi-hesabi.degistir`. Sınır: `genel`.
- Girdi: `{}`.
- Servis: `cekirdek/moduller/ekip/karsilama.ts` (`karsilamaGoruldu`).
- Başarılı (200): `{ "basarili": true, "veri": { "yazildi": boolean } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/kargo-ayarlari

Kargo ayarlarını birlikte değiştirir (kart 0212, karar 0135). Tutarlar sitenin para biçimiyle yazılı gelir, sunucuda kuruşa çevrilir. Değişen her ayar değişiklik kaydına girer (`magaza-ayari.degisti`); aynı kalan girmez.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "kargoUcreti", "ucretsizKargoSiniri", "ucretsizKargoTutari", "kargoyaVermeSuresi" }` (`kargoAyarlariSemasi`, `cekirdek/moduller/kargo/semalar.ts`). `ucretsizKargoSiniri` boşsa sınır kalkar. `ucretsizKargoTutari`: `indirimden-sonra` ya da `indirimden-once`.
- Servis: `cekirdek/moduller/kargo/servis.ts`.
- Başarılı (200): GET ile aynı veri, değişiklikten sonraki hâl.
- Hatalar: `dogrulama` (şemaya uymayan girdi; alanın koduyla `tutar-okunamadi`, `tutar-sinir-disi` ya da `gun-gecersiz`; hiçbir ayar değişmez), `yetki` (sahte istek ya da izin yok).

### POST /kapi/yonetici/olcum-kodlari

Ölçüm kodlarını birlikte yazar (kart 0370, karar 0219): Google Analytics ölçüm kimliği ve Meta piksel kimliği. Yalnız kimlik girilir, serbest betik yapıştırılmaz; boş alan aracı kaldırır. Google Analytics kimliği büyük harfe çevrilir. Mağaza ayarıdır (`olcumKodlari`), değişiklik kaydına girer (`magaza-ayari.degisti`); aynı kalan girmez.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "googleAnalytics", "metaPiksel" }` (`olcumKodlariSemasi`, `cekirdek/moduller/gorunurluk/olcum-semalari.ts`; en çok 40 harf).
- Servis: `cekirdek/moduller/gorunurluk/olcum.ts` (`olcumKodlariniDegistir`).
- Başarılı (200): `{ "googleAnalytics"?, "metaPiksel"? }`, değişiklikten sonraki kimlikler.
- Hatalar: `dogrulama` (şemaya uymayan girdi; kalıba uymayan kimlik alanın koduyla `olcum-kimligi-bicimi`, hiçbir şey yazılmaz), `yetki` (sahte istek ya da izin yok).

### POST /kapi/yonetici/vergi-ayarlari

Vergi ekranının genel ayarlarını ve kargonun vergi sınıfını birlikte değiştirir (kart 0322). Ayarlar mağaza ayarlarıdır (`vergiAcik`, `vergiAdi`, `fiyatGosterimi`, `fiyatEkMetni`, `vergiAdresi`, `vergiYuvarlama`); fiyat girişi burada değişmez (kart 0326). Değişen her ayar (`magaza-ayari.degisti`) ve kargo sınıfı (`vergi.kargo-sinifi`) değişiklik kaydına girer; aynı kalan girmez.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "vergiAcik", "vergiAdi", "fiyatGosterimi", "fiyatEkMetniTuru": "otomatik" | "yok" | "kendi", "fiyatEkMetni", "vergiAdresi", "vergiYuvarlama", "kargoSinifi": "<kimlik>" | null }` (`vergiAyarlariSemasi`, `cekirdek/moduller/vergi/uc-semalari.ts`). `fiyatEkMetni` yalnız `kendi` türünde okunur.
- Servis: `cekirdek/moduller/vergi/ayarlar.ts` (`vergiAyarlariniDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": { …ayarlar, "kargoSinifi" } }`.
- Hatalar: `dogrulama` (şemaya uymayan girdi; `vergiAdi` `too_small` ya da `ad-bicimi`; `fiyatEkMetni` `too_small` ya da `gecersiz`; `kargoSinifi` `sinif-silinmis`: olmayan ya da silinmiş sınıf; hiçbir şey yazılmaz), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/fiyat-girisi-onizle

Fiyat girişinin (vergi dahil ya da hariç) değişikliğinin önizlemesi (kart 0326, karar 0201): kaç ürün fiyatının çevrileceği, müşteriye 1 kuruş farklı görünecek fiyatlar (ilk 20 satır, ürün adı ve seçimiyle), kargo ücreti ve ücretsiz kargo sınırının önceki ve sonraki hâli, çevrilecek kupon sayısı, sınır ve kuponların çevrildiği sınıf. Hiçbir şey yazılmaz.

- İzin: `vergi.degistir`; fiyatı değiştirme izni (`fiyat.degistir`) ayrıca denetlenir. Sınır: `genel`.
- Girdi: `{ "yeni": "vergi-dahil" | "vergi-haric" }` (`fiyatGirisiOnizlemeSemasi`, `cekirdek/moduller/vergi/uc-semalari.ts`).
- Servis: `cekirdek/moduller/fiyat/giris-degisikligi.ts` (`onizle`), veri `cekirdek/yonetim-paneli/vergi/fiyat-girisi-verisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "eski", "yeni", "surum", "fiyatSayisi", "degisenSayisi", "degisenler": [{ "ad", "once", "sonra" }], "kargoUcreti": { "once", "sonra" }, "ucretsizKargoSiniri": { "once", "sonra" } | null, "kuponSayisi", "sepetSinifi" } }`.
- Hatalar: `dogrulama`, `is-kurali` (`ayni-giris`: giriş zaten bu; `vergi-bolgesi-yok`: mağaza adresinin bölgesi vergi tablosunda yok), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/fiyat-girisi-degistir

Fiyat girişini değiştirir ve kayıtlı tutarları çevirir (kart 0326, karar 0201): ürün fiyatları (geçmişe yeni satır ve `fiyat.degisti`), kupon tutarları (kullanılmışlar da; `kupon.degisti`), kargo ücreti ve ücretsiz kargo sınırı (`magaza-ayari.degisti`), girişin değişikliği (`fiyat-girisi.degisti`) tek işlemde. Planın sürümü önizlemeninkinden farklıysa (arada fiyat, kupon, kargo ya da vergi tablosu değişti) hiçbir şey yazılmaz.

- İzin: `vergi.degistir` ve `fiyat.degistir`. Sınır: `genel`.
- Girdi: `{ "yeni", "surum" }` (`fiyatGirisiDegisikligiSemasi`; sürüm önizlemenin verdiği 32 onaltılık harf).
- Servis: `cekirdek/moduller/fiyat/giris-degisikligi.ts` (`uygula`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `cakisma` (önizlemeden sonra değişen bir şey var), `is-kurali` (`ayni-giris`, `vergi-bolgesi-yok`), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/fiyat-girisi-csv

Müşteriye 1 kuruş farklı görünecek bütün fiyatlar, indirilecek dosya olarak (`text/csv`, önbelleğe alınmaz; `fiyat-girisi-<yeni>.csv`): ürün, seçim, şimdiki ve sonraki tutar (gösterim biçiminde, simgesiz).

- İzin: `vergi.degistir` ve `fiyat.degistir`. Sınır: `genel`.
- Girdi: adres parametresi `yeni`.
- Hatalar: `dogrulama`, `is-kurali`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-sinifi-ekle

Yeni vergi sınıfı (kart 0322): silinmemişlerin sonuna eklenir, oransız başlar.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "sinif": { "ad" } }` (`vergiSinifiEklemeSemasi`; sınıf `sinifGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`sinifEkle`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`ad` `too_small`, `too_big`, `ad-bicimi`), `is-kurali` (`ad-tekrar`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-sinifi-degistir

Vergi sınıfının adı (kart 0322).

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "sinif": { "ad"? } }` (`vergiSinifiDegisikligiSemasi`).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`sinifDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`ad-tekrar`, `sinif-silinmis`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-sinifi-sil

Vergi sınıfını silinmiş işaretler (kart 0322, karar 0060): satırı ve oranları kalır, bağlı ürünler o oranlarla vergilenmeye devam eder; yeni ürüne seçilemez.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`vergiKimlikSemasi`).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`sinifSil`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`sinif-silinmis`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-siniflari-sirala

Vergi sınıflarının yeni sırası (kart 0322): bütün silinmemiş sınıflar tekrarsız verilir; eksik, fazla ya da tekrarlı liste `cakisma` (`siralama-gecersiz`) alır, hiçbir şey yazılmaz. Yalnız sırası değişen kayda girer.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlikler": ["<kimlik>", …] }` (`vergiSinifSiralamaSemasi`).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`siniflariSirala`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `cakisma` (`siralama-gecersiz`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-orani-ekle

Sınıfa oran (kart 0322): ülke, isteğe bağlı il ve posta kodu, yüzde metni ("20", "7,5"), isteğe bağlı ad. Sınıfın oranlarının sonuna gelir.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "sinif": "<kimlik>", "oran": { "ulke", "il"?, "postaKodu"?, "oran", "ad"? } }` (`vergiOraniEklemeSemasi`; oran `oranGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`oranEkle`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`oran` `oran-bicimi`, `oran-siniri`; `ulke`, `il`, `postaKodu` bölge ve adres kodları; `ad` `ad-bicimi`), `bulunamadi` (sınıf), `is-kurali` (`sinif-silinmis`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-orani-degistir

Oranın alanları (kart 0322): yalnız verilen alan değişir, isteğe bağlı alanı (`il`, `postaKodu`, `ad`) boşaltmak için `null` verilir. Bölge kuralı birleşmiş sonuca uygulanır.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "oran": { "ulke"?, "il"?, "postaKodu"?, "oran"?, "ad"? } }` (`vergiOraniDegisikligiSemasi`).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`oranDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`sinif-silinmis`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/vergi-orani-sil

Oranı silinmiş işaretler (kart 0322). Verilen siparişler değişmez.

- İzin: `vergi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`vergiKimlikSemasi`).
- Servis: `cekirdek/moduller/vergi/servis.ts` (`oranSil`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`sinif-silinmis`), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/tema

Panelin tema ekranının verisi (kart 0113): geçerli tema sürümü, sitenin kullanabileceği temalar ve mağaza sahibinin temayı değiştirip değiştiremeyeceği. Sürüm yoksa başlangıç sürümü bir kez yazılır.

- İzin: `tema.gor`. Sınır: `genel`.
- Girdi: yok. Adres parametresi verilirse `dogrulama`.
- Servis: `cekirdek/moduller/tema/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "surum": { "sira", "tema", "ayarlar", "geriDonulenSira" }, "temalar": [{ "kod", "kaynak", "ad" }], "degistirilebilir": true } }`.

### POST /kapi/yonetici/tema

Temayı ve ayarlarını yeni sürüm olarak yayınlar (karar 0080). Tema kodu değişiyorsa düzenin yolu seçilir: yeni temanın düzenini uygulamak ya da düzeni korumak (kart 0113, karar 0091). Tema ve düzen aynı işlemde yazılır, ikisi de değişiklik kaydına girer. Son sürümle aynıysa hiçbir şey yazılmaz.

- İzin: `tema.degistir`. Sınır: `genel`.
- Girdi: `{ "tema", "ayarlar", "duzen"?, "son"? }` (`temaYayiniSemasi`, `cekirdek/moduller/tema/semalar.ts`). `duzen`: `uygula` ya da `koru`; tema aynıysa yok sayılır. `son`: ekranın gördüğü son sürümün sırası (kart 0260); verilirse ve son sürüm o değilse hiçbir şey yazılmaz.
- Servis: `cekirdek/moduller/tema/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "sira", "tema", "ayarlar", "geriDonulenSira": null } }`.
- Hatalar: `dogrulama` (şemaya uymayan girdi; `tema-kullanilamaz`; temanın açmadığı renk ya da tanımsız seçenek; `kontrast-yetersiz` öneriyle (`oneri`); tema değişiyor ama `duzen` yok: `duzen-yolu-gerekli`), `is-kurali` (`tema-degistirilemez`: "Mağaza sahibi temayı değiştirebilir" kapalı), `cakisma` (`tema-degisti`: `son` verildi ve arada başka bir sürüm yazıldı), `yetki` (sahte istek ya da izin yok), `hizmet-kullanilamiyor` (`katalog-bekleniyor`: sitenin başlangıç düzeni kataloğa başvuruyor ve katalog henüz kurulmadı; kart 0114).

### POST /kapi/yonetici/logo-yukle

Gövdedeki görseli mağazanın yeni logosu yapar (kart 0094, karar 0059). Dosya kart 0072'nin yoluyla kaydedilir: tür içerikten anlaşılır (PNG, JPEG, WebP), görsel yeniden kodlanır, gömülü bilgiler silinir. Ayar değişikliği değişiklik kaydına girer, önceki yüklenen logo silinmiş işaretlenir.

- İzin: `magaza-ayarlari.degistir`. Sınır: `yukleme`.
- Girdi: dosya gövdesi (`govde: "dosya"`, `logoYuklemeSemasi`, `cekirdek/moduller/magaza-ayarlari/semalar.ts`).
- Servis: `cekirdek/moduller/magaza-ayarlari/logo.ts` (`logoyuDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": { "kaynak": "yuklenen", "adres" } }`. `adres` logo ucunun özetli yoludur.
- Hatalar: `dogrulama` (`dosya` alanında `dosyaHatalari`'ndan biri: `bos`, `cok-buyuk`, `tur-izinsiz`, `bozuk`, `cok-fazla-piksel`), `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/logo-kaldir

Yüklenen logoyu kaldırır (kart 0094): sitenin ilk logosu, o da yoksa mağaza adı görünür. Yüklenen logo yoksa hiçbir şey yazılmaz.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{}` (`logoKaldirmaSemasi`).
- Servis: `cekirdek/moduller/magaza-ayarlari/logo.ts` (`logoyuKaldir`).
- Başarılı (200): `{ "basarili": true, "veri": { "kaynak", "adres" } }`. Logo kalmadıysa ikisi de `null`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/tema-geri-don

Önceki bir tema sürümüne döner: o sürüm yeni sürüm olarak yazılır (karar 0080). Tema kodu değişiyorsa düzen de, dönülen sürüm geçerliyken son hâliyle getirilir; sonradan yapılan düzen değişiklikleri düzen geçmişinde kalır (kart 0113, karar 0091).

- İzin: `tema.degistir`. Sınır: `genel`.
- Girdi: `{ "sira"?, "son"? }` (`temaGeriDonusSemasi`). Sıra verilmezse bir önceki sürüm. `son`: ekranın gördüğü son sürümün sırası (kart 0148); verilirse ve son sürüm o değilse hiçbir şey yazılmaz.
- Servis: `cekirdek/moduller/tema/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "sira", "tema", "ayarlar", "geriDonulenSira" } }`.
- Hatalar: `dogrulama` (`surum-gecersiz`: olmayan, son ya da bozuk sıra), `cakisma` (`tema-degisti`: `son` verildi ve son sürüm o değil), `is-kurali` (`tema-degistirilemez`; `surum-kullanilamaz`: teması bugün kullanılamayan ya da bugünkü kurallardan geçmeyen sürüm), `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`: sitenin başlangıç düzeni kataloğa başvuruyor ve katalog henüz kurulmadı; kart 0114).

### GET /kapi/yonetici/demolar

Demolar ekranının verisi (kart 0347, karar 0204): sunulan demo paketlerinin tanımları, son tamamlanan içe aktarma (geri dönüş onu alır), süren iş ve son başarısız iş. Paket sitenin dili, para birimi ve saat dilimine uymuyorsa ya da "Kullanılabilecek demolar"da değilse sunulmaz. Demolar ekranı kapalıysa ya da site tema demosuysa yalnız `{ "acik": false }`.

- İzin: `demo.gor`. Sınır: `genel`.
- Girdi: yok (`demoDurumuSemasi`, `cekirdek/moduller/demo/semalar.ts`). Adres parametresi verilirse `dogrulama`.
- Servis: `cekirdek/moduller/demo/servis.ts` (`durumOku`).
- Başarılı (200): `{ "basarili": true, "veri": { "acik": true, "temaDegistirilebilir", "satista", "demolar": [{ "kod", "ad", "sektor", "aciklama", "onizleme", "gezinti", "onerilenTema", "dil", "paraBirimi", "saatDilimi", "vergiSiniflari", "sayilar" }], "suren", "son", "sonHata" } }`. `sayilar`: paketin içeriği `{ "urun", "kategori", "blogYazisi", "sayfa", "kupon" }` (kart 0348). `suren`, `son`, `sonHata`: `{ "kimlik", "demo", "ornekVeri", "tema", "durum", "hata", "istekZamani", "bitisZamani", "asama", "gorselKaydedilen", "gorselToplam", "ozet", "isteyen" }` ya da `null`. `asama`: süren işte `gorseller` ya da `yaziliyor` (kart 0348). `ozet`: tamamlanan içe aktarmada kayıt türlerine göre `{ "yazilan", "kaldirilan" }`. `isteyen` her zaman `null`dır: isteyenin e-postası uçtan dönmez (`durumOku`'nun varsayılanı), ekran onu sunucuda yalnız `ekip.gor` izni olana gösterir.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/demo-gorseli

Paketin panelde gösterilen görseli (kart 0348, karar 0204): demonun kartındaki önizleme ve "Önizlemeye bak"ın üç görseli (ana sayfa, kategori, ürün sayfası). Yalnız sunulan paketin tanımının adlandırdığı dört görsel verilir; türü içerikten bulunur. Önbellek özeldir.

- İzin: `demo.gor`. Sınır: `gorsel`.
- Girdi: `?demo=<kod>&gorsel=onizleme|anaSayfa|kategori|urun` (`demoGorseliSemasi`).
- Servis: `cekirdek/moduller/demo/servis.ts` (`gorselOku`), `cekirdek/moduller/demo/paket.ts` (`demoGorseliniOku`).
- Başarılı (200): görselin kendisi (`Cache-Control: private`, `X-Content-Type-Options: nosniff`, `ETag`).
- Hatalar: `dogrulama`, `bulunamadi` (Demolar ekranı kapalı, paket sunulmuyor ya da görsel okunamıyor), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/demo-ice-aktar

Bir demoyu mağazaya almayı ister (kart 0347, karar 0204, 0208). İstek satırı ve arka plan işi aynı işlemde yazılır; iş paketi tek işlemde yazar: önceki içe aktarmaların dokunulmamış örnekleri kalkar, seçildiyse önerilen temaya geçilir (düzen yolu "koru"), örnek veri seçildiyse katalog, sayfalar, blog ve kuponlar, her zaman menüler ve düzen yazılır. Mağazanın aynı adlı kategorisine, markasına, etiketine, özelliğine ve blog kategorisine bağlanılır; mağazada kullanılan adres adı, menü kodu ve kupon kodu sayı alır. Değişiklik kaydına içe aktarmanın tek özet satırı girer.

- İzin: `demo.ice-aktar` (yalnız mağaza sahibi). Sınır: `genel`.
- Girdi: `{ "demo", "ornekVeri", "temaDegissin" }` (`demoIceAktarmaSemasi`).
- İş sürerken satır aşamasını ve görsellerin ilerlemesini yazar; bitince (tamamlandı ya da içe aktarılamadı) içe aktarma iznine sahip yöneticilere panel bildirimi gider, e-posta gitmez (kart 0348).
- Servis: `cekirdek/moduller/demo/servis.ts` (`iste`), iş `demo-ice-aktarma` (`cekirdek/moduller/demo/isler.ts`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama`, `bulunamadi` (paket yok ya da sunulmuyor), `is-kurali` (`demolar-kapali`; `demo-uygun-degil`: paket sitenin kurallarından geçmiyor; `tema-degistirilemez`; `magaza-satista`: satıştaki mağazaya örnek veri), `cakisma` (`is-suruyor`: bekleyen ya da süren iş var; süren işi beklemeden döner), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/demo-geri-al

Son tamamlanan içe aktarmayı geri alır (kart 0347, karar 0204, 0208): içe aktarmadan önceki düzen yeni sürüm olarak yazılır, tema değiştiyse önceki tema sürümüne dönülür, içe aktarmanın dokunulmamış örnekleri ve menüleri kalkar, geçişte kaldırdığı önceki demonun örnekleri ve menüleri geri gelir. Değişiklik kaydına tek özet satırı girer.

- İzin: `demo.ice-aktar`. Sınır: `genel`.
- Girdi: `{ "iceAktarma" }` (`demoGeriAlmaSemasi`): ekranın gördüğü son içe aktarma.
- Servis: `cekirdek/moduller/demo/servis.ts` (`geriAl`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `is-kurali` (`demolar-kapali`), `cakisma` (`ice-aktarma-degisti`: son içe aktarma o değil; `sonra-degisti`: içe aktarmadan sonra düzen ya da tema değişti; `is-suruyor`: içe aktarma sürüyor, beklemeden döner), `oturum-yok`, `yetki`. Geçişte kaldırılan önceki örneğin adresi ya da kodu arada başka kayda verildiyse o örnek geri gelmez, geri dönüş yine yapılır (özet kayıtta `atlanan`).

### GET /kapi/yonetici/duzen

Panelin vitrin bölümleri ekranının verisi (kart 0142): üst kısım, ana sayfa ve alt kısmın bölümleri sırasıyla, vitrinde çizilmeyen bölümün nedeniyle; geçerli düzen sürümünün sırası ve bölüm formunun seçenekleri (silinmemiş kategori, marka, etiket, ürün, menü ve sitede kayıtlı görseller; her liste üst sınırlı, `panelSecenekSinirlari`). Sürüm yoksa başlangıç düzeni bir kez yazılır.

- İzin: `duzen.gor`. Sınır: `genel`.
- Girdi: yok (`duzenDurumuSemasi`, `cekirdek/moduller/duzen/semalar.ts`). Adres parametresi verilirse `dogrulama`.
- Servis: `cekirdek/moduller/duzen/servis.ts`, seçenekler `cekirdek/moduller/duzen/secenekler.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "sira", "alanlar": { "ust-kisim": [{ "bolum": { "kimlik", "tur", "gorunum", "gizli", "degerler" }, "cizilir", "neden"? }], "ana-sayfa": [...], "alt-kisim": [...] }, "secenekler": { "kategoriler", "markalar", "etiketler", "urunler", "menuler", "gorseller" } } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`; kart 0114).
- `cizilir` düzenin kuralıdır (gizli, işlevsiz, geçersiz). Vitrinde içeriği boş kaldığı için bugün çizilmeyen bölümü uç ayırmaz; panelin ekranı sunucuda vitrinin bağlamını okuyarak ayrıca işaretler (kart 0172, `bolumBosluklari`).

### POST /kapi/yonetici/duzen-bolum-ekle

Alana yeni bölüm ekler (kart 0142). Düzenin yeni sürümü olarak hemen yayınlanır (karar 0080). Sıra verilmezse alanın sonuna, `0` en üste.

- İzin: `duzen.degistir`. Sınır: `genel`.
- Girdi: `{ "alan", "tur", "gorunum"?, "gizli"?, "degerler", "sira"? }` (`bolumEklemeSemasi`). Değerler bölümün tarifinden denetlenir.
- Servis: `cekirdek/moduller/duzen/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (şemaya ya da tarife uymayan değer, alanın yolu ve koduyla; `bolum-tanimsiz`, `bolum-alani-uygun-degil`, `gorunum-tanimsiz`; `kayit-yok`, `gorsel-gecersiz`: başvurulan kayıt yok ya da silinmiş; `alan-dolu`), `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`).

### POST /kapi/yonetici/duzen-bolum-degistir

Bölümün değerlerini (bütün olarak) ve görünümünü değiştirir (kart 0142). Aynı değer yazılırsa sürüm yazılmaz.

- İzin: `duzen.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "gorunum"?, "degerler"? }` (`bolumDegisikligiSemasi`).
- Servis: `cekirdek/moduller/duzen/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (ekleme ile aynı kodlar), `bulunamadi` (bölüm yok), `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`).

### POST /kapi/yonetici/duzen-bolum-gorunurlugu

Bölümü gizler ya da gösterir (kart 0142). Değerlerine bakılmaz.

- İzin: `duzen.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "gizli" }` (`bolumGorunurluguSemasi`).
- Servis: `cekirdek/moduller/duzen/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`).

### POST /kapi/yonetici/duzen-bolum-sil

Bölümü düzenden kaldırır (kart 0142). Bölüm önceki sürümlerde kalır: "önceki hâline dön" onu geri getirir.

- İzin: `duzen.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`bolumSilmeSemasi`).
- Servis: `cekirdek/moduller/duzen/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "sira" } }`: silmenin yazdığı sürümün sırası. Panelin "Geri al"ı bu sırayla döner.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`).

### POST /kapi/yonetici/duzen-sirala

Bir alandaki bölümlerin yeni sırası (kart 0142): alandaki bütün bölümlerin kimlikleri, her biri bir kez.

- İzin: `duzen.degistir`. Sınır: `genel`.
- Girdi: `{ "alan", "kimlikler" }` (`bolumSiralamaSemasi`).
- Servis: `cekirdek/moduller/duzen/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`siralama-gecersiz`: eksik, fazla, tekrarlı ya da başka alanın kimliği), `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`).

### POST /kapi/yonetici/duzen-geri-don

Düzenin önceki hâline döner (kart 0142, karar 0080 ve 0115): bir önceki sürümün düzeni yeni sürüm olarak yazılır. Art arda çağrılırsa son iki hâl arasında gidip gelir. Çağıran gördüğü son sürümün sırasını verir: arada başka bir sürüm yazıldıysa (başka bir değişiklik, aynı düğmeye ikinci basış) hiçbir şey yazılmaz.

- İzin: `duzen.degistir`. Sınır: `genel`.
- Girdi: `{ "son" }` (`duzenGeriDonusSemasi`): ekranın gördüğü son sürümün sırası.
- Servis: `cekirdek/moduller/duzen/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "sira" } }`: geçerli sürümün sırası.
- Hatalar: `cakisma` (`duzen-degisti`: son sürüm `son` değil), `is-kurali` (`onceki-surum-yok`: düzenin tek sürümü var; `surum-kullanilamaz`: önceki hâlin başvurduğu bir kayıt sonradan silinmiş; `tema-degisikligi`: son sürümü tema değişikliği yazdı, tema geri dönüşüyle alınır), `dogrulama`, `oturum-yok`, `yetki`, `hizmet-kullanilamiyor` (`katalog-bekleniyor`).

### GET /kapi/yonetici/panel-gorseli

Paneldeki görsel önizlemesi (kart 0142): sitede kayıtlı bir görselin kayıttaki boyutu. Vitrin görseli ucu yalnız vitrinde kullanılan görseli verir; panel henüz seçilmemiş görseli de gösterir. Vitrin bölümleri, kategoriler ve markalar ekranı kullanır (kart 0261). Yanıt zarf değil, dosyanın kendisidir (`nosniff`, etiket, 304); yetkili uç olduğu için `Cache-Control: private` (ortak önbelleğe girmez). Hata zarfla döner.

- İzin: `dosya.gor`. Sınır: `gorsel`.
- Girdi: adres parametreleri `d` (görselin dosya kimliği) ve `b` (boyutun adı: `kucuk`, `orta`, `buyuk`, `tam`; `panelGorseliSemasi`).
- Servis: `cekirdek/moduller/dosya/gorsel-boyutu.ts`.
- Başarılı (200): görselin o boyuttaki dosyası. Özgün görsel ve boyut dosyasının kendi kimliği verilmez.
- Hatalar: `dogrulama`, `bulunamadi` (görsel yok, silinmiş ya da o boyutu yok), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/menuler

Panelin menüler ekranının menü listesi (kart 0143): silinmemiş menüler, koduna göre.

- İzin: `menu.gor`. Sınır: `genel`.
- Girdi: yok (`menulerSemasi`, `cekirdek/moduller/menu/semalar.ts`).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "menuler": [{ "kimlik", "kod", "ad", "tur" }] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/menu

Bir menü öğeleriyle (kart 0143, karar 0082): her öğenin metni, görünen metni, hedefi, bağlı kaydın adı ve adres adı (`kayit`), durumu (`gecerli`, `hedef-silindi`, `hedef-gorunmuyor`, `bos-baslik`) ve altları. Kategori menüsünde öğe yerine kategori ağacı gelir (`kategoriAgaci`). Taslak sabit sayfanın ve (blog kapalıyken ya da yazı vitrinde değilken) blog yazısının öğesi `hedef-gorunmuyor`'dur (kart 0273).

- İzin: `menu.gor`. Sınır: `genel`.
- Girdi: adres parametresi `kimlik` (`menuOkumaSemasi`).
- Servis: `cekirdek/moduller/menu/servis.ts` (`panelMenusu`).
- Başarılı (200): `{ "basarili": true, "veri": { "menu": { "kimlik", "kod", "ad", "tur" }, "ogeler": [...] } }` ya da `{ ..., "kategoriAgaci": [...] }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/menu-ekle

Yeni menü (kart 0143). Kod ve tür açılırken verilir, sonra değişmez.

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "kod", "ad", "tur" }` (`menuEklemeSemasi`; kurallar `menuGirdisi`).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`kod-bicimi`, `kayda-uygun-degil`, `denetim-karakteri`), `cakisma` (`kod-tekrar`), `is-kurali` (`menu-sayisi`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/menu-degistir

Menünün adı (kart 0143).

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "ad" }` (`menuDegisikligiSemasi`).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/menu-sil

Menüyü ve öğelerini siler (kart 0143). Menüye başvuran vitrin bölümü değişmez; menü olmadan çizilmez.

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`menuSilmeSemasi`).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/menu-ogesi-ekle

Menüye öğe ekler (kart 0143). Verilmeyen üst en üst düzeydir, verilmeyen sıra kardeşlerin sonudur. Hedef türleri menü kaydındadır: kategori, marka, ürün, sabit sayfa (`sayfa`) ve blog yazısı (`blog-yazisi`, kart 0273) kimlikle, adres ve başlık.

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "menu", "oge": { "metin"?, "hedef", "ust"?, "sira"? } }` (`ogeEklemeSemasi`; öğe ortak `ogeGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`metin-gerekli`, `baglanti-gecersiz`, `hedef-kullanilamaz`, `hedef-yok`, `ust-gecersiz`, ...), `is-kurali` (`derinlik`, `kategori-menusu`, `menu-dolu`), `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/menu-ogesi-degistir

Öğeyi değiştirir ya da taşır (kart 0143): yalnız verilen alan değişir, üstün değişmesi taşımadır ve öğe yeni kardeşlerin sonuna gelir.

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "oge": { "metin"?, "hedef"?, "ust"?, "sira"? } }` (`ogeDegisikligiSemasi`; öğe ortak `ogeDegisikligi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: ekleme ile aynı kodlar, `bulunamadi`.

### POST /kapi/yonetici/menu-ogesi-sil

Öğeyi ve altlarını siler (kart 0143).

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`ogeSilmeSemasi`).
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/menu-sirala

Aynı üstün altındaki öğelerin yeni sırası (kart 0143): kardeşlerin hepsi, her biri bir kez.

- İzin: `menu.degistir`. Sınır: `genel`.
- Girdi: `{ "menu", "ust", "kimlikler" }` (`ogeSiralamaSemasi`); en üst düzey için `ust` `null`.
- Servis: `cekirdek/moduller/menu/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`siralama-gecersiz`, `ust-gecersiz`), `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/kategori-ekle

Yeni kategori (kart 0261). Verilmeyen adres adı addan üretilir, verilmeyen üst en üsttür, verilmeyen sıra kardeşlerin sonudur.

- İzin: `kategori.degistir`. Sınır: `genel`.
- Girdi: `{ "kategori": { "ad", "adresAdi"?, "aciklama"?, "aramaBasligi"?, "aramaAciklamasi"?, "ust"?, "sira"?, "gorsel"? } }` (`kategoriEklemeSemasi`; kategori `kategoriGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/kategori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`adres-adi-bicimi`, `kayda-uygun-degil`, `ust-gecersiz`, `gorsel-gecersiz`, ...), `cakisma` (`ad-tekrar`, `adres-adi-tekrar`, `adres-adi-eski`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/kategori-degistir

Kategoriyi değiştirir ya da taşır (kart 0261): yalnız verilen alan değişir; üstün değişmesi taşımadır ve kategori yeni kardeşlerin sonuna gelir. Açıklamayı ve görseli kaldırmak için `null`.

- İzin: `kategori.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "kategori": { "ad"?, "adresAdi"?, "aciklama"?, "ust"?, "sira"?, "gorsel"? } }` (`kategoriDegisikligiSemasi`; kategori `kategoriDegisikligi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/kategori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: ekleme ile aynı kodlar, `is-kurali` (`dongu`), `bulunamadi`.

### POST /kapi/yonetici/kategori-sil

Kategoriyi siler (kart 0261): alt kategorileri bir üste çıkar, ürün bağlantıları kalkar; ürünler silinmez. Üste çıkan alt kategori orada aynı adlı bir kardeşle karşılaşacaksa hiçbir şey değişmez.

- İzin: `kategori.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`kategoriSilmeSemasi`).
- Servis: `cekirdek/moduller/kategori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `cakisma` (`silmede-ad-tekrar`, her biri alt kategorinin kimliğiyle), `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/kategori-sirala

Aynı üstün altındaki kategorilerin yeni sırası (kart 0261): silinmemiş kardeşlerin hepsi, her biri bir kez. Eksik, fazla ya da tekrarlı liste ekranın eski gördüğü sıradır, hiçbir şey değişmez.

- İzin: `kategori.degistir`. Sınır: `genel`.
- Girdi: `{ "ust", "kimlikler" }` (`kategoriSiralamaSemasi`); en üst düzey için `ust` `null`.
- Servis: `cekirdek/moduller/kategori/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`ust-gecersiz`), `cakisma` (`siralama-gecersiz`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/marka-ekle

Yeni marka (kart 0261). Açıklaması ve logosu (sitedeki bir görselin kimliği) girilir. Verilmeyen adres adı addan üretilir.

- İzin: `marka.degistir`. Sınır: `genel`.
- Girdi: `{ "grup": { "ad", "adresAdi"?, "aciklama"?, "logo"?, "aramaBasligi"?, "aramaAciklamasi"? } }` (`grupEklemeSemasi`; grup `markaGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/urun/grup-servisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`adres-adi-bicimi`, `kayda-uygun-degil`, `gorsel-gecersiz`, ...), `cakisma` (`ad-tekrar`, `adres-adi-tekrar`, `adres-adi-eski`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/marka-degistir

Markayı değiştirir (kart 0261): yalnız verilen alan değişir; açıklamayı ve logoyu kaldırmak için `null`.

- İzin: `marka.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "grup": { "ad"?, "adresAdi"?, "aciklama"?, "logo"? } }` (`grupDegisikligiSemasi`; grup `markaDegisikligi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/urun/grup-servisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: ekleme ile aynı kodlar, `bulunamadi`.

### POST /kapi/yonetici/marka-sil

Markayı siler (kart 0261): silinmiş işaretlenir, ürün bağlantıları kalkar; ürünler silinmez.

- İzin: `marka.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`grupSilmeSemasi`).
- Servis: `cekirdek/moduller/urun/grup-servisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/etiket-ekle

Yeni etiket (kart 0261). Yalnız ad ve adres adı girilir. Verilmeyen adres adı addan üretilir.

- İzin: `etiket.degistir`. Sınır: `genel`.
- Girdi: `{ "grup": { "ad", "adresAdi"?, "aramaBasligi"?, "aramaAciklamasi"? } }` (`grupEklemeSemasi`; grup `etiketGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/urun/grup-servisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`adres-adi-bicimi`, `kayda-uygun-degil`, ...), `cakisma` (`ad-tekrar`, `adres-adi-tekrar`, `adres-adi-eski`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/etiket-degistir

Etiketi değiştirir (kart 0261): yalnız verilen alan değişir.

- İzin: `etiket.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "grup": { "ad"?, "adresAdi"? } }` (`grupDegisikligiSemasi`; grup `etiketDegisikligi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/urun/grup-servisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: ekleme ile aynı kodlar, `bulunamadi`.

### POST /kapi/yonetici/etiket-sil

Etiketi siler (kart 0261): silinmiş işaretlenir, ürün bağlantıları kalkar; ürünler silinmez.

- İzin: `etiket.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`grupSilmeSemasi`).
- Servis: `cekirdek/moduller/urun/grup-servisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/yonlendirme-ekle

Elle yönlendirme (kart 0472, karar 0269): eski adres (yol) sitenin bir yoluna ya da bir kayda (kimliğiyle) kalıcı olarak yönlenir. Kaydın sayfasının yolu kayda çevrilir; başka yönlendirmenin kaynağına giden hedef onun hedefine kısaltılır, yeni kaynağa giden yönlendirmeler yeni hedefe çevrilir.

- İzin: `yonlendirme.degistir`. Sınır: `genel`.
- Girdi: `{ "yonlendirme": { "kaynak", "hedef": { "tur": "yol", "yol" } | { "tur": "kayit", "kayitTuru", "kimlik" } } }` (`yonlendirmeGirdisi`).
- Servis: `cekirdek/moduller/gorunurluk/yonlendirme.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`kaynak-bicimi`, `kaynak-sorgulu`, `kaynak-uzun`, `kaynak-ayrilmis`, `hedef-bicimi`, `hedef-uzun`, `hedef-ayrilmis`, `hedef-kayit-yok`, `dongu`), `cakisma` (`kaynak-kayit` ayrıntıda kaydın türü ve adıyla, `kaynak-eski-adres`, `kaynak-var`), `is-kurali` (`sinir`), `oturum-yok`, `yetki`. Kod ayrıntının `kod` alanındadır, `alan` `kaynak` ya da `hedef`.

### POST /kapi/yonetici/yonlendirme-degistir

Elle yönlendirmenin kaynağını ve hedefini değiştirir (kart 0472). Kurallar eklemeyle aynıdır.

- İzin: `yonlendirme.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "yonlendirme": { "kaynak", "hedef" } }`.
- Servis: `cekirdek/moduller/gorunurluk/yonlendirme.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: ekleme ile aynı kodlar, `bulunamadi`.

### POST /kapi/yonetici/yonlendirme-sil

Elle yönlendirmeyi kaldırır (kart 0472). Ad değişince oluşan yönlendirme (eski adres) kaldırılamaz.

- İzin: `yonlendirme.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }`.
- Servis: `cekirdek/moduller/gorunurluk/yonlendirme.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ozellik-ekle

Yeni ürün özelliği (kart 0261). Liste türünde seçenekler birlikte, listedeki sırayla verilir; verilmeyen sıra özelliklerin sonudur.

- İzin: `ozellik.degistir`. Sınır: `genel`.
- Girdi: `{ "ozellik": { "ad", "tur", "birim"?, "filtrede"?, "sira"?, "secenekler"? } }` (`ozellikEklemeSemasi`; özellik `ozellikGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/ozellik/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`birim-yalniz-sayi`, `secenek-yalniz-liste`, `kayda-uygun-degil`, ...), `cakisma` (`ad-tekrar`, `secenek-ad-tekrar` seçeneğin yeriyle: `secenekler.<sıra>`), `is-kurali` (`ozellik-siniri`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ozellik-kaydet

Panelin özellik formunun tek kaydı (kart 0261): alanlar ve seçeneklerin son hâli tek işlemde yazılır. Kimliği olan seçenek var olandır (adı değişebilir), kimliği olmayan yenidir, listede olmayan var olan seçenek silinir ve değeri ürünlerden kalkar; seçenekler listedeki sıraya konur. Biri yazılamazsa hiçbiri yazılmaz. Seçenek çıkarmak silmedir: yöneticinin ayrıca `ozellik.sil` izni olmalı (görevli çıkaramaz), yoksa `yetki` (`secenek-silme-yetkisi`) ve hiçbir şey değişmez.

- İzin: `ozellik.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "ozellik": { "ad", "tur", "birim", "filtrede", "secenekler": [{ "kimlik"?, "ad" }] } }` (`ozellikKaydiSemasi`; özellik `ozellikKaydi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/ozellik/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`birim-yalniz-sayi`, `secenek-yalniz-liste`, ...), `cakisma` (`ad-tekrar`; `secenek-ad-tekrar` seçeneğin yeriyle: `secenekler.<sıra>.ad`; `siralama-gecersiz`: ekranın gördüğü seçenek artık yok), `is-kurali` (`tur-degisemez`, `secenek-siniri`), `bulunamadi`, `oturum-yok`, `yetki` (`secenek-silme-yetkisi` dahil).

### POST /kapi/yonetici/ozellik-sil

Özelliği siler (kart 0261): silinmiş işaretlenir, değerleri ürünlerden kalkar; ürünler silinmez.

- İzin: `ozellik.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`ozellikSilmeSemasi`).
- Servis: `cekirdek/moduller/ozellik/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ozellik-sirala

Özelliklerin yeni sırası (kart 0261): ürün sayfasındaki tablonun sırası. Silinmemiş özelliklerin hepsi, her biri bir kez.

- İzin: `ozellik.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlikler" }` (`ozellikSiralamaSemasi`).
- Servis: `cekirdek/moduller/ozellik/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `cakisma` (`siralama-gecersiz`), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/urunler

Panelin ürün listesinin bir sayfası (kart 0262, karar 0161): taslak, zamanlanmış, gizli ve arşiv dahil bütün silinmemiş ürünler. Arama ad, silinmemiş birimin stok kodu ya da barkodudur (barkod kart 0321'den beri; panelin aramasıyla aynı koşul). Girdi ve yanıt panel sayfasınınkiyle aynıdır (liste tanımı `urunListesiTanimi`, `urunListesiVerisi`). Satırın fiyatı vitrindeki kartın fiyatı (`fiyatAraliklari`), stok durumu vitrinin kuralıdır (`stokDurumlari`). Ana görsel yalnız sitedeki görselleri görme izni (`dosya.gor`) olana verilir.

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: adres parametreleri `durum` (yayın durumları, virgülle), `kategori` ve `marka` (kimlikler, virgülle; kategori alt kategorileriyle), `stok` (`stokta`, `dusuk`, `tukendi`, virgülle), `ara` (ad ya da stok kodu, en çok 100 karakter), `sirala` (`son-degisen`, `ad-artan`, `ad-azalan`, `stok-artan`, `stok-azalan`, `fiyat-artan`, `fiyat-azalan`), `sayfa` (`listeUcuSemasi`).
- Servis: `cekirdek/moduller/urun/panel-listesi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar": [{ "kimlik", "ad", "adresAdi", "stokKodu", "birlesim", "durum", "yayinZamani", "kategoriler", "gorsel"?, "fiyat", "stok": { "durum", "toplam", "tukenenBirlesim" }, "vitrinde" }], "toplam", "sayfa", "sayfaSayisi", "sayfaBoyu", "sekmeSayilari" } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urunler-toplu

Seçilen ürünlere toplu işlem (kart 0262, karar 0157): yayınla, taslağa al, arşive al, sil. Her ürün tekil işlemle (`urunDegistir`, `urunSil`) kendi işleminde yapılır; işlenemeyen ürün nedeninin koduyla döner, ötekiler işlenir. Uç değiştirme iznini ister; silme ayrıca `urun.sil` ister (görevli silemez).

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: `{ "islem", "urunler": [kimlik] }` (`urunTopluIslemiSemasi`; en çok bir sayfa, 100 ürün).
- Servis: `cekirdek/moduller/urun/panel-listesi.ts` (`urunTopluIslem`).
- Başarılı (200): `{ "basarili": true, "veri": { "islenen": [kimlik], "islenemeyen": [{ "anahtar", "kod" }] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki` (silme izni yok).

### POST /kapi/yonetici/urunler-toplu-onizle

Seçilen ürünlerin toplu düzenlemesinin önizlemesi (kart 0314, karar 0189): fiyat, stok, kategoriye ekleme ya da kategoriden çıkarma. Hiçbir şey yazılmaz. Her ürünün her biriminin (basit ürünün birimi ya da birleşimleri, değerlerin sırasıyla) eski ve yeni değeri sitenin biçimiyle yazılı gelir; işlenemeyen ürün ve atlanan birim nedeniyle (`urunTopluDuzenlemeNedenleri`). `gorulen` değişecek ürünlerin bugünkü değerleridir: uygulama onlarla gönderilir. Uç ürünü görme iznini ister; işin kendi izni ayrıca denetlenir: fiyat `fiyat.degistir`, stok `stok.duzelt`, kategori `urun.degistir` (`urunTopluDuzenlemeleri`).

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: `{ "urunler": [kimlik], "duzenleme" }` (`topluOnizlemeSemasi`; en çok 100 ürün). `duzenleme` şunlardan biri: `{ "islem": "fiyat", "hedef": "satis" | "indirimli", "yontem": "artir" | "azalt" | "satistan-indir", "birim": "oran" | "tutar", "deger", "indirimBaslangici", "indirimBitisi" }` (değer sitenin biçimiyle yazı, oran yüzde ve en çok iki ondalık; zaman sitenin saat diliminde yerel, boşsa birimin kayıtlı zamanı), `{ "islem": "stok", "yontem": "ekle" | "cikar" | "cek", "miktar", "sebep", "not"? }`, `{ "islem": "kategori-ekle" | "kategori-cikar", "kategoriler": [kimlik] }` (en çok 20).
- Servis: `cekirdek/moduller/urun/toplu-duzenleme.ts` (`topluOnizle`), biçim `cekirdek/yonetim-paneli/urunler/toplu-duzenleme-verisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "urunler": [{ "kimlik", "ad", "degisir", "neden"?, "satirlar": [{ "degerler", "satis", "eski", "yeni", "neden"? }] }], "urunSayisi", "birimSayisi", "gorulen": { urun: { birim: { "satis", "indirimli" } | { "miktar" } } } } }`.
- Hatalar: `dogrulama` (`duzenleme.deger`: `too_small`, `oran-okunamadi`, `tutar-okunamadi`, `deger-sifir`, `oran-siniri`; `duzenleme.miktar`: `too_small`, `miktar-okunamadi`, `deger-sifir`, `stok-siniri`; `duzenleme.not`: `not-gerekli`; `duzenleme.yontem`: `yontem-gecersiz`; `duzenleme.indirimBaslangici`, `duzenleme.indirimBitisi`: `indirim-zamani-gecersiz`, `indirim-zamani-indirimsiz`, `indirim-sirasi`; `duzenleme.kategoriler`: `kategori-gecersiz`), `oturum-yok`, `yetki` (işin izni yok).

### POST /kapi/yonetici/urunler-toplu-duzenle

Önizlenen toplu düzenlemenin uygulanması (kart 0314, karar 0189). Her ürün kendi işleminde, fiyat servisiyle (`fiyatYaz`), stok servisiyle (`stokDuzelt`) ya da ürün servisiyle (`urunDegistir`) yazılır: fiyat ve stok geçmişine ve değişiklik kaydına yazanıyla girer. Ürünün bugünkü değerleri ya da birimleri `gorulen`'den farklıysa ürün `degisti` ile işlenmez; kurala aykırı birimi olan ürünün hiçbir birimi yazılmaz. İşlenemeyen ürün nedeninin koduyla döner, ötekiler işlenir. Yeni fiyat kuruşa yuvarlanır (yarım yukarı). İzinler önizlemeyle aynıdır.

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: `{ "urunler", "duzenleme", "gorulen" }` (`topluUygulamaSemasi`).
- Servis: `cekirdek/moduller/urun/toplu-duzenleme.ts` (`topluUygula`).
- Başarılı (200): `{ "basarili": true, "veri": { "islenen": [kimlik], "islenemeyen": [{ "anahtar", "kod" }] } }`.
- Hatalar: `dogrulama` (önizlemeninkiler), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-ekle

Yeni ürün (kart 0263): panelin ürün ekranından. Durum verilmezse ürün taslaktır. Ağırlık (`agirlik`) sitenin ağırlık biriminde, sayı türündeki özellik değeri sitenin sayı biçiminde metin olarak gelir, sunucu okur; öteki alanlar `urunGirdisi` şemasıyla doğrulanır. Seçenekler bölümü (kart 0264, karar 0163) `varyant` ile verilirse ürünle aynı işlemde yazılır: seçeneklerin, değerlerin ve birleşim alanlarının son hâli (`varyantKaydi`), birleşimin ağırlığı metin olarak; biri düşerse hiçbiri kalmaz. Değişiklikte seçenekler ürünün alanlarından önce yazılır (son seçeneği kalkan ürünün birim alanları yeni basit birime gider). `gorulen` ekranın gördüğü kayıtlı seçenek ve değer kimlikleridir: üründe başkası varsa `cakisma` (`varyant-degisti`) ve hiçbir şey yazılmaz. Kayıtlı seçenek ya da değer silmek (birleşimlerini siler) ayrıca `urun.sil` ister, yoksa `yetki` (`varyant-silme-yetkisi`) ve hiçbir şey yazılmaz. Fiyat ve stok bölümleri (kart 0265) `fiyatStok` ile en son, aynı işlemde yazılır (`panelFiyatStokYaz`): her satır bir birimdir (basit ürünün birimi ya da birleşimin değer sıraları; kayıtlı birimde `birim` kimliği, tutmazsa `cakisma` `varyant-degisti`), tutar sitenin para biçimiyle metin, stok yeni miktar ve görülen miktarla; indirimin zamanı, stok sebebi ve not ortaktır, zaman yalnız `ortakZaman` işaretli satıra yazılır (öteki indirimli satırın kendi zamanı kalır). Stoklar birim kimliği sırasıyla yazılır. Fiyat ayrıca `fiyat.degistir` (`fiyat-yetkisi`), stok `stok.duzelt` (`stok-yetkisi`) ister. Galeri (kart 0266) `galeri` ile seçeneklerden sonra, aynı işlemde yazılır (`panelGaleriYaz`, `cekirdek/moduller/urun/panel-galeri.ts`): `ogeler` galerinin son hâlidir, sırasıyla (ilk görsel ana görsel); her öğe kayıtlı öğe (`kimlik`), yüklenmiş görsel (`dosya`, `urun-gorseli-yukle`'nin döndürdüğü) ya da video bağlantısıdır (`video`), hepsi `alternatifMetin` ile. `gorulen` ekranın gördüğü kayıtlı öğelerdir: galeride başkası varsa `cakisma` (`galeri-degisti`) ve hiçbir şey yazılmaz. Görülüp listede olmayan öğe silinir. Hata öğenin yoluyla döner (`galeri.ogeler.2.alternatifMetin`, `galeri.ogeler.0.dosya`, `galeri.ogeler.1.adres`), sınır `galeri` (`galeri-siniri`). Arama motoru başlığı ve açıklaması (`aramaBasligi`, `aramaAciklamasi`, kart 0470) bütün kayıtların ortak kuralıyla gelir (`aramaMotoruGirdisi`): satır sonu tek boşluğa iner, boş yazı ve `null` alanı boşaltır, sınır harf sayısıyla 120 ve 320 (`too_big`), kayda yazılamayan değer `kayda-uygun-degil`. Kategori, marka, etiket, blog yazısı ve sabit sayfa uçları aynı iki alanı alır (sabit sayfanın açıklaması `aciklama`'dır); ana sayfanınki `magaza-bilgileri`'nin `anaSayfaAramaMotoru`'sudur.

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: `{ "urun": { "ad", ... }, "varyant"?: { "secenekler", "birlesimler" }, "fiyatStok"?: { ... }, "galeri"?: { "gorulen", "ogeler" } }` (`urunEklemeSemasi`).
- Servis: `cekirdek/moduller/urun/servis.ts` (`urunEkle`, `varyantlariKaydet`), çeviri `cekirdek/moduller/urun/panel-girdisi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (alanın yolu ve kodu, ör. `agirlik-bicimi`, `ozellik-deger-gecersiz`, `birlesimler.2.agirlik`), `cakisma` (adres adı, stok kodu, `varyant-degisti`), `is-kurali` (`birlesim-siniri`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-degistir

Ürünün değişikliği (kart 0263): yalnız verilen alan değişir, `null` isteğe bağlı alanı boşaltır. Adres adı değişince eski adres yenisine yönlenir (kart 0135). Başka bir ürünün adresi `adres-adi-tekrar`, silinmemiş başka bir ürünün eski adresi `adres-adi-eski` alır (karar 0193). Girdi kuralları `urun-ekle` ile aynıdır (`urunDegisikligi`).

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "urun": { ... }, "varyant"?: { ... }, "fiyatStok"?: { ... }, "galeri"?: { ... } }` (`urunDegisikligiSemasi`).
- Servis: `urunDegistir`, `varyantlariKaydet`, `panelGaleriYaz`, `panelFiyatStokYaz`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `cakisma`, `is-kurali`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-gorseli-yukle

Ürün görselini yükler (kart 0266, karar 0073 ve 0165): görsel dört boyutuyla kaydedilir, galeriye bağlanmaz; bağlama ürünün kaydıyla (`urun-ekle`, `urun-degistir`'in `galeri`'si) yapılır. Tür içerikten anlaşılır (JPEG, PNG, WebP), görsel yeniden kodlanır, gömülü bilgiler silinir. Bağlanmayan görselin temizliği kart 0093'tedir.

- İzin: `urun.degistir`. Sınır: `yukleme`.
- Girdi: dosya gövdesi (`govde: "dosya"`, `dosyaGovdesiSemasi`, `cekirdek/moduller/dosya/semalar.ts`).
- Servis: `cekirdek/moduller/dosya/servis.ts` (`gorselKaydet`).
- Başarılı (200): `{ "basarili": true, "veri": { "dosya", "genislik", "yukseklik" } }`. Önizleme `panel-gorseli` ucundandır.
- Hatalar: `dogrulama` (`dosya` alanında `dosyaHatalari`'ndan biri: `bos`, `cok-buyuk`, `tur-izinsiz`, `bozuk`, `cok-fazla-piksel`), `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/urun-sil

Ürünü siler (kart 0263): silinmiş işaretlenir, birleşimleriyle; vitrinde görünmez, siparişlerde adıyla kalır.

- İzin: `urun.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`urunSilmeSemasi`).
- Servis: `urunSil`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urunler-excel-disa-aktar

Ürünlerin Excel dosyasının hazırlanmasını başlatır; dosya arka planda yazılır. Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`. Fiyat sütunları fiyatı görebilene (`fiyat.gor`), stok sütunu stoğu görebilene (`stok.gor`) yazılır.

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: `{ "sorgu"? }`: ürün listesinin adresinin sorgu kısmı (süzgeçler, arama; en çok 2000 karakter). Verilmezse bütün ürünler.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/urunler-excel-disa-aktarma

Dışa aktarmanın durumu. Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`.

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: adres parametresi `kimlik`? (verilmezse yöneticinin son dışa aktarması).
- Başarılı (200): `{ "basarili": true, "veri": { "disaAktarma": { "kimlik", "durum", "urunSayisi", "satirSayisi", "olusturma" } | null } }`; durum `hazirlaniyor`, `hazir`, `hatali`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/urunler-excel-indir

Hazır dosya, indirilecek dosya olarak (`urunler-<gün>.xlsx`, önbelleğe alınmaz). Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`.

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: adres parametresi `kimlik`.
- Başarılı (200): dosyanın kendisi.
- Hatalar: `dogrulama`, `bulunamadi` (hazır değil, başkasının ya da silinmiş), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urunler-excel-yukle

Dosyanın yüklenmesi; gövde dosyanın kendisidir (yükleme sınırı). Dosya arka planda satır satır denetlenir, yöneticinin önceki açık içe aktarması vazgeçilmiş sayılır. Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`.

- İzin: `urun.degistir`. Sınır: `yukleme`.
- Girdi: gövde dosya; adres parametresi `ad`? (dosyanın adı, yalnız gösterilir).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`dosya` `cok-buyuk`), `bulunamadi`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/urunler-excel-ice-aktarma

İçe aktarmanın durumu ve önizlemesi: sayılar (eklenecek, değişecek, değişmeyecek, hatalı), uygulamanın ilerlemesi, her listeden en çok 200 satır (hatalılar nedenleriyle, değişecekler alan, şimdiki ve yeni değerle, eklenecekler, uygulanamayanlar). Okunamayan dosyada nedeninin kodu. Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`.

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: adres parametresi `kimlik`? (verilmezse yöneticinin son içe aktarması).
- Başarılı (200): `{ "basarili": true, "veri": { "iceAktarma": { … } | null } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urunler-excel-uygula

Önizlemenin onayı: hatalı satır yoksa ve değişecek ya da eklenecek satır varsa uygulama arka planda başlar. Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`.

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `cakisma` (`excel-onizlemede-degil`), `is-kurali` (`excel-hatali-satir`, `excel-degisiklik-yok`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urunler-excel-vazgec

Önizlemeden vazgeçer; yüklenen dosya silinir. Excel ile toplu ürün işlemleri eklentisi (kart 0315, tarif `eklentiler/excel-ile-toplu-urun-islemleri.md`); eklenti kapalıyken `bulunamadi`. Servis: `cekirdek/eklentiler/excel-ile-toplu-urun-islemleri/servis.ts`. Dışa aktarma ve içe aktarma yöneticinin kendisinindir: başka yöneticinin dosyası ve işi `bulunamadi`.

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }`.
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `cakisma` (`excel-onizlemede-degil`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-kopyala

Ürünün taslak kopyası (kart 0320, karar 0190), tek işlemde: açıklamalar, kargo ve stok ayarları, alım adetleri, vergi sınıfı, kategori, marka, etiketler, ilgili ürünler, özellikler, ağırlık ve ölçüler, seçenekler ve birleşimler (görseliyle), fiyatlar (indirim ve zamanıyla; başka para birimindeki fiyat kopyalanmaz) ve galeri (görsel dosyası paylaşılır). Stok kodu, barkod, stok, yorumlar, favoriler, fiyat ve stok geçmişi kopyalanmaz. Fiyatı değiştirme izni (`fiyat.degistir`) olmayan yöneticinin kopyası fiyatsızdır. Kopya taslaktır, adres adı kaynağınkinden sayıyla üretilir (silinmemiş başka ürünün eski adresi de kullanılmış sayılır, karar 0193). Değişiklik kaydına `urun.kopyalandi` ile kaynağıyla girer.

- İzin: `urun.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "ad" }` (`urunKopyalamaSemasi`; ad ürünün ad kuralıyla denetlenir).
- Servis: `cekirdek/moduller/urun/kopyalama.ts` (`urunKopyala`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`ad`; galerinin videosu bu sitede artık kabul edilmiyorsa `adres` `video-sitesi-izinsiz`; kaynağın vergi sınıfı silinmişse `vergiSinifi` `vergi-sinifi-gecersiz`), `bulunamadi` (silinmiş ya da olmayan ürün), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-stok-duzelt

Basit ürünün "Stoğu düzelt" penceresi (kart 0265): birimin stoğunu sebebiyle elle düzeltir, hemen kaydeder. Ekranın gördüğü miktar artık doğru değilse `cakisma` (`stok-degisti`), hiçbir şey yazılmaz.

- İzin: `stok.duzelt`. Sınır: `genel`.
- Girdi: `{ "birim", "duzeltme": { "yeniMiktar", "gorulenMiktar", "sebep", "not"? } }` (`urunStokDuzeltmeSemasi`; düzeltme stok servisinin `elleDuzeltme` şemasıyla doğrulanır).
- Servis: `cekirdek/moduller/stok/servis.ts` (`stokDuzelt`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`miktar-bicimi`, `not-gerekli`), `cakisma` (`stok-degisti`), `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-fiyat-gecmisi

Ürün ekranının fiyat geçmişinin sonraki sayfası (kart 0265, "Daha fazla"): ürünün birimlerinin geçmişi tek listede, en yeni önce, biçimlenmiş (zaman, birleşim, satış ve indirimli fiyat, indirimin aralığı, yazan).

- İzin: `fiyat.gor`. Sınır: `genel`.
- Girdi: `{ "kimlik", "sonra"? }` (`urunGecmisiSemasi`; `sonra` önceki sayfanın son satırı).
- Servis: `cekirdek/yonetim-paneli/urunler/fiyat-stok-verisi.ts` (`urununGecmisSayfasi`; fiyat servisinin `panelFiyatGecmisi`'ni çağırır).
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar", "devam"? } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/urun-stok-gecmisi

Ürün ekranının stok geçmişinin sonraki sayfası (kart 0265): `urun-fiyat-gecmisi` gibi; satırlar sebep, siparişin numarası, not, değişim ve sonraki miktarla.

- İzin: `stok.gor`. Sınır: `genel`.
- Girdi: `{ "kimlik", "sonra"? }` (`urunGecmisiSemasi`).
- Servis: `urununGecmisSayfasi` (stok servisinin `panelStokGecmisi`).
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar", "devam"? } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/panel-siparis-ara

Panelin üst şeridindeki arama (kart 0321, karar 0191). Her tür kendi ucunda, kendi izniyle aranır; ekran yalnız yöneticinin izni olan türlerin ucuna gider. Üç uçta ortak: harf kuralı aramanınkidir (Türkçe harfsiz, büyük küçük harf ayrımsız), `%` ve `_` düz harftir, aranan metin herhangi bir yerde geçebilir; en çok 5 sonuç gelir, fazlası varsa `dahaFazla`; satırlar ekran için sunucuda biçimlenir (tutar sitenin para biçimiyle, durum sitenin metniyle). Girdi adres parametresi `ara`'dır (boşluklar kırpılır; en az 2, en çok 100 karakter; `panelAramaSemasi`, `cekirdek/yonetim-paneli/arama/veri.ts`). Başarılı (200): `{ "basarili": true, "veri": { "satirlar": [{ "baslik", "alt", "adres" }], "dahaFazla": false } }`.

Bu uç siparişleri arar: numara, e-posta ya da teslimattaki ad ve soyad; en yeni önce. Kişisel bilgisi silinmiş sipariş yalnız numarasıyla bulunur.

- İzin: `siparis.gor`. Sınır: `genel`.
- Servis: `siparisYonetimi(...).ara` (`cekirdek/moduller/siparis/yonetim.ts`).
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/panel-urun-ara

Panelin araması (kart 0321), ürünler: silinmemiş ürünün adı ya da silinmemiş biriminin (basit ürünün birimi ya da birleşim) stok kodu ya da barkodu; son değişen önce. Taslak, gizli ve arşivdeki ürün de bulunur. Girdi ve yanıt `panel-siparis-ara` ile aynı.

- İzin: `urun.gor`. Sınır: `genel`.
- Servis: `urunPanelAramasi` (`cekirdek/moduller/urun/panel-listesi.ts`).
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/panel-musteri-ara

Panelin araması (kart 0321), müşteriler: silinmemiş üyenin e-postası ya da adı (Müşteriler listesindeki ad); en yeni kayıt önce. Girdi ve yanıt `panel-siparis-ara` ile aynı.

- İzin: `musteri.gor`. Sınır: `genel`.
- Servis: `musteriYonetimi(...).ara` (`cekirdek/moduller/musteri/yonetim.ts`).
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/panel-bildirimleri

Panelin zili (kart 0280, karar 0198): yöneticinin en yeni 20 bildirimi (okunmuşlar da, en yeni önce) ve okunmamış sayısı. Bildirim yöneticinin kendi hesabınındır: yalnız kendi satırları gelir ve her satırın olayının izni okunurken yeniden sorulur (izni alınmış olayın bildirimi gelmez, sayılmaz). Satır kişisel veri saklamaz; başlık, alt yazı ve adres ekran için sunucuda ilgili kayıttan kurulur (müşterinin adı kısaltılır, kişisel bilgisi silinmiş siparişte yoktur; tutar sitenin para biçimiyle, zaman göreli). Girdi yoktur (`panelBildirimleriSemasi`).

- İzin: `ekip.kendi-hesabi.gor`. Sınır: `genel`.
- Servis: `panelBildirimleriniOku` (`cekirdek/moduller/yonetici-bildirimi/panel.ts`), biçim `panelBildirimListesi` (`cekirdek/yonetim-paneli/bildirimler/veri.ts`).
- Başarılı (200): `{ "basarili": true, "veri": { "okunmamis": 3, "bildirimler": [{ "kimlik", "baslik", "alt", "ikon", "an", "zaman", "okundu", "adres" }] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/panel-bildirim-sayisi

Zilin okunmamış sayısı (kart 0280): panelde adres (yol ya da sorgu) değişince bir kez sorulur. Sayım `panel-bildirimleri` ile aynı kuraldır. Girdi yoktur.

- İzin: `ekip.kendi-hesabi.gor`. Sınır: `genel`.
- Servis: `okunmamisSayisi` (`cekirdek/moduller/yonetici-bildirimi/panel.ts`).
- Başarılı (200): `{ "basarili": true, "veri": { "okunmamis": 3 } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/panel-bildirimi-okundu

Bir bildirimi ya da yöneticinin görebildiği bütün okunmamışları okundu yapar (kart 0280). Yalnız kendi satırları değişir; başkasının, görülemeyen ya da zaten okunmuş bildirimin kimliği hiçbir şey değiştirmez (`okundu: 0`). Okunma anı ilk okunduğu andır: saklama süresi ondan sayılır.

- İzin: `ekip.kendi-hesabi.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` ya da `{ "hepsi": true }` (`panelBildirimiOkunduSemasi`).
- Servis: `okunduYap` (`cekirdek/moduller/yonetici-bildirimi/panel.ts`).
- Başarılı (200): `{ "basarili": true, "veri": { "okundu": 1, "okunmamis": 2 } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `istek-siniri`.

### GET /kapi/yonetici/kayit-ara

Panelde kategori, marka, etiket (kart 0263) ya da ürünü yazdıkça arayarak seçmek (kart 0143, karar 0116). Yalnız silinmemiş kayıtlar gelir; harf kuralı aramanınkidir (Türkçe harfsiz, büyük küçük harf ayrımsız), aranan metin adın herhangi bir yerinde geçebilir. Kategoriler üstlerinin adıyla ("Kadın › Tişört") ve ağaç sırasında gelir, bu yolda aranır (yol ayracı aranmaz). Marka, etiket ve ürün ada göre sıralı ve adres adlarıyla gelir: aynı adlı ürünler ayrılır. Sayfa başına 20 kayıt.

- İzin: `urun.gor`. Sınır: `genel`.
- Girdi: adres parametreleri `tur` (`kategori`, `marka`, `urun`, `etiket`), `ara`? (en çok 100 karakter) ve `sayfa`? (`kayitAramaSemasi`, `cekirdek/kapi/yonetici/kayit-ara.ts`).
- Servis: `cekirdek/moduller/urun/kayit-arama.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kayitlar": [{ "kimlik", "ad", "adresAdi"? }], "dahaVar": false } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/yorumlar

Panelin Yorumlar ekranının listesi (kart 0139; kart 0277'de liste motoruna taşındı, karar 0174). Girdi ve yanıt panel sayfasınınkiyle aynıdır (`yorumListesiTanimi`, `yorumListesiVerisi`). Silinmiş ürünün yorumu yoktur.

- İzin: `yorum.gor`. Sınır: `genel`.
- Girdi: adres parametreleri `durum`? (`onay-bekliyor`, `yayinda`, `reddedildi`; verilmezse `onay-bekliyor`), `puan`? (`1`–`5`, virgülle birden çok), `ara`? (ürünün adı ya da yorumun kısaltılmış adı, en çok 100 karakter), `sirala`? (`en-yeni`, `en-eski`, `puan-artan`, `puan-azalan`) ve `sayfa`? (`listeUcuSemasi`). Sayfa başına satır mağaza ayarıdır (`panelSayfaBoyu`); sınır dışı sayfa son sayfaya çekilir.
- Servis: `cekirdek/moduller/yorum/panel-listesi.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar": [{ "kimlik", "puan", "puanYazisi", "baslik", "metin", "ad", "dogrulanmisAlici", "durum", "anaSayfada", "zaman", "urun": { "kimlik", "ad", "adresAdi", "vitrinde" } }], "toplam", "sayfa", "sayfaSayisi", "sayfaBoyu", "sekmeSayilari": { "onay-bekliyor", "yayinda", "reddedildi", "": <hepsi> } } }`. Sayılar puana ve aramaya uyar, duruma uymaz.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/trendyol-kategorileri

Trendyol'un en alt, kalkmamış kategorileri; aranan yolun içinde geçer (Türkçe harfsiz, büyük harfle), en çok 50 (kart 0386, karar 0228). Trendyol'a istek göndermez: veri sitede saklıdır (karar 0229).

- İzin: `trendyol.gor`. Sınır: `genel`.
- Girdi: `?ara=` (`trendyolKategoriAramaSemasi`, en çok 100 harf).
- Servis: `cekirdek/eklentiler/trendyol-baglantisi/eslestirme.ts` (`kategoriAra`).
- Başarılı (200): `{ "basarili": true, "veri": { "kategoriler": [{ "kimlik": 600, "yol": "Giyim › Üst Giyim › Tişört" }] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `bulunamadi` (eklenti kapalı).

### POST /kapi/yonetici/trendyol-kategori-eslestir

Mağaza kategorisini en alt Trendyol kategorisine bağlar ya da (`null`) bağı kaldırır; değişince kayda girer (`trendyol.kategori-eslestirildi`). Kategorinin özellikleri henüz alınmadıysa almayı kuyruğa koyar.

- İzin: `trendyol.eslestir`. Sınır: `genel`.
- Girdi: `{ "kategori": "<kimlik>", "trendyolKategori": 600 | null }` (`trendyolKategoriEslestirmeSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "ozellikAlinacak": true | false } }`.
- Hatalar: `dogrulama` (alan `trendyolKategori`: `trendyol-kategori-yok`: en alt değil, yok ya da Trendyol'da kalktı), `bulunamadi` (mağaza kategorisi yok ya da silinmiş; eklenti kapalı), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/trendyol-ozellikleri

Trendyol kategorisinin özellik eşleştirmesinin verisi: Trendyol'un özellikleri (zorunlu, varyant, özel değer), eşleştirmeler, mağazanın özellikleri, bu kategoriyle giden ürünlerin seçenek adları, Trendyol'un listesinde karşılığı bulunmayan mağaza değerleri. Özellikler henüz alınmadıysa `alindi: false`; ekran birkaç saniyede bir sorar.

- İzin: `trendyol.gor`. Sınır: `genel`.
- Girdi: `?kategori=` (`trendyolOzellikVerisiSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "kategori", "alindi", "urunSayisi", "ozellikler": […], "magazaOzellikleri": […], "secenekAdlari": […] } }`.
- Hatalar: `dogrulama`, `bulunamadi` (Trendyol kategorisi bilinmiyor; eklenti kapalı), `oturum-yok`, `yetki`.

### GET /kapi/yonetici/trendyol-ozellik-degerleri

Trendyol özelliğinin değerleri, adında arayarak, en çok 50.

- İzin: `trendyol.gor`. Sınır: `genel`.
- Girdi: `?kategori=&ozellik=&ara=` (`trendyolDegerAramaSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "degerler": [{ "kimlik": 1001, "ad": "Siyah" }] } }`.
- Hatalar: `dogrulama`, `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-ozellik-eslestir

Trendyol kategorisinin özellik ve değer eşleştirmesini baştan yazar (verilmeyen özelliğin eşleştirmesi kalkar). Eksik zorunlu eşleştirmeyle de kaydedilir (karar 0228). Değişince kayda girer (`trendyol.ozellikler-eslestirildi`, kayıt türü `trendyol-kategorisi`).

- İzin: `trendyol.eslestir`. Sınır: `genel`.
- Girdi: `{ "kategori": 600, "ozellikler": [{ "ozellik", "kaynak": "secenek" | "ozellik" | "sabit", "secenekAdi"?, "ozellikKimligi"?, "sabitDeger"?, "sabitMetin"? }], "degerler": [{ "ozellik", "magazaDegeri", "trendyolDeger" }] }` (`trendyolOzellikEslestirmeSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (bütün kural hataları birlikte, alanın yoluyla: `ozellikler.<sıra>`: `ozellik-yok`; `.secenekAdi`: `secenek-gerekli`; `.ozellikKimligi`: `magaza-ozelligi-yok`; `.sabitDeger`: `sabit-gerekli`, `trendyol-degeri-yok`; `.sabitMetin`: `ozel-deger-kapali`; `degerler.<sıra>`: `trendyol-degeri-yok`; hiçbir şey yazılmaz), `bulunamadi`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/trendyol-markalari

Trendyol'un kalkmamış markaları, adında arayarak (Türkçe harfsiz), tam eşleşen önce, en çok 50.

- İzin: `trendyol.gor`. Sınır: `genel`.
- Girdi: `?ara=` (`trendyolMarkaAramaSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "markalar": [{ "kimlik": 10, "ad": "Deneme Ses" }] } }`.
- Hatalar: `dogrulama`, `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-marka-eslestir

Mağazanın markasını Trendyol markasına bağlar ya da (`null`) bağı kaldırır; değişince kayda girer (`trendyol.marka-eslestirildi`).

- İzin: `trendyol.eslestir`. Sınır: `genel`.
- Girdi: `{ "marka": "<kimlik>", "trendyolMarka": 10 | null }` (`trendyolMarkaEslestirmeSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (alan `trendyolMarka`: `trendyol-marka-yok`), `bulunamadi` (marka yok ya da silinmiş; eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-yenile

Trendyol'un kategorilerinin ya da markalarının yenilenmesini kuyruğa koyar (aynı dakikada bir kez). Trendyol'u beklemez.

- İzin: `trendyol.eslestir`. Sınır: `genel`.
- Girdi: `{ "ne": "kategoriler" | "markalar" }` (`trendyolYenilemeSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-ayarlari

Markası olmayan ürünlerin Trendyol markası (mağaza ayarı `trendyolVarsayilanMarka`); `null` boşaltır. Ayar servisi kayda yazar.

- İzin: `trendyol.eslestir`. Sınır: `genel`.
- Girdi: `{ "varsayilanMarka": 19 | null, "gizliStok": "1", "fiyatFarki": "0", "yeniUrunler": false }` (`trendyolAyarlariSemasi`; kart 0387: gösterilmeyecek son ürün sayısı 0–1000, fiyat farkı yüzde −50–200, yazı olarak).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (alan `varsayilanMarka`: `trendyol-marka-yok`; `gizliStok`: `gizli-stok-gecersiz`; `fiyatFarki`: `fiyat-farki-gecersiz`), `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-gonderim-onizlemesi

Seçilen ürünlerin Trendyol'a gönderiminin önizlemesi (kart 0387, karar 0232): gönderilecekler (Trendyol'un daha önce aldığı `yeniden`), eksiği olanlar (nedenlerin yazısıyla), sonucu beklenenler. Hiçbir şey yazmaz.

- İzin: `trendyol.gonder`. Sınır: `genel`.
- Girdi: `{ "urunler": ["<kimlik>", …] }` (`trendyolUrunleriSemasi`; 1–100).
- Servis: `cekirdek/eklentiler/trendyol-baglantisi/urunler.ts` (`onizle`), çeviri `ceviri.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "gonderilecek": [{ "kimlik", "ad", "yeniden" }], "gonderilemez": [{ "kimlik", "ad", "nedenler": ["…"] }], "bekleyen": [{ "kimlik", "ad" }] } }`.
- Hatalar: `dogrulama`, `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-urun-gonder

Ürünleri Trendyol'a gönderir: satıra bekleyen işlem yazılır, eşitleme işi kuyruğa girer (Trendyol'a istek gitmez). Her ürün kendi işleminde, değişiklik kaydıyla (`trendyol.urun-gonderimi-istendi`).

- İzin: `trendyol.gonder`. Sınır: `genel`.
- Girdi: `{ "urunler": ["<kimlik>", …] }` (`trendyolUrunleriSemasi`; 1–100).
- Başarılı (200): `{ "basarili": true, "veri": { "islenen": ["<kimlik>"], "islenemeyen": [{ "anahtar", "kod": "bulunamadi" | "gonderilemez" | "bekliyor" }] } }`.
- Hatalar: `dogrulama`, `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-siparis-hazirla

Trendyol siparişini hazırlamaya alır (kart 0390, karar 0235): geçmişe "hazırlamaya alındı" yazılır (durum "hazırlanıyor" kalır), Trendyol'a Picking bildirimi kuyruğa girer (faturası yazılmış pakette fatura Picking'i kendisi gönderir, ayrı bildirim yazılmaz). İkinci çağrı bir şey yapmaz.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `{ "numara": "<sipariş numarası>" }` (`trendyolSiparisSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "numara" } }`.
- Hatalar: `dogrulama`, `bulunamadi` (Trendyol siparişi değil ya da eklenti kapalı), `is-kurali` (`gecis-yok`: hazırlanmıyor; `stok-yetmedi`: önce stok tamamlanmalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-tedarik-edilemedi

Trendyol siparişini mağazanın iptaliyle iptal eder (kart 0390): yalnız siparişin düşürdüğü stok döner, bütün paket Trendyol'a "tedarik edilemedi" bildirilir (kuyrukta).

- İzin: `siparis.iade`. Sınır: `genel`.
- Girdi: `trendyolSiparisSemasi`.
- Başarılı (200): `{ "basarili": true, "veri": { "numara" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`gecis-yok`: kargoya verildi; `faturalandi`: faturanın bağlantısı Trendyol'a gönderildi ya da yolda, paket Trendyol'da faturalanmıştır), `cakisma` (`durum-degisti`: zaten iptal), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-stok-tamamla

Stoğu yetmemiş Trendyol siparişinin kalemlerini stoktan düşürür ve hazırlanan siparişi hazırlamaya alır (kart 0390, "Stoğu düzeltip hazırla"). Trendyol'da kargoya verilmiş ya da teslim edilmiş siparişte yalnız stok düşer.

- İzin: `siparis.yonet`. Sınır: `genel`.
- Girdi: `trendyolSiparisSemasi`.
- Başarılı (200): `{ "basarili": true, "veri": { "numara" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`stok-yetmedi-degil`, `stok-yetmiyor`: stok hâlâ yetmiyor, hiçbir şey değişmez), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-satistan-kaldir

Trendyol'un aldığı ürünleri Trendyol'da satıştan kaldırır (arşiv); değişiklik kaydıyla (`trendyol.satistan-kaldirma-istendi`).

- İzin: `trendyol.gonder`. Sınır: `genel`.
- Girdi: `{ "urunler": ["<kimlik>", …] }` (`trendyolUrunleriSemasi`; 1–100).
- Başarılı (200): `{ "basarili": true, "veri": { "islenen": ["<kimlik>"], "islenemeyen": [{ "anahtar", "kod": "bulunamadi" | "gonderilmedi" | "kaldirildi" | "bekliyor" }] } }`.
- Hatalar: `dogrulama`, `bulunamadi` (eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/trendyol-urun-kategorisi

Ürüne özel Trendyol kategorisi (kart 0386'nın servisi `urunKategorisiSec`); `null` kaldırır, ürün kategorisinin eşleştirmesine döner. Özellikleri alınmamış kategori için almayı kuyruğa koyar. Değişiklik kaydına `trendyol.kategori-eslestirildi` (kayıt ürün).

- İzin: `trendyol.gonder`. Sınır: `genel`.
- Girdi: `{ "urun": "<kimlik>", "trendyolKategori": 600 | null }` (`trendyolUrunKategorisiSemasi`).
- Başarılı (200): `{ "basarili": true, "veri": { "ozellikAlinacak": true | false } }`.
- Hatalar: `dogrulama` (alan `trendyolKategori`: `trendyol-kategori-yok`), `bulunamadi` (ürün yok ya da eklenti kapalı), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/hatali-isler-toplu

Seçilen hatalı arka plan işlerini yeniden kuyruğa alır ya da siler (kart 0059, karar 0228). Her iş kendi işleminde, değişiklik kaydıyla (`arka-plan-isi.yeniden-kuyruga-alindi`, `arka-plan-isi.silindi`; değerlerde tür ve deneme sayısı, girdi yok). Yeniden kuyruğa alınan işin deneme hakkı yenilenir, hemen çalışır.

- İzin: `hatali-is.yonet`. Sınır: `genel`.
- Girdi: `{ "islem": "yeniden-dene" | "sil", "isler": ["<kimlik>", …] }` (`hataliIsTopluIslemiSemasi`; en az 1, en çok 200).
- Servis: `cekirdek/arka-plan-isleri/hatali-isler.ts` (`hataliIsTopluIslem`).
- Başarılı (200): `{ "basarili": true, "veri": { "islenen": ["<kimlik>"], "islenemeyen": [{ "anahtar", "kod": "is-yok" | "yeniden-denenemez" | "beklenmeyen" }] } }`. Arada hatalı olmaktan çıkmış iş `is-yok`; son hatada kendi kaydını kapatan (`yenidenDenenemezIsTurleri`) ya da kayıttan kalkmış türün işi yeniden denemede `yeniden-denenemez` alır (silinebilir).
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/yorumlar-toplu

Seçilen yorumları yayınlar ya da reddeder (kart 0277, karar 0157). Her yorum `yorum-karari` ile aynı yoldan, kendi işleminde geçer; birinin hatası ötekileri durdurmaz.

- İzin: `yorum.onayla`. Sınır: `genel`.
- Girdi: `{ "islem": "yayinla" | "reddet", "yorumlar": [{ "yorum": "<kimlik>", "gorulen": "onay-bekliyor" | "yayinda" | "reddedildi" }, …] }` (`yorumTopluIslemiSemasi`; en az 1, en çok bir sayfa: 100). `gorulen` ekranın gördüğü durumdur: yorum arada başka karar almışsa işlenmez (`yorum-degisti`).
- Servis: `cekirdek/moduller/yorum/panel-listesi.ts` (`yorumTopluKarar`).
- Başarılı (200): `{ "basarili": true, "veri": { "islenen": ["<kimlik>"], "islenemeyen": [{ "anahtar", "kod": "yorum-yok" | "yorum-degisti" | … }] } }`. Ürünü silinmiş yorum `yorum-yok` alır.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/yorum-karari

Yorumu yayınlar ya da reddeder (kart 0139). Yayındaki yorum reddedilebilir, reddedilen yayınlanabilir; onay bekliyor durumuna dönülmez. Aynı durum yazılmaz, değişiklik kaydına girmez. Reddedilen yorumun ana sayfa işareti kalkar; ürünü silinmiş yorum bulunamadı alır (kart 0277).

- İzin: `yorum.onayla`. Sınır: `genel`.
- Girdi: `{ "yorum", "durum": "yayinda" | "reddedildi", "gorulen"? }` (`yorumKarariSemasi`). `gorulen` ekranın gördüğü durumdur (kart 0277); verilirse ve yorum arada başka karar almışsa çakışma.
- Servis: `cekirdek/moduller/yorum/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `bulunamadi` (`yorum-yok`), `cakisma` (`yorum-degisti`).

### POST /kapi/yonetici/yorum-ana-sayfa

Yorumun ana sayfanın müşteri yorumları bölümünde ("işaretlenenler" kaynağı, karar 0090) gösterilmesini işaretler ya da kaldırır. Yalnız yayındaki yorum ana sayfada görünür; ürünü silinmiş yorum bulunamadı alır (kart 0277).

- İzin: `yorum.onayla`. Sınır: `genel`.
- Girdi: `{ "yorum", "anaSayfada" }` (`yorumAnaSayfaSemasi`).
- Servis: `cekirdek/moduller/yorum/servis.ts`.
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`, `bulunamadi` (`yorum-yok`).

### GET /kapi/yonetici/blog-yazilari

Panelin blog listesinin bir sayfası (kart 0272, karar 0176): silinmemiş yazılar, vitrindeki durumlarıyla (zamanı gelmiş zamanlanmış yazı yayındadır), arama (başlık), durum sekmesi, kategori süzgeci, sıralama ve sayfa. Girdi ve yanıt panel sayfasınınkiyle aynıdır (liste tanımı `cekirdek/yonetim-paneli/blog/liste-tanimi.ts`, `blogListesiVerisi`). Kapak yalnız `dosya.gor` izni olana gelir.

- İzin: `icerik.gor`. Sınır: `genel`.
- Girdi: `?durum=&kategori=&ara=&sirala=&sayfa=` (`listeUcuSemasi(blogListesiTanimi)`).
- Servis: `cekirdek/moduller/icerik/panel-listesi.ts` (`blogPanelListesi`).
- Başarılı (200): `{ "basarili": true, "veri": { "satirlar", "toplam", "sayfa", "sayfaSayisi", "sayfaBoyu", "sekmeSayilari" } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-yazisi-ekle

Yeni blog yazısı (kart 0272). Verilmeyen adres adı başlıktan üretilir, verilmeyen durum taslaktır. Yayına alınan yazı ilk yayın anını alır; zamanlanmış yazının zamanı sitenin saat diliminde yerel zamandır (`"2026-12-01T09:00"`). Kapak `blog-kapagi-yukle`'nin döndürdüğü dosya ve alternatif metniyle birlikte verilir.

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "yazi": { "baslik", "adresAdi"?, "ozet"?, "aramaBasligi"?, "aramaAciklamasi"?, "icerik"?, "kapak"?: { "dosya", "metin" }, "kategori"?, "yazar"?, "durum"?, "yayinZamani"? } }` (`blogYazisiEklemeSemasi`; yazı `blogYazisiGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`yaziEkle`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`adres-adi-bicimi`, `kayda-uygun-degil`, `kategori-gecersiz`, `kapak.dosya` `gorsel-gecersiz`, `yayin-zamani-gerekli`, `yayin-zamani-gecersiz`, ...), `cakisma` (`adres-adi-tekrar`, `adres-adi-eski`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-yazisi-degistir

Yazının değişikliği (kart 0272): yalnız verilen alan değişir, `null` isteğe bağlı alanı boşaltır. `gorulen` ekranın gördüğü değişme anıdır: yazı arada değiştiyse `cakisma` (`yazi-degisti`) ve hiçbir şey yazılmaz. Adres adı değişince eski adres yenisine yönlenir. Taslağa alınan yazının yayın anı kalır.

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "gorulen": "<ISO an>", "yazi": { ... } }` (`blogYazisiDegisikligiSemasi`; yazı `blogYazisiDegisikligi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`yaziDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": { "gorulen": "<yeni değişme anı>" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `cakisma` (`yazi-degisti`, `adres-adi-tekrar`, `adres-adi-eski`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-yazisi-sil

Yazıyı siler (silinmiş olarak işaretler, kart 0272). Eski adresi vitrinde bulunamadı verir.

- İzin: `icerik.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`blogKimlikSemasi`).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`yaziSil`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-kapagi-yukle

Yazının kapak görselini yükler (kart 0272, karar 0165): görsel dört boyutuyla kaydedilir, yazıya bağlanmaz; bağlama yazının kaydıyla yapılır. Tür içerikten anlaşılır (JPEG, PNG, WebP), görsel yeniden kodlanır, gömülü bilgiler silinir. Bağlanmayan görselin temizliği kart 0093'tedir.

- İzin: `icerik.degistir`. Sınır: `yukleme`.
- Girdi: dosya gövdesi (`govde: "dosya"`, `dosyaGovdesiSemasi`).
- Servis: `cekirdek/moduller/dosya/servis.ts` (`gorselKaydet`).
- Başarılı (200): `{ "basarili": true, "veri": { "dosya", "genislik", "yukseklik" } }`.
- Hatalar: `dogrulama` (`dosya`: `bos`, `cok-buyuk`, `tur-izinsiz`, ...), `oturum-yok`, `yetki`, `istek-siniri`.

### POST /kapi/yonetici/blog-kategorisi-ekle

Yeni blog kategorisi (kart 0272): sona eklenir. Verilmeyen adres adı addan üretilir.

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "kategori": { "ad", "adresAdi"? } }` (`blogKategorisiEklemeSemasi`).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`kategoriEkle`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama`, `cakisma` (`ad-tekrar`, `adres-adi-tekrar`), `is-kurali` (`kategori-siniri`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-kategorisi-degistir

Blog kategorisinin adı ve adres adı (kart 0272).

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "kategori": { "ad"?, "adresAdi"? } }` (`blogKategorisiDegisikligiSemasi`).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`kategoriDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `cakisma` (`ad-tekrar`, `adres-adi-tekrar`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-kategorisi-sil

Blog kategorisini siler (kart 0272); yazıları kategorisiz kalır, silme kaydında listelenir.

- İzin: `icerik.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`blogKimlikSemasi`).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`kategoriSil`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-kategorileri-sirala

Blog kategorilerinin yeni sırası (kart 0272): bütün silinmemiş kategoriler tekrarsız verilir; eksik, fazla ya da tekrarlı liste `cakisma` (`siralama-gecersiz`) alır. Yalnız sırası değişen kayda girer.

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlikler": ["<kimlik>", …] }` (`blogKategoriSiralamaSemasi`).
- Servis: `cekirdek/moduller/icerik/servis.ts` (`kategorileriSirala`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `cakisma` (`siralama-gecersiz`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/blog-ayari

Blogun vitrinde açık olması (kart 0272, karar 0176; mağaza ayarı `blogAcik`, yalnız bu uçla değişir). Kapalıyken yazılar vitrinde görünmez, `/blog` bulunamadı verir, ana sayfanın blog bölümü çizilmez.

- İzin: `magaza-ayarlari.degistir`. Sınır: `genel`.
- Girdi: `{ "blogAcik": true | false }` (`blogAyariSemasi`).
- Servis: `cekirdek/moduller/magaza-ayarlari/servis.ts` (`degistir`, kendi işleviyle).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/sayfa-ekle

Yeni sabit sayfa (kart 0273). Verilmeyen adres adı başlıktan üretilir, verilmeyen durum taslaktır. Yayındaki sayfa vitrinde `/sayfa/<adres adı>` adresinde açılır.

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "sayfa": { "baslik", "adresAdi"?, "icerik"?, "aciklama"?, "aramaBasligi"?, "durum"? } }` (`sabitSayfaEklemeSemasi`; sayfa `sabitSayfaGirdisi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/icerik/sayfa.ts` (`sayfaEkle`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik" } }`.
- Hatalar: `dogrulama` (`adres-adi-bicimi`, `kayda-uygun-degil`, ...), `cakisma` (`adres-adi-tekrar`, `adres-adi-eski`), `is-kurali` (`sayfa-siniri`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/sayfa-degistir

Sayfanın değişikliği (kart 0273): yalnız verilen alan değişir, `null` açıklamayı boşaltır. `gorulen` ekranın gördüğü değişme anıdır: sayfa arada değiştiyse `cakisma` (`sayfa-degisti`) ve hiçbir şey yazılmaz. Adres adı değişince eski adres yenisine yönlenir.

- İzin: `icerik.degistir`. Sınır: `genel`.
- Girdi: `{ "kimlik", "gorulen": "<ISO an>", "sayfa": { ... } }` (`sabitSayfaDegisikligiSemasi`; sayfa `sabitSayfaDegisikligi` ile serviste doğrulanır).
- Servis: `cekirdek/moduller/icerik/sayfa.ts` (`sayfaDegistir`).
- Başarılı (200): `{ "basarili": true, "veri": { "gorulen": "<yeni değişme anı>" } }`.
- Hatalar: `dogrulama`, `bulunamadi`, `cakisma` (`sayfa-degisti`, `adres-adi-tekrar`, `adres-adi-eski`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/sayfa-sil

Sayfayı siler (silinmiş olarak işaretler, kart 0273). Eski adresi vitrinde bulunamadı verir; menüdeki öğesi yerinde kalır, vitrinde görünmez.

- İzin: `icerik.sil`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`sabitSayfaKimlikSemasi`).
- Servis: `cekirdek/moduller/icerik/sayfa.ts` (`sayfaSil`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `oturum-yok`, `yetki`.

### GET /kapi/yonetici/icerik-ara

Panelde menü öğesinin hedefi olarak sabit sayfayı ya da blog yazısını yazdıkça arayarak seçmek (kart 0273). Kuralı `kayit-ara`'nınkiyle aynıdır (Türkçe harfsiz, büyük küçük harf ayrımsız, başlığın herhangi bir yerinde; silinmiş yok, taslak var); başlığa göre sıralı, adres adlarıyla, sayfa başına 20. İzni içeriğindir: ürünleri görmeyen bir yönetici de sayfayı menüye bağlayabilir.

- İzin: `icerik.gor`. Sınır: `genel`.
- Girdi: adres parametreleri `tur` (`sayfa`, `blog-yazisi`), `ara`? (en çok 100 karakter) ve `sayfa`? (`icerikAramaSemasi`, `cekirdek/kapi/yonetici/sayfa.ts`).
- Servis: `cekirdek/moduller/icerik/arama.ts`.
- Başarılı (200): `{ "basarili": true, "veri": { "kayitlar": [{ "kimlik", "ad", "adresAdi" }], "dahaVar": false } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ekip-rolleri

Yöneticinin rollerini verilen listeye getirir (kart 0274, karar 0178): eksik rol verilir, fazlası alınır, tek işlemde. Rol değişince yöneticinin açık oturumunda bir sonraki istekten geçerlidir. Tam yetkili son yöneticinin tam yetkili rolü alınamaz; yönetici kendi rollerini değiştiremez; en az bir rol kalır.

- İzin: `ekip.rol-ata`. Sınır: `genel`.
- Girdi: `{ "kimlik", "roller": ["<rol kodu>", ...] }` (`ekipRolleriSemasi`).
- Servis: `cekirdek/moduller/ekip/servis.ts` (`rolleriAyarla`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama` (`rol-gerekli`, `rol-yok`), `bulunamadi`, `is-kurali` (`son-sahip`, `kendi-hesabi`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ekip-davet

Ekibe davet gönderir (kart 0275, karar 0179): e-posta ve roller (mağaza sahibi rolü davetle verilmez). Bağlantı 3 gün geçerli ve tek kullanımlıktır, veritabanında yalnız özeti durur; e-postası kuyruğa girer. Bağlantı yanıtta bir kez döner: panel onu kişiye iletmek için gösterir.

- İzin: `ekip.davet-et`. Sınır: `genel`.
- Girdi: `{ "eposta", "roller": ["gorevli"] }` (`davetGonderSemasi`).
- Servis: `cekirdek/moduller/ekip/davet.ts` (`davetGonder`).
- Başarılı (200): `{ "basarili": true, "veri": { "kimlik", "baglanti" } }`.
- Hatalar: `dogrulama` (`eposta-gecersiz`, `rol-gerekli`, `rol-yok`), `is-kurali` (`ekipte`, `davet-var`, `davet-siniri`, `tam-yetki`, `adres-yok`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ekip-davet-geri-al

Bekleyen daveti geri alır (kart 0275): bağlantı hemen geçersiz olur.

- İzin: `ekip.davet-et`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`davetKimlikSemasi`).
- Servis: `cekirdek/moduller/ekip/davet.ts` (`davetiGeriAl`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi` (bekleyen değil: kabul edilmiş, geri alınmış, süresi dolmuş ya da olmayan), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ekip-hesap-kapat

Yöneticinin hesabını kapatır (kart 0274): giremez, açık oturumu ve yarım girişi hemen düşer. Kendi hesabı ve tam yetkili son yöneticinin hesabı kapatılamaz.

- İzin: `ekip.hesap-kapat`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`ekipKimlikSemasi`).
- Servis: `cekirdek/moduller/ekip/servis.ts` (`yoneticiHesabiKapat`).
- Başarılı (200): `{ "basarili": true, "veri": {} }`.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`son-sahip`, `kendi-hesabi`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/ekip-iki-asama-sifirla

Telefonunu ve yedek kodlarını kaybeden yöneticinin iki aşamalı girişini ve şifresini sıfırlar (kartlar 0274, 0053, karar 0178): kurulum, yedek kodlar, ara adımlar, açık şifre bağlantıları ve açık oturumlar silinir, eski şifre geçmez; ardından yöneticinin e-postasına yeni şifre bağlantısı gider (`sifreSifirlamaIste`). Yönetici yeni şifreyi koyunca girişte kurulum ekranına düşer. Kendi girişini sıfırlayamaz.

- İzin: `ekip.iki-asama-sifirla`. Sınır: `genel`.
- Girdi: `{ "kimlik" }` (`ekipKimlikSemasi`).
- Servis: `cekirdek/moduller/ekip/servis.ts` (`ikiAsamaliGirisiSifirla`).
- Başarılı (200): `{ "basarili": true, "veri": { "baglanti": true } }`; bağlantı gidemediyse (sınır, sitenin adresi yok) `false`, sıfırlama yine geçerlidir.
- Hatalar: `dogrulama`, `bulunamadi`, `is-kurali` (`kurulu-degil`, `kendi-hesabi`), `oturum-yok`, `yetki`.

### POST /kapi/yonetici/yedek-kodlari-yenile

Yönetici kendi yedek kodlarını telefonundaki koduyla yeniler (kart 0053): eski yedek kodlar geçmez, yeni kodlar yanıtta bir kez döner. Yanlış kod giriş koduyla aynı deneme sınırına sayılır.

- İzin: `ekip.kendi-hesabi.degistir`. Sınır: `siki`.
- Girdi: `{ "kod": "<6 haneli kod>" }` (`yedekKodSemasi`).
- Servis: `cekirdek/moduller/oturum/iki-asamali-giris.ts` (`yedekKodlariniYenile`).
- Başarılı (200): `{ "basarili": true, "veri": { "yedekKodlari": ["…"] } }`.
- Hatalar: `dogrulama`, `giris-hatasi` (yanlış kod), `istek-siniri`, `is-kurali` (kurulum yok), `oturum-yok`, `yetki`.

## Sahip

Sahip girişinin uçlarını yalnız sahip paneli sorar (kart 0399, karar 0012 ve 0239). Oturum ve çerez yoktur: istek bu siteye özel anahtarı taşır, `Authorization: Bearer <anahtar>`. Anahtar sitenin gizli bilgisindedir (`SAHIP_DURUM_ANAHTARI`); sahip paneli onu kendi ana anahtarından türetir. Anahtarsız, yanlış ya da başka sitenin anahtarıyla gelen istek `oturum-yok` alır; anahtarı olmayan sitede sahip girişi kapalıdır. Kapı: `cekirdek/kapi/sahip-anahtari.ts`.

### GET /kapi/sahip/durum

Sitenin durumu: çekirdeğin sürümü ve parmak izi, açık eklentiler, satış durumu, hatalı ve bekleyen işler, sipariş ve satış özeti, açılış kontrolünün sitedeki ölçümü. Yalnız sayı, tutar, kod ve an döner, kişisel veri döndürmez. Sahip paneli sitenin geçerli adresine sorar (asıl adres varsa ona): elle bakımdaki ya da kutusu kapalı sitenin ön kapısı bakım zarfıyla 503 verir.

- İzin: `site-durumu.gor` (sahip girişi). Sınır: `genel`.
- Girdi: yok. Adres parametresi verilirse `dogrulama`.
- Servis: `cekirdek/moduller/site-durumu/servis.ts` (`siteDurumu`). Biçim: `siteDurumuSemasi` (`cekirdek/moduller/site-durumu/sema.ts`). Alan eklenebilir, kaldırılamaz; eklenince `bicim` artar.
- Başarılı (200): `{ "basarili": true, "veri": { "bicim": 1, "an", "cekirdek": { "surum", "iz" }, "eklentiler": [], "satis": { "satista", "siparisAliyor" }, "isler": { "hatali": { "toplam", "turler" }, "bekleyen": { "toplam", "enEskiSaniye" } }, "siparisler": { "paraBirimi", "bugun": { "ciro", "siparis" }, "yediGun": { "ciro", "siparis" }, "odemeBekleyen", "bakilacak", "iade" }, "acilis": { … } | null, "destek": { "acik", "oturumAcik" } } }` (`bicim` 2; `destek` kart 0461'den, eski site göndermez). Tutarlar sitenin para biriminde, en küçük birimde.
- Hatalar: `dogrulama`, `oturum-yok`, `istek-siniri`.

### POST /kapi/sahip/olay-haberi

Altyapı sahibinin onayladığı olay haberini mağaza sahibine yazar (kart 0442, karar 0253, 0258). Panelin zilinde mağaza ayarlarını görenlere (yalnız mağaza sahibi) bir satır, `eposta` doğruysa tam yetkili yöneticilere sitenin göndericisiyle birer e-posta (yönetici bildirimlerinin ayarına bakmadan). Aynı `kimlik` ikinci kez yazılmaz: site kapalıyken e-postayı sahip paneli göndermişse site açılınca aynı kimlikle `eposta: false` gelir, yalnız panel satırı yazılır.

- İzin: `site-durumu.olay-haberi` (sahip girişi). Sınır: `genel`.
- Girdi: `{ kimlik, tur, konu, metin, eposta }`; `kimlik` sahip panelinin haber kaydının kimliği, `tur` `acilis`, `guncelleme` ya da `kapanis` (`olayHaberiTurleri`), `konu` en çok 120 harf ve tek satır, `metin` en çok 2000 harf (boş satırla paragraflara ayrılır), denetim karakteri yok.
- Servis: `cekirdek/moduller/yonetici-bildirimi/olay-haberi.ts` (`olayHaberiYaz`).
- Başarılı (200): `{ "basarili": true, "veri": { "panel": "yazildi" | "zaten-yazildi" | "alici-yok", "eposta": "kuyrukta" | "gidemez" | "istenmedi", "alicilar": ["…"] } }`. `gidemez`: sitenin göndericisi ya da gönderen adresi yok, e-postayı sahip paneli gönderir. `alicilar` tam yetkili yöneticilerin e-postalarıdır (karar 0258: sahip paneli saklar).
- Hatalar: `dogrulama`, `oturum-yok`, `is-kurali` (`demo-site`: demo sitede haber yazılmaz; `satista-degil`: satışa açılmamış gerçek mağazada, karar 0253), `istek-siniri`.

### POST /kapi/sahip/destek-girisi

Altyapının desteği için tek kullanımlık mağaza paneli girişi hazırlar (kart 0461, karar 0261). Erişim açıksa (`destekErisimi` ayarı) destek hesabı yoksa altyapı sahibinin e-postasıyla açılır (şifresi kimsenin bilmediği rastgele değer, `acilis_yolu` `destek`), anahtarın özeti ve neden yazılır. Anahtar iki dakika geçerlidir (`destekAyari.girisAnahtariSaniye`), yalnız adresin `#` sonrasındadır.

- İzin: `site-durumu.destek-girisi` (sahip girişi). Sınır: `genel`.
- Girdi: `{ neden, eposta }`; `neden` boş olmayan, en çok 300 harf düz metin, `eposta` altyapı sahibinin hesabınınki.
- Servis: `cekirdek/moduller/ekip/destek.ts` (`destekGirisiHazirla`).
- Başarılı (200): `{ "basarili": true, "veri": { "adres": "<site>/yonetim/giris/destek#anahtar=…", "bitis" } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `is-kurali` (`destek-kapali`: mağaza sahibi erişimi kapatmış, hiçbir şey yazılmaz; `adres-yok`: sitenin adresi bilinmiyor; `eposta-kullanimda`: e-posta sitede olağan bir yöneticinin), `istek-siniri`.

### GET /kapi/sahip/olay-haberi-alicilari

Olay haberinin alıcıları: tam yetkili rolün silinmemiş yöneticilerinin e-postaları (kart 0442, karar 0258). Sahip paneli haber penceresinde ve site açıkken okuyup saklar; site kapalıyken haber bu adreslere gider.

- İzin: `site-durumu.olay-haberi` (sahip girişi). Sınır: `genel`.
- Girdi: yok. Adres parametresi verilirse `dogrulama`.
- Başarılı (200): `{ "basarili": true, "veri": { "alicilar": ["…"] } }`.
- Hatalar: `dogrulama`, `oturum-yok`, `is-kurali` (`demo-site`), `istek-siniri`.
