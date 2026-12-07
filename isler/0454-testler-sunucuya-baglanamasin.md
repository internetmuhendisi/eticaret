# 0454 · Testler sunucuya bağlanamasın

## Amaç

2026-12-07 22:51–22:55 UTC arasında Örnek Mağaza ile Toprak Atölye'nin adresleri en çok 4 dakika açılmadı. Sahip paneli etkilenmedi.

Sebep kart 0445'in çalışma kopyasındaki bir birim testi. Test, `onKapiyiKur`'u `sunucu/sunucular.json`'daki ana sunucunun adresiyle ve boş site listesiyle çağırdı. Fonksiyon ana sunucunun ön kapısını sitesiz olarak yeniden kurdu. Ön kapı yayın listesinden elle yeniden kurulunca adresler döndü (22:54:59).

Bekçi kesintiyi görmedi: ölçümleri beş dakikada birdir. Son yeşil ölçüm 22:51:15'teydi.

Bugün hiçbir şey bir testin gerçek sunucuya ssh ile bağlanmasını engellemiyor. Testteki düzeltme (saf engel işlevi, `felaketOnKapiEngeli`) yalnız bu testi düzeltir; benzer bir hata başka testte yine olabilir.

## Olmazsa olmazlar

- Test sürecinde (`VITEST` ya da Playwright) sunucuya giden her yol çağrılınca durur:
  - `sshKomutu`, `sunucudaCalistir` ve sunucuya `ssh`/`scp` açan öteki çağrılar;
  - Hetzner ve Cloudflare istekleri.
- Sahte sunucuyla çalışan testler (`127.0.0.1`, geçici sahte `ssh`) bundan etkilenmez; koruma yalnız gerçek sunucu kayıtlarındaki adresleri ve dış API'leri kapatır.
- Koruma bozuk örnekleriyle testtedir: korumasız hâlde, ana sunucunun adresine giden bir test çağrısı yakalanır.
- Olayın kaydı sahip panelinde açılıp kapanış notuyla kapatılır (kullanıcı ya da sunucu aracı).

## Sınırlar

- Komutların kendi davranışı değişmez; yalnız test sürecinde durdurulur.

## Bitti sayılır

- [x] Koruma var, bozmalar kırmızı.
- [ ] Olayın kaydı kapalı, notunda zaman ve sebep.
- [x] Kontrol tablosu güncellendi.

## Ölçümler

- Koruma `komutlar/sunucu.mts`'te: `sunucuyaBaglantiEngeli` (ssh) ve `disApiEngeli` (Hetzner, Cloudflare). Test süreci `VITEST` ya da `TEST_WORKER_INDEX` ile tanınır; alt süreçler ortamı devralır (olayın yolu). Sahte ssh yalnız geçici klasörün altında, PATH'in başında ve `ALTYAPI_SAHTE_SSH` ile bildirilmişse açılır: ilk yazılışta `/usr/bin` sahte diye bildirilince koruma geçiyordu, test yakaladı.
- `sshKomutu`, `goruntuyuGonder` (sunucu-veritabani), yayın klasörünün yüklenmesi (yayin), giriş yöntemleri ölçümü (sunucu-denetle) ve `hata-izleme-ac` korumayı çağırır; tarama ssh açan ve dış API'ye giden her komut dosyasını denetler.
- Testler 16/16; `komutlar`, `sahip-paneli`, `cekirdek/testler` 1842/1842 yeşil (sahte ssh kullanan tek test, `yedek-geri-yukle`, klasörünü bildirdi). Dört bozma kırmızı (kontrol tablosunda).
- Olayın kaydı: sahip paneli 0.101.1 yayınlanınca `pnpm sunucu-sahip-olay-ac` ile açılır, haber gönderilir, notla kapatılır.

## Durum

çalışılıyor
