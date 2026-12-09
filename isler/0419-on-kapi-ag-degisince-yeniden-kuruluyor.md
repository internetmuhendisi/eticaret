# 0419 · Ön kapı, site eklenip çıkınca yeniden kuruluyor: bütün siteler kesiliyor

## Amaç

Ön kapının tanımı (`compose.json`, `onKapiTanimi`) yayındaki her sitenin ağını taşır. `onKapiyiKur` her çalışmada `docker compose up -d` yapar. Site eklenince ya da kaldırılınca ağ listesi değişir, Compose da kutuyu baştan kurar. O birkaç saniye boyunca bütün siteler ve sahip paneli kesilir; satıştaki mağaza da kesilir.

Bunu tetikleyen işler:
- yeni sitenin ilk yayını;
- `pnpm site-kaldir`;
- sunucudaki denemeler: yayın denemesi, güncelleme denemesi, alan adı denemesi.

Bulunduğu yer: kart 0403'ün güncelleme denemesi (2026-12-04), bağımsız kontrolün uyarısıyla ölçüldü.

- Yerelde Compose 5.5.1 ile ölçüldü: geçici kutunun açılış anı ağ eklenince (14.15.28 → 14.15.39) ve çıkarılınca (→ 14.15.50) değişti.
- Sunucuda Compose 5.7.0 var. Ön kapı 2026-12-02 20:25'ten beri açık: Örnek Mağaza'nın 21 ve 22 numaralı yayınları ağ listesini değiştirmedi, kutu yeniden kurulmadı.
- Kesintinin süresi ölçülmedi.
- 2026-12-09, `pnpm guncelleme-denemesi` (0.103.0): Örnek Mağaza, Toprak Atölye ve sahip panelinin üçü de 00:37:02.820 UTC'de bir yoklamada düştü ("yok", istemci hatası), iki saniye önce ve sonra 200 aldı. Deneme bu yüzden kırmızı bitti; asıl ölçümü (geri dönüş yalnız geçici sitede, öteki sitelerin etkin yayını aynı) yeşildi. Ön kapı geçici site kaldırılınca 00:40:06'da yeniden kuruldu (kutunun açılış anı ve Docker olayları); o sıradaki yoklamalar (00:40:05, 00:40:07) düşmedi. 00:37:02'deki düşüşün nedeni ölçülemedi: Docker'ın olay kaydı o anı tutmuyordu. Desen, geçici sitenin ağı eklenince ön kapının yeniden kurulmasına uyuyor.

## Olmazsa olmazlar

- Sunucuda kesinti süresi ölçülür (öteki sitelerin ayrı süreçte yoklanması, `komutlar/saglik-yoklayici.mts`).
- Ağ değişikliği kutuyu yeniden kurmadan uygulanır, ör. `docker network connect/disconnect` ve tanımın ağlar dışındaki özeti (veritabanı kutusunun kart 0355 yolu).
- Satıştaki mağaza varken ön kapıyı yeniden kuran iş, kesinti olacağını söyler ya da güncelleme saatini bekler.

## Sınırlar

- Ön kapının ayarı (Caddyfile, site satırları) değişmez.

## Yapılanlar

- 2026-12-09 (kart-0419 dalı): ön kapının ağlar dışındaki tanımının özeti kutunun etiketinde; yalnız ağ değişince ağ canlı bağlanır ya da ayrılır, kutu yeniden kurulmaz (`onKapiyiAcmaBetigi`). Etiket tutmazsa kutu yeniden kurulur ve komut söyler; satıştaki mağaza güncelleme saati dışındaysa kurulum sunucuya yazmadan durur (`onKapiKesintiEngeli`). Sahte docker testleri ve bozmalar yeşil/kırmızı.
- Sunucudaki ilk çalıştırma: bugünkü ön kapının etiketi yok, ilk kurulum kutuyu bir kez yeniden kurar (siteler birkaç saniye kesilir). Bu yüzden ilk çalıştırma satıştaki mağazanın güncelleme saatinde yapılır (engel zaten onu ister).
- Kalan: sunucuda ölçüm (aşağıda).

## Bitti sayılır

- Site ekleyip çıkaran sunucu denemesinde öteki sitelerin hiçbir yoklaması düşmüyor (ölçüldü).
- Ağ değişince kutunun yeniden kurulmadığı testte ve sunucuda ölçüldü; tanım değişince kurulduğu da.

## Durum

yapılacak
