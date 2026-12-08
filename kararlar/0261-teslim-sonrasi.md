# 0261 · Teslimden sonra: destek erişimi, karşılama, yenilikler, kendi alan adı, ayrılan mağaza

## Tarih

2026-12-08

## Karar

Yirmi ikinci bölümün (teslim sonrası, kart 0458) kararlarıdır. Teslim, mağaza sahibine yönetim panelini ve kendi hesabını vermektir. Site bizim sunucumuzda kalır, yayını ve güncellemeleri biz yaparız.

- **Devir yok (kullanıcı kararı):** Yazılımın ya da sitenin bütünüyle devri yoktur. Ayrılan mağazaya verisi paket olarak verilir ve mağazası kapatılır. Bu madde karar 0014'ün "çıkış yolu"nun (sitenin bütünüyle devri) yerine geçer; 0014'ün olağan düzeni aynen sürer.
- **Veri paketi (kullanıcı kararı):** Ürünler ve görselleri, kategoriler, müşteriler, siparişler ve faturalar, yasal metinler ve onaylar, mağaza ayarları; okunur dosyalar ve veritabanının dökümü. Gizli bilgi ve altyapıya ait veri (oturumlar, anahtarlar, iki aşamalı giriş gizlileri) girmez. Mağaza sahibi bize yazar, paketi altyapı sahibi komutla hazırlar; paket mağaza sahibine kimliği doğrulanarak süreli bir bağlantıyla gider ve kayda girer.
- **Kapatma (kullanıcı kararı):** Mağaza kapanınca canlı veri (veritabanı, dosyalar, gizli bilgiler, kutular, ön kapının satırı) hemen silinir. Yedekler silme kilidi dolunca silinir. Yasal saklama yükümlülüğü paketle mağaza sahibine geçer; hukuki doğruluğu `planlar/yasal-sorular.md`'ye girer.
- **Destek erişimi (kullanıcı kararları):**
  - Teslimde açık başlar, mağaza sahibi istediği an kapatır ve açar.
  - Destek hesabı mağazada her şeyi yapabilir; her işlemi değişiklik kaydında "destek" diye işaretlenir.
  - Her destek girişinde mağaza sahibinin panelinde kayıt oluşur ve mağaza sahibine e-posta gider.
  - Erişim kapalıyken olay anında panele girilmez: olay haberiyle mağaza sahibinden erişimi açması istenir. Sunucudan yapılan işler (yedek, geri dönüş, güncelleme, yayın) erişimden bağımsızdır; tarif bunu mağaza sahibine söyler.
- **Kurulum hesabı destek hesabıdır (teknik karar):** Kullanılmayan tam yetkili hesap açık kalmaz (kullanıcı, 2026-12-08). Kurulumun açtığı hesap bundan sonra destek hesabı olarak açılır: yalnız destek yoluyla girilir, iki aşamalı girişi zorunludur, mağaza sahibinin ekip listesinde destek olarak görünür. Mağaza sahibinin daveti onun gönderdiği davettir (karar 0212); kurulum bitince kapatmak kabul edilmemiş daveti geri almış sayardı (karar 0179). Toprak Atölye'deki kullanılmayan kurulum hesabı 2026-12-08'de sitenin kapatma yoluyla kapatıldı.
- **İlk girişin karşılaması (kullanıcı kararı):** Tek kart, 3–4 madde: panelin ne işe yaradığı, ilk yapılacaklar, yayını ve güncellemeleri bizim yaptığımız, destek erişimi. Kapatılabilir, Yardım'dan yeniden açılır. Hesap başına bir kez kendiliğinden görünür.
- **Yenilikler (kullanıcı kararı):** Güncellemeden sonraki "Mağazanız güncellendi" bildirimi kalır (karar 0246). Panelde ayrıca son güncellemelerin mağaza sahibine görünen notlarını tutan bir "Yenilikler" sayfası olur; içeriği sürüm bilgisinden gelir (karar 0243).
- **Kendi alan adı (kullanıcı kararı):** Mağaza sahibi alan adını kendi adına alır, kayıtları kendisi açar; biz hangi kayıtları açacağını söyleriz, alan adının anahtarı bizde durmaz (karar 0202 ile tutarlı). E-posta altyapının gönderen alan adından gitmeye devam eder (karar 0225).

## Neden

- Devir çekirdeğin kodunu mağazanın eline verirdi ve devredilen siteyi kimin güncelleyeceği sorusunu açık bırakırdı (karar 0014'ün açık konuları). Mağaza sahibinin verisine kilitli kalmaması asıl amaçtı; okunur bir veri paketi bunu sağlar, kod ve sunucu bizde kalır.
- Destek erişiminin görünür ve kapatılabilir olması mağaza sahibinin güvenini korur; açık başlaması olay anında bekleme yaratmaz, e-posta her girişi haberdar eder.
- Kurulum hesabını destek hesabı yapmak hem açık kalan hesabı görünür ve kapatılabilir kılar hem de davetin göndereni sorununu çözer.
- Bildirim okununca kaybolur; "Yenilikler" sayfası mağaza sahibinin sonradan bakabileceği yerdir.

## Düşünülen diğer yollar

- **Devir (karar 0014) ya da devir ve paket birlikte:** Seçilmedi (kullanıcı kararı).
- **Paketi mağaza sahibinin panelden kendisi istemesi:** Seçilmedi; ayrılma nadir ve konuşularak yapılan bir iştir, kimlik doğrulaması altyapı sahibinde kalır.
- **Kapanınca verinin bizde bir süre daha saklanması:** Seçilmedi; saklama yükümlülüğü paketle mağaza sahibine geçer.
- **Destek erişiminin kapalı başlaması, kapalıyken olay anında yine girilmesi, yalnız görme yetkisi, girişte yalnız panel kaydı:** Seçilmedi.
- **Kurulum hesabını kurulum bitince kapatmak:** Seçilmedi (teknik): bekleyen davet düşerdi.
- **Birkaç adımlı tanıtım, yalnız bildirim, alan adını bizim almamız:** Seçilmedi.

## Sonuçları

- Karar 0014'ün çıkış yolu kalkar; `CLAUDE.md`, `planlar/altyapi-haritasi.md` ve `planlar/komutlar.md` buna göre değişir.
- Destek yolu yeni bir giriş türü ister (kart 0461): ekip listesinde işaret, kayıt, e-posta, kapalıyken uçta ve sunucu aracında ret.
- Kurulum komutu değişir: ilk yönetici destek hesabı olur (kart 0461). Var olan sitelerde kurulum hesabı yoksa destek hesabı ilk destek girişinde açılır.
- Veri paketi ve kapatma iki komut ister (kart 0464); kapatılan mağazanın kod adı ve numarası yedekler silinene kadar başka siteye verilmez (karar 0212'nin kaldırma kuralı).
- "Yenilikler" sayfası yeni bir panel sayfasıdır (kart 0462).
