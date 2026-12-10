import { Link } from 'react-router-dom';
import { FileText, ArrowLeft, UtensilsCrossed } from 'lucide-react';

export default function TermsConditions() {
  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] pb-20">
      <header className="bg-white border-b border-[#E2E1DC] px-6 lg:px-10 py-4 flex items-center justify-between">
        <Link to="/order" className="font-serif text-xl font-semibold flex items-center gap-2">
          <UtensilsCrossed className="w-4 h-4 text-[#856414]" />
          <span>AGM Hotel</span>
        </Link>
        <Link
          to="/order"
          className="text-xs font-medium text-[#4D5156] hover:text-[#111315] flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Menu</span>
        </Link>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 space-y-8">
        <div className="border-b border-[#E2E1DC] pb-6">
          <div className="flex items-center gap-2 text-xs font-mono text-[#856414] mb-2">
            <FileText className="w-4 h-4" />
            <span>Hospitality Guidelines · User Agreement</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">Terms and Conditions</h1>
          <p className="text-xs text-[#6B7075] mt-1">Last updated: December 2026</p>
        </div>

        <div className="prose prose-sm text-[#4D5156] space-y-6 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">1. Acceptance of Terms</h2>
            <p>
              By accessing the AGM Hotel digital menu, placing food orders, or utilizing our canteen services, you agree to abide by these Terms and Conditions. If you do not agree, please refrain from using our platform.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">2. Ordering &amp; Preparation</h2>
            <p>
              All orders placed via our platform are transmitted directly to the kitchen display system. Once an order enters the &quot;Preparing&quot; stage, modifications or cancellations are subject to kitchen approval. Estimated preparation times are indicative and may vary during peak hours.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">3. Pricing &amp; Payments</h2>
            <p>
              Prices listed on our menu include applicable taxes and add-ons as selected. We reserve the right to modify menu prices or item availability without prior notice. Payment is settled at the hotel counter or via accepted canteen payment methods upon order completion.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">4. User Conduct</h2>
            <p>
              Users agree to use our digital ordering platform lawfully and respectfully. Any fraudulent order placement, misuse of table calls, or unauthorized access to staff panels will result in immediate suspension of dining privileges.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
