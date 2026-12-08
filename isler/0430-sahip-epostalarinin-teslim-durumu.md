# 0430 · Sahip panelinin e-postalarının teslim durumu

## Amaç

Sahip paneli bir e-postayı Resend kabul edince "gönderildi" sayıyor. Kabul edilmek teslim edilmek değildir: kart 0425'in ilk denetim raporunun e-postası (2026-12-06) Resend'de "gönderildi" göründü ama Google "böyle bir hesap yok" diyerek geri döndürdü, Resend de adresi engellenen listeye aldı. Panel bunu bilmiyordu. Bekçilerin uyarısı ve denetimin raporu altyapı sahibine ulaşmazsa ikisi de işe yaramaz; teslim durumu ölçülmeli ve sorun panelde söylenmelidir.

Kart 0425'in kapanışından ayrıldı (kullanıcı kararı, 2026-12-06).

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Bekçi uyarısı ulaşmazsa olay anı tarifi (kart 0439) hiç başlamaz.

## Olmazsa olmazlar

- **Teslim durumu.** Sahip panelinin gönderdiği her e-postanın (bekçinin uyarı ve "düzeldi" e-postaları, denetimin raporu) Resend'deki olayı okunur ve e-postanın kaydına yazılır: teslim edildi, geri döndü, gecikti, şikâyet edildi. "Gönderildi" yalnız "Resend kabul etti" demektir; ekranda ve kayıtta ikisi ayrı yazılır.
- **Olayın yolu.** Olaylar Resend'in imzalı bildirimiyle ya da Resend'e sorularak okunur. Seçim kartta ölçülerek yapılır ve nedeniyle karar kaydına yazılır (SMTP ile gönderilen iletinin Resend'deki kimliğinin nasıl bulunacağı ölçülmedi). Bildirim seçilirse imza doğrulanır, imza anahtarı dışarıdan gelen gizli bilgidir; uç yalnız imzayla kabul eder.
- **Panelde uyarı.** Geri dönen, şikâyet edilen ya da engellenen listedeki alıcıda panel uyarı açar (bekçilerin uyarı yolu ve Uyarılar ekranı). Uyarı e-postayla gönderilmez: alıcıya zaten ulaşılamıyordur. Uyarıda hangi e-postanın (tür ve an) neden teslim edilemediği yazar; alıcı adresi kısaltılarak yazılır.
- **Düzelince.** Alıcı düzeltilip yeni bir e-posta teslim edilince uyarı kapanır. Geri dönmüş e-posta kendiliğinden yeniden gönderilmez.
- **Denetim ekranı.** Denetim raporunun e-posta sütunu teslim durumunu gösterir ("gönderildi" yerine "teslim edildi" ya da "geri döndü").
- Gizli bilgi ve kişisel veri günlüğe yazılmaz; Resend'den gelen olayın gövdesi saklanmaz, yalnız türü, anı ve iletinin kimliği.

## Sınırlar

- Alıcı adresini altyapı sahibi düzeltir; bu kart adresi değiştirmez.
- Sitelerin müşteriye ve mağaza sahibine giden e-postaları bu kartta değildir (gerekirse ayrı kart).
- Bekçilerin öteki kontrolleri ve denetimin kendisi değişmez.

## Bitti sayılır

- Gerçek veritabanıyla: teslim edildi, geri döndü, gecikti ve şikâyet olayı kayda doğru yazılıyor; imzasız, yanlış imzalı ve tanınmayan ileti için olay kabul edilmiyor ya da hiçbir şey yazılmıyor; aynı olay ikinci kez yazılmıyor.
- Geri dönmede panelde uyarı açılıyor ve e-posta gönderilmiyor; sonraki teslim edilen e-postayla kapanıyor.
- Resend'in deneme adresleriyle (teslim edilen ve geri dönen) gerçek gönderimde durum bir kez ölçüldü.
- Altyapı sahibi adresi düzelttikten sonra gerçek bir bekçi ya da denetim e-postası "teslim edildi" olarak ölçüldü ve gelen kutusunda görüldü (kart 0425'ten kalan madde). Bitti (2026-12-08, ölçümler aşağıda).
- Denetim ve Uyarılar ekranı tarayıcıda iki renkte ve üç genişlikte taramadan geçiyor.
- Bozmalar kırmızıya düştü; kontrol tablosu ve uç belgesi güncellendi.

## Ölçümler

- **2026-12-06, adres düzeltildikten sonra (altyapı sahibinin gözüyle, Resend'in Emails sayfasında):** altyapı sahibi alıcı adresini düzeltip Resend'in engel listesinden çıkardı. Hafta 49 raporunun e-postası panelin veritabanında "bekliyor"a çekildi (deneme sayısı sıfır), bekçinin sonraki turu 22.29 UTC'de ilk denemede gönderdi. Resend'de yeni özet "Delivered", ilki "Bounced". Bu kartın kodu yokken yapıldı; Claude teslim durumunu kendisi okuyamadı: sahip panelinin Resend anahtarı yalnız gönderim yetkili ("restricted_api_key", 401), gönderici Resend'in ileti kimliğini saklamıyor, altyapı sahibi geçici tam yetkili anahtar açmamayı seçti. Olayların yolu seçilirken bu ölçülmüş olarak alınır: okuma tam yetkili anahtar ister, imzalı bildirim istemez.
- "Gerçek bir e-postanın teslim edildiği" maddesi bu kartın kodu yazıldıktan sonra kodun kendi ölçümüyle yeniden yapılır; gelen kutusunda görülmesi altyapı sahibinin gözüyle.
- **2026-12-07, olayın yolu (karar 0254):** sahip panelinin anahtarıyla Resend'in SMTP'si üzerinden `delivered@resend.dev`'e gerçek bir e-posta gönderildi; kabul cevabı `250 01a2502e-c904-7106-bb68-88a4590babd3` (ileti kimliği cevaptadır, gönderici artık onu döndürür). Bu yüzden imzalı bildirim seçildi, tam yetkili anahtar gerekmez.
- **2026-12-07, kodun ölçümleri:** gerçek veritabanıyla teslim, bekçi ve denetim testleri; 19 bozma kırmızıya düştü (liste kontrol tablosunda); sahip panelinin tarayıcı takımı 15/15, Uyarılar ve Denetim ekranı iki renkte ve üç genişlikte tarandı.
- **2026-12-07, kodun ölçümüyle bekçi e-postaları:** kart 0440'ın ve 0443'ün olaylarında bekçinin açılış ve kapanış e-postaları Resend'in imzalı bildirimiyle `sahip_epostalari`'nda `teslim-edildi` oldu (örneğin "Hata artışı" açılışı 17:41:16,6'da gönderildi, 17:41:18,0'da teslim edildi; gönderimden teslime 1,4–1,6 sn).
- **2026-12-08, Resend ile karşılaştırma:** kart 0442'nin sunucudaki denemesinde olay haberi e-postası sahip panelinin göndericisinden 01:32:46,8 UTC'de gönderildi, tablo 01:32:48,0'da `teslim-edildi` yazdı; altyapı sahibi Resend'de aynı e-postayı 04:32 (Türkiye saati) "teslim edildi" gördü. Tablonun teslim durumu Resend'inkiyle aynı. Haber e-postası bekçi ve denetim e-postalarıyla aynı göndericiden ve aynı teslim kaydından geçer. Gelen kutusunda görülmesi altyapı sahibinin gözüyle (2026-12-06, hafta 49 raporu).
- **Kalan:** Resend'in deneme adresleriyle (teslim ve geri dönen) gerçek bildirimin ölçümü (yukarıdaki üçüncü madde) yapılmadı: panel yalnız hesabın adresine gönderir, deneme adreslerine e-posta atan araç yok; nasıl ölçüleceği altyapı sahibiyle konuşulacak.

## Durum

çalışılıyor
