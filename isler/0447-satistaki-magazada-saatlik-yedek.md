# 0447 · Satıştaki mağazada saatlik veritabanı yedeği

## Amaç

Gece yedeği 00.00 UTC'de (03.00 Türkiye) bir kez alınıyor. Sunucu kaybolursa satıştaki mağazanın en kötü durumda bir günlük siparişleri kaybolur. Karar 0253'e göre satıştaki mağazaların veritabanı saatte bir yedeklenir. Böylece veri kaybı en çok 1 saat olur. Demolar ve sahip paneli gece yedeğinde kalır.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Felaket provasından (kart 0446) önce: provanın veri kaybı penceresini ölçmesi bu düzene göredir.

## Olmazsa olmazlar

- **Hangi siteler.** Satıştaki mağaza sitenin satışa açılış ayarından okunur (`satistaMi`, karar 0223). Elle liste tutulmaz. Satışa açılan site bir sonraki saatte saatlik düzene girer.
- **Yedeğin kendisi.** Saatlik yedek gece yedeğinin aynısıdır: aynı döküm, aynı anlık özet (karar 0240), aynı şifreleme ve kilit. Asıl depoya gider, ikinci kopyaya (karar 0226) da gider.
  - Dosyaların yedeği zaten yalnız yeni dosyayı gönderir (karar 0207). Saatte bir mi kalacağı ölçülerek seçilir.
- **Saklama.**
  - Saatlik yedekler kısa süre saklanır (öneri: 48 saat). Gece yedeğinin saklama süresi değişmez.
  - Temizlik, prova ve geri yükleme saatlik yedeği tanır.
  - En yeni sağlam yedek seçilirken saatlik yedekler de sayılır.
- **Yük.** Bir yedeğin ana sunucuya, veritabanına ve depoya yükü ölçülür: süre, işlemci, depo boyutu. Satıştaki mağazanın yoğun saatinde siteyi yavaşlatmamalıdır. Yedek, gece yedeğiyle aynı anda çalışmaz.
- **Ücret.** Depo ücretinin aylık artışı ölçülür ve kullanıcıya söylenir.
- **Denetim.**
  - Bekçinin yedek kontrolü satıştaki mağazada son yedeğin 2 saatten yeni olmasını ister, öteki sitelerde 26 saat kuralı sürer.
  - Sunucu denetimi ve açılış kontrolü aynı kuralla ölçer.
  - Kurallar bozuk örnekleriyle testte.

## Sınırlar

- PostgreSQL'in sürekli kaydı (WAL) bu kartta değil (karar 0253, seçilmedi).
- Gece yedeğinin ve provanın kendi düzeni değişmez; saatlik yedek onlara eklenir.

## Bitti sayılır

- [ ] Satıştaki mağaza saatte bir yedekleniyor, yedek iki depoda; demolar yalnız gece.
- [ ] Saatlik yedekten prova ve geri yükleme bir kez ölçüldü.
- [ ] Yük ve ücret ölçüldü, kullanıcıya söylendi.
- [ ] Bekçi, sunucu denetimi ve açılış kontrolünün kuralı testte, bozmalar kırmızı.
- [ ] Kontrol tablosu ve karar kaydı (karar 0207'ye ek) güncellendi.

## Durum

yapılacak
