# 0262 · İlk girişin karşılaması: Yardım menüsü, bir kez gösterim, yenilikler cümlesi

## Tarih

2026-12-08

## Karar

Karar 0261'in karşılaması (tek kart, 3–4 madde) panonun başında durur ve hesaba ilk gösterildiği anda "görüldü" sayılır: mağaza sahibi kapatmasa da ikinci girişte kendiliğinden görünmez. Kartı yeniden açmanın yeri panelin üst şeridindeki (telefonda üst çubuktaki) Yardım menüsüdür; bugün menünün tek öğesi "Karşılamayı yeniden aç"tır. "Güncellemeleri biz yaparız" maddesi yeniliklerin panelde bildirimle söylendiğini yazar; Yenilikler sayfası (kart 0462) gelince metni o kart değiştirir. Üçü de kullanıcı kararıdır (kart 0459).

Teknik kararlar: işaret hesaptadır (`yoneticiler.karsilama_goruldu`, değişiklik 0092; sahip panelinin aynı tablosunda 0011); ekran ilk çizimden sonra `karsilama-goruldu` ucuyla bildirir, sayfanın çizimi yazmaz (ön yükleme görülmemiş sayfayı işaretlemesin). Destek hesabı ve kapatılmış hesap karşılama görmez. Maddeler ve eylemler yöneticinin izniyle sunucuda kurulur: mağaza bilgileri maddesi ve eylemi yalnız değiştirebilene, destek erişiminin "Ayarlar'dan kapatabilirsiniz" eki yalnız açıp kapatabilene, destek erişimi eylemi ekibi görebilene.

## Neden

Kart 0459'un ölçümü "ikinci girişte karşılama yok" der; kapatılınca sayılsaydı kapatmayan mağaza sahibi her girişte görürdü. Yardım'ın taslaktaki "her ekranı anlatır" vaadi bugün yazılı değil: menü yalnız var olanı sunar, ekran yardımı geldikçe ona eklenir. Yenilikler sayfası yokken onu anan cümle ürünün gerçek davranışına uymazdı (`.claude/rules/metinler.md`).

## Düşünülen diğer yollar

- Yeniden açma Hesabım'da ya da panonun altında bağlantı: Yardım menüsü sonraki yardım içeriğine de yer açar, seçilmedi.
- Kapatılınca "görüldü": seçilmedi, yukarıda.
- Yeniliklerin nereden görüleceğini hiç söylememek: mağaza sahibi bildirimi tanımazdı.
- İşareti sayfanın çiziminde yazmak: Next.js ön yüklemesi görülmemiş kartı işaretleyebilirdi.

## Sonuçları

- Var olan hesaplarda işaret boştur: karşılama onlara bir sonraki girişte bir kez görünür (Toprak Atölye'de güncellemeyle, kart 0465).
- "Görüldü" isteği ağ hatasında yazılmaz: karşılama bir sonraki girişte yine görünür (güvenli yön).
- Yardım menüsü bugün tek öğelidir; ekran yardımı ayrı iştir.
