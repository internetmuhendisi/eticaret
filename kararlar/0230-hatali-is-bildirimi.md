# 0230 · Hatalı iş bildirimi: panel hemen, e-posta saatte en çok bir

## Tarih

2026-12-01

## Karar

Bir arka plan işi bütün denemelerden sonra hatalı işlere düşünce mağaza sahibine (izin `hatali-is.gor`) panelin zilinde hemen bildirim yazılır. E-posta saatte en çok bir kez gider: o ana kadar e-postaya girmemiş bütün hatalı işler türlerine göre sayılıp tek e-postada toplanır (kullanıcı kararı, kart 0059). E-posta kapatılabilir (sipariş ayarlarındaki yönetici bildirimleri); panel bildirimi her zaman yazılır (karar 0198).

Uygulama:

- Kuyruğun çalıştırıcısı işi hatalı işlere düşürünce isteğe bağlı bir işlevi çağırır (`hataBildir`, `calistiriciKur`). Arka plan süreci ona `hataliIsBildirimiYaz`'ı verir. İşlevin hatası kaydedilir, kuyruk sürer. Kuyruğun öteki kuralları (deneme, gecikme, kilit) değişmez.
- E-posta işinin (`yonetici-hatali-is`) kendi hatası bildirim yazmaz: döngü olmasın.
- Hatalı işin satırı e-postaya girdiği anı taşır (`arka_plan_isleri.bildirim_zamani`). Gönderim işi danışma kilidiyle sırayla çalışır; son hatalı iş e-postasından (e-posta kaydı) bir saat geçmediyse kendini o ana erteler (aynı ana tek iş). Stok uyarısıyla aynı kalıptır (kart 0241).
- Alıcılar öteki yönetici bildirimleriyle aynıdır: sipariş ayarlarındaki adresler, boşsa tam yetkili rolün yöneticileri. Adresleri mağaza sahibi kendisi yazar.
- Son hatada kendi kaydını kapatan işler (e-posta kaydı "gönderilemedi", demo içe aktarma "başarısız", dışa aktarmalar "hatalı"; tanımında `sonHata` olanlar) ve kayıttan kalkmış türlerin işleri yeniden denenemez, silinebilir. Yeniden kuyruğa alınsalar hiçbir şey yapmadan biterlerdi (e-postanın içeriği son hatada silinir) ya da kuyrukta süresiz kalırlardı (bağımsız kontrolün bulgusu).
- E-postada ve panel bildiriminde işin girdisi yoktur, yalnız türünün okunur adı ve sayısı (karar 0228: girdi kişisel bilgi taşıyabilir).

## Neden

Mağaza sahibi bir sorunu hemen görmeli, ama Trendyol kapandığında ya da e-posta sunucusu düştüğünde onlarca iş art arda hatalı işlere düşer: her biri için bir e-posta gelen kutusunu doldurur ve asıl bilgiyi gömer. Panel bildirimi sessizdir, hemen yazılabilir; e-posta toplanır.

## Düşünülen diğer yollar

- Her hatalı iş için ayrı e-posta: en hızlı haber, ama kesintide e-posta seli. Seçilmedi.
- Yalnız panel bildirimi: mağaza sahibi panele girmezse hiç görmez; kural yöneticiye bildirim ister. Seçilmedi.
- Günde bir özet: Trendyol siparişi ya da stok eşitlemesi bir gün beklerse zarar büyür. Seçilmedi.
- Ayrı bir bildirim tablosu: stok uyarısında tablo vardı (eşik geçişini saklamak için). Burada satırın kendisi zaten hatalı işin kaydıdır; bir sütun yeter.

## Sonuçları

- Bir saatlik aralık son hatalı iş e-postasının kaydından ölçülür: hatalı işi yeniden denemek ya da silmek aralığı sıfırlamaz.
- Bildirim işin hatalı işlere düşmesiyle aynı işlemde değildir. Süreç ikisinin arasında ölürse o işin panel bildirimi yazılmaz; e-postası bir sonraki hatalı işin gönderimiyle gider. Kuyruğun düşürme işlemine bildirim modülünü sokmamak için kabul edildi.
- Panel son hata yazısını gösterir (maskeli, kart 0031); işin girdisi gösterilmez. Dış servisin hata iletisi girdiden bir değer taşıyabilir: yalnız mağaza sahibi gördüğü için kabul edildi.
- E-posta kapalıyken bekleyen işler işlenmiş sayılır (bildirim anı yazılır), sonradan gelen e-postaya girmez; e-posta açılınca yeni düşen iş saatlik kuralla gider.
- E-posta göndermenin kendisi hatalı işlere düşerse (e-posta sunucusu kapalı) yeni bir bildirim ve gönderim işi doğar; bu döngü saatte en çok bir kez döner ve panel bildirimi yine görünür.
- Kuyruğa isteğe bağlı bir işlev eklendi; işlev verilmeyen çalıştırıcı (testler, eski çağrılar) eskisi gibi çalışır.
