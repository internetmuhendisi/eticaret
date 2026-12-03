# 0355 · Sunucu veritabanı komutları çalışan siteyi kesiyor ve sormadan güncelliyor

## Amaç

Kart 0058'in bağımsız kontrolünde bulundu (2026-11-28, kod okunarak; ölçülmedi):

- `siteVeritabaniniHazirla` (`komutlar/sunucu-veritabani.mts`) her çağrıda `veritabaniKutusunuKur`'u çalıştırır. Yeni bir sitenin ağı eklenince kutunun tanımı değişir, kutu yeniden kurulur. `pnpm sunucu-veritabani-denemesi` bir çalışmada kutuyu iki üç kez yeniden kurar (iki geçici site ve temizlik). Yayındaki Örnek Mağaza o saniyelerde veritabanına bağlanamaz. Deneme yayın kilidini almaz: aynı anda bir yayın değişiklik uygularken kutu yeniden kurulabilir.
- `pnpm sunucu-veritabani <site> deneme` kimlikteki sürümün değişikliklerini yayındaki siteye sormadan uygular: kart 0058'in denemede kapattığı durum bu komutta duruyor. `sifreyiEsitle`'nin hata metni bu komutu önerir.
- `yedek-denemesi.mts` ve `sunucu-veritabani-ac.mts` görüntüyü sunucuya sürümün etiketiyle (`altyapi-cekirdek:<sürüm>`) gönderir; bilgisayardaki aynı adlı başka görüntü sunucudaki etiketi kaydırır. Çalışan kutular görüntü kimliğiyle çalıştığı için siteyi bozmaz, `yayin-denemesi` bu etikete bakar.
- Kart 0058'den sonra da deneme, görüntü yayındakiyle aynı çekirdekken Örnek Mağaza için `siteAcmaBetigi`'ni çalıştırır: izinler bilgisayardaki `komutlar/site-veritabani-ac.sql` ile yeniden yazılır. Bu dosya çekirdeğin parmak izinde değildir (karar 0205).

Bölüm: Tek yerden yönetim (2026-12-02'de Yeni mağaza bölümünden bu bölüme alındı). Site site güncellemede bir sitenin işi ötekileri kesmemeli (kart 0403, 0404). 0403'ten önce yapılır.

## Olmazsa olmazlar

- Deneme ve komutlar yayındaki siteyi kesintiye uğratıyorsa bunu önler ya da önceden söyler; kesinti ölçülür.
- `pnpm sunucu-veritabani` yayındaki siteye yayındaki çekirdekten başka bir görüntünün değişikliğini sormadan uygulamaz (kart 0058'in kuralı, `yayindakiCekirdekMi`).
- Görüntü gönderen komutlar sunucudaki sürüm etiketini kaydırmaz.
- Her davranış bilerek bozularak denenir.

## Sınırlar

- Yayın komutunun kendi akışı değişmez.

## Bitti sayılır

- Denemenin çalışan siteye kesinti verip vermediği ölçüldü; varsa giderildi ya da kayda yazıldı.
- `pnpm sunucu-veritabani`'nın kuralı testte kırmızıya düşen bozuk örnekle denetleniyor.

## Sonuç

- Ölçüldü (yerelde küçük kutuyla): Compose yalnız ağ eklenince de kutuyu baştan kuruyor; `--no-recreate` yeni ağı kutuya dokunmadan kuruyor, `docker network connect` canlı kutuya bağlıyor.
- Kutunun etiketinde ağlar hariç tanımın özeti durur (`tanimEtiketi`, `tanimOzeti`). Etiket tutuyorsa kutu yeniden kurulmaz: eksik ağ canlı bağlanır, tanımda olmayan ağdan ayrılır. Tutmuyorsa (görüntü ya da ayar değişti, etiketsiz eski kutu) kutu yeniden kurulur ve komut "yeniden kuruldu" yazar (`kutuyuAcmaBetigi`). Her çağıran (yayın, site kaldırma, denemeler) aynı yolu kullanır.
- Sunucuda (2026-12-03, Örnek Mağaza ve Toprak Atölye yarım saniyede bir yoklanarak, kullanıcı onayıyla): etiketsiz kutunun tek seferlik yeniden kurulmasında iki site birer yoklamada düştü (~1,5 sn). Ardından sunucu veritabanı denemesi iki geçici siteyi ekleyip kaldırdı (10/10 yeşil); 3 dakika 17 saniyede iki sitenin 517 yoklamasının hepsi ayaktaydı, kutu yeniden başlamadı, geçici ağlar ve denemenin etiketi kalktı, sunucudaki sürüm etiketi kaymadı.
- `pnpm sunucu-veritabani` yayındaki siteye yalnız yayındaki çekirdeğin görüntüsüyle dokunur; değilse hiçbir şeye dokunmadan durur ve yayını söyler (`sitedeKullanilirMi`, denemeyle ortak, `komutlar/yayindaki-cekirdek.mts`). Komut ve yedek denemesi görüntüyü kendi etiketiyle gönderip kaldırır; sürüm etiketini yalnız yayın gönderir (`siteVeritabaniniHazirla`'nın etiketi zorunlu).
- Testler: kutunun açılması sahte docker ile (yeni ağ, kalkan ağ, aynı ağlar, başka ve eksik etiket, kutu yok); komutun kararı, etiketleri ve sürüm etiketinin yalnız yayında gönderilmesi yazıyla. On bozmanın onu da kırmızıya düştü (no-recreate, bağlama, ayırma, etiket denetimi, kesinti satırı; komutta durma, sürüm etiketi, etiketin kaldırılması, yedek denemesinin etiketi, kayıtsız etkin yayın).
- Bağımsız kontrolün bulgularıyla: hiç ağ olmayan ortamda tutan etiketle kutu yeniden kurulmaz ve ağlarına dokunulmaz (eskiden yanlış "yeniden kuruldu" yazardı; koşul bozulunca test kırmızı), komutun etiketi siteye özel (`vt-<kod adı>`: aynı anda iki site birbirinin etiketini silmez), şifre eşitleme hatasının önerisi ve iki bayat açıklama düzeldi. Bilinen sınırlar: etiketi değişkene alıp sürüm etiketini gönderen yazılış testten kaçar; yedek denemesi görüntü yoksa düz ileti yerine hata yığını gösterir; `goruntuyuGonder` sunucuda aynı görüntü başka etiketle dursa da yeniden aktarır (yalnız süre).
- Kayda yazılan sınırlar: aynı çekirdekte denemenin Örnek Mağaza'nın izinlerini bilgisayardaki `komutlar/site-veritabani-ac.sql` ile yeniden yazması ve denemenin yayın kilidini almaması yalnız disiplindir (kutu artık yeniden kurulmadığı için yayınla yarışta kesinti olmaz). Komutun ret yolu sunucuda çalıştırılmadı, yalnız yazıyla denetlenir.

## Durum

yapılacak
