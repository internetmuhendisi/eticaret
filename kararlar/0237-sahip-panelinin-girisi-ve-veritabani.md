# 0237 · Sahip panelinin girişi ve veritabanı

## Tarih

2026-12-02

## Karar

Sahip panelinin (kart 0398) kendi veritabanı vardır (`sahip_paneli`). Altyapı sahibinin hesabı, oturumları ve iki aşamalı girişi bu veritabanında, mağaza panelinin yönetici tablolarıyla aynı ad ve biçimdeki tablolardadır (`yoneticiler`, `yonetici_oturumlari`, ...). Bu sayede çekirdeğin oturum motoru, deneme sınırı ve iki aşamalı giriş hiç değişmeden "yonetici" hesap türüyle kullanılır. Ayrım veritabanından, adresten ve çerez adlarından gelir:

- Veritabanı hiçbir sitenin değildir. Kimliği `sahip--paneli`'dir: iki tireli ad hiçbir sitenin kod adı olamaz, bu yüzden sitenin değişiklikleri sahip veritabanına, sahip panelinin değişiklikleri bir sitenin veritabanına uygulanamaz (`siteVeritabaniniGuncelle`, test). Değişiklik dosyaları `sahip-paneli/veritabani/degisiklikler/` klasöründedir.
- Çerezler `__Host-sahip-*` adlarıyla yazılır (`sahipOturumu`, `cekirdek/kayitlar/oturum.ts`). Bir sitenin oturum anahtarı sahip panelinde ne sitenin ne de sahip panelinin çerez adıyla geçer (test).
- Oturum 12 saat hareketsizlikle düşer.
- Panelde tek hesap vardır. Hesap yalnız komutla açılır (`sahipHesabiAc`, yerelde `pnpm sahip-hesabi-ac`). İkinci hesap açılmaz; aynı anda gelen iki çağrı kilitle sırayla geçer. Kayıt, şifremi unuttum ve davet yoktur.
- Giriş, kod ve kurulum ekranları mağaza panelinin formlarıdır; uçların ve sayfaların adresleri `GirisYollari` ile verilir. Giriş sayfaları taslaktaki kartlı düzendedir (`GirisKarti`). Kartın başında altyapının işareti ve adı vardır, mağaza adı ve teması yoktur.
- Sayfalar ve uçlar arama motorlarına kapalıdır: her yanıtta `X-Robots-Tag`, sayfada `noindex`, robots.txt bütün siteyi kapatır.

## Neden

Kart çekirdeğin oturum ve iki aşamalı giriş parçalarının yeniden yazılmamasını istiyor. Motor tablo adlarını hesap türünden okur. Aynı adlı tablolarla ayrı bir veritabanı, motora tek satır dokunmadan onu kullanmayı sağlar. Ayrım zaten veritabanı düzeyindedir (karar 0012): sahip panelinin bağlantısı sitelerin veritabanlarına erişmez.

## Düşünülen diğer yollar

- **Motora üçüncü bir hesap türü ("sahip") eklemek.** Tablo eşlemesi, deneme sınırı, iki aşamalı giriş ve testlerin hepsi tür üzerinden genişleyecekti. Çekirdeğin her sitesine kullanılmayan tablolar giderdi.
- **Hesap tablolarını parametre olarak alan motor.** Bunu kısmen yazdım, geri aldım. Değişiklik oturum servisinin bütün imzalarına yayılıyordu, kazancı ise ayrı veritabanının zaten verdiği ayrımdı.
- **Sahip panelini bir sitenin veritabanında tutmak.** Karar 0012'ye aykırıdır. Sitenin verisiyle altyapı sahibinin hesabı aynı yedeğe ve aynı kullanıcıya girerdi.

## Sonuçları

- Mağaza panelinin yönetici tablosundaki bir değişiklik sahip panelinin değişiklik dosyasına da yansıtılmalıdır: tablolar aynı tanımı kullanır (`sahip-paneli/veritabani/tablolar.ts`), değişiklik dosyası ayrı üretilir (`pnpm sahip-veritabani-degisikligi-uret`). Unutulursa motor sahip panelinde olmayan sütunu ister. Sahip panelinin tarayıcı testi bunu yakalar.
- Sahip panelinin ara katmanı mağaza panelininkinin kopyasıdır: yalnız veritabanı, çerez adları ve adresler farklıdır (`sahip-paneli/kapi/korumasi.ts`). Kuralın değişmesi iki yerde yapılır; testleri ayrıdır.
- Giriş formları ve çerçeve, adreslerini dışarıdan alan parçalar oldu (`GirisYollari`, `CikisYolu`, `vitrineGit`). Mağaza panelinin varsayılanları değişmedi.
- Kartlı giriş düzeni (`GirisKarti`) bugün yalnız sahip panelindedir. Mağaza panelinin giriş sayfalarının ona geçmesi kart 0306'dadır.
