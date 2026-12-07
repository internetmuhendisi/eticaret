-- Geri dönüş: geri alınabilir. Bekçilerin hata izleme sayımları (kart 0440); yeni tablo, eski kod onu okumaz.
CREATE TABLE "hata_sayimlari" (
	"yer" text NOT NULL,
	"an" timestamp with time zone NOT NULL,
	"toplam" bigint NOT NULL,
	"sorunlar" jsonb NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "hata_sayimlari_yer_an" ON "hata_sayimlari" USING btree ("yer","an");--> statement-breakpoint
CREATE INDEX "hata_sayimlari_an" ON "hata_sayimlari" USING btree ("an");
