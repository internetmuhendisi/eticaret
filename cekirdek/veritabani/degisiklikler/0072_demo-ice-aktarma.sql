-- Geri dönüş: geri alınabilir. Eski kod yeni tabloyu ve sütunu kullanmaz; sütunlar boş başlar.
-- Kart 0347: demo içe aktarmaları ve aktarılan kayıtların örnek işareti (karar 0204, 0208).
CREATE TABLE "demo_ice_aktarmalari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"demo" text NOT NULL,
	"ornek_veri" boolean NOT NULL,
	"tema" text,
	"durum" text NOT NULL,
	"hata" text,
	"isteyen" uuid NOT NULL,
	"onceki_duzen_surumu" integer,
	"onceki_tema_surumu" integer,
	"duzen_surumu" integer,
	"istek_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"bitis_zamani" timestamp with time zone,
	"geri_alinma_zamani" timestamp with time zone,
	CONSTRAINT "demo_ice_aktarmalari_durum" CHECK ("demo_ice_aktarmalari"."durum" in ('bekliyor', 'calisiyor', 'tamamlandi', 'basarisiz', 'geri-alindi'))
);
--> statement-breakpoint
ALTER TABLE "etiketler" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "blog_kategorileri" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "blog_yazilari" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "sabit_sayfalar" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "kuponlar" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "kategoriler" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "markalar" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "menuler" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "ozellikler" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "urunler" ADD COLUMN "ice_aktarma_kimligi" uuid;--> statement-breakpoint
ALTER TABLE "etiketler" ADD CONSTRAINT "etiketler_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_kategorileri" ADD CONSTRAINT "blog_kategorileri_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_yazilari" ADD CONSTRAINT "blog_yazilari_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sabit_sayfalar" ADD CONSTRAINT "sabit_sayfalar_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kuponlar" ADD CONSTRAINT "kuponlar_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kategoriler" ADD CONSTRAINT "kategoriler_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "markalar" ADD CONSTRAINT "markalar_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menuler" ADD CONSTRAINT "menuler_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ozellikler" ADD CONSTRAINT "ozellikler_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "urunler" ADD CONSTRAINT "urunler_ice_aktarma_kimligi_demo_ice_aktarmalari_kimlik_fk" FOREIGN KEY ("ice_aktarma_kimligi") REFERENCES "public"."demo_ice_aktarmalari"("kimlik") ON DELETE restrict ON UPDATE no action;