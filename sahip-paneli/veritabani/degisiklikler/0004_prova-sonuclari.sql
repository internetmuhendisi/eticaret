-- Geri dönüş: geri alınabilir. Prova sunucusunun sonuçları (kart 0411); eski kod tabloyu okumaz, bekçi yalnız ana sunucunun yedek kaydındaki provayı görür.
CREATE TABLE "prova_sonuclari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site" text NOT NULL,
	"yedek" text NOT NULL,
	"sonuc" text NOT NULL,
	"sebep" text NOT NULL,
	"ayrinti" jsonb NOT NULL,
	"sure_ms" integer NOT NULL,
	"an" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prova_sonuclari_sonuc" CHECK ("prova_sonuclari"."sonuc" in ('basarili', 'basarisiz'))
);
--> statement-breakpoint
CREATE INDEX "prova_sonuclari_site_an" ON "prova_sonuclari" USING btree ("site","an" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "prova_sonuclari_an" ON "prova_sonuclari" USING btree ("an");