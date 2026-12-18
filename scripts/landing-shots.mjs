// Screenshots of the app with demo data, for the signed-out landing page (public/landing).
// 1. NEXT_PUBLIC_SUPABASE_URL=https://x.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next dev
// 2. node scripts/landing-shots.mjs <en|ar> <outdir> [home,groceries,...]   (needs Playwright)
// 3. Resize the PNGs to 585px wide WebP as public/landing/<screen>-<locale>.webp.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const locale = process.argv[2] || 'en', out = process.argv[3] || 'landing-shots';
mkdirSync(out, { recursive: true });
const H = 'hh-1', U1 = 'u-1', U2 = 'u-2';
const ar = locale === 'ar';
const T = (en, a) => (ar ? a : en);
const iso = (d) => new Date(Date.UTC(2026, 11, 18 + d, 9)).toISOString();
const day = (d) => iso(d).slice(0, 10);
const base = { household_id: H, created_by: U1, created_at: iso(-3) };
const g = (i, name, cat, extra = {}) => ({ ...base, id: 'g' + i, name, quantity: 1, unit: null, category: cat, note: null, checked: false, price: null, added_by: i % 2 ? U2 : U1, checked_by: null, checked_at: null, archived_at: null, priority: 'normal', brand: null, photo_path: null, ...extra });
const data = {
  households: [{ id: H, name: T('Our home', 'بيتنا'), join_code: 'ABC123', currency: 'SAR' }],
  members: [
    { household_id: H, user_id: U1, display_name: T('Abdullah', 'عبدالله'), avatar_path: null },
    { household_id: H, user_id: U2, display_name: T('Sara', 'سارة'), avatar_path: null },
  ],
  grocery_items: [
    g(1, T('Milk', 'حليب'), 'dairy', { quantity: 2, brand: T('Almarai', 'المراعي'), priority: 'urgent' }),
    g(2, T('Eggs', 'بيض'), 'dairy', { quantity: 30 }),
    g(3, T('Tomatoes', 'طماطم'), 'produce', { note: T('Ripe ones', 'ناضجة') }),
    g(4, T('Basmati rice', 'رز بسمتي'), 'pantry', { brand: T('Abu Kass', 'أبو كاس') }),
    g(5, T('Chicken', 'دجاج'), 'meat', { quantity: 2, brand: T('Al Watania', 'الوطنية') }),
    g(6, T('Bread', 'خبز'), 'bakery'),
    g(7, T('Laban', 'لبن'), 'dairy', { checked: true, price: 6.5, checked_by: U2, checked_at: iso(0) }),
  ],
  todos: [
    { ...base, id: 't1', title: T('Pay the electricity bill', 'دفع فاتورة الكهرباء'), notes: null, due_date: day(0), assignee: U1, priority: 'urgent', remind_offsets: [0], done: false, done_by: null, done_at: null },
    { ...base, id: 't2', title: T('Book AC maintenance', 'حجز صيانة المكيف'), notes: null, due_date: day(2), assignee: U2, priority: 'normal', remind_offsets: [1], done: false, done_by: null, done_at: null },
    { ...base, id: 't3', title: T('Pick up dry cleaning', 'استلام الملابس من المغسلة'), notes: null, due_date: day(1), assignee: null, priority: 'normal', remind_offsets: [], done: false, done_by: null, done_at: null },
    { ...base, id: 't4', title: T('Renew car insurance', 'تجديد تأمين السيارة'), notes: null, due_date: day(9), assignee: U1, priority: 'low', remind_offsets: [7], done: false, done_by: null, done_at: null },
    { ...base, id: 't5', title: T('Water the plants', 'سقي النباتات'), notes: null, due_date: day(-1), assignee: U2, priority: 'normal', remind_offsets: [], done: true, done_by: U2, done_at: iso(-1) },
  ],
  purchases: [
    { ...base, id: 'p1', title: T('Weekly groceries', 'مقاضي الأسبوع'), store: T('Panda', 'بنده'), purchased_on: day(-1), amount: 386.75, currency: 'SAR', category: 'Groceries', notes: null, source: 'manual', external_ref: null, location_name: null, latitude: null, longitude: null },
    { ...base, id: 'p2', title: T('Coffee', 'قهوة'), store: 'Barns', purchased_on: day(0), amount: 18, currency: 'SAR', category: 'Food', notes: null, source: 'apple_pay', external_ref: 'x', location_name: null, latitude: null, longitude: null },
    { ...base, id: 'p3', title: T('Air fryer', 'قلاية هوائية'), store: 'Extra', purchased_on: day(-6), amount: 449, currency: 'SAR', category: 'Electronics', notes: null, source: 'manual', external_ref: null, location_name: null, latitude: null, longitude: null },
    { ...base, id: 'p4', title: T('Pharmacy', 'صيدلية'), store: T('Nahdi', 'النهدي'), purchased_on: day(-8), amount: 64.5, currency: 'SAR', category: 'Pharmacy', notes: null, source: 'apple_pay', external_ref: 'y', location_name: null, latitude: null, longitude: null },
    { ...base, id: 'p5', title: T('Fuel', 'بنزين'), store: 'Aldrees', purchased_on: day(-10), amount: 120, currency: 'SAR', category: 'Fuel', notes: null, source: 'manual', external_ref: null, location_name: null, latitude: null, longitude: null },
  ],
  warranties: [
    { ...base, id: 'w1', purchase_id: 'p3', product: T('Air fryer', 'قلاية هوائية'), brand: 'Philips', serial_number: null, start_date: day(-6), duration_months: 24, end_date: day(724), provider: 'Extra', notes: null, remind_offsets: [30] },
    { ...base, id: 'w2', purchase_id: null, product: T('Washing machine', 'غسالة'), brand: 'LG', serial_number: null, start_date: day(-340), duration_months: 12, end_date: day(25), provider: 'SACO', notes: null, remind_offsets: [30] },
    { ...base, id: 'w3', purchase_id: null, product: 'iPhone', brand: 'Apple', serial_number: null, start_date: day(-200), duration_months: 24, end_date: day(530), provider: 'Jarir', notes: null, remind_offsets: [30] },
  ],
  bills: [
    { ...base, id: 'b1', name: T('Internet', 'الإنترنت'), provider: 'STC', category: 'utilities', amount: 299, cycle: 'monthly', next_due: day(3), last_paid: null, notes: null, active: true, remind_offsets: [1] },
    { ...base, id: 'b2', name: T('Netflix', 'نتفليكس'), provider: null, category: 'subscriptions', amount: 45, cycle: 'monthly', next_due: day(6), last_paid: null, notes: null, active: true, remind_offsets: [1] },
  ],
  maintenance_tasks: [
    { ...base, id: 'm1', title: T('Clean AC filters', 'تنظيف فلاتر المكيف'), area: null, every_count: 3, every_unit: 'month', last_done: day(-80), next_due: day(10), notes: null, remind_offsets: [] },
  ],
  budgets: [{ ...base, id: 'bu1', category: null, monthly_amount: 4000 }],
  documents: [
    { ...base, id: 'd1', title: T('Passport', 'جواز السفر'), kind: 'passport', holder: T('Sara', 'سارة'), number: null, issue_date: null, expiry_date: day(40), remind_days: 30, remind_offsets: [30], notes: null },
  ],
  chat_messages: [].concat([
    { id: 'c1', household_id: H, sender: U2, body: T('Can you get milk on the way home?', 'ممكن تجيب حليب وانت راجع؟'), image_path: null, grocery_id: null, todo_id: null, ref_label: null, needs_approval: false, approval: null, approved_by: null, approved_at: null, created_at: iso(-0.05) },
    { id: 'c2', household_id: H, sender: U1, body: T('Sure, added it to the list 👍', 'أكيد، أضفته للقائمة 👍'), image_path: null, grocery_id: null, todo_id: null, ref_label: null, needs_approval: false, approval: null, approved_by: null, approved_at: null, created_at: iso(-0.04) },
    { id: 'c3', household_id: H, sender: U2, body: null, image_path: null, grocery_id: 'g4', todo_id: null, ref_label: T('Basmati rice', 'رز بسمتي'), needs_approval: true, approval: null, approved_by: null, approved_at: null, created_at: iso(-0.03) },
    { id: 'c4', household_id: H, sender: U1, body: T('Approved. Getting the 5kg one.', 'تمام، باخذ الكيس ٥ كيلو.'), image_path: null, grocery_id: null, todo_id: null, ref_label: null, needs_approval: false, approval: null, approved_by: null, approved_at: null, created_at: iso(-0.02) },
  ]).reverse(),
  chat_reads: [{ household_id: H, user_id: U1, last_read_at: iso(1) }, { household_id: H, user_id: U2, last_read_at: iso(1) }],
};
const session = { access_token: 'x', token_type: 'bearer', expires_in: 360000, expires_at: 4102444800, refresh_token: 'r', user: { id: U1, aud: 'authenticated', email: 'demo@example.com', user_metadata: { full_name: 'Demo' }, app_metadata: {} } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: ar ? 'ar-SA' : 'en-US', timezoneId: 'Asia/Riyadh' });
  await ctx.addInitScript(([s, loc]) => {
    localStorage.setItem('sb-x-auth-token', JSON.stringify(s));
    localStorage.setItem('locale', loc);
  }, [session, locale]);
  await ctx.route('https://x.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.pathname.startsWith('/auth/')) return route.fulfill({ json: u.pathname.includes('user') ? session.user : session });
    if (u.pathname.startsWith('/storage/')) return route.fulfill({ status: 404, body: '' });
    const m = u.pathname.match(/\/rest\/v1\/([a-z_]+)/);
    if (!m) return route.fulfill({ json: [] });
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.fulfill({ status: 201, json: [] });
    let rows = data[m[1]] || [];
    if (m[1] === 'members' && (u.searchParams.get('select') || '').includes('households')) rows = { ...data.members[0], households: data.households[0] };
    const single = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
    if (single && Array.isArray(rows)) rows = rows[0] ?? null;
    return route.fulfill({ json: rows, headers: { 'content-range': `0-${Array.isArray(rows) ? rows.length : 1}/*` } });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', e.message));
  const pages = (process.argv[4] || 'home,groceries,todos,purchases,warranties,chat').split(',');
  for (const p of pages) {
    await page.goto('http://localhost:3000/' + p, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    await page.waitForTimeout(1500);
    await page.keyboard.press('Escape').catch(() => {});
    await page.screenshot({ path: `${out}/${p}.png` });
    console.log('shot', p);
  }
  await browser.close();
})();
