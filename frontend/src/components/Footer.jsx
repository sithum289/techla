import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import TechlaLogo from './TechlaLogo';
import { fetchSettingsCached } from '../utils/storeCache';
import { parsePhoneNumbers, toTelHref } from '../utils/phoneHelpers';

export default function Footer() {
  const navigate = useNavigate();
  const [whatsappNum, setWhatsappNum] = useState('94756404100');
  const [hotlinePhone, setHotlinePhone] = useState('+94 75 640 4100');
  const [storeEmail, setStoreEmail] = useState('support@techla.lk');

  useEffect(() => {
    fetchSettingsCached()
      .then((data) => {
        if (data?.whatsappNumber) {
          setWhatsappNum(data.whatsappNumber.replace(/[^0-9]/g, ''));
        }
        if (data?.hotlinePhone) {
          setHotlinePhone(data.hotlinePhone);
        }
        if (data?.storeEmail) {
          setStoreEmail(data.storeEmail);
        }
      })
      .catch(() => {});
  }, []);

  const scrollToHomeSection = (sectionId) => (e) => {
    e.preventDefault();
    navigate('/');
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 120);
  };

  return (
    <footer className="bg-slate-950 dark:bg-[#03060d] border-t border-slate-800 dark:border-white/10 py-16 text-slate-400 text-xs transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800 dark:border-white/10">
          
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center gap-2.5 w-fit">
              <div className="w-10 h-10 rounded-lg bg-techla-500/20 border border-techla-500/40 flex items-center justify-center p-1 text-cyanGlow">
                <TechlaLogo className="w-full h-full" />
              </div>
              <span className="font-heading font-black text-xl text-white">
                TECH<span className="text-cyanGlow">LA</span> <span className="text-xs font-normal text-slate-400">(PVT) LTD</span>
              </span>
            </Link>
            <p className="text-slate-400 text-xs leading-relaxed max-w-sm">
              TECHLA (Pvt) Ltd is Sri Lanka's premier emerging technology enterprise, providing end-to-end IT services, enterprise networking, CCTV surveillance, and high-performance custom computer solutions.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="https://www.facebook.com/profile.php?id=61595394670629"
                target="_blank"
                rel="noopener noreferrer"
                title="TECHLA Official Facebook Page"
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-techla-500/20 text-slate-300 hover:text-cyanGlow border border-white/10 flex items-center justify-center transition-all"
              >
                <i className="fa-brands fa-facebook-f text-xs" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-white/5 hover:bg-techla-500/20 text-slate-300 hover:text-cyanGlow border border-white/10 flex items-center justify-center transition-all">
                <i className="fa-brands fa-instagram text-xs" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-white/5 hover:bg-techla-500/20 text-slate-300 hover:text-cyanGlow border border-white/10 flex items-center justify-center transition-all">
                <i className="fa-brands fa-linkedin-in text-xs" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-white/5 hover:bg-techla-500/20 text-slate-300 hover:text-cyanGlow border border-white/10 flex items-center justify-center transition-all">
                <i className="fa-brands fa-youtube text-xs" />
              </a>
            </div>
          </div>

          {/* Solutions Links */}
          <div className="space-y-3">
            <h4 className="font-heading text-sm font-bold text-white uppercase tracking-wider font-tech">Digital & IT Services</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link to="/it-solutions" className="hover:text-cyanGlow transition-colors">Web Page & Website Development</Link></li>
              <li><Link to="/it-solutions" className="hover:text-cyanGlow transition-colors">Custom POS & Inventory Software</Link></li>
              <li><Link to="/it-solutions" className="hover:text-cyanGlow transition-colors">Mobile App Development (Android/iOS)</Link></li>
              <li><Link to="/it-solutions" className="hover:text-cyanGlow transition-colors">Photo & Video Editing Production</Link></li>
              <li><Link to="/it-solutions" className="hover:text-cyanGlow transition-colors">Social Media Marketing & Meta Ads</Link></li>
              <li><Link to="/it-solutions" className="hover:text-cyanGlow transition-colors">CCTV Security & Smart Setup</Link></li>
            </ul>
          </div>

          {/* Smart Devices */}
          <div className="space-y-3">
            <h4 className="font-heading text-sm font-bold text-white uppercase tracking-wider font-tech">Smart Devices</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/catalog/smart-devices?sub=Laptops" className="hover:text-cyanGlow transition-colors">
                  Laptops
                </Link>
              </li>
              <li>
                <Link to="/catalog/smart-devices?sub=Mobile+Phones" className="hover:text-cyanGlow transition-colors">
                  Mobile Phones
                </Link>
              </li>
              <li>
                <Link to="/catalog/smart-devices?sub=Desktop+Full+Sets" className="hover:text-cyanGlow transition-colors">
                  Desktop Full Sets
                </Link>
              </li>
              <li>
                <Link to="/catalog/smart-devices?sub=Desktop+CPUs" className="hover:text-cyanGlow transition-colors">
                  Desktop CPUs
                </Link>
              </li>
              <li>
                <Link to="/catalog/smart-devices?sub=Smart+TVs+%26+Audio" className="hover:text-cyanGlow transition-colors">
                  Smart TV
                </Link>
              </li>
              <li>
                <Link to="/catalog/smart-devices" className="hover:text-cyanGlow transition-colors">
                  All Smart Devices
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Support */}
          <div className="space-y-3">
            <h4 className="font-heading text-sm font-bold text-white uppercase tracking-wider font-tech">Customer Support</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/contact" className="text-cyanGlow font-bold hover:text-white transition-colors inline-flex items-center gap-1.5">
                  <i className="fa-solid fa-headset text-[11px]" />
                  <span>Contact Us (All Numbers &amp; Support)</span>
                </Link>
              </li>
              <li><Link to="/track-order" className="hover:text-cyanGlow transition-colors">Track Your Order</Link></li>
              <li><a href={`https://wa.me/${whatsappNum}`} target="_blank" rel="noopener noreferrer" className="hover:text-cyanGlow transition-colors">Emergency WhatsApp</a></li>
              <li><a href="#about" onClick={scrollToHomeSection('about')} className="hover:text-cyanGlow transition-colors">About Us</a></li>
              <li><Link to="/contact" className="hover:text-cyanGlow transition-colors">Warranty &amp; RMA Policy</Link></li>
            </ul>
            <div className="pt-2 border-t border-white/10 space-y-1 text-[11px]">
              {parsePhoneNumbers(hotlinePhone).slice(0, 2).map((num, idx) => (
                <a
                  key={idx}
                  href={toTelHref(num)}
                  className="block text-slate-300 hover:text-cyanGlow transition-colors"
                >
                  <i className="fa-solid fa-phone text-[10px] mr-1.5 text-techla-400" />
                  {num}
                </a>
              ))}
              <a
                href={`mailto:${storeEmail}`}
                className="block text-slate-300 hover:text-cyanGlow transition-colors break-all"
              >
                <i className="fa-solid fa-envelope text-[10px] mr-1.5 text-techla-400" />
                {storeEmail}
              </a>
            </div>
          </div>

        </div>

        {/* Bottom Official Sister Platform Banner (Appears cleanly at the bottom on Mobile & Desktop) */}
        <div className="py-6 border-b border-slate-800 dark:border-white/10 flex flex-col items-start gap-3">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-white/75 mb-1">
              Official TECHLA (PVT) LTD Platform
            </div>
            <p className="text-[11px] text-slate-400">
              Explore Sri Lanka&apos;s trusted vehicle marketplace by TECHLA.
            </p>
          </div>
          <a
            href="https://techlavehicles.techla.lk"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 hover:border-white/30 text-white transition-all group w-full max-w-md"
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-heading font-normal text-base tracking-wide text-white">
                <span>TECHLA Vehicles</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white text-slate-950 leading-none">
                  NEW
                </span>
              </span>
              <span className="block text-[11px] font-medium text-white/85 mt-0.5">
                Buy &amp; Sell Cars, Bikes, Vans &amp; SUVs • techlavehicles.techla.lk ↗
              </span>
            </span>
          </a>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500">
          <p>&copy; 2026 TECHLA (PVT) LTD. All Rights Reserved. Registered in Sri Lanka.</p>
          <p className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>All Systems Operational &bull; High Reliability</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
