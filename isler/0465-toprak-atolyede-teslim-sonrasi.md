# 0465 · Toprak Atölye'de teslim sonrasının yeni parçaları

## Amaç

Bölümün işi gerçek mağazada biter: bölümün çekirdek sürümüyle Toprak Atölye'nin mağaza sahibi karşılamayı, destek erişiminin ekranını ve "neler yeni" notunu görür; kurulumdan açık kalan altyapı hesabı kapanır ya da destek yoluna çevrilir; sınırlar gerçek mağazada yalnız okuyarak ölçülür.

Bölüm: Teslim (yirmi ikinci bölüm). Bölümün son işi. Önce bu bölümün öteki kartları bitmiş olmalı.

## Olmazsa olmazlar

- **Güncelleme.** Bölümün sürümü önce Örnek Mağaza'ya, sonra güncelleme saatinde (02.00–05.00) Toprak Atölye'ye `pnpm site-guncelle` ile; güncellemeden hemen önce kullanıcıdan ayrıca onay alınır.
- **Açık hesap.** Kurulumun ilk yöneticisi 2026-12-08'de kapatıldı (kart 0461). Güncellemeden sonra sitede altyapıya ait açık hesap kalmadığı yeniden ölçülür. Mağaza sahibinin hesabına dokunulmaz.
- **Mağaza sahibinin gözünden.** Panelde destek erişiminin ekranı ve "neler yeni" görünür. Karşılama mağaza sahibinin bir sonraki girişinde görünür; bunu mağaza sahibinin hesabıyla biz ölçmeyiz, kullanıcıya söylenir.
- **Sınırlar.** Kart 0460'ın ölçümünden gerçek mağazada yapılabilenler yalnız okuyarak (sahip panelinin ve öteki sitenin uçları mağazanın oturumu olmadan, kapının reddi).
- Sahip panelinde sitenin satırı ve destek erişiminin durumu doğru; `pnpm acilis-kontrolu` ve `pnpm sunucu-denetle --hizli` yeşil.

## Sınırlar

- Verisine, adresine ve müşterilerine dokunulmaz; sipariş ve e-posta gönderilmez.
- Kendi alan adına geçiş ve kapatma Toprak Atölye'de yapılmaz.

## Bitti sayılır

- [ ] Toprak Atölye bölümün sürümünde, gözlem temiz.
- [ ] Sitede altyapıya ait açık hesap kalmadığı güncellemeden sonra ölçüldü.
- [ ] Destek erişiminin ekranı ve "neler yeni" gerçek mağazada görüldü; sınırların ölçümü yeşil.

## Durum

yapılacak
