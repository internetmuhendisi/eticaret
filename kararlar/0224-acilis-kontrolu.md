# 0224 · Açılış kontrolü ve yedeğin ikinci kopyası

## Tarih

2026-11-30

## Karar

Kart 0374'te teslim tarifinin ön kontrolleri (`planlar/komutlar.md`, bölüm 3) ölçülen bir komut oldu: `pnpm acilis-kontrolu <site klasörü>`.

- **Salt okunur:** Komut hiçbir şeyi düzeltmez, açmaz, göndermez.
  - Sitenin veritabanına sunucudaki yönetici aracının yeni işlemi `acilis-durumu` ile bağlanır. Bağlantı veritabanında salt okunurdur (`default_transaction_read_only`, `saltOkunurAdres`); ölçüm yazmaya kalkarsa veritabanı reddeder.
  - Henüz yazılmamış başlangıç kaydı olan site ölçülmez, nedeni yazılır. Bu kayıt sitenin açılışı bitmemiş olduğu için ya da yeni çekirdeğin henüz yazılmamış bir ayarı yüzünden eksik olabilir.
  - Sitenin ölçümü alınamazsa (site yayında değil, yayındaki çekirdek eski) o maddeler nedeniyle kırmızıdır, öteki maddeler yine ölçülür.
- **Üç kaynak:**
  - **Sitenin kutusu** (`cekirdek/moduller/acilis/olcum.ts`): zorunlu yasal bilgiler, yasal metinlerin sürümü, şablonu ve eksikleri, iade talebi süresi ve satış ülkesinin cayma süresi, alt kısmın bağlantıları, kullanılabilir ödeme yöntemi, panelden girilmiş kargo ayarları, son gönderilmiş e-postanın zamanı, örnek ürün sayısı, mağaza sahiplerinin davet ve iki aşamalı giriş durumu. Kişisel veri taşımaz.
  - **Sunucu:** Yedek denetimi (yalnız genel sorunlar ve bu sitenin sorunları), sitenin son gece yedeği ve son geri yükleme provası (yedek kaydı), deponun sunucunun gerçek veri merkezinden ayrı olması.
  - **Dışarıdan:** Asıl adresin ölçümü (sunucu denetimiyle aynı `asilAdresiOlc`), site haritası, gönderen alan adının SPF, DMARC ve DKIM kayıtları (herkese açık ad sunucuları).
- **Kurallar:** Tek yerdedir (`komutlar/acilis-kurallari.mts`), teslim komutu da onu çağırır. Kurallar:
  - Kargo ayarı, bir yöneticinin değişiklik kaydı varsa girilmiş sayılır.
  - Mağaza sahibi, `yonetici-daveti.kabul-edildi` kaydı olan ve iki aşamalı girişi kurulu tam yetkili hesaptır.
  - Cayma süresi ülkenin veri dosyasındadır (`caymaSuresiGun`, Türkiye 14), kodda yazılmaz.
  - Son gönderilmiş e-posta ve geri yükleme provası en çok 30 gün, gece yedeği en çok 26 saat eski olabilir. E-postanın şablonuna bakılmaz: panelin deneme e-postası seçilen e-postanın kendi şablonuyla gider.
  - SPF ve DMARC tek kayıt olmalıdır, sürüm etiketi harf büyüklüğüne duyarsızdır (RFC 7208). Boş `p=` taşıyan DKIM anahtarı geri alınmış sayılır (RFC 6376).
  - Alt kısım, ticari ileti metni dışındaki altı yasal metnin bağlantısını ister.
  - Arama motorlarına açıklık ayarı açık, site haritası açılır olmalı.
- **Hukukçu onayı:** Kimliğin teslim durumuna `hukukcuOnayi` girdi (gerekmez, bekliyor, tamam; yazılmamışsa bekliyor). Aktarım belgeleri gibi altyapı sahibinin beyanıdır.
- **DKIM seçicisi:** `epostaDkimSecicileri` kaydındadır (`cekirdek/kayitlar/eposta.ts`). Bugün boştur, e-posta hizmeti bağlanınca (kart 0060) yazılır; o zamana kadar madde nedenini yazarak kırmızıdır.
- **İkinci kopya (kullanıcı kararı, 2026-11-30):** Yedeklerin şifreli ikinci kopyası Cloudflare R2'de tutulur.
  - Hesabı kullanıcı açar. Ücretsiz katman, nesne kilidiyle. Kova R2'nin AB yetki alanıyla açılır (karar 0009).
  - Kurulum kart 0380'dedir. Açılış kontrolü ikinci kopyayı ister; kurulana kadar madde kırmızıdır.

## Neden

- **Komut:** Teslim tarifinin ön kontrolleri yalnız yazılıydı. Kural yalnız yazılı kalırsa çiğnenir (`.claude/rules/kurallari-koruyan-kontroller.md`).
- **Salt okunur bağlantı:** Yasal metinlerin, mağaza ayarlarının ve düzenin ilk okuması yazar (karar 0217, 0055). Bağlantı düzeyindeki salt okunurluk, kontrolün canlı mağazada bir şey değiştirmeyeceğini kodun her yolu için güvenceye alır; yalnız dikkat etmek yetmezdi.
- **Kargo ayarı:** Kargo ücretinin varsayılanı 0'dır ve geçerli bir seçimdir (ücretsiz kargo). Bu yüzden değerden "girildi" anlaşılmaz, mağaza sahibinin panelden kaydetmesi aranır.
- **İkinci kopya:** Hetzner hesabını kaybetmek (kapanma, ödeme sorunu) site ile yedekleri birlikte götürür (karar 0037). Cloudflare hesabı kullanıcıda zaten var. Bugünkü yedek boyutu ücretsiz katmanın içinde kalır.

## Düşünülen diğer yollar

- **Kontrolü kutunun içinde işlem içinde yapıp geri almak:** Seçilmedi. Servislerin bir kısmı işlem değil bağlantı alır. Salt okunur bağlantı aynı güvenceyi her yolda verir.
- **Kargo ayarını değerinden yargılamak:** Seçilmedi (yukarıdaki neden).
- **İkinci kopya için Scaleway (Paris) ya da Backblaze (Amsterdam):** Önerildi, kullanıcı Cloudflare R2'yi seçti.
- **İkinci kopyasız açılış:** Kullanıcı seçmedi.

## Sonuçları

- **Toprak Atölye'de çalıştırma (2026-11-30):**
  - 13 maddenin 11'i kırmızı. Geçenler: site türü ve asıl adres.
  - Sitedeki ölçüm canlıdaki 0.83.0 görüntüsünde yoktur: yedi madde "yayındaki çekirdek bu ölçümü bilmiyor" nedeniyle kırmızıdır. Site bu çekirdekle yayınlanınca (kart 0375) ölçülür.
  - Gece yedeği ve son prova geçti, yalnız ikinci kopya eksik.
- **Bilinen sınır:** Kargo ayarını varsayılan değeriyle bırakmak isteyen mağaza sahibinin kaydı değişiklik kaydına girmez (aynı değer kayda yazılmaz). Önce başka bir değer girip geri alması gerekir.
- **Bağımsız kontrolün bulguları:** Altı bulgu düzeltildi:
  - Deneme e-postası maddesi panelin deneme e-postasıyla yeşile dönemiyordu, yalnız "deneme" şablonunu arıyordu.
  - Başka sitenin veritabanı sorunu bu siteyi kırmızı yapıyordu.
  - Deponun yeri sunucunun gerçek veri merkeziyle karşılaştırılmıyordu.
  - SPF, DMARC ve DKIM'in yorumu gevşekti.
  - Salt okunur bağlantının hata iletisi yeni ayar durumunu anlatmıyordu.
  - Yayında olmayan site komutu hiç madde yazmadan bitiriyordu.
- **Yalnız disiplin (testte yok):** Komutun asıl adres ve site haritası ölçümü gerçek sunucuda yapılır.
