# 0480 · Alan adında bizim olmayan sunucuya giden kayıt kalmasın

## Amaç

2026-12-09'da Cloudflare'de `demo1` ve `tema-deneme` adlarında dört kayıt bulundu: A `37.27.145.173` ve AAAA `2a01:4f9:c01d:32c9::1`. İkisi 2026-10-21'de, ikisi 10-24'te "eticaret altyapısı, sunucu/ad-kaydi.sh" açıklamasıyla açılmıştı. Gösterdikleri sunucu `sunucu/sunucular.json`'da yoktu, betik depoda hiç olmamıştı.

Böyle bir adres sunucu kaldırılınca bulut sağlayıcısında başka birine verilebilir. O zaman bizim alt adresimizde onun sitesi açılır. Kayıtlar kullanıcının isteğiyle aynı gün silindi, öteki 10 kayıt değişmedi.

Bu kart aynı durumun yeniden oluşmasını yakalayan kontrolü kurar: sunucu ya da site kaldırılınca alan adı kayıtları da kalkmalı.

Bölüm dışı. Güvenlik işi.

## Olmazsa olmazlar

- **Kural.** Kuralın tek yeri olur ve sunucu denetimiyle bekçi onu ortak kullanır:
  - Alan adındaki her A ve AAAA kaydı `sunucu/sunucular.json`'daki bir sunucunun adresini gösterir.
  - Her CNAME bilinen bir hizmetin kaydıdır (bugün yalnız e-posta hizmeti, karar 0225). Liste kayıtta durur.
  - Açıklaması altyapının önekini (`altyapi:`) taşımayan kayıt da sorun sayılır: altyapının araçları her kaydına açıklama yazar.
  - Felaket provasının geçici adresleri (karar 0260) bir prova sürerken kendi sunucusunu gösterebilir; prova bitince kalmaz.
- **Nerede ölçülür.**
  - `pnpm sunucu-denetle` Cloudflare'in kayıtlarını yalnız okuyarak ölçer.
  - Bekçinin bir kontrolü de günde bir kez ölçer. Bekçi bugün Cloudflare anahtarını taşımaz; yalnız okuyan, kapsamı yalnız bu alan adı olan ayrı bir anahtar gerekiyorsa kullanıcıya söylenir.
  - Sorun bulunca uyarı açılır, kayıt kendiliğinden silinmez.
- **Kaldırma yolları.** `pnpm site-kaldir`, felaket provasının temizliği ve ileride sunucu kaldıran her komut kendi kayıtlarını kaldırır. Kaldırmadan sonra kayıtların kalmadığını ölçer.
  - `site-kaldir`'ın ölçümü bugün tarifin sunucu kayıtlarına bakar. Alan adı kaydı da bu listeye girer.
- **Testler** bozuk örnekleriyle:
  - yabancı adrese giden A;
  - yabancı adrese giden AAAA;
  - bilinmeyen CNAME;
  - açıklamasız kayıt;
  - kaldırılmış sunucunun kaydı;
  - prova bittikten sonra kalan prova kaydı.
- Kontrol tablosu güncellenir.

## Sınırlar

- Canlı sitelerin kayıtlarına dokunulmaz. Kontrol yalnız okur.
- Cloudflare anahtarının kapsamı genişletilmez. Yeni bir anahtar gerekiyorsa kullanıcı açar.

## Bitti sayılır

- [ ] Kural testte, her bozuk örnek kırmızı.
- [ ] Sunucu denetimi ve bekçi gerçek kayıtlarla yeşil. Bilerek bozulmuş bir kayıtla kırmızı; bu deneme geçici bir adla yapılır ve kaldırılır.
- [ ] `site-kaldir` ve provanın temizliği alan adı kaydının kalmadığını ölçüyor.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
