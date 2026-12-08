-- Geri dönüş: geri alınabilir. Boş yeni alan; eski kod okumaz.
-- Kart 0459 (karar 0262): panelin karşılamasının hesaba ilk gösterildiği an. Var olan hesaplarda boştur: karşılama onlara bir sonraki girişte bir kez görünür (destek hesabı hariç).
ALTER TABLE "yoneticiler" ADD COLUMN "karsilama_goruldu" timestamp with time zone;
