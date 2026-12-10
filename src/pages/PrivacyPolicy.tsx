import { Link } from 'react-router-dom';
import { Shield, ArrowLeft, UtensilsCrossed } from 'lucide-react';

export default function PrivacyPolicy() {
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
            <Shield className="w-4 h-4" />
            <span>DPDP Act Compliance · Data Protection</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">Privacy Policy</h1>
          <p className="text-xs text-[#6B7075] mt-1">Effective Date: December 2026</p>
        </div>

        <div className="prose prose-sm text-[#4D5156] space-y-6 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">1. Overview &amp; Commitment</h2>
            <p>
              AGM Hotel (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) operates this canteen ordering and hospitality platform. We are committed to protecting your personal data in strict compliance with the Digital Personal Data Protection (DPDP) Act. This policy outlines how we collect, use, and protect your information when you place orders at our hotel or canteen.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">2. What Important Data We Collect</h2>
            <p>
              In accordance with data minimization principles, we only collect essential data required to process your food orders and provide table service:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Table number or takeaway/parcel designation.</li>
              <li>Order items, quantities, spice preferences, and add-on selections.</li>
              <li>Optional staff authentication details (name, email, encrypted credentials) if you are logging into staff consoles.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">3. Purpose of Processing &amp; Consent</h2>
            <p>
              Your data is processed strictly for fulfilling your food orders, communicating order status updates via real-time sockets, and kitchen preparation. By placing an order or using our system, you provide explicit consent for such processing under the DPDP Act.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">4. Data Security &amp; Retention</h2>
            <p>
              We implement robust technical and organizational security measures (including secure HTTPS transmission, password hashing, and encrypted database connections) to safeguard your data. Order records are retained only as long as necessary for dining operations, accounting, and compliance.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl text-[#111315]">5. Your Rights as a Data Principal</h2>
            <p>
              Under the DPDP Act, you have the right to request access to your personal data, request correction of inaccurate data, or request erasure of your data when no longer required for dining operations. You may contact our support desk for any data privacy requests.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
