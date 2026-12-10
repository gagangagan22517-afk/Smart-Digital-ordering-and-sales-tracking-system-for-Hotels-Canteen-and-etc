import { Link } from 'react-router-dom';
import { UtensilsCrossed, ArrowLeft } from 'lucide-react';

export default function AboutUs() {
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
          <p className="text-xs font-mono text-[#856414] uppercase tracking-wider mb-2">Good Food · Good Mood</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">About AGM Hotel</h1>
          <p className="text-xs text-[#6B7075] mt-1">Authentic culinary excellence and warm hospitality.</p>
        </div>

        <div className="prose prose-sm text-[#4D5156] space-y-6 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">Our Culinary Philosophy</h2>
            <p>
              AGM Hotel is renowned for serving freshly prepared, wholesome delicacies ranging from traditional ghee dosas and homestyle thalis to modern fast-food favorites, fragrant rice bowls, rich milkshakes, and evening snacks. Every dish is crafted with pristine ingredients, authentic spices, and unwavering commitment to hygiene.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">Modern Digital Canteen Experience</h2>
            <p>
              We combine traditional culinary heritage with state-of-the-art kitchen operations. Our direct table ordering, real-time kitchen tracking, and live order status updates ensure that your meals arrive piping hot and precisely prepared.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
