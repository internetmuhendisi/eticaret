# 0415 · Koşullu "geri alınabilir" notu (0084)

## Amaç

`0084_dis-kanal-siparisi` notu "geri alınabilir. Dış satış kanalının siparişi yoksa." diyor. Değişiklik `siparisler.eposta` ve `oturum_kimligi` alanlarının zorunluluğunu kaldırır. Trendyol siparişi (e-postasız, oturumsuz) olan bir sitede 0.86.0'dan eskiye `pnpm geri-don` ile dönülebilir, çünkü geri dönüş yalnız "geri alınabilir" sözcüğünü okur, koşulu görmez. Eski kod bu siparişleri nasıl okur, ölçülmedi. Eski kodun panelden girdiği siparişler de `kaynak` alanında varsayılan "vitrin"i alır.

Bulunduğu yer: kart 0046'nın bağımsız kontrolü (2026-12-04). Bugün Trendyol siparişi alabilen site Örnek Mağaza'dır (0.86.0 ve sonrası).

## Olmazsa olmazlar

- Önce ölçülür: Trendyol siparişi olan veritabanında 0.85.0'ın kodu sipariş listesini, ayrıntısını ve panoyu açabiliyor mu.
- Sonuca göre geri dönüş bu durumda durur (ör. yayın kaydının notu "yedekten" sayılır) ya da notun geri alınabilir olduğu ölçümle gösterilir. Uygulanmış dosyanın metni değişmez.

## Sınırlar

- Öteki değişikliklerin notları bu kartta yeniden yazılmaz.

## Bitti sayılır

- Ölçümün sonucu kartta.
- Trendyol siparişi olan sitede eski koda dönüş ya güvenli (ölçüldü) ya da `pnpm geri-don` onu durduruyor (test).

## Sonuç

**Ölçüm (2026-12-04, gerçek veritabanı).** Geçici bir veritabanı bugünkü çekirdekle (0.92.0'ın düzeni, Örnek Mağaza'nın başlangıcı) kuruldu, içine kanalın siparişi servisiyle iki Trendyol siparişi yazıldı (e-postasız, oturumsuz, ödeme yöntemi "kanal"). 0.85.0'ın kodu (c4e1dbc7) ayrı bir çalışma kopyasında bu veritabanıyla çalıştırıldı; sayfalar 0.85.0'ın kendi panel testindeki yolla mağaza sahibinin oturumuyla sunucuda çizildi.

- Sipariş listesi, "Hazırlanıyor" sekmesi, ayrıntı ve pano açılıyor, hata kaydı yok.
- Ama sipariş sıradan sipariş gibi görünüyor: listede ve ayrıntıda ödeme yöntemi boş, e-posta boş, stok yetmedi işareti ve Trendyol'dan geldiği hiçbir yerde yok. Ayrıntıda "İptal et" ve "Kargoya ver" düğmeleri var.
- 0.85.0'ın servisiyle panelden iptal: sipariş iptal oldu, stok geri geldi (9 → 10), yalnız "Sipariş e-postasının adresi geçersiz" hata kaydı düştü. Kargoya verme: sipariş "kargoda" oldu, stoğu hiç düşmemiş (stok yetmedi) sipariş de. İkisinde de Trendyol'un haberi olmaz.

Sonuç: 0084'ün öncesine dönmek Trendyol siparişi olan sitede güvenli değil.

**Yapılan (karar 0245).** Koşul `komutlar/geri-donus-kosullari.mts`'te yazılı; 0084'ün dosyasına dokunulmadı. `pnpm geri-don` dönülecek yayından sonra uygulanmış koşullu değişikliğin sorgusunu yayın kilidinin içinde, kutuya dokunmadan önce, sitenin veritabanında sitenin kendi kullanıcısıyla çalıştırır. Sitede vitrin ve panel dışından gelmiş sipariş varsa (kanalda iptal edilmiş olsa da) ya da sorgu ölçülemezse durur, nedeni yayın kaydına yazar. Koşuldan önce etkin yayının arka plan süreci durur (sipariş çekme oradadır), geri dönüş olmazsa yeniden başlar. Trendyol'u olmayan sitenin geri dönüşü açık kalır.

**Testler** (`komutlar/testler/geri-donus-kosullari.test.ts`):
- Kayıttaki her koşul uygulanmış ve notu "geri alınabilir" olan bir değişikliğe bağlıdır.
- Aralık doğru hesaplanır.
- Karar kuralı denetlenir: "t" engel, "f" serbest, başka her şey ölçülemedi.
- Betik sitenin kullanıcısıyla çalışır.
- 0084'ün sorgusu gerçek veritabanında betiğin kendisiyle yerel kutuda çalışır: kanalın siparişi yokken serbest, kurulunca engel.
- Başarısız bir yayının uyguladığı 0084 de sorulur (aralığın üst ucu kullanılmaz).
- Sahte sunucuda akış:
  - koşul ortamın veritabanı kutusunda, sitenin kullanıcısıyla sorulur;
  - arka plan süreci koşuldan önce durur; durdurulamazsa koşul sorulmaz;
  - koşul tutunca ya da ölçülemeyince kutuya dokunulmaz, arka plan yeniden başlar, kayıt yazılır;
  - koşul serbestken kutuya geçilir, geri dönüş düşünce arka plan yeniden başlar;
  - dönülecek yayın 0084'ten sonraysa ne arka plan durur ne koşul sorulur.

On üç bozma ayrı ayrı denendi, her biri kırmızıya düştü:
- koşulun akışta sorulmaması,
- ölçülemeyenin serbest sayılması,
- yanlış sorgu,
- aralığın kayması,
- aralığın üst ucunun geri gelmesi,
- yönetici kullanıcısı,
- kısa çalışma kopyası denetimi,
- aralığın başı,
- akışta "ölçülemedi"nin yok sayılması,
- koşulun site kutusunda sorulması,
- arka planın durdurulmaması,
- arka planın yeniden başlatılmaması,
- durdurma hatasının yok sayılması.

Bağımsız kontrolün bulgularıyla düzeldi: koşul sorulduktan sonra trafik geçene kadar (dakikalar, son durdurma düşerse süresiz) yeni kodun arka plan süreci sipariş çekebiliyordu (artık önce durur), aralığın üst ucu kayda düşmemiş yayını kaçırabilirdi, tablo şemasız yazılmıştı, sahte sunucu sorgunun yerini ölçmüyordu.

**Bilinen sınırlar:**
- Kanal siparişini arka plan süreci dışında yazan bir yol (kart 0394'ün bildirimi) gelirse arka planı durdurmak koşulu korumaz (karar 0245).
- Kayda yeni koşulun eklenmesi yalnız disiplindir.
- 0084'ten sonraki değişikliklerin (0086'nın kanala özgü geçmiş ve iade nedenleri, panel bildirim türleri) eski kodda ne yaptığı ölçülmedi: kart 0417.
- Sahip panelinin Sürümler ekranı 0084'ü düz "geri alınabilir" gösteriyor, koşulu söylemiyor: kart 0418.
- Gerçek sunucuda `pnpm geri-don` çalıştırılmadı: bugün Örnek Mağaza'nın saklanan en eski yayını 0.86.0'dır, 0084'ün öncesine dönülecek yayın yok.

## Durum

yapılacak
