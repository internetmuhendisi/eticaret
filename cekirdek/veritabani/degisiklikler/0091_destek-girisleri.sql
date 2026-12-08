-- Geri dönüş: geri alınabilir. Yeni tablo ve iki oturum tablosuna boş alan; eski kod ikisini de okumaz. Eski koda dönülünce destek girişi istenemez ve açık destek oturumunun kesin son anı uygulanmaz: oturum hareketsizlik sınırıyla kapanır.
-- Kart 0461 (karar 0261): destek girişleri ve oturumun kesin son anı.
CREATE TABLE "destek_girisleri" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"yonetici_kimligi" uuid NOT NULL,
	"neden" text NOT NULL,
	"anahtar_ozeti" text NOT NULL,
	"anahtar_bitis" timestamp with time zone NOT NULL,
	"olusturulma_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"giris_zamani" timestamp with time zone,
	"oturum_kimligi" uuid,
	"bitis" timestamp with time zone,
	CONSTRAINT "destek_girisleri_kullanim" CHECK (("destek_girisleri"."giris_zamani" is null) = ("destek_girisleri"."oturum_kimligi" is null) and ("destek_girisleri"."giris_zamani" is null) = ("destek_girisleri"."bitis" is null))
);
--> statement-breakpoint
ALTER TABLE "yonetici_oturumlari" ADD COLUMN "en_gec_bitis" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "musteri_oturumlari" ADD COLUMN "en_gec_bitis" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "destek_girisleri" ADD CONSTRAINT "destek_girisleri_yonetici_kimligi_yoneticiler_kimlik_fk" FOREIGN KEY ("yonetici_kimligi") REFERENCES "public"."yoneticiler"("kimlik") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "destek_girisleri" ADD CONSTRAINT "destek_girisleri_oturum_kimligi_yonetici_oturumlari_kimlik_fk" FOREIGN KEY ("oturum_kimligi") REFERENCES "public"."yonetici_oturumlari"("kimlik") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "destek_girisleri_anahtar" ON "destek_girisleri" USING btree ("anahtar_ozeti");--> statement-breakpoint
CREATE INDEX "destek_girisleri_giris" ON "destek_girisleri" USING btree ("giris_zamani");--> statement-breakpoint
CREATE INDEX "destek_girisleri_oturum" ON "destek_girisleri" USING btree ("oturum_kimligi");