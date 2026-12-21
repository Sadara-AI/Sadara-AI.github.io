/* English for the demo data in src/data.ts.
   data.ts stays Arabic: its values are also keys (garment categories and model ids reach the
   generate function, statuses and groups drive filters). Short values are translated through
   EN_DICT, looked up by the Arabic text: t(model.name). Long content has parallel English lists. */
import type { Faq, Plan, Post } from './data'

/** Arabic data value -> English. Read by t() in src/i18n.tsx when no English is given inline. */
export const EN_DICT: Record<string, string> = {
  // model names
  'ليان': 'Layan',
  'مريم': 'Maryam',
  'هيا': 'Haya',
  'دانة': 'Dana',
  'نور': 'Noor',
  'فيصل': 'Faisal',
  'عمر': 'Omar',
  'جنى': 'Jana',
  'يوسف': 'Yousef',
  'خالد': 'Khalid',
  'سارة': 'Sara',
  'أمل': 'Amal',
  'رزان': 'Razan',

  // countries
  'السعودية': 'Saudi Arabia',
  'مصر': 'Egypt',
  'الكويت': 'Kuwait',
  'الإمارات': 'UAE',
  'الأردن': 'Jordan',
  'قطر': 'Qatar',
  'البحرين': 'Bahrain',

  // heights
  '172 سم': '172 cm',
  '168 سم': '168 cm',
  '174 سم': '174 cm',
  '175 سم': '175 cm',
  '165 سم': '165 cm',
  '176 سم': '176 cm',
  '178 سم': '178 cm',
  '115 سم': '115 cm',
  '128 سم': '128 cm',
  '180 سم': '180 cm',
  '158 سم': '158 cm',
  '166 سم': '166 cm',

  // model notes
  'فساتين سهرة وساتان': 'Evening and satin dresses',
  'عبايات وأزياء محتشمة': 'Abayas and modest wear',
  'كتان وأطقم صيفية': 'Linen and summer sets',
  'مخمل وإطلالات مسائية': 'Velvet and evening looks',
  'ملابس رياضية وأداء': 'Sportswear and activewear',
  'أثواب وبشوت': 'Thobes and bishts',
  'تيشيرتات وبولو': 'T-shirts and polos',
  'فساتين بناتي 6-9 سنوات': "Girls' dresses, ages 6-9",
  'ملابس أولاد 7-10 سنوات': "Boys' clothing, ages 7-10",
  'أثواب رسمية وشماغ': 'Formal thobes and shemagh',
  'أزياء الفتيات بالحجاب 13-15 سنة': "Girls' hijab fashion, ages 13-15",
  'عبايات يومية وأزياء محتشمة': 'Everyday abayas and modest wear',
  'عبايات وأزياء محتشمة بالنقاب': 'Abayas and modest wear with a niqab',

  // model groups and filter values
  'الكل': 'All',
  'نساء': 'Women',
  'رجال': 'Men',
  'أطفال': 'Kids',

  // look titles
  'إطلالة حجرية دافئة': 'Warm stone look',
  'إطلالة خارجية نهارية': 'Daytime outdoor look',
  'إطلالة ساتان': 'Satin look',
  'إطلالة رجالية': "Men's look",
  'إطلالة رملية': 'Desert look',
  'إطلالة مسائية': 'Evening look',
  'إطلالة رياضية': 'Sporty look',
  'إطلالة أطفال': "Kids' look",
  'إطلالة محتشمة': 'Modest look',

  // look backgrounds (those not already among the studio backgrounds below)
  'خلفية حجرية': 'Stone backdrop',

  // garments and product names
  'عباية سوداء مطرزة': 'Embroidered black abaya',
  'فستان ساتان كريمي': 'Cream satin dress',
  'بولو بيكيه زيتي': 'Olive piqué polo',
  'طقم كتان بيج': 'Beige linen set',
  'فستان مخمل عنّابي': 'Burgundy velvet dress',
  'طقم رياضي رمادي': 'Grey tracksuit',
  'تيشيرت أطفال': "Kids' T-shirt",
  'طقم تراكوتا': 'Terracotta set',
  'فستان ساتان بحمالات': 'Satin slip dress',

  // look tags
  'الأكثر استخداماً': 'Most used',

  // product statuses
  'جاهز': 'Ready',
  'قيد الإنشاء': 'In progress',
  'مسودة': 'Draft',

  // garment / product categories
  'عبايات': 'Abayas',
  'فساتين': 'Dresses',
  'بولو': 'Polos',
  'تيشيرتات': 'T-shirts',
  'قمصان': 'Shirts',
  'أطقم': 'Sets',
  'بناطيل': 'Trousers',
  'جاكيتات': 'Jackets',
  'تنانير': 'Skirts',

  // poses (keys sent to generate; translate only for display)
  'وقفة مسترخية': 'Relaxed stance',
  'يد على الخصر': 'Hand on hip',
  'سير أمامي': 'Walking forward',
  'التفاف جانبي': 'Side turn',
  'جلوس': 'Seated',
  'كادر قريب': 'Close-up',
  'سيلفي يغطي الوجه': 'Selfie, face hidden',
  'سيلفي بجانب الوجه': 'Selfie beside the face',
  'تصوير الإطلالة بالجوال': 'Outfit photo with phone',

  // backgrounds (keys sent to generate; translate only for display)
  'استوديو رمادي': 'Grey studio',
  'أبيض نظيف': 'Clean white',
  'استوديو بيج': 'Beige studio',
  'استوديو داكن': 'Dark studio',
  'حجر طبيعي': 'Natural stone',
  'جدة التاريخية': 'Historic Jeddah',
  'جدار طيني': 'Mud-brick wall',
  'العُلا': 'AlUla',
  'كثبان رملية': 'Sand dunes',
  'كورنيش البحر': 'Seaside corniche',
  'مزرعة نخيل': 'Palm farm',
  'شارع نهاري': 'Daytime street',
  'جدار خرساني': 'Concrete wall',
  'بهو فندق': 'Hotel lobby',
  'مجلس عصري': 'Modern majlis',
  'مقهى': 'Café',
  'متجر أزياء': 'Fashion boutique',
  'صالة رياضية': 'Gym',

  // background kinds
  'استوديو': 'Studio',
  'خارجي': 'Outdoor',
  'داخلي': 'Indoor',

  // quality notes and image shapes in the studio wizard
  'مناسبة للمعاينة والسوشيال': 'Good for previews and social media',
  'الأنسب لصفحة المنتج': 'Best for product pages',
  'للطباعة والتكبير': 'For print and large sizes',
  'كتالوج': 'Catalog',
  'منشور': 'Post',
  'مربع': 'Square',
  'طولي': 'Tall',
  'ستوري': 'Story',
  'عريض': 'Wide',
  'صفحة المنتج في أغلب المتاجر': 'The product page in most stores',
  'منشورات إنستغرام وفيسبوك': 'Instagram and Facebook posts',
  'شبكة المنتجات والإعلانات': 'Product grids and ads',
  'بنترست والبانرات الطولية': 'Pinterest and tall banners',
  'ستوري وريلز وتيك توك': 'Stories, Reels and TikTok',
  'غلاف المتجر والبانرات': 'Store cover and banners',

  // product sources (workspace)
  'شوبيفاي': 'Shopify',
  'سلة': 'Salla',
  'يدوي': 'Manual',
  'تجريبي': 'Demo',

  // plan names
  'المجانية': 'Free',
  'المبتدئة': 'Starter',
  'الاحترافية': 'Pro',
  'الأعمال': 'Business',

  // what's new tags
  'جديد': 'New',
  'تحسين': 'Improved',
}

/** Same order and length as faqs in data.ts. */
export const faqsEn: Faq[] = [
  {
    q: 'What do I need to get started?',
    a: 'One clear photo of the product. A flat-lay shot on a white background or a photo of the product on a mannequin is enough. Back, detail and logo shots are optional, but they help keep embroidery and prints accurate.',
    group: 'Getting started',
  },
  {
    q: 'Are the models real people?',
    a: 'No. Every model is fully generated inside Sadara Studio and does not represent any real person. That is why you can use them commercially on your product pages and in your ads without model releases or image-rights contracts.',
    group: 'Product',
  },
  {
    q: 'Does the model look the same from one image to the next?',
    a: 'Yes. Once you choose and lock a model, the studio keeps their facial features, skin tone, hair and build the same in every image, even when you change the pose, framing or background.',
    group: 'Product',
  },
  {
    q: 'How are credits counted?',
    a: 'An HD image uses 30 credits, a 2K image 40 and a 4K image 90. Regenerating because of a faulty result is free, and the credits go back to your account automatically.',
    group: 'Account and billing',
  },
  {
    q: 'Can I change my plan later?',
    a: 'Yes. You can upgrade or downgrade at any time from the plan page. An upgrade takes effect immediately; a downgrade starts with the next billing cycle.',
    group: 'Account and billing',
  },
  {
    q: 'Do I own the images?',
    a: 'Yes. The images you generate are yours, and you can use them commercially in your store, your ads and on social media, with no credit line, and we never add a watermark on any plan.',
    group: 'Usage',
  },
  {
    q: 'Does it work with Salla and Shopify?',
    a: 'Yes. The Sadara app for Salla stores lets you choose products from inside your Salla dashboard, create images and send them straight back to the product. For Shopify, use the import from your store link.',
    group: 'Integrations',
  },
  {
    q: 'What if an image comes out inaccurate?',
    a: 'Send your feedback from inside the same session. We regenerate it without charging credits, and if the problem keeps happening with a particular product, share the original photo with our support team so we can find the cause.',
    group: 'Quality',
  },
  {
    q: 'How long does a session take?',
    a: 'Each image takes 20 to 40 seconds. A session of 6 looks for one product usually takes less than four minutes.',
    group: 'Product',
  },
  {
    q: 'Can I delete my images and my account?',
    a: 'Yes. You can delete any image from the gallery, and delete your whole account from the settings page. Deleting the account removes your original photos and results within 30 days.',
    group: 'Usage',
  },
]

/** Same slugs and order as posts in data.ts. */
export const postsEn: Post[] = [
  {
    slug: 'how-to-prepare-product-photos',
    title: 'How to prepare a product photo for the best result',
    excerpt: 'Four simple rules for your original photo that make a big difference to the accuracy of the final result.',
    date: '12 December 2026',
    reading: '5 min read',
    body: [
      { p: 'A good result starts with the original photo. You do not need a studio or professional lighting, but four things make the difference between a clean result and one you have to redo.' },
      { h: '1. Keep the whole product in the frame' },
      { p: 'Leave a little space around the product on every side. If the sleeves or edges are cut off, the model has to guess the missing part, and it may change the shape of the cut.' },
      { h: '2. A plain background and clear contrast' },
      { p: 'A white or light grey background is enough. A light product on a light background loses its edges, and so does a dark product on a dark background.' },
      { h: '3. Iron it before you shoot' },
      { p: 'Wrinkles in the original photo carry over into the result. A quick press saves you from having to regenerate.' },
      { h: '4. Photograph the back and the details if you can' },
      { p: 'Extra photos of the back, the zip and the embroidery help the studio keep the fine details that customers zoom in on before they buy.' },
    ],
  },
  {
    slug: 'cost-of-a-catalog-shoot',
    title: 'What does a catalog photo shoot really cost?',
    excerpt: 'A simple calculation for thirty products: the studio, the model, the photographer, the editing and the time.',
    date: '3 December 2026',
    reading: '6 min read',
    body: [
      { p: 'When a store owner asks us whether it is worth it, we ask them to add up four numbers: the studio day, the model fee, the photographer fee and the editing hours. The total is usually higher than they expect.' },
      { h: 'What shows up on the invoice' },
      { list: ['Booking the studio or the location', 'The model, and sometimes more than one', 'The photographer and an assistant', 'Make-up and spare outfits', 'Editing the photos and preparing the sizes'] },
      { h: 'What does not show up on the invoice' },
      { p: 'Time. Thirty products mean a full day of shooting, then two days of editing, then more waiting before the pages are ready. A product that arrives late waits for next month\'s shoot.' },
      { p: 'That is why we do not compare ourselves on the price of a photo, but on the price of the time you get back on the same day.' },
    ],
  },
  {
    slug: 'visual-identity-for-online-stores',
    title: 'Why every product in your store needs one consistent look',
    excerpt: 'The same background, the same model and one framing: three things that make a store look like a brand, not a page of products.',
    date: '24 November 2026',
    reading: '4 min read',
    body: [
      { p: 'Customers do not read the product description first; they look at the grid. If every photo has a different background, a different model and different lighting, their brain reads it as an open market, not a single store.' },
      { h: 'The three elements' },
      { list: ['One or two models for the whole brand', 'One or two backgrounds, chosen once and kept', 'One framing: the same distance and the same height'] },
      { p: 'In Sadara Studio you can lock these elements in "Store identity", so they apply automatically to every new product you add, without choosing from scratch again.' },
    ],
  },
]

/** English text for plans, by plan id; numbers and ids come from data.ts. */
export const plansEn: Record<string, Pick<Plan, 'name' | 'blurb' | 'credits' | 'features'>> = {
  starter: {
    name: 'Starter',
    blurb: 'To try it out: 150 credits when you sign up, about 5 images in HD.',
    credits: '150 credits when you sign up (about 5 images)',
    features: [
      'HD quality',
      'Up to 2 poses per session',
      'Every model and background',
      'JPG, PNG and WebP downloads',
      'No watermark',
    ],
  },
  pro: {
    name: 'Pro',
    blurb: 'Most popular: 1800 credits a month, about 60 HD images or 45 in 2K.',
    credits: '1800 credits a month (about 60 images)',
    features: [
      'HD and 2K quality',
      'Up to 5 poses per session',
      'Every model and background',
      'Upload up to 20 product photos at once',
      'Import products from Shopify',
      'JPG, PNG and WebP downloads',
    ],
  },
  business: {
    name: 'Business',
    blurb: 'For large catalogs: 6000 credits a month, about 200 HD images or 66 in 4K.',
    credits: '6000 credits a month (about 200 standard images or 66 in 4K)',
    features: [
      'HD, 2K and 4K quality',
      'Every pose in a session',
      'Every model and background',
      'Upload up to 20 product photos at once',
      'Import products from Shopify',
      'JPG, PNG and WebP downloads',
    ],
  },
}

/** Same order and length as stats in data.ts. */
export const statsEn: { n: string; l: string }[] = [
  { n: '12', l: 'models' },
  { n: '9', l: 'ready-made poses' },
  { n: '18', l: 'studio and outdoor backgrounds' },
  { n: '30 sec', l: 'average time per image' },
]

/** Same order and length as whatsNew in data.ts. */
export const whatsNewEn: { date: string; title: string; body: string; tag: string }[] = [
  { date: '12 December 2026', title: 'Store identity', body: 'Lock the model, background and framing once, and apply them to every new product automatically.', tag: 'New' },
  { date: '8 December 2026', title: 'Import a whole catalog', body: 'Paste your store link to bring in all its products with their photos, then choose which of them to photograph.', tag: 'Improved' },
  { date: '28 November 2026', title: 'Invisible mannequin', body: 'Turn mannequin photos into clean flat shots on a white background, ready for the product page.', tag: 'New' },
  { date: '19 November 2026', title: '4K quality on the Business plan', body: '4K downloads suited to billboards and print, alongside 2K on the Pro plan.', tag: 'Improved' },
  { date: '6 November 2026', title: 'The Sadara app for Salla', body: 'Choose products from inside your Salla dashboard, then create images and send them back to the product without leaving your store.', tag: 'New' },
]
