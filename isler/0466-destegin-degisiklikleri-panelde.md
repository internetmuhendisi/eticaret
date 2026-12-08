# 0466 · Desteğin yaptığı değişiklikler panelde

## Amaç

Kart 0461 mağaza sahibine destek girişlerini gösterir; "ne değiştirdi" bugün yalnız sayıdır (girişin oturumu süresince destek hesabının yazdığı değişiklik kaydı satırları). Panelde değişiklik kaydını okuyan bir ekran yoktur: işlem ve kayıt türü kodlarının mağaza sahibine görünen adları da yoktur. Karar 0261 destekle yapılan her değişikliğin kayıtta görünmesini ister.

Bölüm: Teslim (yirmi ikinci bölüm). Kart 0461'den sonra.

## Olmazsa olmazlar

- Destek erişimi sayfasında her girişin değişiklikleri açılır: ne zaman, hangi kayıt (ürün, sipariş, ayar…), ne yapıldı. Kişisel veri ve gizli değer görünmez (değişiklik kaydının kuralları).
- İşlem ve kayıt türü kodlarının (`cekirdek/kayitlar/degisiklik-islemleri.ts`) panelde okunur adları metin dosyasında; yeni işlem eklenince adı eksikse test kırmızı.
- İzin: ekibi görenin (`ekip.gor`) ya da ayrı bir izin; karar kaydına yazılır.
- Liste motoruyla (sayfalı), telefonda kart; iki renkte ve üç genişlikte tarama, klavye.

## Sınırlar

- Bütün değişiklik kaydını gösteren genel bir "kayıt" ekranı bu kartın işi değildir; yalnız destek hesabının satırları. Genel ekran istenirse ayrı karar.

## Bitti sayılır

- [ ] Destek erişimi sayfasında her destek girişinin değişiklikleri okunur adlarla görünüyor; testleri yeşil, izin ve kişisel veri kuralları bozularak kırmızı.
- [ ] Uç belgesi, rol erişim testi ve kontrol tablosu güncellendi.

## Durum

yapılacak
