# 0422 · Korumaların kaydı ve bozma örneklemesi

## Amaç

Her kartta korumalar bilerek bozulup testin kırmızıya düştüğü gösteriliyor. Ama bu bozmalar yalnız kontrol tablosunda düz yazıyla duruyor (`.claude/rules/kurallari-koruyan-kontroller.md`). Kart bittikten sonra kod değişince aynı bozmanın hâlâ yakalanıp yakalanmadığına kimse bakmıyor.

Denetçi her hafta korumalardan bir örnek seçecek, onları yeniden bozacak ve testin hâlâ kırmızıya düştüğünü ölçecek. Kontrol tablosunda "Kendi kendini denetleme" satırı bugün yalnız kod denetimi için kurulu. Bu kart onu bütün korumalara genişletir.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **Korumaların kaydı.** Makinenin okuyabildiği bir dosyada her korumanın şunları yazılı olur:
  - kuralı ve kartı;
  - korunan dosya ve bozma: kodda yapılacak değişiklik, yer değişince bulunabilecek biçimde;
  - onu yakalaması beklenen test;
  - bozmanın ağır mı hafif mi olduğu: gerçek veritabanı, tarayıcı.
- **Başlangıç kaydı.** Kontrol tablosundaki "bilerek bozularak denendi" maddelerinden önemlileri kayda alınır: yetki, veri ayrımı, ödeme, stok, vergi hesabı, yedek, gizli bilgi. Haftada 20 bozma, en çok 2'si tarayıcı (karar 0249); başlangıç kaydı en az birkaç haftalık örneği karşılar.
  - Yeni kartların bozmalarının kayda yazılması çalışma düzenine girer. Kayda yazılmayan bozma yalnız disiplindir.
- **Örnekleme.** Her hafta kayıttan, önem ve son denenme tarihine göre ağırlıklı bir örnek seçilir. Her bozma ayrı ve temiz bir kopyada uygulanır, yalnız beklenen test çalıştırılır.
- **Sonuçlar:**
  - test kırmızıya düştü;
  - test yeşil kaldı: koruma kayıp, en yüksek önem;
  - bozma artık uygulanamıyor: kod değişti, kayıt bayat;
  - ölçülemedi: ortam hatası. Kırmızı sayılmaz, raporda ayrı yazılır.
- **Kayıt bozuk örneklerle denetlenir:** testi olmayan koruma, olmayan dosya, tekrarlanan bozma.
- **Örnekleme aynı anda tek ağır iş çalıştırır.** 90 dakikalık sınır (karar 0249) dolunca durur ve kalanı raporda söyler. Hattın makinesinde çalışır (karar 0249). Bozmanın kendisi ve sonucu günlüğe yazılmaz, yalnız rapora girer.

## Sınırlar

- Korumaların kendisi değişmez. Yeşil kalan bir bozmanın düzeltilmesi ayrı karttır; denetim onu kart olarak açar.
- Genel amaçlı rastgele kod değiştirme aracı bu kartta değildir. Gerekirse kullanıcının kararıyla ayrı kart açılır.

## Bitti sayılır

- Kayıt var, başlangıç korumaları içinde. Kaydın kuralları bozuk örnekleriyle testte.
- Örnekleme bir haftalık örneği çalıştırıp her bozmanın sonucunu yazıyor. Bilerek yeşil kalacak biçimde zayıflatılmış bir test "koruma kayıp" olarak yakalanıyor.
- Uygulanamayan bozma "kayıt bayat" olarak ayrılıyor.
- Bir haftalık örneğin süresi hattın makinesinde ölçüldü, 90 dakikalık sınırın altında (karar 0249).
- Kontrol tablosunun "Kendi kendini denetleme" satırı güncellendi. Kayda yazma kuralı `.claude/rules/`'a girdi.

## Durum

yapılacak
