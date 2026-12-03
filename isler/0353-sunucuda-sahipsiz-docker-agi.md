# 0353 · Sunucuda sahipsiz Docker ağı

## Amaç

Kart 0343'ün sunucu dökümünde bulundu, o karta karıştırılmadı. Sunucuda `tmpgqfqqg9czh_default` adlı bir Docker ağı var: 2026-11-05 01:16'da açılmış, bağlı kutusu yok, hiçbir sitenin ya da altyapı kutusunun tanımında geçmiyor. Adı geçici bir klasörde çalıştırılmış `docker compose`'un proje adına benziyor (o gün kart 0020–0023 sunucu kurulumu ve denemeleri yapılıyordu). Sunucu denetimi ağları yalnız tanımlı kutular üzerinden ölçtüğü için artık ağı görmüyor.

Bölüm: Tek yerden yönetim (2026-12-02'de Yeni mağaza bölümünden bu bölüme alındı). Bekçiler sunucunun tarifle aynı olduğunu düzenli ölçecek (kart 0400); sahipsiz kaynak önce temizlenir, ölçüm onu da görür. 0400'den önce yapılır.

## Olmazsa olmazlar

- Ağın nereden geldiği komutların geçici klasörle `docker compose` çalıştıran yerleri taranarak bulunur ve yazılır (ölçülmeden "şu komut bıraktı" denmez).
- Artığı bırakan yol varsa düzeltilir: geçici proje kendi ağını işi bitince kaldırır.
- Ağ kaldırılır (bağlı kutusu olmadığı yeniden ölçülerek, kullanıcıya söylenerek).
- Sunucu denetimi tanımlı olmayan ağları da sayar: sitelerin, veritabanının, hata izlemenin, ön kapının ve Docker'ın kendi ağları dışında bir ağ kırmızıdır; bozuk örneğiyle.

## Sınırlar

- Sitelerin ağlarına ve kutularına dokunulmaz.

## Bitti sayılır

- Kaynağı kartta yazılı (bulunamadıysa ölçülenlerle birlikte öyle yazılı).
- Ağ yok; sunucu denetimi tanımsız ağı yakalıyor, bozuk örneği testte.

## Sonuç (2026-12-03)

- **Kaynak (ölçüldü).** Sunucunun günlüğünde 2026-11-05 01:16:05 UTC'de `/tmp/tmp.GqFqQg9czH` geçici klasöründe gizli bilgi ayrımı denemesinin adımı (`gizli/deneme` dosyası) çalışıyor. 01:16:07'de ağa `tmpgqfqqg9czh-a-run-…` adlı tek seferlik `docker compose run` kutusu bağlanıp kapanıyor. Ağın etiketlerindeki proje adı (`com.docker.compose.project`) bu klasörün adıdır: compose proje adı verilmeyince klasör adını alır (nokta atılır, küçük harf). Bu, kart 0019 yazılırken sunucuda elle çalıştırılan denemedir. Kart 0019'un kaydı (`c2441a25`, 01:27 UTC) 11 dakika sonradır. Kayda giren `komutlar/sunucu-gizli-denemesi.mts` proje adını sabit verir (`-p gizli-denemesi`) ve çıkışta, kesilse de, `down` ile ağını kaldırır.
- **Artığı bırakan yol.** Kayıtlı komutlarda yok. `mktemp -d` ile açılan klasörde compose çalıştıran tek betik yukarıdakidir; ötekiler sabit klasör ya da sabit proje adı kullanır. Bu yüzden düzeltilecek kod yolu yoktu.
- **Denetim.** `pnpm sunucu-denetle` Docker'daki bütün ağları sayar, tanımlı olmayan her ağ kırmızıdır. Kural `tanimsizAgHatalari`'dır (`komutlar/sunucu-veritabani.mts`). Tanımlı ağlar şunlardır:
  - Docker'ın kendi üç ağı;
  - ön kapının ortak ağı, hata izlemenin ve sahip panelinin ağı;
  - veritabanı ortamlarındaki her sitenin ağı.

  Bozuk örnekler `komutlar/testler/sunucu-veritabani.test.ts`'tedir: geçici proje ağı, denemenin kalmış ağı, listede olmayan site, başka ortam, geçersiz ad. Dört bozma ayrı ayrı denendi, her biri kırmızıya düştü. Site listesindeki kod adı süzgeci etkisiz çıktı (`siteListesiniOku` zaten süzer) ve kaldırıldı. Deneme sürerken denemenin geçici ağı kırmızı görünür: denetim denemeyle aynı anda çalışmaz.
- **Ağ kaldırıldı.** Yeni denetim sunucuda önce yalnız bu ağı kırmızı buldu. Bağlı kutusu 0'dı, durmuş kutular dahil; ağ `docker network rm` ile kaldırıldı. Ardından `sunucu-denetle --hizli` yeşil. Sitelerin ağlarına ve kutularına dokunulmadı.

## Durum

yapılacak
