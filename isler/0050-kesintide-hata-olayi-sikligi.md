# 0050 · Veritabanı kesintisinde hata izleme aracına giden olay sıklığı

## Amaç

Kart 0049 ile uç hataları araca ulaşmaya başladı. Ön kapı sağlık ucunu 5 saniyede bir yokluyor ve her yoklama veritabanı kapalıyken bir olay gönderiyor; sunucuda olay sınırı yok. Kod okuyarak hesap: sekiz saatlik kesinti site başına yaklaşık 5.760 olay, ziyaretçi istekleri buna eklenir. Bugsink'in saklama sınırının eski kayıtları silip silmediği ölçülmedi.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Hata izlemede ani artış uyarısından (kart 0440) önce: kesintide her yoklamanın olay göndermesi artış ölçümünü bozar.

## Olmazsa olmazlar

- Önce ölçülür: gerçek kesintide kaç olay gidiyor, Bugsink'in proje sınırı ve saklaması eski kayıtlara ne yapıyor.
- Aynı hatanın ilk kaydı her zaman araca ulaşır; hata kullanıcıdan önce görülmeye devam eder.

## Sınırlar

- Olayın içeriği ve maskesi değişmez (karar 0036).

## Bitti sayılır

- Uzun bir kesinti, başka hata kayıtlarının kaybolmasına yol açmıyor. Ölçüldü.
- Kesintinin ilk hatası araca ulaşıyor. Ölçüldü.

## Ölçümler

- **2026-12-07, sunucuda:** hat 47817335138 yeşil bittikten sonra `pnpm sunucu-hata-izleme` çalıştı; kutunun ortamında site başına 5 dakikada 200 ve saatte 1000, kurulumda 5 dakikada 1000 ve saatte 5000 olay sınırı, kutu sağlıklı.
- **2026-12-07, Bugsink 2.6.2 yerelde (sunucudakiyle aynı görüntü, kendi geçici kutusunda):**
  - Sınırı aşan olay sessizce atılır: sınır dolana kadar 200, sonra 429.
  - Varsayılan sınırlarda (proje = kurulum: 5 dakikada 1000, saatte 5000) bir site 1100 olay gönderince o sitenin ve öteki sitenin yeni hatası 429 aldı, kaydedilmedi. Başka hata kayıtları kayboluyordu.
  - Proje 200, kurulum 1000 iken öteki sitenin hatası kaydedildi. Selin olduğu sitenin yeni hatası yine kayboldu.
  - Saklama sınırı (10'a indirildi) dolunca eski hatanın tek olayı silinmedi.
- **Kesintide giden olay, kod okunarak:** sağlık yoklaması her 5 saniyede bir (saatte 720), her ziyaretçi isteği bir olay; arka plan süreci ve havuz zaten bir kez (kart 0361). Gerçek sunucuda kesinti ölçülmedi: `pnpm hata-izleme-denemesi` veritabanını yalnız kısa süre durdurur.
- **Düzeltme (karar 0255):** hata katmanında 10 dakikalık tekrar penceresi (ilk kayıt her zaman gider) ve Bugsink'te bir sitenin sınırı kurulumunkinin beşte biri. Ulaşılamayan gerçek veritabanında beş yoklamadan araca tek olay gitti. Yeni sınırlarla bir site 1100 olay gönderirken öteki sitenin hatası kaydedildi (yerelde). Yedi bozma kırmızı.
- **Kalan:** yeni sınırların sunucuya gitmesi (`pnpm sunucu-hata-izleme`, Bugsink kutusu yeniden kurulur, kayıtlı hatalar kalır). Çekirdeğin değişikliği sitelere 0.98.0 ile, güncellemeyle gider.

## Durum

çalışılıyor
