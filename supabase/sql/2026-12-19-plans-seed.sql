-- Seeds public.plans with the plans the product sells today.
-- Numbers verified against the live admin screen and the live pricing page on 2026-12-21:
--   monthly = price per month on monthly billing, yearly = the full-year price
--   credits = the monthly credit allowance; 30 credits per HD image, 40 per 2K, 90 per 4K
--   prices  = the local prices the owner sets himself for Saudi Arabia and Egypt
-- The blurbs quote the image counts those credits actually buy, so they must be recomputed
-- whenever a price or a credit cost changes (1200 credits once bought 40 images at the old
-- 30-credit rate; at today's numbers 1800 credits buy 60 HD images or 45 at 2K).
-- The features lists here are this seed's own copy of the plan bullets.
-- Re-runnable: rows are keyed by id and an existing row is left alone (on conflict do nothing),
-- so running it twice never duplicates a plan and never overwrites an edit made on the admin screen.

insert into public.plans (id, name, latin, blurb, monthly, yearly, currency, credits, features, featured, active, sort, prices)
values
  ('starter', 'المبتدئة', 'Starter', 'للتجربة: 150 رصيداً عند التسجيل، نحو 5 صور بجودة HD.', 0, 0, 'USD', 150,
   '["تنزيل بجودة HD","وضعيتان في الجلسة","خلفية واحدة","حفظ الصور 7 أيام","تصدير JPG"]'::jsonb, false, true, 1,
   '{}'::jsonb),
  ('pro', 'الاحترافية', 'Pro', 'الأكثر اختياراً: 1800 رصيد شهرياً، نحو 60 صورة HD أو 45 بدقة 2K.', 19, 171, 'USD', 1800,
   '["تنزيل بدقة حتى 2K","حتى 5 وضعيات في الجلسة","حتى لونين للخلفية","حفظ الصور 90 يوماً","صور بدون علامة مائية","تصدير PNG وJPG وWebP"]'::jsonb, true, true, 2,
   '{"SA":{"currency":"SAR","monthly":69,"yearly":621},"EG":{"currency":"EGP","monthly":699,"yearly":6710}}'::jsonb),
  ('business', 'الأعمال', 'Business', 'للكتالوجات الكبيرة: 6000 رصيد شهرياً، نحو 200 صورة HD أو 66 بدقة 4K.', 49, 441, 'USD', 6000,
   '["تنزيل بدقة 4K","التوليد بالجملة: كتالوج كامل دفعة واحدة","حتى 8 وضعيات في الجلسة","حتى 4 ألوان للخلفية","حفظ الصور سنة كاملة","ترحيل الرصيد غير المستخدم 30 يوماً","أولوية في المعالجة"]'::jsonb, false, true, 3,
   '{"SA":{"currency":"SAR","monthly":179,"yearly":1611},"EG":{"currency":"EGP","monthly":1899,"yearly":18230}}'::jsonb)
on conflict (id) do nothing;
