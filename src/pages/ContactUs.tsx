import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ArrowLeft, UtensilsCrossed } from 'lucide-react';

export default function ContactUs() {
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
          <p className="text-xs font-mono text-[#856414] uppercase tracking-wider mb-2">Get in Touch</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">Contact Us</h1>
          <p className="text-xs text-[#6B7075] mt-1">We are here to assist you with dine-in, parcel orders, and inquiries.</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E2E1DC] p-6 space-y-3">
            <Phone className="w-5 h-5 text-[#856414]" />
            <h3 className="font-semibold text-sm text-[#111315]">Reception Counter</h3>
            <p className="font-mono text-xs text-[#4D5156]">+91 98765 43210</p>
          </div>

          <div className="bg-white border border-[#E2E1DC] p-6 space-y-3">
            <Mail className="w-5 h-5 text-[#856414]" />
            <h3 className="font-semibold text-sm text-[#111315]">Support Email</h3>
            <p className="font-mono text-xs text-[#4D5156]">support@agmhotel.com</p>
          </div>

          <div className="bg-white border border-[#E2E1DC] p-6 space-y-3">
            <MapPin className="w-5 h-5 text-[#856414]" />
            <h3 className="font-semibold text-sm text-[#111315]">Location</h3>
            <p className="text-xs text-[#4D5156]">AGM Hotel &amp; Canteen Dining Hall, Main Street</p>
          </div>
        </div>
      </main>
    </div>
  );
}
