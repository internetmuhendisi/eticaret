# 0241 · Bekçiler: sunucudaki zamanlı kontroller, rapor ve uyarı

## Tarih

2026-12-03

## Karar

- **İki parça.** Sunucuda kökle çalışan küçük bir toplayıcı (`sunucu/bekci/topla.sh`, zamanlayıcı `altyapi-bekci.timer`, beş dakikada bir) yalnız ham ölçümleri yazar: kutular, ağlar, disk, bellek, işlemci yükü, zamanlayıcılar. Ölçümler okuma klasörüne gider (`/srv/altyapi/okuma/bekci/olcumler.txt`, 0644). Sahip paneli her yoklamadan sonra bu ölçümleri, yedek kaydını ve yoklamanın sonuçlarını kurallardan geçirir. Raporu kendi veritabanına yazar, uyarıyı açıp kapatır, e-postayı gönderir. Kurallar sunucu denetimiyle ortak dosyalardadır.
- **Kontroller tek kayıttadır** (`sahip-paneli/bekci/kontroller.ts`): kod, ad, aralık, ölçtüğü şey, kapsam (site ya da sunucu). Bir kontrolün sonucu üçtür: `tamam`, `sorun`, `olculemedi`. Ölçülemeyen kontrol (ör. durum ucu olmayan eski site) uyarı açmaz ve kapatmaz.
- **Uyarı.** Aynı kontrol aynı yerde art arda iki çalışmada `sorun` olunca açılır. Altyapı sahibine bir e-posta gider. Kontrol `tamam` olunca kapanır ve "düzeldi" gider. Panelde elle kapatılmaz. Gidemeyen bildirim uyarının satırına nedeniyle yazılır ve bir sonraki çalışmada yeniden denenir.
- **Alıcı ve gönderen (kullanıcı kararı).** Alıcı sahip panelinin hesabının e-postasıdır; adres değişirse uyarılar yeni adrese gider. Gönderen `bekci@posta.eticaretmagazasi.com`dur. Gönderim sitelerin e-posta hizmetiyle (Resend, karar 0225) yapılır, ama sahip panelinin kendi anahtarıyla. Bu anahtar yalnız gönderim izniyle ve bu alan adına sınırlı açılır.
- **Bekçiyi kim bekler.** Ölçümler 15 dakikadan eskiyse sahip paneli "bekçiler durdu" uyarısını açar. Sahip panelinin kendisini ve toplayıcının zamanlayıcısını sunucu denetimi ölçer: zamanlayıcının açık olmasını, ölçümlerin yaşını ve sahip panelinin sağlığını.
- **Sunucuyu yormaz.** Toplayıcı düşük öncelikle çalışır; en çok 60 saniye sürer, işlemci ve bellek kullanımı sınırlıdır. Takılan ölçüm yalnız kendi satırını boş bırakır. Sahip panelinin değerlendirmesi yoklamadan sonra, aynı kilit altında tek çalışır.
- **Rapor.** Her çalışmada her kontrol için bir satır yazılır: kontrol, yer, sonuç, neden, an, süre. Gizli değer ve kişisel veri yoktur. Raporlar 7 gün, kapanan uyarılar 90 gün saklanır.
- **Prova ayrı sunucuda (kullanıcı kararı).** Açma anahtarları ana sunucuya konmaz; karar 0037'nin güvencesi sürer. Düzenli geri yükleme provası, anahtarları tutan ayrı ve küçük bir prova sunucusunda çalışacak (kart 0411). O gelene kadar bekçinin prova kontrolü yalnız sitenin son başarılı provasının 8 günden yeni olduğunu ölçer.

## Neden

- Ham ölçümü kökle toplamak gerekir: kutular ve diskler için Docker'a ve sisteme erişim gerekir. Kararı sahip panelinde vermek, kuralların TypeScript'te ve sunucu denetimiyle ortak kalmasını sağlar. Sahip paneline Docker ya da kök yetkisi de verilmez (karar 0236, 0239).
- İki çalışma kuralı, tek seferlik bir ağ hıçkırığının e-posta doğurmasını önler. Gerçek bir kesinti en geç on dakikada bildirilir.
- Ayrı prova sunucusu, ana sunucu ele geçirilse bile eski yedeklerin okunamamasını korur (karar 0037). Kullanıcı ayda yaklaşık 4–5 €'luk ek maliyeti kabul etti.
- Ayrı anahtar: bir sitenin anahtarı kaldırılınca bekçi susmaz. Bekçinin anahtarı da bir siteyi temsil etmez.

## Düşünülen diğer yollar

- **Bütün bekçinin kökle, bash'te çalışması.** Seçilmedi: kurallar ikinci kez bash'te yazılırdı. E-posta ve "bir kez bildir" kaydı için bash'e ayrı durum dosyası gerekirdi.
- **Sahip paneline Docker soketi bağlamak.** Seçilmedi: soket köke denktir, panel internete açıktır.
- **Prova anahtarının ana sunucuda durması, ya da provanın bilgisayardan çalışması.** Kullanıcı ayrı prova sunucusunu seçti. Nedenleri yukarıda.
- **Her çalışmada değil, yalnız sonuç değişince rapor yazmak.** Seçilmedi: kart her çalışmanın raporunu ister, bekçinin çalıştığı da rapordan görülür. Bunun bedeli saklama süresinin kısa tutulmasıdır.
- **İlk kırmızıda uyarı.** Seçilmedi: yoklamanın tek seferlik zaman aşımı yanlış uyarı doğururdu.

## Sonuçları

- Sahip paneli durursa uyarı gitmez. Bunu yalnız sunucu denetimi (bilgisayardan) görür; panelin kendisini dışarıdan izleyen bir şey yoktur.
- E-posta hizmeti çalışmazsa uyarı yalnız panelde görünür (karar 0236).
- Prova sunucusu gelene kadar düzenli prova yapılmaz. Bu sürede eskiyen prova kırmızıdır ve uyarı açar; kart 0411 bunu kapatır.
- Elli sitede raporlar günde on binlerce satır olur. Saklama süresi bu yüzden 7 gündür.
- Sahip panelinin yeni bir gizli bilgisi vardır: e-posta anahtarı. Altyapı sahibi onu Resend'de açar.
