# 0430 · Sahip panelinin e-postalarının teslim durumu

## Amaç

Sahip paneli bir e-postayı Resend kabul edince "gönderildi" sayıyor. Kabul edilmek teslim edilmek değildir: kart 0425'in ilk denetim raporunun e-postası (2026-12-06) Resend'de "gönderildi" göründü ama Google "böyle bir hesap yok" diyerek geri döndürdü, Resend de adresi engellenen listeye aldı. Panel bunu bilmiyordu. Bekçilerin uyarısı ve denetimin raporu altyapı sahibine ulaşmazsa ikisi de işe yaramaz; teslim durumu ölçülmeli ve sorun panelde söylenmelidir.

Kart 0425'in kapanışından ayrıldı (kullanıcı kararı, 2026-12-06).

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
- Altyapı sahibi adresi düzelttikten sonra gerçek bir bekçi ya da denetim e-postası "teslim edildi" olarak ölçüldü ve gelen kutusunda görüldü (kart 0425'ten kalan madde).
- Denetim ve Uyarılar ekranı tarayıcıda iki renkte ve üç genişlikte taramadan geçiyor.
- Bozmalar kırmızıya düştü; kontrol tablosu ve uç belgesi güncellendi.

## Durum

yapılacak
