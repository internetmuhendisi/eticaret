# 0450 · Satıştaki mağazada yeni sürümden sonra ilk kez görülen hata bildirilsin

## Amaç

Karar 0253'ün ikinci maddesi: satıştaki mağazada yeni sürümden sonra ilk kez görülen hata ayrıca bildirilir. Kart 0440 yalnız ani artışı ölçer (karar 0256): yeni sürümün getirdiği tek bir yeni hata, saatte birkaç olayla eşiğin altında kalır ve görülmez.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm), kart 0441'den sonra (kullanıcı kararı).

## Olmazsa olmazlar

- Toplayıcının okuma anahtarıyla (karar 0256) sorunun ilk görülme anı okunur; kişisel veri taşıyan alan okunmaz.
- Satıştaki mağazada, etkin yayının başladığı andan sonra ilk görülen sorun bekçinin kontrolüyle bildirilir.
- Kurallar bozuk örnekleriyle testte (yeni sürümden önce görülmüş sorun, demo site, satışa açılmamış mağaza).

## Sınırlar

- Ani artışın kuralı değişmez (kart 0440).

## Bitti sayılır

- [ ] Kontrol çalışıyor, kuralları bozuk örnekleriyle testte.
- [ ] Bir kez sunucuda ölçüldü.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
