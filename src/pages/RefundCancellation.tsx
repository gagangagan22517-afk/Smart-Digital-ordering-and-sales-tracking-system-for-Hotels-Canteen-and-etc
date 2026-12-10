import { Link } from 'react-router-dom';
import { RefreshCw, ArrowLeft, UtensilsCrossed } from 'lucide-react';

export default function RefundCancellation() {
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
            <RefreshCw className="w-4 h-4" />
            <span>Order Policies · Redressal</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">Refund and Cancellation Policy</h1>
          <p className="text-xs text-[#6B7075] mt-1">Last updated: December 2026</p>
        </div>

        <div className="prose prose-sm text-[#4D5156] space-y-6 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">1. Order Cancellation Policy</h2>
            <p>
              Orders submitted through our platform are sent immediately to the kitchen for fresh preparation.
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Pending Orders:</strong> You may cancel your order before the kitchen status changes to &quot;Preparing&quot; by notifying the reception desk or waiter immediately.
              </li>
              <li>
                <strong>Preparing / Ready Orders:</strong> Once food preparation has commenced, orders cannot be cancelled as ingredients are freshly prepared per your specifications.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">2. Refund &amp; Replacement Policy</h2>
            <p>
              At AGM Hotel, we take utmost care in quality and hygiene. Refunds or item replacements are handled under the following circumstances:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>If an incorrect dish or missing item is delivered, we will promptly replace it or issue a full/partial refund.</li>
              <li>In case of verified quality grievances reported immediately upon service, our manager will review and issue appropriate resolution.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">3. Contact for Grievances</h2>
            <p>
              For any billing inquiries, refund requests, or feedback, please speak directly with our canteen counter or reception desk.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
