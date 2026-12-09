# 0468 · Güncellemenin kimliği ve hattı gündüz, yayın gece

## Amaç

Satıştaki mağazanın güncellemesi gece güncelleme saatinde (02.00–05.00) yapılır. Komut önkoşullar tutmadan kimliği göndermiyordu; Örnek Mağaza'daki 24 saatlik bekleme gece 03.05'te doluyorsa kimlik o anda gidiyor, kontrol hattı 50–80 dakika sürüyor, yayın 04.15–04.30'a kalıyordu. Kullanıcı (2026-12-09): bu gece 03.05'te doğrudan yayına geçebilmek için hat gündüz önceden koşabilmeli.

Kimliği bugün elle ana dala almak çözüm değil: durum dosyası yokken komut eski sürümü kimlikten okur, kimlik önceden 0.103.0 olursa eski de 0.103.0 sayılır.

## Olmazsa olmazlar

- Önkoşullardan yalnız deneme sitesinin beklemesi (zamanla geçen tek hata) sürüyorsa ilk adım durmaz: kimlik ve hat yapılır, çıktıda beklemenin kalan süresi yazılır.
- Yedek adımı (yayından hemen önce) önkoşulları beklemeyle birlikte ölçer: bekleme dolmadan yedek alınmaz, yayın yapılmaz.
- Beklemeyle birlikte başka bir önkoşul tutmazsa hiçbir şey gönderilmez, bütün hatalar yazılır.
- Testli, bozmaları kırmızı; karar kaydı.

## Sınırlar

- Dönemi kısa kalmış (sürüm bitmiş) sürümün hatası kalıcıdır, kimliği yine durdurur.
- Hattı bekleme yolu (kart 0438) bu kartın işi değil.

## Bitti sayılır

- [x] Kural ve testleri (`site-guncelle.test.ts`), beş bozma kırmızı.
- [x] Karar 0264, plan (`planlar/komutlar.md`) ve kontrol tablosu.
- [ ] Toprak Atölye'nin 0.103.0 güncellemesinde gündüz kimlik ve hat, gece yayın (2026-12-09/10).

## Durum

çalışılıyor
