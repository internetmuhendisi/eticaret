# 0412 · Bekçinin sertifika kontrolü çoğu turda ölçülemiyor

## Amaç

Bekçilerin sertifika kontrolü (kart 0400) sahip paneli yeniden açıldıktan sonraki ilk turda ve ara sıra ölçüyor, öteki turlarda "sertifika okunamadı" ile ölçülemiyor. Ölçülemeyen kontrol uyarı açmaz, bu yüzden bitmek üzere olan sertifika fark edilmez. Kontrol her turda ölçsün.

Bulunduğu yer: 2026-12-03'te Siteler ekranı canlı veriyle ölçülürken (kart 0401). Sunucunun raporlarında iki sitede de 13:18–17:49 arasında 56 turun çoğu "ölçülemedi"; yeşil turlar 13:18, 16:00, 17:29 (sahip panelinin yayınlarından sonra) ve 17:44.

Sebep (ölçüldü): yoklama (`sahip-paneli/yoklama/sor.ts`) siteyi Node'un ortak bağlantı ayarıyla sorar ve sertifikanın bitişini `getPeerCertificate()` ile okur. TLS oturumu yeni bağlantıda devam edince Node karşı tarafın sertifikasını boş döner. Örnek Mağaza'ya aynı ayarla, bağlantı tutmadan arka arkaya üç istekte ilk istekte bitiş okundu (`isSessionReused` false), sonraki ikisinde oturum devam etti, bitiş boş geldi.

## Olmazsa olmazlar

- Yoklamanın her sorusunda sertifikanın bitişi okunur: oturum devam etmez (ör. kendi bağlantı ayarı, `maxCachedSessions: 0`) ya da sertifika başka yoldan okunur.
- Gerçek bir TLS sunucusuyla, arka arkaya sorularda her seferinde bitişin geldiğini ölçen test; düzeltme geri alınınca kırmızı.
- Aynı kalıbı kullanan öteki yer aranır (`komutlar/on-kapi-olcumleri.mts` de `getPeerCertificate` kullanır).

## Sınırlar

- Sertifika kontrolünün karar kuralı (kalan gün eşiği) değişmez.
- Ölçülemeyen kontrolün uyarı açmaması kuralı (karar 0241) değişmez.

## Bitti sayılır

- Test sertifikayı arka arkaya her soruda okuyor, düzeltmesiz kırmızı.
- Yayından sonra sunucuda bir saat boyunca iki sitenin sertifika kontrolü her turda "tamam".

## Notlar

- Ayar tek yerde: `sertifikaOkuyanAjan` (`cekirdek/dis-servis/sertifika-okuma.ts`). Yoklama ve ön kapı ölçümü onu kullanır. Ön kapı ölçümü bugün her adın sertifikasını ilk istekte okuduğu için yeşil kalıyordu; sıra değişirse aynı açık oradaydı.
- Testin ilk hâli eski kodda iki testte kırmızıydı (ilk soruda bitiş var, sonrakilerde boş), ortak ayar oturumu saklayınca yine kırmızı.
- Sahip paneli çekirdeğin görüntüsünde olduğu için sürüm 0.91.1 oldu (karar 0205).

## Sonuç

- Düzeltme: sertifika TLS oturumu saklanmadan okunur (`sertifikaOkuyanAjan`, `cekirdek/dis-servis/sertifika-okuma.ts`); yoklama ve ön kapı ölçümü onu kullanır. Çekirdek 0.91.1, hat 47169498242 yeşil, sahip paneli yayın 8.
- Test (`sahip-paneli/yoklama/testler/sertifika.test.ts`): gerçek TLS sunucusuyla arka arkaya sorularda bitiş her seferinde okunur; eski kodda ve oturum saklayan ayarla kırmızı.
- Sunucu: sahip paneli 2026-12-03 19:10 UTC'de açıldı. 19:15–20:50 UTC arasında (1 saat 35 dakika, 20 tur) Örnek Mağaza ve Toprak Atölye'de sertifika kontrolü 20/20 "tamam", hiç "ölçülemedi" yok (`bekci_raporlari`, sahip panelinin veritabanı). Düzeltmeden önce aynı kontrol 56 turun çoğunda ölçülemiyordu.
- Ön kapı ölçümünün ortak ayarı kullanması yalnız disiplindir.

## Durum

yapılacak
