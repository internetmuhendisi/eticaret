# 0376 · Ayar formlarında sayfa açılınca odak kaydet çubuğunun yazısına gidiyor

## Amaç

Kart 0368'de ölçüldü (2026-11-30): ortak kaydet çubuğu (`KaydetCubugu`, `cekirdek/yonetim-paneli/form/panel-formu.tsx`) değişiklik yokken kapalıyken, sayfa açılır açılmaz odağı durum yazısına ("Değişiklik yok") veriyor. Kural kayıttan sonra kapanan düğmenin odağını kaybetmemek içindi (kart 0259); açılışta odak gövdedeyken de çalışıyor. Kargo, Mağaza bilgileri ve Yasal metin ekranlarında görüldü (tarayıcıda `document.activeElement`). Klavye kullanıcısı sayfanın başından değil çubuktan başlıyor, ekran okuyucu sayfa açılınca "Değişiklik yok" okuyabilir.

## Olmazsa olmazlar

- Sayfa açılınca odak çubuğa gitmez; yalnız Kaydet odaktayken kapanınca durum yazısına geçer.
- Çubuğu kullanan bütün ekranlarda tarayıcıda ölçülür; kuralın bozuk hâli testte kırmızı.

## Sınırlar

- Çubuğun görünüşü ve öteki davranışları değişmez.

## Bitti sayılır

- Kargo, Mağaza bilgileri ve Yasal metin ekranı açılınca odak gövdede (ya da sayfanın başında), çubukta değil; kayıttan sonra Kaydet kapanınca odak durum yazısında (kart 0259'un ölçümü yeşil).

## Durum

yapılacak
