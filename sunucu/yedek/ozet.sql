-- Veritabanının tablo özeti (kart 0024, karar 0037; tek yer kart 0363, karar 0240): her tablo için ad, satır sayısı
-- ve içeriğin özeti, satır başına "<ad>|<satır>|<md5>". Sitenin kendi kullanıcısıyla çalışır (karar 0206). Prova
-- yedeği açtığı kutuda bunu çalıştırır; gece yedeği aynı dosyayı yedeğin anlık görüntüsünde çalıştırır.
\set ON_ERROR_STOP on
SELECT format('SELECT %L, count(*), md5(coalesce(string_agg(t::text, %L ORDER BY t::text), %L)) FROM %I.%I t', table_schema || '.' || table_name, '|', '', table_schema, table_name)
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema') AND table_type = 'BASE TABLE'
ORDER BY 1 \gexec
