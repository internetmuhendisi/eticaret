# 0060 · Gerçek e-posta gönderiminin bağlanması

## Amaç

Kart 0032 e-postayı yerel posta kutusuyla kurdu; kullanıcının kararıyla hizmet hesabı açılmadı (karar 0050). Açılışta gerçek hizmet bağlanır.

İlk gerçek mağazadan önce yapılmalı. Kart 0032'de karşılaştırma ve önerilen hizmet (Amazon SES Frankfurt, seçenek Lettermint) kullanıcıya söylendi, seçim yapılmadı; fiyatlar o tarihe aittir, yeniden bakılır.

Bölüm: Açılış (on yedinci bölüm; kullanıcı kararı, 2026-11-28). Toprak Atölye'nin satışa açılışından (0375) önce. Hizmette hesabı kullanıcı açar (2026-11-30); Claude neyi nerede açacağını, alan adı kayıtlarını ve anahtarın nereye konacağını (bilgisayarda `.env`, sunucuda sitenin gizli bilgi klasörü) söyler.

## Olmazsa olmazlar

- Hizmetin verisi Avrupa Birliği'nde, tercihen Almanya'da durur (karar 0009). Seçim ve gerekçesi karar kaydına yazılır, fiyatı kullanıcıya söylenir.
- Kullanıcıdan: hizmette hesap açılması ve gönderen alan adının doğrulanması için alan adı ayarına onay.
- Gönderen alan adı doğrulanır, gereken alan adı kayıtları (SPF, DKIM, DMARC) eklenir.
- Her sitenin ayrı anahtarı gizli bilgidir (0019). Değer dışarıdan geldiği için gizli bilgi kaydının kurulma yolu buna uygun genişler.
- Hizmet yalnız `cekirdek/moduller/eposta/gonderici.ts` dosyasında bağlanır. Yerel adres koruması geliştirmede kalır.
- Sunucunun dışarıya gönderim kapısından çıkabildiği ölçülür (kart 0032'de ölçülmedi).
- Yönetici ve e-posta tasarımı için site tasarım değerleri varsa şablon onları kullanır.

## Sınırlar

- Toplu e-posta gönderilmez.

## Bitti sayılır

- Deneme sitesinden gönderilen deneme e-postası kullanıcının adresine ulaştı ve istenmeyen kutusuna düşmedi.
- Hizmet seçiminin karar kaydı yazıldı.
- Sunucu denetimi gönderici bağlı olmayan canlı siteyi kırmızı gösteriyor.

## Ölçülenler (2026-11-30)

- Gerçek gönderim: Toprak Atölye'nin deneme adresinden (0.84.0, yayın 3) mağaza sahibinin davet e-postası Resend üzerinden gitti (arka plan günlüğü 17:24 UTC, "e-posta gönderildi"); kullanıcı gelen kutusuna düştüğünü, istenmeyen kutusuna düşmediğini söyledi. Panelin deneme e-postası yerine bu sayıldı (kullanıcı kararı); panelden deneme e-postası 0375'te mağaza sahibinin hesabıyla atılır.
- Hizmet seçimi karar 0225'te (Resend, veri ABD'de, kullanıcı kararı; karar 0009'un bu hizmet için istisnası orada yazılı).
- Gönderici bağlı olmayan gerçek mağaza sunucu denetiminde kırmızı: `epostaGondericiHatalari` (`komutlar/testler/on-kapi.test.ts`).

## Durum

yapılacak
