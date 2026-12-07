# 0437 · Yayınlanmış sürümün parmak izi hatta denetlensin

## Amaç

2026-12-07'de kart 0436, sahip panelinin kaynağındaki bir tür tanımına alan ekledi (`sahip-paneli/sunucu-kayitlari.ts`). Çekirdeğin parmak izi bu yüzden değişti, oysa sürüm 0.96.0'da kaldı. Hat yeşil geçti. Hatayı ancak Örnek Mağaza'nın yayın kilidi yakaladı (karar 0205), yani kimlik gönderildikten ve hat çalıştıktan sonra. Bir ücretli hat ve bir yedek boşa gitti, güncelleme saatlerce gecikti.

Bu hata yazım anında ya da hatta yakalanmalı: yayınlanmış bir sürümün izine giren dosya, sürüm numarası artmadan değişmemeli.

## Olmazsa olmazlar

- Her sürümün yayınlandığı andaki parmak izi depoda bir yerde yazılı olur (örneğin sürümün okunur bilgisinde). İz yayından sonra yazılır, yazılan iz değişmez.
- Bir test, çalışan kaydın izini bu kaydın sürümü için yazılmış izle karşılaştırır. İz yazılmışsa ve farklıysa kırmızı olur. Mesaj, sürümün artırılmasını ya da değişikliğin izin dışına alınmasını söyler.
- Test, bozuk örnekleriyle denenir: izdeki bir dosya değişince kırmızı, iz dışındaki bir dosya (komut, belge) değişince yeşil.

## Sınırlar

- Karar 0205'in yayın kilidi kalır, bu kart onun yerine geçmez. Bu kart ikinci bir ağdır, daha erken yakalar.
- Parmak izinin kapsamı bu kartta değişmez.

## Bitti sayılır

- [ ] İzin yazıldığı yer ve yazılma anı karar kaydında.
- [ ] Hatta çalışan test, izin değiştiğini bozuk örnekleriyle yakalıyor.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
