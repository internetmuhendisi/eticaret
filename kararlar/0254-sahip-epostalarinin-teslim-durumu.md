# 0254 · Sahip panelinin e-postalarının teslim durumu

## Tarih

2026-12-07

## Karar

Sahip panelinin gönderdiği her e-posta (bekçinin uyarısı ve "düzeldi" e-postası, denetimin raporu), hizmet kabul edince Resend'in ileti kimliğiyle `sahip_epostalari`'na yazılır. Teslim durumu Resend'in imzalı olay bildirimiyle gelir: `POST /kapi/herkese-acik/eposta-olayi`. Uç yalnız Svix imzasıyla kabul eder (`EPOSTA_OLAY_ANAHTARI`, dışarıdan gelen gizli bilgi). Olay iletinin kimliğiyle satırı bulur; aynı olay (Svix kimliği) bir kez yazılır, olayın gövdesi saklanmaz. Satırı henüz olmayan iletinin olayı bekletilir (`sahip_eposta_bekleyen_olaylari`, yalnız kimlik, durum ve an): satır yazılınca aynı işlemde uygulanır, bir gün içinde satırı gelmezse silinir. Satırın yazılması ile olayın işlenmesi aynı iletinin kilidiyle sırayla çalışır. Anahtar `whsec_` ve en az 16 bayta çözülen geçerli base64 olmalıdır; boş anahtarla imzayı herkes kurabilirdi.

Durumlar ve öncelikleri `sahip-paneli/eposta-teslimi/kayit.ts`'tedir: gecikti, teslim edildi, gönderilemedi, engellendi, geri döndü, şikâyet. Önceliği düşük olay durumu değiştirmez. Böylece olayların geliş sırası sonucu değiştirmez: gecikti teslimi ezmez, teslimden sonra gelen şikâyet teslimi ezer. Durumu boş satır yalnız "hizmet kabul etti"dir ("gönderildi"); ekranda ve kayıtta "gönderildi" ile "teslim edildi" ayrı yazılır.

Alıcıya ulaşılamıyorsa bekçinin yeni "E-posta teslimi" kontrolü kırmızıdır (`epostaTeslimiKarari`). Kontrol, en son olayı gelen (gecikti dışında) e-postaya bakar, gönderim sırasına değil: eski bir e-postaya günler sonra gelen şikâyet de kontrolü kırmızı yapar. Kırmızı durumlar: geri döndü, şikâyet, engellendi ya da gönderilemedi. Uyarı öteki uyarılar gibi art arda iki kırmızıda açılır. Bu kontrolün uyarısı e-postayla gönderilmez (`bildirimsiz`, bildirim durumu `gonderilmez`), yalnız Uyarılar ekranında görünür. Sonraki teslim edilen e-posta kontrolü yeşile döndürür ve uyarıyı kapatır. Geri dönen e-posta kendiliğinden yeniden gönderilmez.

Denetim listesindeki her raporun rozeti özet e-postasının durumunu söyler: bekliyor, gidemedi, gönderildi (teslim bilinmiyor) ya da teslim durumu. Uyarılar ekranında "Bildirildi" yanında uyarının açılış ya da "düzeldi" e-postasının teslim durumunu yazar.

## Neden

Kabul edilmek teslim edilmek değildir. Hafta 49'un raporu (2026-12-06) Resend'de "gönderildi" göründü, ama Google adresi bulamayıp geri döndürdü ve Resend adresi engel listesine aldı. Panel bunu bilmiyordu. Bekçinin uyarısı ve denetimin raporu ulaşmazsa ikisi de işe yaramaz.

Olayların yolu ölçülerek seçildi:

- Resend'e sorarak okumak tam yetkili anahtar ister. Sahip panelinin anahtarı yalnız gönderim yetkilidir (401 ölçüldü). Altyapı sahibi tam yetkili anahtar açmamayı seçti (kart 0430, 2026-12-06).
- İmzalı bildirim yetkili anahtar istemez. İletiyi bulmak için gereken kimlik SMTP'nin kabul cevabındadır: Resend "250 <uuid>" yazar (2026-12-07, deneme adresine gerçek gönderimle ölçüldü). Gönderici bu kimliği döndürür (`hizmetKimligi`, kalıbı hizmet tablosunda).

Olayın bekletilmesi şundandır: adres hizmetin engel listesindeyse hizmet "engellendi" olayını gönderimin cevabından önce üretebilir; tanınmayan iletinin olayı atılsaydı tam bu kartın durumu kaybolurdu (bağımsız kontrolün bulgusu). Resend'e hata dönüp yeniden göndertmek seçilmedi: sitelerin e-postalarının olayları da sürekli yeniden denenirdi.

Uyarı e-postayla gitmez, çünkü alıcıya zaten ulaşılamıyordur. Durumların öncelik sırası, olayların gönderildikleri sırayla gelmemesine karşıdır: yeniden denenen bildirim sonraki olaydan sonra gelebilir.

## Düşünülen diğer yollar

- **Resend'e her bekçi çalışmasında sorarak okumak:** tam yetkili anahtar gerekir; o anahtar bütün hesabı (alan adları, öteki anahtarlar) yönetir. Seçilmedi.
- **Gönderimi SMTP yerine Resend'in HTTP arayüzüne almak:** kimlik doğrudan dönerdi. Ancak çekirdeğin tek göndericisini (karar 0050, 0225) sahip paneli için ikiye bölerdi. SMTP cevabındaki kimlik aynı işi görüyor.
- **Uyarıyı e-postayla da göndermek:** e-posta ulaşmıyorken anlamı yok; gönderim yine geri döner ve adresin engel durumunu uzatır.
- **Olayın son geleni yazmak:** gecikme bildirimi teslimden sonra gelirse "gecikti"ye dönerdi. Öncelik seçildi.

## Sonuçları

- Altyapı sahibi Resend'de bildirimi bir kez açar (adres, olaylar) ve verilen imza anahtarını kurar (`.env`'de `EPOSTA_OLAY_ANAHTARI`, `pnpm sunucu-sahip-eposta-olay-anahtari`, sonra yayın). Anahtar yokken uç her olaya `oturum-yok` verir, teslim bilinmez, kontrol ölçülemedi kalır.
- Resend hesabı sitelerle ortaksa bildirim sitelerin e-postalarının olaylarını da getirir. Uç bunları `taninmayan-ileti` ile yok sayar (200, yazmaz); istek sınırı `bildirim`'dir.
- Yerel posta kutusuyla gönderilen e-postanın kimliği yoktur: satırı yazılır, teslimi hiç bilinmez.
- Kapı ham gövdeyi verebilir (`govde: "metin"`): imzası baytlar üzerinden kurulan başka bir dış kuruluş da kullanabilir.
- Satırlar alıcıyı kısaltılmış (`a***@ornek.com`) taşır, 90 gün saklanır. Raporlar 52 hafta saklandığı için 90 günden eski raporun rozeti teslim durumunu bilmez, "gönderildi" yazar. Satır yazılamazsa (veritabanı hatası) e-posta yeniden gönderilmez, o iletinin teslimi bilinmez; hata kaydedilir. Eski kod "E-posta teslimi" uyarısının adını metin dosyasında bulamaz: sahip panelinin geri dönüş komutu yoktur, ama elle eski koda dönülürse açık olan bu uyarı Uyarılar ekranını düşürür.
- Sitelerin müşteriye ve mağaza sahibine giden e-postalarının teslim durumu bu kararda değildir.
