-- Geri dönüş: geri alınabilir. Yeni tablolar (kart 0386): eski kod okumaz ve yazmaz; geri dönerken tablolar kalabilir, silinmeleri yalnız Trendyol eşleştirmesini kaybettirir.
CREATE TABLE "trendyol_deger_eslesmeleri" (
	"kategori" integer NOT NULL,
	"ozellik" integer NOT NULL,
	"magaza_degeri" text NOT NULL,
	"trendyol_deger" integer NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trendyol_kategori_eslesmeleri" (
	"kategori_kimligi" uuid PRIMARY KEY NOT NULL,
	"trendyol_kategori" integer NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trendyol_kategoriler" (
	"kimlik" integer PRIMARY KEY NOT NULL,
	"kayit_kimligi" uuid DEFAULT gen_random_uuid() NOT NULL,
	"ad" text NOT NULL,
	"ust_kimligi" integer,
	"yaprak" boolean NOT NULL,
	"yol" text NOT NULL,
	"arama_anahtari" text NOT NULL,
	"kalkma_zamani" timestamp with time zone,
	"ozellik_alinma_zamani" timestamp with time zone,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trendyol_kategoriler_kayit_kimligi_unique" UNIQUE("kayit_kimligi")
);
--> statement-breakpoint
CREATE TABLE "trendyol_marka_eslesmeleri" (
	"marka_kimligi" uuid PRIMARY KEY NOT NULL,
	"trendyol_marka" integer NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trendyol_markalar" (
	"kimlik" integer PRIMARY KEY NOT NULL,
	"ad" text NOT NULL,
	"arama_anahtari" text NOT NULL,
	"kalkma_zamani" timestamp with time zone,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trendyol_ozellik_degerleri" (
	"kategori" integer NOT NULL,
	"ozellik" integer NOT NULL,
	"deger" integer NOT NULL,
	"ad" text NOT NULL,
	"arama_anahtari" text NOT NULL,
	"kalkma_zamani" timestamp with time zone,
	CONSTRAINT "trendyol_ozellik_degerleri_kategori_ozellik_deger_pk" PRIMARY KEY("kategori","ozellik","deger")
);
--> statement-breakpoint
CREATE TABLE "trendyol_ozellik_eslesmeleri" (
	"kategori" integer NOT NULL,
	"ozellik" integer NOT NULL,
	"kaynak" text NOT NULL,
	"secenek_adi" text,
	"ozellik_kimligi" uuid,
	"sabit_deger" integer,
	"sabit_metin" text,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trendyol_ozellik_eslesmeleri_kategori_ozellik_pk" PRIMARY KEY("kategori","ozellik"),
	CONSTRAINT "trendyol_ozellik_eslesmeleri_kaynak" CHECK (("trendyol_ozellik_eslesmeleri"."kaynak" = 'secenek' and "trendyol_ozellik_eslesmeleri"."secenek_adi" is not null and "trendyol_ozellik_eslesmeleri"."ozellik_kimligi" is null and "trendyol_ozellik_eslesmeleri"."sabit_deger" is null and "trendyol_ozellik_eslesmeleri"."sabit_metin" is null)
        or ("trendyol_ozellik_eslesmeleri"."kaynak" = 'ozellik' and "trendyol_ozellik_eslesmeleri"."ozellik_kimligi" is not null and "trendyol_ozellik_eslesmeleri"."secenek_adi" is null and "trendyol_ozellik_eslesmeleri"."sabit_deger" is null and "trendyol_ozellik_eslesmeleri"."sabit_metin" is null)
        or ("trendyol_ozellik_eslesmeleri"."kaynak" = 'sabit' and "trendyol_ozellik_eslesmeleri"."secenek_adi" is null and "trendyol_ozellik_eslesmeleri"."ozellik_kimligi" is null and (("trendyol_ozellik_eslesmeleri"."sabit_deger" is null) <> ("trendyol_ozellik_eslesmeleri"."sabit_metin" is null))))
);
--> statement-breakpoint
CREATE TABLE "trendyol_ozellikleri" (
	"kategori" integer NOT NULL,
	"ozellik" integer NOT NULL,
	"ad" text NOT NULL,
	"zorunlu" boolean NOT NULL,
	"varyant" boolean NOT NULL,
	"ozel_deger" boolean NOT NULL,
	"coklu" boolean NOT NULL,
	"sira" integer NOT NULL,
	"kalkma_zamani" timestamp with time zone,
	CONSTRAINT "trendyol_ozellikleri_kategori_ozellik_pk" PRIMARY KEY("kategori","ozellik")
);
--> statement-breakpoint
CREATE TABLE "trendyol_urun_kategorileri" (
	"urun_kimligi" uuid PRIMARY KEY NOT NULL,
	"trendyol_kategori" integer NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trendyol_deger_eslesmeleri" ADD CONSTRAINT "trendyol_deger_eslesmeleri_ozellik" FOREIGN KEY ("kategori","ozellik") REFERENCES "public"."trendyol_ozellikleri"("kategori","ozellik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_kategori_eslesmeleri" ADD CONSTRAINT "trendyol_kategori_eslesmeleri_kategori_kimligi_kategoriler_kimlik_fk" FOREIGN KEY ("kategori_kimligi") REFERENCES "public"."kategoriler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_kategori_eslesmeleri" ADD CONSTRAINT "trendyol_kategori_eslesmeleri_trendyol_kategori_trendyol_kategoriler_kimlik_fk" FOREIGN KEY ("trendyol_kategori") REFERENCES "public"."trendyol_kategoriler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_marka_eslesmeleri" ADD CONSTRAINT "trendyol_marka_eslesmeleri_marka_kimligi_markalar_kimlik_fk" FOREIGN KEY ("marka_kimligi") REFERENCES "public"."markalar"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_marka_eslesmeleri" ADD CONSTRAINT "trendyol_marka_eslesmeleri_trendyol_marka_trendyol_markalar_kimlik_fk" FOREIGN KEY ("trendyol_marka") REFERENCES "public"."trendyol_markalar"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_ozellik_degerleri" ADD CONSTRAINT "trendyol_ozellik_degerleri_ozellik" FOREIGN KEY ("kategori","ozellik") REFERENCES "public"."trendyol_ozellikleri"("kategori","ozellik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_ozellik_eslesmeleri" ADD CONSTRAINT "trendyol_ozellik_eslesmeleri_ozellik_kimligi_ozellikler_kimlik_fk" FOREIGN KEY ("ozellik_kimligi") REFERENCES "public"."ozellikler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_ozellik_eslesmeleri" ADD CONSTRAINT "trendyol_ozellik_eslesmeleri_ozellik" FOREIGN KEY ("kategori","ozellik") REFERENCES "public"."trendyol_ozellikleri"("kategori","ozellik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_ozellikleri" ADD CONSTRAINT "trendyol_ozellikleri_kategori_trendyol_kategoriler_kimlik_fk" FOREIGN KEY ("kategori") REFERENCES "public"."trendyol_kategoriler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_urun_kategorileri" ADD CONSTRAINT "trendyol_urun_kategorileri_urun_kimligi_urunler_kimlik_fk" FOREIGN KEY ("urun_kimligi") REFERENCES "public"."urunler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trendyol_urun_kategorileri" ADD CONSTRAINT "trendyol_urun_kategorileri_trendyol_kategori_trendyol_kategoriler_kimlik_fk" FOREIGN KEY ("trendyol_kategori") REFERENCES "public"."trendyol_kategoriler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trendyol_deger_eslesmeleri_deger" ON "trendyol_deger_eslesmeleri" USING btree ("kategori","ozellik",lower(translate("magaza_degeri", 'İIı', 'iii')));--> statement-breakpoint
CREATE INDEX "trendyol_ozellik_degerleri_ad" ON "trendyol_ozellik_degerleri" USING btree ("kategori","ozellik",lower(translate("ad", 'İIı', 'iii')));