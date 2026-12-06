# 0425 · Denetim raporu sahip panelinde ve e-postada

## Amaç

Haftalık denetimin raporu sahip panelinde görünsün, özeti altyapı sahibine e-postayla gelsin (kullanıcının isteği). Sahip panelinde bugün Siteler, Sürümler ve Uyarılar ekranları var. Bekçilerin uyarı e-postası da Resend ile gidiyor (karar 0241). Bu kart rapor için bir ekran ve bir e-posta ekler.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **Raporun gelişi.** Denetim raporunu sahip panelinin bir ucuna gönderir:
  - Uç yalnız denetimin anahtarıyla açılır. Anahtar başka hiçbir yere erişmez ve dışarıdan gelen gizli bilgidir.
  - Rapor kart 0424'teki tek biçimin şemasından geçer.
  - Aynı rapor ikinci kez gelince yeni satır yazılmaz.
  - Gövdenin sınırı vardır.
  - Uç sitelerin hiçbir verisine dokunmaz.
- **Saklama.** Raporlar sahip panelinin veritabanında durur, 52 hafta saklanır (`planlar/duzenli-denetim.md`).
- **Kartların metni.** Raporla gelir. Kartları dala yazan bilgisayar komutu (kart 0424) onu sahip panelinden okur. Güvenlik bulgusunun ayrıntısı yalnız panelde ve e-postada görünür (karar 0249).
- **Ekran.** Sahip panelinde "Denetim": raporların listesi ve rapor ayrıntısı, taslağa göre (`planlar/tasarim-yonu/denetim.html`).
  - Bulgular önem sırasıyla, kart numarasıyla, kanıtıyla ve geçen haftaya göre durumuyla (yeni, düzelen, süren) görünür.
  - Yarıda kalmış, bulgusuz ve hiç gelmemiş hafta ayrı yazılır.
  - İki renkte, üç genişlikte, klavyeyle.
- **E-posta.** Rapor gelince altyapı sahibine özet gider.
  - Alıcı bekçilerinkiyle aynıdır (kullanıcı kararı, 2026-12-04): sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241). Gönderim sahip panelinin kendi Resend anahtarıyla yapılır. Ayrı alıcı ayarı yazılmaz.
  - Özetin kapsamı:
    - her hafta, temiz haftada "temiz" yazarak (karar 0249);
    - önemli bulgular ve panelin bağlantısıyla;
    - gizli bilgi ve kişisel veri olmadan;
    - bir rapor için bir kez.
- **Rapor gelmezse.** Beklenen gün geçip rapor gelmediyse bu da bir uyarıdır. Bekçilerin uyarı yolu kullanılır, ayrı e-posta yolu yazılmaz.

## Sınırlar

- Ekrandan kart açılmaz, bulgu düzeltilmez, denetim başlatılmaz. Panel yalnız gösterir (karar 0236'nın ilkesi).
- Uyarılar ekranı ve bekçilerin kendisi değişmez. Yalnız "rapor gelmedi" uyarısı eklenir.

## Bitti sayılır

- Gerçek veritabanıyla uç: anahtarsız, yanlış anahtarlı, şemaya uymayan, büyük ve tekrarlanan rapor reddediliyor ya da tek satır kalıyor.
- E-posta bir rapor için bir kez gidiyor. Gizli bilgi ve kişisel veri yok (bozuk örnekle denetlendi).
- Rapor gelmeyince uyarı açılıyor, gelince kapanıyor.
- Ekran tarayıcıda iki renkte ve üç genişlikte taramadan geçiyor, yana kaymıyor, klavyeyle geziliyor.
- Ekran taslakla yan yana görüntüyle karşılaştırıldı.
- Bozmalar kırmızıya düştü.
- Sahip paneli yayında, gerçek bir rapor ekranda ve e-postada görüldü.
- Kontrol tablosu ve uç belgesi güncellendi.

## Ölçümler

- 2026-12-06: hat 47682532644 (0.95.0, 3144f073) yeşil; sahip paneli yayın 11 (0.95.0) sağlıklı, rapor anahtarı kutuya bağlı.
- Elle denetim 47690776959: "tamam", iş 769 sn, 415 hat, denetçi 1,03 USD; kritik 1, yüksek 10, orta 81, düşük 17; bozma 20'de 1 kayıp (kart 0427); günlük taraması temiz. Gönderim "rapor: gonderildi".
- Sahip panelinin veritabanında tek satır: hafta 2026-49, sonuç tamam, sayılar raporla aynı, e-posta "gonderildi" (ilk denemede, hatasız).
- Altyapı sahibi raporu Denetim ekranında gördü.
- E-posta teslim edilmedi: Resend kabul etti ama alıcının sunucusu (Google) "böyle bir hesap yok" diyerek geri döndürdü, Resend adresi engellenen listeye aldı. Panelin "gonderildi"si yalnız Resend'in kabulüdür; teslim durumu ölçülmüyor. Bu kartın kodu işini yaptı (bir rapor için bir kez gönderim), sorun alıcı adresi ve teslimin ölçülmemesi.
- **"E-postada görüldü" maddesi tutmadı (kullanıcı kararıyla öneriye göre):** madde kart 0430'a taşındı. 0430 teslim durumunu Resend'in olaylarından ölçer, geri dönmede panelde uyarı verir; altyapı sahibi adresi düzelttikten sonra gerçek bir e-postanın teslim edilip gelen kutusunda görülmesi orada ölçülür. Bu kart onu beklemeden kapanır.
- **Taslakla karşılaştırma (2026-12-06):** taslak (`planlar/tasarim-yonu/denetim.html`: liste, rapor gelmedi, henüz rapor yok, bulgulu rapor) ile gerçek ekran (sahip panelinin tarayıcı testindeki veriyle: boş hâl, gelmeyen haftalı liste, raporun sayfası) açık ve koyu temada, telefon ve bilgisayar genişliğinde görüntüyle bir kez karşılaştırıldı; testte yok. Yapı, bölümler, renkler, rozetler, boş hâl, gelmedi uyarısı ve telefonun tek sütunu taslağa uyuyor. Ayrılan yerler düzeltilmedi, kart 0431'e yazıldı: liste kart yerine tablo, sayfa yolu ve "Önceki rapor" yok, bulgu kartının düzeni (kart numarası bağlantı değil, durum altta), başlığın tarih satırı aynı günü iki kez yazıyor, sayı kutularında vurgu yok. Karşılaştırma bir gerçek hata buldu: raporun adındaki hafta (başladığı günün ISO haftası) ile gelmeyen hafta kuralının aralığı (pazar 00.00 UTC'den) hafta içinde başlatılan raporda ayrışıyor; aynı listede "Hafta 47 · gelmedi" ile "Hafta 47" raporu birlikte görünüyor (kart 0431).

## Durum

bitti
