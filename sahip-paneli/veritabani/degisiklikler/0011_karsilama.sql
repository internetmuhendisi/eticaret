-- Geri dönüş: geri alınabilir. Boş yeni alan; eski kod okumaz.
-- Kart 0459: sahip paneli çekirdeğin yönetici tablosunu paylaşır (yoneticiler.karsilama_goruldu); sahip panelinde karşılama yoktur.
ALTER TABLE "yoneticiler" ADD COLUMN "karsilama_goruldu" timestamp with time zone;
