# 0243 · Sürüm notlarının okunur bilgisi ve Sürümler ekranı

## Tarih

2026-12-03

## Karar

Her çekirdek sürümünün makinenin sorduğu dört bilgisi notun yanında tek dosyadadır: `cekirdek/surum-notlari/surumler.json` (kart 0402). Her sürüm için:

- `guvenlik`: sürüm bir güvenlik açığı kapatıyor mu. İki düzey vardır: güvenlik sürümü ya da olağan sürüm (kullanıcı kararı); aciliyetin ayrıntısı notun Güvenlik bölümünde yazar.
- `magazaSahibineGorunur`: mağaza sahibinin ya da müşterinin göreceği bir değişiklik var mı.
- `degisiklikler`: sitelerin veritabanına gelen numaralı değişiklikler. Geri dönüş notu ("yedekten") değişikliğin dosyasının ilk satırında kalır, burada yazılmaz; okunurken dosyadan alınır (`geriDonusOkuyucu`).
- `istekler`: güncellenen siteden istenenler, türüyle (site klasörü, ayar, gizli bilgi) ve kısa açıklamayla. Varsayılanla çalışan yeni ayar istek değildir.

Tarih ve başlıca değişiklik notun metninden okunur (Tarih bölümü, Değişenler'in ilk kalın başlığı). Var olan 110 not geriye dönük okundu, metinleri değişmedi.

İki sürüm arasının özeti `aradakiSurumler`'dir (`cekirdek/surum-notlari/bilgi.ts`): aradaki sürümler, güvenlik sürümleri, istekler, değişiklikler ve geri dönüş notları, yedekten dönüş gerekir mi, mağaza sahibine görünenler. Sahip panelinin Sürümler ekranı ve güncelleme komutu (kart 0403) onu kullanır. Siteler ekranının güvenlik işareti `aradakiGuvenlikSurumleri`'dir.

Sahip panelinin kutusu notları ve değişiklik dosyalarını çalışırken okur: görüntü ikisini `cekirdek/` altına da kopyalar. Notlar `.md` olduğu için çekirdeğin parmak izine girmez (yayından sonra yazım düzeltmesi serbest kalır); `surumler.json` girer.

## Neden

Notun düz metni "bu sitenin bekleyen güvenlik güncellemesi var mı" ya da "geçiş yedekten dönüş ister mi" sorusunu cevaplamıyordu; güncelleme komutu (0403) ve sahip paneli bu cevaplara dayanır.

Bilgi tek yerde: geri dönüş notu zaten değişiklik dosyasında, tarih ve başlık zaten notta. Yeni dosya yalnız metinden güvenilir çıkmayan dört bilgiyi taşır. Notla çelişmesini sürüm notu testi yakalar: Güvenlik bölümü "kapatmaz" diyorsa işaret kapalıdır, bilgideki her değişiklik notun Veritabanı bölümünde numarasıyla geçer, notta geçen her değişiklik bilgidedir, her değişiklik dosyası tek sürümdedir, "yedekten" değişiklik notta da "yedekten" diye yazar.

## Düşünülen diğer yollar

- **Notun başına üst bilgi (frontmatter):** bilgi notun kendisinde dururdu. Seçilmedi: yayınlanmış notların metni değişmezdi kuralıyla çelişir (110 not baştan yazılırdı) ve notlar `.md` olduğu için parmak izine girmez; ekranın ve komutun kararı izsiz dosyaya dayanırdı.
- **Yalnız metinden çıkarmak:** "Güvenlik açığı kapatmaz." cümlesi ve numaralar okunurdu. Seçilmedi: istekler ve görünen değişiklik serbest cümlelerde; 0.7.0 gibi "açık kapatmaz, koruma ekler" notları yanlış okunurdu. Metin yine tutarlılık denetiminde kullanılır.
- **Aciliyetin düzeyleri (düşük, orta, yüksek):** kullanıcı iki düzeyi seçti; bekleme süresini kısaltan tek ayrım güvenlik sürümü olmasıdır (karar 0236).

## Sonuçları

- Her yeni sürüm notu yazılınca `surumler.json`'a da bir satır yazılır; yazılmazsa ya da notla çelişirse sürüm notu testi kırmızıdır. İsteklerin ve görünen değişikliğin doğruluğu yalnız disiplindir: testi notun serbest metniyle karşılaştıramaz.
- Görüntüye notlar ve değişiklik dosyalarının ikinci bir kopyası girer (birkaç yüz KB).
- Sahip paneli yalnız kendi çekirdeğinin notlarını bilir: kendinden yeni bir sürümün notunu göstermez.
