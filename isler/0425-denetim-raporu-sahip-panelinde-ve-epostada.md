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
- **Saklama.** Raporlar sahip panelinin veritabanında durur. Saklama süresi kart 0420'nin tarifindedir.
- **Ekran.** Sahip panelinde "Denetim": raporların listesi ve rapor ayrıntısı, kart 0420'nin taslağına göre.
  - Bulgular önem sırasıyla, kart numarasıyla, kanıtıyla ve geçen haftaya göre durumuyla (yeni, düzelen, süren) görünür.
  - Yarıda kalmış, bulgusuz ve hiç gelmemiş hafta ayrı yazılır.
  - İki renkte, üç genişlikte, klavyeyle.
- **E-posta.** Rapor gelince altyapı sahibine özet gider.
  - Alıcı bekçilerinkiyle aynıdır (kullanıcı kararı, 2026-12-04): sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241). Gönderim sahip panelinin kendi Resend anahtarıyla yapılır. Ayrı alıcı ayarı yazılmaz.
  - Özetin kapsamı:
    - kart 0420'nin kararındaki kapsamda;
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

## Durum

yapılacak
