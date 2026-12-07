# 0258 · Kapalı sitede olay haberinin alıcıları

## Tarih

2026-12-07

## Karar

Sahip paneli, mağaza sahibine olay haberi (kart 0442) için her sitenin tam yetkili yöneticilerinin e-posta adreslerini site açıkken sitenin ucundan okur ve kendi veritabanında saklar. Yalnız adres saklanır, ad ya da başka bilgi saklanmaz. Site kapalıyken haber son okunan adreslere, sahip panelinin göndericisiyle yalnız e-postayla gider; site açılınca panele de yazılır, e-posta ikinci kez gitmez.

## Neden

Olayın kendisi sitenin kapanması olabilir; o anda sitenin veritabanına ulaşılamaz. Haberin en gerekli olduğu an, adreslerin okunamadığı andır. Saklanan kopya mağaza sahibine o anda da ulaşmayı sağlar.

## Düşünülen diğer yollar

- **Adresi haber penceresinde elle yazmak.** Seçilmedi: olay anında adresi bilmek ve doğru yazmak altyapı sahibine kalır; yanlış ya da eksik alıcı gözden kaçar.
- **Kapalı sitede e-posta göndermemek.** Seçilmedi: kartın şartı (site kapalıyken e-posta) düşer, mağaza sahibi kritik olayda geç haber alır.

## Sonuçları

- Mağaza sahiplerinin e-posta adresleri sahip panelinin veritabanında da durur: sahip panelinin yedeği ve saklama kuralı bu adresleri de kapsar. Kişisel verinin işlendiği yerler listesine sahip paneli eklenir.
- Adres sitedekinden geri kalabilir: kopya, site açıkken her okumada yenilenir; kapalı sitede son okunan liste kullanılır.
- Site silinince (karar 0014'teki devirde de) sahip panelindeki adresler silinmelidir.
