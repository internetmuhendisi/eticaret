# 0357 · Demo paketinde kurulum anına göre tarihler

## Amaç

Kart 0349'da bulundu (2026-11-29): demo paketlerinin indirim, yayın ve blog tarihleri sabittir (ör. demo1'de 16 Kasım–8 Aralık 2026). Eski fiyat (30 gün kuralı, karar 0067) yalnız katalog indirimin başlangıcından önce kurulduysa görünür; fırsatlar bölümü de yalnız eski fiyatı gösterilen indirimi alır (kart 0111). Bu yüzden paketi indirim başladıktan sonra kuran ya da içe aktaran her mağazada fırsatlar boştur ve indirimin üstü çizili fiyatı görünmez; tarihler geçince indirim de zamanlanmış ürün de anlamını yitirir. Demo, müşterinin "bu tema nasıl görünür" diye baktığı yerdir.

Bölüm: Yeni mağaza.

## Olmazsa olmazlar

- Paketteki tarihler kurulum anına göre yazılabilir (ör. "kurulumdan 14 gün önce", "kurulumdan 30 gün sonra"); doğrulama ikisini de tanır. Biçim karar kaydıyla seçilir.
- Kurulumda fiyat geçmişi indirimden önce indirimsiz fiyatı taşır: kurulan demoda eski fiyat ve fırsatlar ilk günden görünür. Geçmişe tarih yazmanın eski fiyat kuralını (karar 0067) yanıltmaması karara bağlanır (yalnız demo içeriği, gerçek mağaza fiyatı değil).
- demo1 ve demo2 göreli tarihlere geçer; Örnek Mağaza ve demo testleri kurulum anından bağımsız tek sonucu bekler.
- Gerçek veritabanıyla testler; her kural bilerek bozularak kırmızıya düşer.

## Sınırlar

- Panelden girilen indirimler değişmez.

## Bitti sayılır

- Bugün kurulan demo1 ve demo2'de fırsatlar dolu, eski fiyat görünüyor; testler yeşil.
- Karar kaydı yazıldı, kontrol tablosu güncel.

## Durum

yapılacak
