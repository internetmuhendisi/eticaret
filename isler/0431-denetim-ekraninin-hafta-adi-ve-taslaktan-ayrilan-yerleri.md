# 0431 · Denetim ekranının hafta adı ve taslaktan ayrılan yerleri

## Amaç

Kart 0425'in taslak karşılaştırmasında (2026-12-06) Denetim ekranının taslaktan ayrıldığı yerler ve bir hata bulundu. Hata: raporun adındaki hafta, denetimin başladığı günün ISO haftasıdır (`komutlar/haftalik-denetim.mts`, `isoHafta`). Gelmeyen hafta kuralı ise raporu, pazar 00.00 UTC'den başlayan yedi günlük aralığa göre sayar (`sahip-paneli/denetim/kural.ts`, `gelmeyenCalismalar`). Zamanlanmış pazar çalışmasında ikisi aynı çıkar. Hafta içinde elle başlatılan rapor ise bir önceki pazarın aralığına sayılır ama adında sonraki pazarın haftasını taşır. Bu yüzden aynı listede "Hafta 47 · 22 Kas · Gelmedi" ile "Hafta 47 · 21 Kas" raporu birlikte görünebilir (tarayıcı testinin verisinde görüldü).

## Olmazsa olmazlar

- **Hafta tek kuralla.** Raporun adındaki hafta ve gelmeyen hafta aynı kuraldan çıkar; elle başlatılan rapor da tek bir haftaya sayılır ve o haftanın adını taşır. Hangi haftaya sayılacağı (başladığı aralık mı, bir sonraki pazar mı) kartta seçilip nedeni yazılır. Bekçinin "rapor gelmedi" kuralı da aynı kuralı okur.
- **Taslaktan ayrılan yerler** (görüntüyle bulundu, kullanıcı hangilerinin taslağa uyacağını seçer):
  - Liste taslakta kartlardır, gerçekte tablodur (sahip panelinin Siteler ekranıyla aynı tablo). Öneri: tablo kalır.
  - Liste ve raporda sayfa yolunun ilk adımı ("Sahip paneli") yok; taslakta var. Öneri: taslağa uyar.
  - Raporun sayfasında taslaktaki "Önceki rapor" düğmesi yok; yerinde "Raporu indir (JSON)" var. Öneri: ikisi birlikte.
  - Başlığın alt satırı aynı günü iki kez yazıyor ("21.11.2026 22:06 – 21.11.2026 22:47"); taslakta gün ve saat aralığı tek ("Pazar 03.00–03.41"). Öneri: taslağa uyar.
  - Bulgu kartında taslakta başlık önem rozetiyle aynı satırda, durum sağ üstte, kart numarası bağlantı ve kanıt tek satır; gerçekte başlık ayrı satırda, durum altta, kart numarası düz yazı, kanıt madde işaretli. Öneri: kart numarası bağlantı olur, durum sağa alınır.
  - Sayı kutularında taslakta sayı üstte ve alt yazıda vurgu var ("1 kritik"); gerçekte etiket üstte, vurgu yok. Öneri: taslağa uyar.

## Sınırlar

- Denetimin kendisi, raporun biçimi (bir rapor alanı değişmeden çözülebiliyorsa) ve e-postanın teslim durumu (kart 0430) bu kartta değildir.

## Bitti sayılır

- Hafta içinde elle başlatılan raporla aynı haftanın hem "gelmedi" hem raporlu görünmediği birim testinde; bekçinin kuralı ve ekran aynı sonucu veriyor; bozma kırmızıya düştü.
- Seçilen taslak farkları düzeldi; ekran iki renkte ve üç genişlikte taramadan geçiyor ve taslakla yeniden görüntüyle karşılaştırıldı.

## Durum

yapılacak
