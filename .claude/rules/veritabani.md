---
paths:
  - "cekirdek/veritabani/**"
  - "**/model.ts"
  - "**/*.sql"
  - "siteler/*/baslangic/**"
  - "sunucu/yedek/**"
---

# Veri modeli ve veritabanı

İndeks, veritabanında aramayı hızlandıran sıralı dizindir.

- Bir sitenin müşterisi, siparişi ve ürünü başka bir sitede asla görünmesin. Bu ayrımı gerçek veritabanıyla test et.
- Kimlikleri tahmin edilemeyen benzersiz kodlarla, tarihleri saat dilimli zamanla, para tutarlarını sabit ondalıklı sayıyla tut.
- Silinen kaydı önce silinmiş olarak işaretle, belirli süre sonra kalıcı sil. Sipariş ve fatura kayıtlarını kalıcı silme.
- Sorguları parametreli yaz. Kullanıcı girdisini sorguya metin olarak ekleme.
- Bir listede her satır için ayrı sorgu atma. Gereken veriyi tek seferde al.
- Her yeni tablonun hangi alanlara göre aranacağını ve indekslerini belgeye yaz.
- Tablo değişikliklerini araçla üretilen, numaralı değişiklik dosyalarıyla yap. Elle değişiklik yapma.
- Yeni alanı önce veritabanına ekle, onu kullanan kodu sonra devreye al. Aynı yayında çıkıyorlarsa önce veritabanı değişikliği uygulanır.
- Her veritabanı değişikliğinin başına geri alınabilir mi yoksa yedekten mi dönülür, yaz. Not taşımayan değişiklik yayına çıkmaz. Notun anlamı ve geri dönüşün yolu aşağıda, "Geri dönüş"te.
- Her veritabanı değişikliğini canlının kişisel bilgileri silinmiş bir kopyasında uygulayarak dene.
- Veritabanının düzenli yedeğini al ve geri yüklemeyi belirli aralıklarla dene.
- Listeleri sayfa sayfa yükle. Bir sayfadaki kayıt sayısının üst sınırı olsun.

## Araçlar ve komutlar (karar 0022)

- Uygulamanın bağlantısı yalnız `baglan` ile açılır (`cekirdek/veritabani/baglanti.ts`): soket veritabanının adını Node.js'in ortak işçi havuzunu kullanmadan çözer (karar 0213), havuzun kesinti hataları araca dakikada bir gider.
- Erişim Drizzle ile yapılır. Kimlik, zaman ve tutar alanları yalnız `cekirdek/veritabani/turler.ts` dosyasından alınır.
- Dışarıdan gelen kimlik koda girmeden küçük harfe çevrilir (karar 0112): şemalarda yalnız `kimlikSemasi`, şemadan geçmeyen kimlikte (servisin kimlik değişkeni) kodda karşılaştırmadan önce `kimligiDuzelt`; kimlik biçimi `kimlikMi` ile denetlenir (üçü `cekirdek/veritabani/kimlik.ts`). Zod'un kimlik doğrulayıcısını başka yerde çağırmak testte kırmızıdır (`cekirdek/testler/kimlik-semasi.test.ts`); servis değişkeninin çevrilmesi yalnız disiplindir.
- Değişiklik üretmek: `pnpm veritabani-degisikligi-uret --name <kisa-ad>`, sonra dosyanın ilk satırına geri dönüş notu yazılır. Uygulamak: `pnpm veritabani-guncelle siteler/<kod-adi>`.
- Yerel veritabanı (yerel posta kutusuyla birlikte açılır): `pnpm veritabani-baslat`, `pnpm veritabani-durdur`. Siteye veritabanı açmak: `pnpm site-veritabani-ac siteler/<kod-adi>`.
- Sunucuda (karar 0034): `pnpm sunucu-veritabani siteler/<kod-adi> <ortam>` veritabanını açar ve değişiklikleri sitenin kendi kutu kullanıcısıyla uygular. Yayındaki siteye yalnız yayındaki çekirdeğin görüntüsüyle dokunur, yoksa hiçbir şeye dokunmadan durur (kart 0355); yeni çekirdeğin değişiklikleri yayınla gider. Veritabanı kutusu site eklenip kalkınca yeniden kurulmaz, siteler kesilmez (kart 0355). Değişiklikleri uygulayan parça çekirdeğin görüntüsündedir (`cekirdek/veritabani/sunucuda-guncelle.ts`); yeni değişiklik eklenince görüntü yeniden üretilir.
- Tablolar `cekirdek/veritabani/tablolar/`, `cekirdek/moduller/*/model.ts`, `cekirdek/eklentiler/*/model.ts` ve `cekirdek/arka-plan-isleri/model.ts` dosyalarındadır; değişiklik üreten araç hepsini okur.
- Site kullanıcısı başka sitelerin sayaçlarını, oturumlarını ve ad listelerini okuyamaz (`komutlar/site-ust-bilgi.mts`, karar 0053). İzinler sitenin veritabanındadır: yeni veritabanı açan ya da yedekten açan her yol `ustBilgiKapatmaSql` çalıştırır. Sitenin veritabanına yönetici olarak bağlanan her komut `guvenliOturum` kullanır: yoksa site kendi işlevini yönetici yetkisiyle çalıştırabilir. Bu ayar yetki düşürmez: yönetici oturumunda sitenin tablosunu, görünümünü okuyan, yedeğini yükleyen sorgu yazma. Sitenin içeriğine dokunan işlem (tablo özeti, yedeği yükleme) sitenin kendi kullanıcısıyla, kutunun yerel soketinden çalışır: `tabloOzetiKomutu`, `siteYuklemeKomutu` (`komutlar/yedek.mts`, karar 0206). `SET ROLE` ve `--role` yetmez, sitenin kodu oturumun asıl kullanıcısına geri döner.
- Veri ayrımı iki katmanlıdır: veritabanının izinleri (`komutlar/site-veritabani-ac.sql`) ve bağlantı kuralları (`sunucu/veritabani/pg_hba.conf`, karar 0023). İkisini `cekirdek/testler/veri-ayrimi.test.ts` ayrı ayrı denetler.
- Açma betiği paralel çalışabilir: bütün sitelerde ortak izin kayıtları kilitle sırayla değişir (karar 0048). Geçici test veritabanını `denemeVeritabaniAc` açar, yarıda kalan açma artık bırakmaz.

## Geri dönüş (kart 0046)

Veritabanı değişikliği hiçbir zaman elle silinerek geri alınmaz. Tablolar ve uygulanan değişikliklerin kaydı (`uygulanan_degisiklikler`) yalnız güncelleme komutuyla değişir. Bir sitenin yayını şöyle geri alınır:

- **Kodla dönüş, veritabanı yerinde kalır.** `pnpm geri-don` önceki yayının kutusunu açar, veritabanına dokunmaz (karar 0035). Aradaki bütün değişikliklerin notu "geri alınabilir" ise dönülür. "Geri alınabilir", eski kodun yeni veritabanıyla doğru çalışması demektir: yeni tablo, alan ve indeks yerinde kalır, eski kod onları okumaz. Değişiklik bunu sağlayacak biçimde yazılır: alan ya da tablo önce eklenir, eskisi ayrı bir yayında kaldırılır. Bunu her durumda sağlamayan değişikliğin notu "yedekten"dir; yeni değişikliğe koşullu "geri alınabilir" yazılmaz: notun koşul cümlesini hiçbir şey okumaz, koşul aşağıdaki listeye yalnız ölçümle girer.
- **Koşullu "geri alınabilir" (kart 0415, karar 0245).** Notu "geri alınabilir" olduğu hâlde eski kodun yalnız bir koşulda doğru çalıştığı uygulanmış değişikliğin koşulu `komutlar/geri-donus-kosullari.mts`'te yazılır (dosyanın metni değişmez). `pnpm geri-don` dönülecek yayından sonraki değişikliklerden bu listedekilerin sorgusunu yayın kilidinin içinde, kutuya dokunmadan önce sitenin veritabanında sitenin kendi kullanıcısıyla çalıştırır; koşul tutarsa ya da ölçülemezse durur. Sormadan önce etkin yayının arka plan sürecini durdurur, geri dönüş olmazsa yeniden başlatır. Bugün tek kayıt `0084_dis-kanal-siparisi`: sitede dış satış kanalının (Trendyol) siparişi varsa 0084'ün öncesine dönülmez. Listeye yeni kayıt yalnız ölçümle eklenir.
- **"Yedekten" notlu değişiklik aradaysa eski koda dönülmez, ileri düzeltilir (karar 0244).** `pnpm geri-don` durur, hiçbir şeye dokunmaz. Böyle bir değişiklik yalnız açık onayla yayınlanır (`pnpm yayinla ... --yedekten-onayli`), yayın uygulamadan hemen önce yedek alır. `pnpm yedek-geri-yukle` veriyi yedekten getirir ama eksik değişiklikleri etkin yayının görüntüsüyle uygular: site bugünkü kodla açılır. Bu yedek veri bozulmasına karşıdır, eski koda dönüş için değildir.

Sahip panelinin geri dönüş komutu yoktur; yayın kaydı değişikliklerin notlarını yazmaz. Notları sürüm notlarının okunur bilgisi de okur (`geri-donus-notu.ts`).

Elle silmenin sonucu ölçüldü (kart 0046, gerçek veritabanıyla):

- Yalnız tablo silinirse kayıt kalır: sonraki güncelleme hata vermeden geçer, tabloyu yeniden açmaz, tabloyu kullanan sorgu düşer. Bozulma sessizdir.
- Ortadaki bir değişikliğin kaydı silinirse sonraki güncelleme durur (kayıt sırası kayar), hiçbir değişiklik uygulanmaz.
- Son değişikliğin kaydı silinirse güncelleme onu yeniden çalıştırır. Ölçülen değişiklik (`0085`) var olan tabloyu yeniden açmaya kalktı ve durdu, hiçbir şey uygulanmadı (değişiklikler tek işlemde). Yeniden çalıştırılabilen bir değişiklik olsaydı hata vermeden geçerdi.

Birçok eski not elle geri almayı tarif eder ("silinerek geri alınır", "tablo kaldırılır", "satırlar silinmelidir"). Bu yol değildir. Uygulanmış dosya değiştirilmediği için bu cümleler yerinde kalır. Yeni notta eski kodun yeni veritabanıyla neden çalıştığı yazılır, elle geri alma yazılmaz. `0084`'ün koşullu notu yukarıdaki koşul listesindedir.
