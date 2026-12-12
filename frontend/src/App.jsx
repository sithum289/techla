import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
  useLocation,
  useParams,
} from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ShopHero from './components/ShopHero';
import QuickNavCards from './components/QuickNavCards';
import LivePartsMarquee from './components/LivePartsMarquee';
import CategoryBar from './components/CategoryBar';
import HardwareStore from './components/HardwareStore';
import CustomSourcingSection from './components/CustomSourcingSection';
import SolutionsBanner from './components/SolutionsBanner';
import AboutPvtLtd from './components/AboutPvtLtd';
import ContactForm from './components/ContactForm';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import WhatsAppFloating from './components/WhatsAppFloating';
import BackgroundCanvas from './components/BackgroundCanvas';
import AuthModal from './components/AuthModal';
import AdminDashboard from './components/AdminDashboard';
import OrderTrackingPage from './components/OrderTrackingPage';
import ContactUsPage from './components/ContactUsPage';
import { DEFAULT_STORE_CARDS, findStoreCard } from './constants/storeCards';
import {
  getCachedStoreCards,
  fetchStoreCardsCached,
  fetchProductsCached,
  fetchBannersCached,
} from './utils/storeCache';

const SLUG_TO_CATEGORY = {
  'smart-devices': 'Smart Devices',
  'smart-accessories': 'Smart Accessories',
  'home-appliances': 'Home Appliances',
};

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function StoreLayout({ children, searchQuery, onSearchChange, onSelectCategory }) {
  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-[#050813] text-slate-900 dark:text-slate-100 font-sans selection:bg-techla-500 selection:text-white overflow-x-hidden transition-colors duration-300 flex flex-col">
      {/* Dynamic Network Canvas */}
      <BackgroundCanvas />

      {/* Navigation with Sense.lk Style Mega Dropdown */}
      <Navbar
        onSearchChange={onSearchChange}
        searchQuery={searchQuery}
        onSelectCategory={onSelectCategory}
      />

      {/* Sliding Order Tray */}
      <CartDrawer />

      {/* Main Container - Padded below fixed Navbar so content is NEVER clipped */}
      <div className="pt-[64px] sm:pt-[108px] flex-1">
        <main className="relative">{children}</main>
      </div>

      {/* Footer */}
      <Footer />

      {/* Floating Speed Contact Bubble */}
      <WhatsAppFloating />
    </div>
  );
}

function HomePage({ storeCards, onSelectCategory }) {
  return (
    <>
      {/* 1. Buying & Selling Hero Banner (Visible on both Mobile & Desktop) */}
      <ShopHero />

      {/* 2. Quick Navigation 4-Card Grid (Smart Devices, Smart Accessories, Home Appliances, IT Solutions) */}
      <QuickNavCards storeCards={storeCards} onSelectCategory={onSelectCategory} />

      {/* 3. Live Verified Product Ticker */}
      <LivePartsMarquee />

      {/* 4. Custom Sourcing Form */}
      <CustomSourcingSection />

      {/* 5. Direct Inquiry / Get In Touch Form */}
      <ContactForm />

      {/* 6. About Pvt Ltd & Warranty Assurance */}
      <AboutPvtLtd />
    </>
  );
}

function CatalogPage({ activeCategory, setActiveCategory, searchQuery, setSearchQuery, storeCards }) {
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const activeCard = categorySlug ? findStoreCard(storeCards, categorySlug) : null;

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const subParam = params.get('sub');
    if (subParam) {
      setActiveCategory(subParam);
    } else if (categorySlug) {
      const mapped = SLUG_TO_CATEGORY[categorySlug] || decodeURIComponent(categorySlug);
      setActiveCategory(mapped);
    }
  }, [categorySlug, location.search, setActiveCategory]);

  const quickTabs = [
    { id: 'all', label: 'All Products', icon: 'fa-layer-group', path: '/catalog', slug: null },
    { id: 'Smart Devices', label: 'Smart Devices', icon: 'fa-mobile-screen-button', path: '/catalog/smart-devices', slug: 'smart-devices' },
    { id: 'Smart Accessories', label: 'Smart Accessories', icon: 'fa-headphones-simple', path: '/catalog/smart-accessories', slug: 'smart-accessories' },
    { id: 'Home Appliances', label: 'Home Appliances', icon: 'fa-blender', path: '/catalog/home-appliances', slug: 'home-appliances' },
  ];

  return (
    <div className="bg-slate-50 dark:bg-[#050813] min-h-[70vh]">
      {/* Top Navigation Strip for Catalog Page */}
      <div className="bg-white dark:bg-[#071126] border-b border-slate-200 dark:border-white/10 py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-all"
          >
            <i className="fa-solid fa-arrow-left text-xs" />
            <span>Back to Home</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
            {quickTabs.map((tab) => {
              const isActive = tab.slug
                ? categorySlug === tab.slug
                : !categorySlug;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (setSearchQuery) setSearchQuery('');
                    setActiveCategory(tab.id);
                    navigate(tab.path);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                    isActive
                      ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon} text-[10px]`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <Link
              to="/it-solutions"
              className="px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-600 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all"
            >
              <i className="fa-solid fa-laptop-code text-[10px]" />
              <span>IT Solutions</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Dynamic Subcategory Selector Bar (Synced live with Admin's 3 Store Cards!) */}
      <CategoryBar
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        storeCards={storeCards}
        activeCard={activeCard}
      />

      {/* Full Store Catalog with Left Filter Sidebar */}
      <HardwareStore
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        searchQuery={searchQuery}
        storeCards={storeCards}
        activeCard={activeCard}
      />
    </div>
  );
}

function ITSolutionsPage() {
  return (
    <div className="bg-slate-50 dark:bg-[#050813] min-h-[70vh]">
      {/* Top Navigation Strip for IT Solutions Page */}
      <div className="bg-white dark:bg-[#071126] border-b border-slate-200 dark:border-white/10 py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-all"
          >
            <i className="fa-solid fa-arrow-left text-xs" />
            <span>Back to Home</span>
          </Link>

          <Link
            to="/catalog"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white text-xs font-bold transition-all shadow-sm"
          >
            <i className="fa-solid fa-store text-xs" />
            <span>Browse Store Catalog</span>
          </Link>
        </div>
      </div>

      {/* Dedicated Digital & IT Solutions Showcase */}
      <SolutionsBanner />

      {/* Direct Consultation / Inquiry Form */}
      <ContactForm />
    </div>
  );
}

function StoreRoutes() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [storeCards, setStoreCards] = useState(
    () => getCachedStoreCards() || DEFAULT_STORE_CARDS
  );
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    fetchStoreCardsCached()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setStoreCards(data);
        }
      })
      .catch(() => {});
    // Silently pre-warm products & hero banners cache so home & catalog load instantaneously!
    fetchProductsCached().catch(() => {});
    fetchBannersCached().catch(() => {});
  }, [location.pathname]);

  const handleSelectCategory = (catId, shouldNavigate = true) => {
    setActiveCategory(catId);
    setSearchQuery('');
    if (shouldNavigate) {
      if (catId === 'Smart Devices') {
        navigate('/catalog/smart-devices');
      } else if (catId === 'Smart Accessories') {
        navigate('/catalog/smart-accessories');
      } else if (catId === 'Home Appliances') {
        navigate('/catalog/home-appliances');
      } else {
        navigate('/catalog');
      }
    }
  };

  const handleSearchChange = (query) => {
    setSearchQuery(query);
    if (query && query.trim()) {
      setActiveCategory('all');
      if (!location.pathname.startsWith('/catalog')) {
        navigate('/catalog');
      }
    }
  };

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <HomePage storeCards={storeCards} onSelectCategory={handleSelectCategory} />
            </StoreLayout>
          }
        />
        <Route
          path="/catalog"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <CatalogPage
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                storeCards={storeCards}
              />
            </StoreLayout>
          }
        />
        <Route
          path="/catalog/:categorySlug"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <CatalogPage
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                storeCards={storeCards}
              />
            </StoreLayout>
          }
        />
        <Route
          path="/it-solutions"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <ITSolutionsPage />
            </StoreLayout>
          }
        />
        <Route
          path="/track-order"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <OrderTrackingPage />
            </StoreLayout>
          }
        />
        <Route
          path="/my-orders"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <OrderTrackingPage />
            </StoreLayout>
          }
        />
        <Route
          path="/contact"
          element={
            <StoreLayout
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectCategory={handleSelectCategory}
            >
              <ContactUsPage />
            </StoreLayout>
          }
        />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          {/* Universal Auth Popup Modal */}
          <AuthModal />
          <StoreRoutes />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
