import { Link } from 'react-router-dom';
import { Tag, ArrowLeft, UtensilsCrossed } from 'lucide-react';

export default function PricingInfo() {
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
            <Tag className="w-4 h-4" />
            <span>Transparent Pricing · Canteen Menu</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">Pricing &amp; Rates</h1>
          <p className="text-xs text-[#6B7075] mt-1">Affordable, high-quality meals with transparent pricing.</p>
        </div>

        <div className="prose prose-sm text-[#4D5156] space-y-6 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">1. Menu Item Pricing</h2>
            <p>
              All dishes on our menu are priced affordably, ranging from ₹30 for beverages and snacks to ₹250 for special thalis and pizzas. Prices are clearly displayed next to each item on the guest menu.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">2. Add-on &amp; Customization Pricing</h2>
            <p>
              Optional add-ons (such as extra ghee at ₹25, extra butter at ₹20, cheese at ₹30, or extra sambar at ₹20) feature transparent additional charges shown when customizing your order.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">3. Taxes &amp; Parcel Packaging</h2>
            <p>
              Prices include applicable canteen service rates. Optional airtight parcel containers incur a nominal packaging fee of ₹10 when selected.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
