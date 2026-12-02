# 0383 · Açılış kontrolüne iki madde: şablonun yeni sürümü ve bildirim alıcıları

## Amaç

Toprak Atölye teslim edilirken (kart 0375) açılış kontrolü yeşilken iki eksik elle bulundu: KVKK metninde panelin "şablonun yeni sürümü var" uyarısı vardı ve yönetici bildirimleri ekipteki uydurma bir adrese gidip geri döndü. İkisi de teslimden önce ölçülmeli.
Bölüm: Tek yerden yönetim (2026-12-02'de bu bölüme alındı). Sahip paneli her sitenin açılış kontrolü durumunu gösterecek (kart 0401); iki eksik madde o durumu yanıltır. 0401'den önce yapılır.

## Olmazsa olmazlar

- Yasal metinlerden birinde çekirdeğin şablonunun sitedekinden yeni bir sürümü varsa madde kırmızı (mağaza kendi metnini yazdıysa ne yapılacağı kullanıcıya sorulur).
- Yönetici bildirimlerinin gerçek alıcıları (ayardaki adresler ya da boşsa tam yetkili yöneticiler) listelenir; e-posta hizmetinin geri dönen adres bilgisi alınabiliyorsa o adresler kırmızı, alınamıyorsa liste kullanıcıya onaya gösterilir.
- Her madde bozuk örneğiyle.

## Sınırlar

- Bildirim alıcılarının kuralı değişmez.

## Bitti sayılır

- İki madde `acilis-kurallari.test.ts`'te bozuk örnekleriyle, Toprak Atölye'de yeşil.

## Durum

yapılacak
