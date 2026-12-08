# 0455 · Panelde uzun e-posta dar ekranı taşırıyor

## Amaç

Uzun ve boşluksuz bir e-posta adresi, panelin Ekip listesini ve davet penceresini 375 px'te yana kaydırıyor. Hat 47941555370'te bir testin bıraktığı `saglik-<uuid>@ornek.test` hesapları bunu gösterdi (kart 0054'ün düzeltmesi testi temizledi, kusur yerinde). Gerçek bir yöneticinin ya da müşterinin e-postası da bu uzunlukta olabilir.

## Olmazsa olmazlar

- Ekip listesinde, kullanıcı ekranında ve davet penceresinde uzun e-posta satırda kırılır ya da kısaltılır, sayfa yana kaymaz.
- Aynı sorun panelin e-posta gösteren öteki yerlerinde aranır (müşteriler, siparişler, Hesabım).
- Tarayıcı testinde 60 harflik boşluksuz e-postayla 320 ve 375 px ölçülür; eski hâlde kırmızı.

## Sınırlar

- E-postanın saklanışı ve doğrulaması değişmez.

## Bitti sayılır

- [ ] Uzun e-posta panelin bulunan yerlerinde dar ekranı taşırmıyor.
- [ ] Tarayıcı testi var, eski hâlde kırmızı.

## Durum

yapılacak
