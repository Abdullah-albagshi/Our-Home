import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy · بيتنا" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-xl space-y-8 px-5 py-10 leading-relaxed">
      <section dir="ltr" lang="en" className="space-y-3">
        <h1 className="text-2xl font-semibold">Privacy policy</h1>
        <p>
          بيتنا (Our Home) is a private app for one family to share groceries, purchases, warranties, bills and to-dos.
        </p>
        <p>
          When you sign in with Google, the app receives your name, email address and profile picture. They are used
          only to create your account and show who added what to your household.
        </p>
        <p>
          Everything you enter is stored in the app&apos;s Supabase database and is visible only to members of your
          household. It is never sold or shared with anyone else, and no ads or trackers are used.
        </p>
        <p>To delete your account and its data, ask the app&apos;s owner.</p>
      </section>
      <section dir="rtl" lang="ar" className="space-y-3">
        <h2 className="text-2xl font-semibold">سياسة الخصوصية</h2>
        <p>بيتنا تطبيق خاص لعائلة واحدة لمشاركة قائمة المشتريات والمقتنيات والضمانات والفواتير والمهام.</p>
        <p>
          عند الدخول بحساب Google يحصل التطبيق على اسمك وبريدك الإلكتروني وصورتك، وتُستخدم فقط لإنشاء حسابك وإظهار من أضاف
          ماذا في بيتك.
        </p>
        <p>
          كل ما تدخله محفوظ في قاعدة بيانات التطبيق على Supabase ولا يراه إلا أفراد بيتك. لا نبيع بياناتك ولا نشاركها مع أحد،
          ولا توجد إعلانات أو أدوات تتبع.
        </p>
        <p>لحذف حسابك وبياناتك تواصل مع مالك التطبيق.</p>
      </section>
    </main>
  );
}
