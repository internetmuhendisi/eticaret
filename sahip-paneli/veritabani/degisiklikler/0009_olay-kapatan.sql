-- Geri dönüş: geri alınabilir. Eski kod kapatan alanını okumaz ve yazmaz; kapanmış olaylar değişmez (tetikleyici).
-- Kart 0443: olayı kim kapattı (panel ya da sunucu aracı).
ALTER TABLE "olaylar" ADD COLUMN "kapatan" text;--> statement-breakpoint
ALTER TABLE "olaylar" ADD CONSTRAINT "olaylar_kapatan" CHECK ("olaylar"."kapatan" is null or "olaylar"."kapatan" in ('panel', 'sunucu-araci'));