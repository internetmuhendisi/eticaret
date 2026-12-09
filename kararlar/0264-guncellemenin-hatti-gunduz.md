# 0264 · Deneme sitesinin beklemesi kimliği ve hattı durdurmaz

## Tarih

2026-12-09

## Karar

Güncelleme komutunun ilk adımında önkoşullardan yalnız deneme sitesinin beklemesi (sürüm Örnek Mağaza'da 24 saat, güvenlik sürümünde 1 saat, dolmadı) kalmışsa komut durmaz: kimliği gönderir, hattı bekler. Bekleme yedek adımında, yayından hemen önce bütün önkoşullarla birlikte yeniden ölçülür; dolmadan yedek alınmaz ve yayın yapılmaz. Başka bir önkoşul tutmuyorsa (bekleme de sürse) ilk adım eskisi gibi hiçbir şey göndermeden durur (kart 0468).

## Neden

Satıştaki mağaza yalnız güncelleme saatinde yayınlanır (karar 0236). Bekleme o saatte doluyorsa kimlik o anda gidiyordu, kontrol hattı 50–80 dakika sürüyordu ve yayın saatin sonuna sıkışıyordu. Beklemenin kendisi yalnız zamanla geçer: kimliği ve hattı erken yapmak sürüm hakkında yeni bir şey kabul etmek değildir. Önkoşulların asıl denetimi yayından önceki ölçümdür.

## Düşünülen diğer yollar

- **Kimliği gündüz elle ana dala almak:** durum dosyası yokken komut eski sürümü kimlikten okuduğu için başlangıç bozulur. Seçilmedi.
- **Durum dosyasını elle yazmak:** komutun kuralını atlar, denenmemiş bir yoldur. Seçilmedi.
- **Bütün önkoşulları ilk adımda yok saymak:** bozuk deneme sitesiyle kimlik giderdi. Seçilmedi.

## Sonuçları

- Kimlik ana dalda yeni sürümü gösterirken site birkaç saat eski sürümde çalışır (gece güncellemelerinde zaten öyleydi). Bekleme sırasında Örnek Mağaza'da bir uyarı açılırsa yayın durur ve kimlik ana dalda kalır; komut durum dosyasından sürer, yeniden kimlik göndermez.
- Kimlikten sonra ana dala giden her kayıt kendi hattını başlatır; yayın komutu ana dalın ucunun yeşil hattını ister. Kimlikten sonraki gönderimler yayından önce yeşil bitmelidir.
