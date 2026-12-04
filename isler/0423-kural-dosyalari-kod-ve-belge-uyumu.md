# 0423 · Kural dosyalarıyla kodun ve belgelerin uyumu

## Amaç

Denetçi eskiyen belgeleri ve kural dosyasıyla kodun uyuşmadığı yerleri bulacak. Bugün bunlar ancak bir kart sırasında rastlantıyla görülüyor. Örnekler:
- kural modül testlerinin tür kontrolünden geçmesini istiyor, geçmiyor (0056);
- tarama satır sonundaki `<Form`'u görmüyor (0297);
- kuralın istediği terim sözlüğü yok (0162);
- aynı bekleme on dört dosyada kopyalanmış ve ayrışmış (0205).

Kontrol tablosunun "Belge ve bayatlık kontrolü" satırı kısmen kurulu.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **Mekanik denetimler.** Makinenin ölçebildiği her uyum bir betikle ölçülür ve raporda kanıtıyla yazılır:
  - `klasor-duzeni.md`'deki ağaç ile gerçek klasörler;
  - kural dosyalarının `paths` satırlarının gösterdiği yollar;
  - kontrol tablosunda adı geçen test ve komut dosyalarının varlığı;
  - "Kuruldu" denen kontrolün hatta gerçekten çalışması;
  - `CLAUDE.md`'nin 200 satır sınırı;
  - karar kayıtlarının yazıldıktan sonra değişmemesi ("yerine geçti" notu dışında);
  - belgede adı geçen komutun `package.json`'da olması;
  - durumu "bitti" olan kartın bitti sayılır maddelerinden adı geçen dosyanın var olması;
  - aynı konuyu anlatan kopyalanmış kurallar.

  Liste `planlar/duzenli-denetim.md`'ye göre kesinleşir.
- **Denetçinin bakışı.** Makinenin ölçemediği uyumsuzlukları denetçi okuyarak bulur. Örnekler: kuralın söylediğini kodun başka yapması, bir ekran değişip yardım içeriğinin değişmemesi. Bu bulgu "okuyarak bulundu" diye işaretlenir ve kanıt olarak dosya ve satır gösterir.
- **Her mekanik denetim bozuk örnekleriyle testtedir.** Silinmiş klasör, olmayan test dosyası, değişmiş karar kaydı.
- **Bilinen açık kartlar tanınır.** Aynı bulgu için yeni kart açılmaz.

## Sınırlar

- Bulunan uyumsuzluklar bu kartta düzeltilmez, kart olarak açılır. 0056, 0162, 0205 ve 0297 de bu kartta düzeltilmez.
- Kod denetim kuralları (Biome) değişmez.

## Bitti sayılır

- Mekanik denetimler bir komutla çalışıyor, her biri bozuk örneğiyle kırmızıya düştü.
- Bugünkü projede çalıştırıldı. 0056 ve 0297'nin bulgusu mekanik denetimden ya da okumadan çıkıyor ve var olan kartla eşleşiyor.
- Kontrol tablosunun "Belge ve bayatlık kontrolü" satırı güncellendi.

## Durum

yapılacak
