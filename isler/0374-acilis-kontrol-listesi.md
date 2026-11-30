# 0374 · Açılış kontrol listesi

## Amaç

Teslim tarifinin ön kontrolleri (`planlar/komutlar.md`, bölüm 3) bugün yalnız yazılı. Bir mağaza satışa açılmadan önce her madde ölçülerek denetlenmeli; ileride teslim komutu aynı denetimi çağıracak. Kural yalnız yazılı kalırsa çiğnenir (`.claude/rules/kurallari-koruyan-kontroller.md`).

Bölüm: Açılış (on yedinci bölüm). 0060, 0063, 0368, 0372 ve 0373'ün ölçtüğü şeyleri okur; onlardan sonra biter.

## Olmazsa olmazlar

- `pnpm acilis-kontrolu <site>`: sunucuya bağlanır, hiçbir şey değiştirmez, her maddeyi yeşil ya da kırmızı ve nedeniyle yazar:
  - mağaza bilgileri ve satıcı bilgilerinin zorunlu alanları dolu (0063'ün hukukçu sorusundaki liste);
  - yasal metinler yer tutucu değil, her biri yayınlanmış bir sürümde; kart 0063'ten not: zorunlu bilgi ve şablon denetimi `yasalMetinDurumu`'dur (`cekirdek/moduller/yasal-metinler/servis.ts`, karar 0216), kontrol onu sitenin kutusunda çağırır, kuralı yeniden yazmaz;
  - iade talebi süresi en az 14 gün (kart 0063: yasal metin cayma süresini sabit 14 gün yazar, daha kısa ayar iki metni çelişkili yapar; hukukçu sorusu 3);
  - alt kısımda ticari ileti izni dışındaki altı yasal metnin bağlantısı var (kart 0063: çalışan sitelerin menüsüne bağlantılar panelden eklenir, demo paketlerinde başlangıçta var);
  - en az bir ödeme yöntemi kullanılabilir, kargo ücreti ve kargoya verme süresi girili;
  - gerçek e-posta göndericisi bağlı, gönderen alan adının SPF, DKIM ve DMARC kayıtları yerinde, deneme e-postası gitti (0060);
  - örnek işaretli ürün kalmadı (karar 0212);
  - gece yedeği tanımlı, son yedek 26 saatten yeni, sunucu dışındaki depoda (karar 0037: Nürnberg, sunucu Falkenstein) ve geri yükleme provası yeşil;
  - mağaza sahibinin hesabı davetle açılmış ve iki aşamalı girişi kurulu (karar 0212);
  - asıl adres (alt adres ya da kendi alan adı, karar 0202) şifreli açılıyor, deneme adresi yönleniyor;
  - arama motoru ayarı satışa açılışla uyumlu, site haritası erişilebilir (0372);
  - yurt dışı aktarım belgeleri ve hukukçu onayı kimlikte "tamam" (kullanıcının beyanı).
- Kararın kuralları birim testinde, her madde için bozuk örnekle.
- Yedeğin ikinci bir firmada kopyası: karar 0037'ye göre Hetzner hesabını kaybetmek yedekleri de götürür. Satışa açılan ilk mağazada ikinci kopyanın gerekip gerekmediği, maliyetiyle kullanıcıya sorulur; isterse hesabı kullanıcı açar, anahtar bilgisayarda `.env`'e, sunucuda gizli bilgi klasörüne gider (karar 0037'nin yolu), iş ayrı karta yazılır.
- `kurallari-koruyan-kontroller.md` tablosuna satır eklenir; teslim tarifi bu komutu anar.

## Sınırlar

- Komut hiçbir şeyi düzeltmez, açmaz, göndermez.
- Teslim komutu yazılmaz: teslim ilk kez elle yapılır (`planlar/komutlar.md`, "Elle yaparken"; kart 0375).

## Bitti sayılır

- Toprak Atölye'de bugün çalıştırılınca eksik maddeleri kırmızı gösteriyor; 0375'in sonunda hepsi yeşil.

  Not (2026-11-30, kullanıcı kararı): 2026-11-30'da Toprak Atölye'de 13 maddenin 11'i kırmızı (yedisi canlıdaki 0.83.0 sitedeki ölçümü bilmediği için "ölçülemedi"). "Hepsi yeşil" ölçümü kart 0375'in bitti sayılır listesindedir ("`pnpm acilis-kontrolu` Toprak Atölye'de yeşil").
- Kurallar testte, bozuk örnekler kırmızı.

## Durum

bitti
