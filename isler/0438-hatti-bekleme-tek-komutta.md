# 0438 · Hattı bekleme tek komutta

## Amaç

2026-12-07 gecesi Claude, Örnek Mağaza'nın kimlik kaydının (810034dc) hattını elle kurduğu bir döngüyle bekledi. Döngü `gh run list --commit 810034dc` ile soruyordu. GitHub bu soruyu yalnız tam kimlikle cevaplar: kısa kimlikte hata vermez, boş liste döner. Döngü bu yüzden hattı "henüz başlamadı" sandı ve sonucu yaklaşık üç saat görmedi. Hat çoktan yeşil bitmişti (47735063759).

Bu tür dersler bugüne kadar yalnız hafızaya yazıldı ve her seferinde saatler kaybettirdi. Hattı beklemenin tek, denenmiş bir yolu olmalı. Kısa kimlik ya da hiç başlamayan hat sessizce sonsuz beklemeye dönüşmemeli.

## Ölçüm (2026-12-07, 06.10 UTC)

- `gh run list --commit c3e38c71` → `[]`; tam kimlikle (`c3e38c71f06e…`) → hat 47760264598, `in_progress`.
- Dünkü kayıt: `gh run list --commit 810034dc` → `[]`; tam kimlikle → 47735063759, `success`. Dünkü takılma böylece yeniden üretildi.
- Projenin kendi kodu doğru soruyor: `pnpm hat-sonucu c3e38c71` kimliği `git rev-parse` ile tam kimliğe çevirir ve "hat hâlâ sürüyor" der (`komutlar/hat-sonucu.mts`). Hata yalnız Claude'un elle kurduğu bekleme döngüsündeydi.
- Bugünkü bekleme hattın numarasıyla çalışıyor (`gh run watch 47760264598 --exit-status`, arka planda). Hattın numarası, tam kimlikle sorulan `gh run list`'ten alındı. Bu yol kısa kimlik tuzağına düşmüyor. Yine de numara elle bulunuyor ve hat hiç başlamazsa ne olacağı tanımlı değil.

## Olmazsa olmazlar

- Hattı bekleyen tek bir proje komutu olur (örneğin `pnpm hat-bekle [kayıt]`):
  - kaydı tam kimliğe çevirir;
  - sonucu `hatSonucunuYorumla` ile okur, kuralı yeniden yazmaz;
  - yeşilde 0, kırmızıda, iptalde ve okunamayan sonuçta 0 olmayan kodla biter;
  - hat belli bir süre içinde hiç başlamazsa (gönderimden sonra, örneğin 10 dakika) "hat başlamadı" diyerek durur;
  - hattın süre sınırını (150 dakika) aşan beklemede durur.
- Komut çalışma kopyasında kaydedilmemiş değişiklik varken de bekleyebilir. Bekleme sırasında başka bir kopyada iş yapılır, `hat-sonucu`'nun temiz kopya kuralı yayın için geçerlidir.
- Komutun sorduğu kimlik çıktısında tam yazılır, okuyan kişi neyin sorulduğunu görür.
- Kurallar elle kurulmuş örneklerle testte: kısa kimlik çevrilir, başlamayan hat süresinde durur, sürüyorken bekler, kırmızıda durur, aynı kaydın yeniden denemesinde son deneme geçerlidir. Her biri bozularak kırmızıya düşer.
- Çalışma düzeninde kural: Claude hattı yalnız bu komutla ve arka planda bekler, elle `gh run list` döngüsü kurmaz.

## Sınırlar

- `hat-sonucu`'nun yeşil kuralı ve yayın kilidi değişmez.
- `site-guncelle` ve `yeni-site-kur`'un kendi hat adımları (`komutlar/git-kaydi.mts`) zaten tam kimlikle sorar. Onlar bu kartta yalnız ortak kuralı kullanacak biçimde sadeleşir, davranışları değişmez.

## Bitti sayılır

- [ ] Komut var, tam kimlikle sorduğu ve başlamayan hatta durduğu testte.
- [ ] Bozuk örnekleri kırmızıya düşüyor.
- [ ] Gerçek bir gönderimde komut hattı başından sonuna bekleyip sonucu söyledi (bir kez ölçüldü).
- [ ] Çalışma düzeni kuralı ve kontrol tablosu güncellendi.

## Durum

yapılacak
