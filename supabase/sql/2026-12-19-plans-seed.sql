-- Seeds public.plans with the plans the product already sells.
-- Values come from src/data.ts (the plans array) and the pricing page in src/pages/marketing.tsx:
--   monthly = price per month on monthly billing
--   yearly  = price for a full year on yearly billing (the pricing page shows data.ts's per-month
--             figure multiplied by 12, e.g. Pro: 15 per month billed yearly = 180 a year)
--   currency USD, credits = the monthly credit allowance in units
-- Re-runnable: rows are keyed by id and an existing row is left alone (on conflict do nothing),
-- so running it twice never duplicates a plan and never overwrites an edit made on the admin screen.

insert into public.plans (id, name, latin, blurb, monthly, yearly, currency, credits, features, featured, active, sort)
values
  ('starter', 'المبتدئة', 'Starter', 'للتجربة: 150 رصيداً شهرياً، نحو 5 صور بجودة HD.', 0, 0, 'USD', 150,
   '["تنزيل بجودة HD","وضعيتان في الجلسة","خلفية واحدة","حفظ الصور 7 أيام","تصدير JPG"]'::jsonb, false, true, 1),
  ('pro', 'الاحترافية', 'Pro', 'الأكثر اختياراً: 1200 رصيداً شهرياً، نحو 40 صورة بدقة 2K.', 20, 180, 'USD', 1200,
   '["تنزيل بدقة حتى 2K","حتى 5 وضعيات في الجلسة","حتى لونين للخلفية","حفظ الصور 90 يوماً","صور بدون علامة مائية","تصدير PNG وJPG وWebP"]'::jsonb, true, true, 2),
  ('business', 'الأعمال', 'Business', 'للكتالوجات الكبيرة: 3000 رصيد شهرياً، نحو 100 صورة بدقة 4K.', 60, 480, 'USD', 3000,
   '["تنزيل بدقة 4K","التوليد بالجملة: كتالوج كامل دفعة واحدة","حتى 8 وضعيات في الجلسة","حتى 4 ألوان للخلفية","حفظ الصور سنة كاملة","ترحيل الرصيد غير المستخدم 30 يوماً","أولوية في المعالجة"]'::jsonb, false, true, 3)
on conflict (id) do nothing;
