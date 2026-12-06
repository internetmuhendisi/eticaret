# 0251 · Haftalık denetimde testlerin geçmişi GitHub'ın önbelleğinde durur

## Tarih

2026-12-06

## Karar

Haftalık denetimin işi tek bir klasörü GitHub'ın önbelleğinde saklar: testlerin geçmişinin hat başına önbelleği (`sunucu/olusan/test-gecmisi/onbellek`). Bu, karar 0249'un "hiçbir dosya yüklenmez" kuralının tek istisnasıdır.

- Yalnız `actions/cache/restore` ve `actions/cache/save` kullanılır, sürümü sabit (kayıt kimliğiyle), yalnız bu klasörle. Düz `actions/cache`, başka yol ve `actions/upload-artifact` yasaktır. İş akışının sınır denetimi (`komutlar/denetim-is-akisi.mts`) bunu bozuk örnekleriyle denetler.
- Önbellek iş kırmızı bitse de saklanır. Yarıda kalan okuma bir sonraki çalışmada kaldığı yerden sürer.
- Önbellek boşken okumaya 10 yerine 40 dakika verilir.

Aynı gün günlüğe ikinci bir satır eklendi: çalışamama nedenlerinin kodu, denetçinin harcaması, okunamayan hat sayısı ve kaybolan ya da bayat korumaların `denetim/korumalar.json`'daki sıra numarası. Korumanın kodu yazılmaz (aşağıda).

Kullanıcı ikisini 2026-12-05'te onayladı.

## Neden

İlk iki çalışma (47452724749 elle, 47617656350 zamanlanmış) "çalışamadı" bitti. Okuyucu 0 hat okudu. Hangi parçanın neden düştüğü günlükte yoktu, rapor da hiçbir yere gitmiyor (kart 0425 yapılmadı). Bu yüzden sebep bilinemedi.

Önbellek olmadan okuyucu her hafta 8 haftalık bütün geçmişi baştan indirir. 2026-12-06'daki ölçüm: deneme başına 3–4 GitHub isteği ve 1–2 saniye. Yaklaşık 410 denemede bu 1200–1600 istek eder; hattın anahtarı ise saatte 1000 istekle sınırlıdır. Önbellekle okuyucu yalnız yeni hatları indirir. Yerelde önbellekle okuma 38 saniye sürdü.

Önbelleğin içindekiler kontrol hattının zaten herkese açık kayıtları ve günlükleridir: test adı, sonuç, süre. Önbellek herkese açık indirilemez; ana dalın önbelleğini yalnız bu deponun işleri okuyabilir, değişiklik önerisinin işi de buna dahildir. Raporu ve bulguları taşıyan klasör önbelleğe girmez.

Günlüğe korumanın kodu değil sıra numarası yazılır. Kod herkese açık günlükte hangi korumanın zayıf olduğunu söylerdi (karar 0249); günlük taraması da onu ayrıntı sayıp işi kırmızı bitirirdi. Sıra numarası yalnız depodaki kayıtla eşleşir.

## Düşünülen diğer yollar

- **Önbelleksiz, okuma süresini uzatmak.** İstek sınırı süreden önce dolar. Her hafta aynı 410 hattı baştan indirmek boşa iştir.
- **Geçmişi depoya yazmak.** İşin depo yetkisi yalnız okumadır (karar 0249).
- **Geçmişi dosya olarak yüklemek (artifact).** Herkese açık deponun yüklenen dosyası herkese açıktır.
- **Günlüğe korumanın kodunu yazmak.** Önceki oturumun önerisi buydu. Yukarıdaki iki sebeple sıra numarası yazıldı.

## Sonuçları

- Karar 0249'un "hiçbir dosya yüklenmez" kuralı bir istisna aldı. İstisna yalnız bu klasör için geçerlidir ve testle korunur.
- Önbellek 7 gün kullanılmazsa GitHub siler. Haftalık işin her çalışması onu yenilediği için bu olmaz; bir hafta atlanırsa okuma bir kez uzun sürer.
- İstek sınırının okumayı gerçekten durdurup durdurmadığı ölçülmedi. Bir sonraki çalışmanın neden satırı gösterecek.
- Günlükteki sıra numarası `korumalar.json`'a koruma eklenip çıkarılınca kayar. O haftanın kaydına bakılarak okunur.
