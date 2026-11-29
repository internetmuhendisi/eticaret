-- Geri dönüş: geri alınabilir. Eski kod "ad" alanını okumaz ve yazmaz; alan boş kalır.
-- Kart 0350: mağaza sahibinin kurulumda hazırlanan davetinde ad (karar 0212); kabul formunda hazır gelir.
ALTER TABLE "yonetici_davetleri" ADD COLUMN "ad" text;
