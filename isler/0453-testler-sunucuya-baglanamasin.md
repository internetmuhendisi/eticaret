# 0453 · Testler sunucuya bağlanamasın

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

- [ ] Koruma var, bozmalar kırmızı.
- [ ] Olayın kaydı kapalı, notunda zaman ve sebep.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
