# 0250 · Düzeltilmeden yeniden geçen test de sebepsiz düşmüş sayılır

## Tarih

2026-12-05

## Karar

Sebepsiz düşen test iki yoldan biriyle bulunur. Birincisi aynı kodda yeniden geçmektir (karar 0249'un ölçütü). İkincisi düzeltilmeden yeniden geçmektir: test bir sonraki bilinen sonucunda geçmiştir ve arada düzeltme izi yoktur. Şunlardan biri varsa iz var sayılır:
- testin kendi dosyası, düşüşten önce geçtiği son kayıttan yeniden geçtiği kayda kadar değişmiş;
- düşüşle geçiş arasındaki bir kaydın iletisi düşen hattın numarasını ya da test dosyasının adını anıyor;
- testin düşüşten önceki geçişi pencerede yok.

Ayrıntı `planlar/duzenli-denetim.md`'de. Kural kullanıcının kararıyla, kart 0421'in ilk ölçümünden sonra verildi.

## Neden

Kart 0421'in okuyucusu 300 hatta (8 Kasım–4 Aralık) bilinen ara sıra düşen kartların hiçbirini bulamadı. Oysa 0067'nin testi bu sürede 5 kez, 0157'ninki 4 kez, 0149, 0332 ve 0395'inki ikişer kez düşmüştü. Tarayıcı testi bütün uygulamayı çalıştırdığı için her kod değişikliği ona dokunmuş sayılıyor. Hatta yeniden deneme de az: 300 hatta 6 tane. "Aynı kodda" ölçütüyle ara sıra düşen testlerin çoğu görünmüyordu.

## Düşünülen diğer yollar

- **Hattı yeniden denemeye ayarlamak** (aynı kayıtta ikinci çalışma): kanıt kesin olurdu, ama hat ücretli ve 1–1,5 saat sürüyor. Hattın adımları bu kartın sınırı dışında.
- **Tarayıcı testinde de içe aktarma zincirine bakmak:** sayfa testi bütün uygulamayı çalıştırır, zincir bunu göstermez. Yanlış "sebepsiz" çok olurdu.
- **Yalnız iletideki hat numarasına bakmak:** düzeltmeler hattı her zaman anmıyor. Yeni yazılıp ilk hatta düşen test, kodu düzeltilince yanlış alarm verirdi. Test dosyasının değişmesi bu yüzden de iz sayılır.

## Sonuçları

- Ara sıra düşen testler listeye girer. Rapor her düşüşün türünü yazar ("düzeltilmeden geçti").
- Bedel: kodu düzelten, ama ne hattı ne test dosyasını anan bir kayıt yanlış alarm verebilir. Denetçi bu türde hattın günlüğüne bakarak karar verir.
- Bilinmeyen (git'te bulunamayan kayıt, pencerede ilk görülen test) düzeltilmiş sayılır. Sebepsiz düşüş az bulunsun, yanlış bulunmasın.
