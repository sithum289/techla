import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { STORE_CATEGORIES } from '../constants/categories';
import { DEFAULT_STORE_CARDS, productBelongsToCard, findCardForSubcategory } from '../constants/storeCards';
import { API_BASE_URL } from '../constants/api';
import { isPositiveNumber, isNonNegativeInt, isValidPassword } from '../utils/validators';
import { invalidateClientCache } from '../utils/storeCache';
import QuotationModal from './QuotationModal';
import AdminMarketingHub from './AdminMarketingHub';
import AdminWhatsAppAI from './AdminWhatsAppAI';
import Admin2FASecurity from './Admin2FASecurity';
import OfficialApprovalEmailCard from './OfficialApprovalEmailCard';
import AdminContactDirectoryCard from './AdminContactDirectoryCard';
import { compressAndOptimizeImage } from '../utils/imageOptimizer';
import { parsePhoneNumbers, joinPhoneList } from '../utils/phoneHelpers';
import { getBankBrandMeta } from '../utils/bankBrandHelper';

export default function AdminDashboard() {
  const { user, token, isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('products'); // 'products' | 'banners' | 'categories' | 'orders' | 'users' | 'quotation' | 'settings'
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [storeCards, setStoreCards] = useState(DEFAULT_STORE_CARDS);
  const [cardNewSubInputs, setCardNewSubInputs] = useState({});
  const [savingCardKey, setSavingCardKey] = useState(null);
  const [selectedFormCardKey, setSelectedFormCardKey] = useState('smart-devices');
  const [selectedFilterCardKey, setSelectedFilterCardKey] = useState('all');
  const [adminSearchQuery, setAdminSearchQuery] = useState('');

  // Hero Banners (Singer.lk Style Seasonal Carousel) State
  const [heroBanners, setHeroBanners] = useState([]);
  const [showDefaultBannerSlide, setShowDefaultBannerSlide] = useState(false);
  const [savingBanners, setSavingBanners] = useState(false);
  const [bannerMsg, setBannerMsg] = useState({ type: '', text: '' });
  const [editingBannerId, setEditingBannerId] = useState(null);
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerImage, setNewBannerImage] = useState('');
  const [newBannerMobileImage, setNewBannerMobileImage] = useState('');
  const [newBannerLinkUrl, setNewBannerLinkUrl] = useState('/catalog');
  const [compressingBanner, setCompressingBanner] = useState(false);
  const [compressingMobileBanner, setCompressingMobileBanner] = useState(false);

  // Orders Filter & Reviews Moderation State
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderSourceFilter, setOrderSourceFilter] = useState('ALL'); // 'ALL' | 'WHATSAPP_AI' | 'WEBSITE'
  const [previewSlipUrl, setPreviewSlipUrl] = useState('');
  const isWhatsAppAiOrder = (o) => /whatsapp\s*ai\s*order/i.test(String(o?.notes || ''));
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewStatusFilter, setReviewStatusFilter] = useState('ALL');
  const [updatingReviewId, setUpdatingReviewId] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');

  // Category Manager State
  const [editingCategory, setEditingCategory] = useState(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [categoryFormData, setCategoryFormData] = useState({
    name: '',
    icon: 'fa-layer-group',
    columns: [
      { title: 'ACCESSORIES', items: [] },
      { title: 'MAIN ITEMS', items: [] },
      { title: 'BRAND MODELS', items: [] },
    ],
  });
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [activeColIndex, setActiveColIndex] = useState(0);
  const [newSubItemInput, setNewSubItemInput] = useState('');

  // Admin Custom Quotation Builder State
  const [quoteItems, setQuoteItems] = useState([]);
  const [quoteCustomerName, setQuoteCustomerName] = useState('');
  const [quoteCompanyName, setQuoteCompanyName] = useState('');
  const [quotePhone, setQuotePhone] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quoteAddress, setQuoteAddress] = useState('');
  const [quoteCustomDiscount, setQuoteCustomDiscount] = useState(0);
  const [selectedProductToAdd, setSelectedProductToAdd] = useState('');
  const [customItemTitle, setCustomItemTitle] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemQty, setCustomItemQty] = useState(1);
  const [customItemWarranty, setCustomItemWarranty] = useState('1 Year Agent Warranty');
  const [isAdminQuotationModalOpen, setIsAdminQuotationModalOpen] = useState(false);

  // New Product Form State
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productFormError, setProductFormError] = useState('');
  const [compressingImage, setCompressingImage] = useState(false);
  const [compressingGallery, setCompressingGallery] = useState(false);
  const [compressingVariantIdx, setCompressingVariantIdx] = useState(null);
  const [imageCompressionInfo, setImageCompressionInfo] = useState(null);

  // Settings & Security State
  const [siteSettings, setSiteSettings] = useState({
    hotlinePhone: '+94 77 123 4567',
    whatsappNumber: '94771234567',
    storeEmail: 'support@techla.lk',
    noticeBanner: 'Island-wide Cash on Delivery | Direct Authorized Agent Barcode Warranty | Showroom Pickup Available',
    showroomAddress: 'No. 13/6, Nugapitiya, Matale',
    bankName: 'Commercial Bank of Ceylon',
    accountName: 'TECHLA (PVT) LTD',
    accountNumber: '100012345678',
    branchName: 'Kollupitiya Branch',
    bankQrCodeUrl: '',
    kokoEnabled: true,
    kokoInstructions: 'Pay in 3 interest-free installments with Koko. Send transaction confirmation to WhatsApp.',
    helaPayEnabled: true,
    helaPayInstructions: 'Scan HelaPay / LankaQR with any Sri Lankan banking app (Commercial, Sampath, BOC, FriMi) to pay instantly.',
  });
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [hotlineList, setHotlineList] = useState(['+94 77 123 4567']);
  const [paymentHotlineList, setPaymentHotlineList] = useState(['+94 75 640 4100']);
  const [bankAccountsList, setBankAccountsList] = useState([
    {
      id: 'bank-1',
      bankName: '',
      branchName: '',
      accountName: '',
      accountNumber: '',
      qrImageUrl: '',
      bankLogoUrl: '',
    },
  ]);
  const [uploadingBankQrIdx, setUploadingBankQrIdx] = useState(null);
  const [uploadingBankLogoIdx, setUploadingBankLogoIdx] = useState(null);
  const [paymentOptions, setPaymentOptions] = useState({
    cod: true,
    bank: true,
    koko: true,
    helapay: true,
  });
  const [deliverySettings, setDeliverySettings] = useState({
    showDeliveryCharges: true,
    couriers: [
      { id: 'courier-pronto', name: 'Pronto Lanka', charge: 550, eta: '1–3 Working Days', enabled: true },
      { id: 'courier-koombiyo', name: 'Koombiyo Delivery', charge: 500, eta: '1–3 Working Days', enabled: true },
    ],
  });

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [passwordLoading, setPasswordLoading] = useState(false);

  const initialForm = {
    title: '',
    itemCode: '',
    category: 'Mobile Phones',
    brand: '',
    price: '',
    originalPrice: '',
    discount: '',
    stock: 10,
    inStock: true,
    condition: 'Brand New (Official Warranty)',
    image: '',
    images: [],
    imagesInput: '',
    variants: [],
    description: '',
    featured: false,
  };

  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      navigate('/');
    }
  }, [user, isAdmin, authLoading, navigate]);

  useEffect(() => {
    if (token && isAdmin) {
      fetchOrders();
      fetchProducts();
      fetchSettings();
      fetchCategories();
      fetchStoreCards();
      fetchHeroBanners();
      fetchReviewsAdmin();
      fetchUsers();
    }
  }, [token, isAdmin]);

  const fetchReviewsAdmin = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/reviews/admin`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setReviewsList(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch reviews:', err);
    }
  };

  const handleUpdateReviewStatus = async (reviewId, newStatus) => {
    setUpdatingReviewId(reviewId);
    try {
      const res = await fetch(`${API_BASE_URL}/reviews/${reviewId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        invalidateClientCache('ratings-summary');
        await fetchReviewsAdmin();
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to update review status');
      }
    } catch (err) {
      console.error('Update review status error:', err);
    } finally {
      setUpdatingReviewId(null);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Delete this customer review permanently?')) return;
    setUpdatingReviewId(reviewId);
    try {
      const res = await fetch(`${API_BASE_URL}/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        invalidateClientCache('ratings-summary');
        await fetchReviewsAdmin();
      }
    } catch (err) {
      console.error('Delete review error:', err);
    } finally {
      setUpdatingReviewId(null);
    }
  };

  const getOrderStatusBadge = (status) => {
    const map = {
      PENDING: {
        label: 'Pending',
        icon: 'fa-clock',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      },
      CONFIRMED: {
        label: 'Confirmed',
        icon: 'fa-circle-check',
        cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      },
      PROCESSING: {
        label: 'Processing',
        icon: 'fa-gears',
        cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
      },
      SHIPPED: {
        label: 'Shipped',
        icon: 'fa-truck-fast',
        cls: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
      },
      DELIVERED: {
        label: 'Delivered / Completed',
        icon: 'fa-box-open',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      },
      CANCELLED: {
        label: 'Cancelled',
        icon: 'fa-circle-xmark',
        cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      },
    };
    return map[status] || map.PENDING;
  };

  const buildOrderWhatsAppMessage = (order) => {
    const shortId = order.id.slice(0, 8).toUpperCase();
    const origin = window.location.origin || 'https://techla.lk';
    const cleanPhoneParam = String(order.customerPhone || '').replace(/\s+/g, '');
    const trackUrl = `${origin}/track-order?orderId=${shortId}&phone=${encodeURIComponent(cleanPhoneParam)}`;

    const rawName = String(order.customerName || 'Customer').trim();
    const customerDisplayName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const itemsSummary = (order.items || [])
      .map((i) => `${i.quantity}x ${i.title}`)
      .join(', ');
    const totalFormatted = `LKR ${Number(order.totalAmount || 0).toLocaleString()}`;

    const statusDescriptions = {
      PENDING: 'Pending Confirmation',
      CONFIRMED: 'Order Confirmed',
      PROCESSING: 'Processing & Packing',
      SHIPPED: 'Shipped / Out for Delivery',
      DELIVERED: 'Delivered / Completed',
      CANCELLED: 'Cancelled',
    };
    const friendlyStatus = statusDescriptions[order.status] || order.status;

    const lines =
      order.status === 'DELIVERED'
        ? [
            'TECHLA (PVT) LTD - Order Delivered',
            '',
            `Dear ${customerDisplayName},`,
            'Thank you for shopping with TECHLA.LK! Your order has been delivered.',
            '',
            `Order ID: #${shortId}`,
            ...(itemsSummary ? [`Item: ${itemsSummary}`] : []),
            `Total: ${totalFormatted}`,
            `Status: ${friendlyStatus}`,
            '',
            'Please share your 1-5 Star Rating & Review here:',
            trackUrl,
            '',
            'Thank you,',
            'TECHLA.LK',
          ]
        : [
            'TECHLA (PVT) LTD - Order Status Update',
            '',
            `Dear ${customerDisplayName},`,
            '',
            `Order ID: #${shortId}`,
            ...(itemsSummary ? [`Item: ${itemsSummary}`] : []),
            `Total: ${totalFormatted}`,
            `Status: ${friendlyStatus}`,
            '',
            'Track your order live here:',
            trackUrl,
            '',
            'Thank you,',
            'TECHLA.LK',
          ];

    return lines.join('\r\n');
  };

  const sendWhatsAppOrderUpdate = (order) => {
    const rawDigits = String(order.customerPhone || '').replace(/\D/g, '');
    const waPhone = rawDigits.startsWith('0')
      ? `94${rawDigits.slice(1)}`
      : rawDigits.startsWith('94')
      ? rawDigits
      : `94${rawDigits}`;

    const rawMsg = buildOrderWhatsAppMessage(order);
    const isMobile = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent || '');
    const waBase = isMobile ? 'https://api.whatsapp.com/send' : 'https://web.whatsapp.com/send';

    // Also copy formatted multi-line text to clipboard as instant backup
    navigator.clipboard?.writeText(rawMsg).catch(() => {});

    window.open(
      `${waBase}?phone=${waPhone}&text=${encodeURIComponent(rawMsg)}`,
      '_blank'
    );
  };

  const fetchHeroBanners = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/categories/banners`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setHeroBanners(data);
          setShowDefaultBannerSlide(false);
        } else if (data && typeof data === 'object') {
          setHeroBanners(Array.isArray(data.banners) ? data.banners : []);
          setShowDefaultBannerSlide(Boolean(data.showDefaultSlide));
        }
      }
    } catch (err) {
      console.error('Failed to fetch hero banners:', err);
    }
  };

  const saveBannersToServer = async (nextBanners, nextShowDefault, successText = 'Hero banners saved!') => {
    setSavingBanners(true);
    setBannerMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/categories/banners`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          banners: nextBanners,
          showDefaultSlide: nextShowDefault,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        setHeroBanners(Array.isArray(saved.banners) ? saved.banners : nextBanners);
        setShowDefaultBannerSlide(Boolean(saved.showDefaultSlide));
        invalidateClientCache('banners');
        setBannerMsg({ type: 'success', text: successText });
        return true;
      } else {
        const errData = await res.json().catch(() => ({}));
        setBannerMsg({ type: 'error', text: errData.error || 'Failed to save banners' });
        return false;
      }
    } catch (err) {
      console.error('Save hero banners error:', err);
      setBannerMsg({ type: 'error', text: 'Network error while saving hero banners.' });
      return false;
    } finally {
      setSavingBanners(false);
    }
  };

  const handleDesktopBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingBanner(true);
    setBannerMsg({ type: '', text: '' });
    try {
      const optimized = await compressAndOptimizeImage(file, 1920, 700, 0.82, 140);
      setNewBannerImage(optimized.dataUrl);
      setBannerMsg({
        type: 'success',
        text: `Desktop banner optimized (${optimized.originalSizeKB}KB → ${optimized.compressedSizeKB}KB WebP)`,
      });
    } catch (err) {
      console.error('Banner optimization error:', err);
      setBannerMsg({ type: 'error', text: 'Failed to optimize banner image. Please try another file.' });
    } finally {
      setCompressingBanner(false);
      e.target.value = '';
    }
  };

  const handleMobileBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingMobileBanner(true);
    setBannerMsg({ type: '', text: '' });
    try {
      const optimized = await compressAndOptimizeImage(file, 960, 600, 0.8, 85);
      setNewBannerMobileImage(optimized.dataUrl);
      setBannerMsg({
        type: 'success',
        text: `Mobile banner optimized (${optimized.originalSizeKB}KB → ${optimized.compressedSizeKB}KB WebP)`,
      });
    } catch (err) {
      console.error('Mobile banner optimization error:', err);
      setBannerMsg({ type: 'error', text: 'Failed to optimize mobile banner image.' });
    } finally {
      setCompressingMobileBanner(false);
      e.target.value = '';
    }
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setNewBannerTitle('');
    setNewBannerImage('');
    setNewBannerMobileImage('');
    setNewBannerLinkUrl('/catalog');
  };

  const handleBannerFormSubmit = async (e) => {
    e.preventDefault();
    if (!newBannerImage.trim()) {
      setBannerMsg({ type: 'error', text: 'Please upload a Desktop Banner image or paste an image URL.' });
      return;
    }

    let nextBanners;
    if (editingBannerId) {
      nextBanners = heroBanners.map((b) =>
        b.id === editingBannerId
          ? {
              ...b,
              title: newBannerTitle.trim() || b.title || 'Seasonal Promo Banner',
              image: newBannerImage.trim(),
              mobileImage: newBannerMobileImage.trim(),
              linkUrl: newBannerLinkUrl.trim(),
            }
          : b
      );
    } else {
      const newSlide = {
        id: `banner-${Date.now()}`,
        title: newBannerTitle.trim() || `Seasonal Banner ${heroBanners.length + 1}`,
        image: newBannerImage.trim(),
        mobileImage: newBannerMobileImage.trim(),
        linkUrl: newBannerLinkUrl.trim(),
        active: true,
        order: heroBanners.length + 1,
      };
      nextBanners = [...heroBanners, newSlide];
    }

    const ok = await saveBannersToServer(
      nextBanners,
      showDefaultBannerSlide,
      editingBannerId ? 'Banner slide updated successfully!' : 'New seasonal banner slide published!'
    );
    if (ok) resetBannerForm();
  };

  const handleEditBanner = (banner) => {
    setEditingBannerId(banner.id);
    setNewBannerTitle(banner.title || '');
    setNewBannerImage(banner.image || '');
    setNewBannerMobileImage(banner.mobileImage || '');
    setNewBannerLinkUrl(banner.linkUrl || '');
    setBannerMsg({ type: '', text: '' });
  };

  const handleDeleteBanner = async (banner) => {
    if (!window.confirm(`Delete banner slide "${banner.title}"?`)) return;
    const nextBanners = heroBanners.filter((b) => b.id !== banner.id);
    if (editingBannerId === banner.id) resetBannerForm();
    await saveBannersToServer(nextBanners, showDefaultBannerSlide, 'Banner slide deleted.');
  };

  const handleToggleBannerActive = async (bannerId) => {
    const nextBanners = heroBanners.map((b) =>
      b.id === bannerId ? { ...b, active: b.active === false } : b
    );
    await saveBannersToServer(nextBanners, showDefaultBannerSlide, 'Banner visibility updated.');
  };

  const handleMoveBanner = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= heroBanners.length) return;
    const nextBanners = [...heroBanners];
    const [moved] = nextBanners.splice(index, 1);
    nextBanners.splice(targetIndex, 0, moved);
    await saveBannersToServer(nextBanners, showDefaultBannerSlide, 'Banner slide order updated.');
  };

  const handleToggleDefaultBannerSlide = async () => {
    const nextVal = !showDefaultBannerSlide;
    await saveBannersToServer(
      heroBanners,
      nextVal,
      nextVal
        ? 'Default TECHLA hero will also appear in the slider.'
        : 'Slider now shows only your custom seasonal banners (when active).'
    );
  };

  const fetchStoreCards = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/categories/store-cards`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setStoreCards(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch store cards:', err);
    }
  };

  const handleSaveStoreCardSubcategories = async (cardKey, nextSubcategories) => {
    setSavingCardKey(cardKey);
    try {
      const res = await fetch(`${API_BASE_URL}/categories/store-cards/${cardKey}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ subcategories: nextSubcategories }),
      });
      if (res.ok) {
        const updatedCard = await res.json();
        setStoreCards((prev) =>
          prev.map((c) => (c.cardKey === cardKey ? updatedCard : c))
        );
        invalidateClientCache('store-cards');
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to update card subcategories');
      }
    } catch (err) {
      console.error('Update store card error:', err);
      alert('Network error while saving subcategory');
    } finally {
      setSavingCardKey(null);
    }
  };

  const handleAddCardSubcategory = async (cardKey) => {
    const rawVal = (cardNewSubInputs[cardKey] || '').trim();
    if (!rawVal) return;

    const targetCard = storeCards.find((c) => c.cardKey === cardKey);
    if (!targetCard) return;

    const existing = targetCard.subcategories || [];
    if (existing.some((s) => s.toLowerCase() === rawVal.toLowerCase())) {
      alert(`"${rawVal}" already exists under ${targetCard.name}`);
      return;
    }

    const nextSubcategories = [...existing, rawVal];
    setCardNewSubInputs((prev) => ({ ...prev, [cardKey]: '' }));
    await handleSaveStoreCardSubcategories(cardKey, nextSubcategories);
  };

  const handleRemoveCardSubcategory = async (cardKey, subName) => {
    const targetCard = storeCards.find((c) => c.cardKey === cardKey);
    if (!targetCard) return;
    if (!window.confirm(`Remove "${subName}" from ${targetCard.name}?`)) return;

    const nextSubcategories = (targetCard.subcategories || []).filter((s) => s !== subName);
    await handleSaveStoreCardSubcategories(cardKey, nextSubcategories);
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/categories`);
      if (res.ok) {
        const data = await res.json();
        setCategoriesList(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/products`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/settings`);
      if (res.ok) {
        const data = await res.json();
        if (data) {
          setSiteSettings(data);
          const hotlines = parsePhoneNumbers(data.hotlinePhone);
          setHotlineList(hotlines.length > 0 ? hotlines : ['']);
          const payHotlines = parsePhoneNumbers(data.paymentHotline);
          setPaymentHotlineList(payHotlines.length > 0 ? payHotlines : ['']);
          if (Array.isArray(data.bankAccounts) && data.bankAccounts.length > 0) {
            setBankAccountsList(data.bankAccounts);
          } else if (data.bankName || data.accountNumber) {
            setBankAccountsList([
              {
                id: 'bank-1',
                bankName: data.bankName || '',
                branchName: data.branchName || '',
                accountName: data.accountName || '',
                accountNumber: data.accountNumber || '',
                qrImageUrl: data.bankQrCodeUrl || '',
                bankLogoUrl: '',
              },
            ]);
          }
          if (data.paymentOptions && typeof data.paymentOptions === 'object') {
            setPaymentOptions({
              cod: data.paymentOptions.cod !== false,
              bank: data.paymentOptions.bank !== false,
              koko: data.paymentOptions.koko !== false,
              helapay: data.paymentOptions.helapay !== false,
            });
          }
          if (data.deliverySettings && typeof data.deliverySettings === 'object') {
            setDeliverySettings({
              showDeliveryCharges: data.deliverySettings.showDeliveryCharges !== false,
              couriers: Array.isArray(data.deliverySettings.couriers)
                ? data.deliverySettings.couriers
                : [],
            });
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) fetchOrders();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteOrder = async (order) => {
    const shortId = '#' + String(order.id || '').slice(0, 8).toUpperCase();
    if (
      !window.confirm(
        `Permanently delete ${order.status} order ${shortId} (${order.customerName})? This frees database storage and cannot be undone.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${order.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to delete order');
        return;
      }
      fetchOrders();
    } catch (err) {
      console.error(err);
      alert('Failed to delete order');
    }
  };

  const handleToggleStock = async (id) => {
    try {
      const res = await fetch(`${API_BASE_URL}/products/${id}/toggle-stock`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        invalidateClientCache('products');
        fetchProducts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setProductFormError('');

    if (!formData.title || formData.title.trim().length < 2) {
      setProductFormError('Please enter a valid Product Name (at least 2 characters).');
      return;
    }
    if (!isPositiveNumber(formData.price)) {
      setProductFormError('Offer / Selling Price must be greater than LKR 0.');
      return;
    }
    if (formData.originalPrice && (!isPositiveNumber(formData.originalPrice) || Number(formData.originalPrice) < Number(formData.price))) {
      setProductFormError('Regular Price must be greater than or equal to the Offer Price.');
      return;
    }
    if (!isNonNegativeInt(Number(formData.stock || 0))) {
      setProductFormError('Stock quantity must be a whole number (0 or more).');
      return;
    }

    try {
      // Collect images from uploaded images array + textarea URLs
      const manualUrls = formData.imagesInput
        ? formData.imagesInput.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
        : [];
      
      const combinedImages = [...(formData.images || [])];
      for (const url of manualUrls) {
        if (!combinedImages.includes(url)) {
          combinedImages.push(url);
        }
      }

      const coverImg = formData.image || (combinedImages.length > 0 ? combinedImages[0] : '');
      if (coverImg && !combinedImages.includes(coverImg)) {
        combinedImages.unshift(coverImg);
      }

      // Sanitize & validate optional product options / packages / variants
      const rawVariants = Array.isArray(formData.variants) ? formData.variants : [];
      const cleanedVariants = [];
      for (let i = 0; i < rawVariants.length; i++) {
        const v = rawVariants[i];
        const label = String(v?.label || '').trim();
        const vPrice = Number(v?.price);
        const vOrig = v?.originalPrice ? Number(v.originalPrice) : null;
        if (!label && !v?.price) continue; // skip completely blank rows
        if (!label) {
          setProductFormError(`Option #${i + 1}: Please enter an option/package name (e.g. CPU Only, 256GB, 16GB RAM).`);
          return;
        }
        if (!Number.isFinite(vPrice) || vPrice <= 0) {
          setProductFormError(`Option "${label}": Please enter a valid selling price greater than LKR 0.`);
          return;
        }
        if (vOrig !== null && (!Number.isFinite(vOrig) || vOrig < vPrice)) {
          setProductFormError(`Option "${label}": Regular price must be greater than or equal to selling price.`);
          return;
        }
        const vImages = Array.isArray(v.images) ? v.images.filter(Boolean) : [];
        cleanedVariants.push({
          label,
          price: vPrice,
          ...(vOrig && vOrig > vPrice ? { originalPrice: vOrig } : {}),
          ...(vImages.length > 0 ? { images: vImages } : {}),
        });
      }

      const payload = {
        title: formData.title,
        itemCode: formData.itemCode ? formData.itemCode.trim() : '',
        category: formData.category,
        brand: formData.brand,
        price: Number(formData.price),
        originalPrice: formData.originalPrice ? Number(formData.originalPrice) : null,
        discount: formData.discount ? Number(formData.discount) : null,
        stock: Number(formData.stock) || 0,
        inStock: formData.inStock,
        condition: formData.condition,
        image: coverImg,
        images: combinedImages,
        description: formData.description,
        featured: formData.featured,
        specs: {
          ...(editingProduct?.specs && typeof editingProduct.specs === 'object' ? editingProduct.specs : {}),
          variants: cleanedVariants,
        },
      };

      const url = editingProduct
        ? `${API_BASE_URL}/products/${editingProduct.id}`
        : `${API_BASE_URL}/products`;
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setShowAddProduct(false);
        setEditingProduct(null);
        setProductFormError('');
        setFormData(initialForm);
        invalidateClientCache('products');
        fetchProducts();
      } else {
        const errData = await res.json().catch(() => ({}));
        setProductFormError(errData.error || 'Failed to save product. Please check your inputs.');
      }
    } catch (err) {
      console.error(err);
      setProductFormError('Network error while saving product.');
    }
  };

  const handleEditClick = (p) => {
    setEditingProduct(p);
    const matchedCard = findCardForSubcategory(storeCards, p.category);
    if (matchedCard) {
      setSelectedFormCardKey(matchedCard.cardKey);
    }
    const existingImages = Array.isArray(p.images) ? p.images : [];
    setFormData({
      title: p.title,
      itemCode: p.specs?.itemCode || '',
      category: p.category,
      brand: p.brand || '',
      price: p.price,
      originalPrice: p.originalPrice || '',
      discount: p.discount || '',
      stock: p.stock,
      inStock: p.inStock,
      condition: p.condition || 'Brand New (Official Warranty)',
      image: p.image || '',
      images: existingImages,
      imagesInput: '',
      variants: Array.isArray(p.specs?.variants)
        ? p.specs.variants.map((v) => ({
            label: v.label || '',
            price: v.price !== undefined ? String(v.price) : '',
            originalPrice: v.originalPrice ? String(v.originalPrice) : '',
            images: Array.isArray(v.images) ? v.images : [],
          }))
        : [],
      description: p.description || '',
      featured: p.featured || false,
    });
    setShowAddProduct(true);
    window.scrollTo({ top: 200, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Delete this product from store?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        invalidateClientCache('products');
        fetchProducts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Save Site Settings
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsLoading(true);
    setSettingsMsg('');
    try {
      const joinedHotlines = joinPhoneList(hotlineList);
      const joinedPaymentHotlines = joinPhoneList(paymentHotlineList);
      const cleanBanks = bankAccountsList.filter(
        (b) => b.bankName?.trim() || b.accountNumber?.trim() || b.accountName?.trim()
      );
      const primaryBank = cleanBanks[0] || {};
      const payload = {
        ...siteSettings,
        hotlinePhone: joinedHotlines || siteSettings.hotlinePhone,
        paymentHotline: joinedPaymentHotlines || siteSettings.paymentHotline,
        bankName: primaryBank.bankName ?? siteSettings.bankName,
        branchName: primaryBank.branchName ?? siteSettings.branchName,
        accountName: primaryBank.accountName ?? siteSettings.accountName,
        accountNumber: primaryBank.accountNumber ?? siteSettings.accountNumber,
        bankQrCodeUrl: primaryBank.qrImageUrl ?? '',
        bankAccounts: cleanBanks,
        paymentOptions,
        deliverySettings,
      };
      const res = await fetch(`${API_BASE_URL}/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setSiteSettings(data);
        if (Array.isArray(data.bankAccounts) && data.bankAccounts.length > 0) {
          setBankAccountsList(data.bankAccounts);
        }
        if (data.paymentOptions) setPaymentOptions(data.paymentOptions);
        if (data.deliverySettings) setDeliverySettings(data.deliverySettings);
        invalidateClientCache('settings');
        setSettingsMsg('✅ Settings, Payment Toggles, Bank Accounts & Delivery Partners updated!');
      } else {
        setSettingsMsg(`❌ ${data.error || 'Failed to update settings'}`);
      }
    } catch (err) {
      setSettingsMsg('❌ Network error updating settings');
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleBankLogoFileUpload = async (bankIdx, file) => {
    if (!file) return;
    setUploadingBankLogoIdx(bankIdx);
    setSettingsMsg('');
    try {
      const result = await compressAndOptimizeImage(file, 240, 240, 0.88, 35);
      const logoDataUrl = typeof result === 'string' ? result : result?.dataUrl || '';
      if (!logoDataUrl || !logoDataUrl.startsWith('data:image/')) {
        throw new Error('Could not encode bank logo');
      }
      setBankAccountsList((prev) =>
        prev.map((acc, i) => (i === bankIdx ? { ...acc, bankLogoUrl: logoDataUrl } : acc))
      );
      setSettingsMsg('✅ Bank logo attached! Click "Save Bank & Payment Settings" below to publish.');
    } catch (err) {
      setSettingsMsg(`❌ Bank logo upload failed: ${err.message || 'Invalid image'}`);
    } finally {
      setUploadingBankLogoIdx(null);
    }
  };

  const handleBankQrFileUpload = async (bankIdx, file) => {
    if (!file) return;
    setUploadingBankQrIdx(bankIdx);
    setSettingsMsg('');
    try {
      const result = await compressAndOptimizeImage(file, 680, 680, 0.9, 95);
      const qrDataUrl = typeof result === 'string' ? result : result?.dataUrl || '';
      if (!qrDataUrl || !qrDataUrl.startsWith('data:image/')) {
        throw new Error('Could not encode QR image');
      }
      setBankAccountsList((prev) =>
        prev.map((acc, i) => (i === bankIdx ? { ...acc, qrImageUrl: qrDataUrl } : acc))
      );
      setSettingsMsg(
        `✅ QR image uploaded (${result?.compressedSizeKB || ''} KB)! Click "Save Bank & Payment Settings" below to publish.`
      );
    } catch (err) {
      setSettingsMsg(`❌ QR upload failed: ${err.message || 'Invalid image'}`);
    } finally {
      setUploadingBankQrIdx(null);
    }
  };

  // Change Admin Password
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });
    if (!isValidPassword(newPassword)) {
      setPasswordMsg({ type: 'error', text: 'New password must be at least 6 characters long!' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'New password and confirm password do not match!' });
      return;
    }
    setPasswordLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordMsg({ type: 'success', text: '✅ Password changed successfully!' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPasswordMsg({ type: 'error', text: data.error || 'Failed to change password' });
      }
    } catch (err) {
      setPasswordMsg({ type: 'error', text: 'Failed to update password' });
    } finally {
      setPasswordLoading(false);
    }
  };

  const filteredProducts = (() => {
    const q = adminSearchQuery.trim().toLowerCase();
    // If Admin typed a search query or item code, search across ALL products first
    if (q) {
      return products.filter((p) => {
        const code = (p.specs?.itemCode || '').toLowerCase();
        const title = (p.title || '').toLowerCase();
        const brand = (p.brand || '').toLowerCase();
        const cat = (p.category || '').toLowerCase();
        const desc = (p.description || '').toLowerCase();
        return (
          code.includes(q) ||
          title.includes(q) ||
          brand.includes(q) ||
          cat.includes(q) ||
          desc.includes(q)
        );
      });
    }

    if (selectedCategoryFilter === 'All') return products;

    const matchedCard = storeCards.find((c) => c.name === selectedCategoryFilter);
    if (matchedCard) {
      return products.filter((p) => productBelongsToCard(p.category, matchedCard));
    }
    return products.filter(
      (p) => (p.category || '').toLowerCase() === selectedCategoryFilter.toLowerCase()
    );
  })();

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-techla-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#050813] text-slate-900 dark:text-slate-100 font-sans pb-16">
      {/* Mobile-Friendly Top Navigation */}
      <div className="bg-white dark:bg-[#071126] border-b border-slate-200 dark:border-white/10 sticky top-0 z-40 px-4 sm:px-6 py-3.5 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <i className="fa-solid fa-arrow-left text-[11px]" />
              <span className="hidden sm:inline">Store</span>
            </Link>
            <div className="h-4 w-px bg-slate-200 dark:border-white/10" />
            <h1 className="text-base sm:text-lg font-black font-heading tracking-wide flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Techla Admin Suite</span>
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-lg">
              {user?.email?.split('@')[0]}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-5 sm:mt-8">
        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total Items</p>
              <h3 className="text-xl sm:text-2xl font-black mt-0.5 font-tech">{products.length}</h3>
            </div>
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center text-sm">
              <i className="fa-solid fa-boxes-stacked" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">In Stock</p>
              <h3 className="text-xl sm:text-2xl font-black mt-0.5 font-tech text-emerald-500">
                {products.filter((p) => p.inStock).length}
              </h3>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-sm">
              <i className="fa-solid fa-circle-check" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Sold Out</p>
              <h3 className="text-xl sm:text-2xl font-black mt-0.5 font-tech text-rose-500">
                {products.filter((p) => !p.inStock).length}
              </h3>
            </div>
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center text-sm">
              <i className="fa-solid fa-circle-xmark" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Orders</p>
              <h3 className="text-xl sm:text-2xl font-black mt-0.5 font-tech text-amber-500">
                {orders.length}
              </h3>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-sm">
              <i className="fa-solid fa-receipt" />
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4 mb-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setActiveTab('products')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'products'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-box" />
              <span>Products ({products.length})</span>
            </button>

            {/* HERO BANNERS CAROUSEL MANAGER TAB (SINGER.LK STYLE) */}
            <button
              onClick={() => setActiveTab('banners')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'banners'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-images" />
              <span>Hero Banners ({heroBanners.length})</span>
            </button>

            {/* CATEGORIES & ACCESSORIES MANAGER TAB */}
            <button
              onClick={() => setActiveTab('categories')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'categories'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-list-check" />
              <span>Categories & Accessories ({categoriesList.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'orders'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-bag-shopping" />
              <span>Orders ({orders.length})</span>
            </button>

            {/* CUSTOMER REVIEWS & FEEDBACK APPROVAL TAB */}
            <button
              onClick={() => {
                setActiveTab('reviews');
                fetchReviewsAdmin();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'reviews'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-star" />
              <span>Reviews ({reviewsList.length})</span>
              {reviewsList.filter((r) => r.status === 'PENDING').length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black leading-none">
                  {reviewsList.filter((r) => r.status === 'PENDING').length} New
                </span>
              )}
            </button>

            {/* REGISTERED CUSTOMERS / USERS TAB */}
            <button
              onClick={() => {
                setActiveTab('users');
                fetchUsers();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'users'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-users" />
              <span>Customers ({usersList.length})</span>
            </button>

            {/* SENSE.LK STYLE QUOTATION GENERATOR TAB */}
            <button
              onClick={() => setActiveTab('quotation')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'quotation'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-file-invoice" />
              <span>Quotation Builder</span>
            </button>

            {/* AI DIGITAL MARKETING HUB (FB / IG / TIKTOK — ADMIN APPROVAL REQUIRED) */}
            <button
              onClick={() => setActiveTab('marketing')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'marketing'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-bullhorn" />
              <span>AI Marketing</span>
            </button>

            {/* 24/7 WHATSAPP AI SALES & ORDER AGENT */}
            <button
              onClick={() => setActiveTab('whatsappai')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'whatsappai'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-brands fa-whatsapp text-sm" />
              <span>WhatsApp AI</span>
            </button>

            {/* DEDICATED ADMIN 2-STEP VERIFICATION (2FA) SECURITY TAB */}
            <button
              onClick={() => setActiveTab('security2fa')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'security2fa'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-shield-halved" />
              <span>2FA Security</span>
            </button>

            {/* NEW SETTINGS & SECURITY TAB */}
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'settings'
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              <i className="fa-solid fa-gear" />
              <span>Settings & Password</span>
            </button>
          </div>

          {activeTab === 'products' && (
            <button
              onClick={() => {
                setEditingProduct(null);
                const firstCard = storeCards[0];
                setSelectedFormCardKey(firstCard?.cardKey || 'smart-devices');
                setFormData({
                  ...initialForm,
                  category: firstCard?.subcategories?.[0] || initialForm.category,
                });
                setShowAddProduct(!showAddProduct);
              }}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-techla-500/25 active:scale-95 transition-all"
            >
              <i className={`fa-solid ${showAddProduct ? 'fa-xmark' : 'fa-plus'}`} />
              <span>{showAddProduct ? 'Close Form' : '+ Add Item (Appliances, Phones, etc.)'}</span>
            </button>
          )}
        </div>

        {/* ==================== TAB 1: PRODUCTS ==================== */}
        {activeTab === 'products' && (
          <div className="space-y-5">
            {/* Admin Live Search Bar (Search by Internal Item Code / SKU, Name, Brand, or Category) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-techla-500 text-xs pointer-events-none" />
                <input
                  type="text"
                  value={adminSearchQuery}
                  onChange={(e) => setAdminSearchQuery(e.target.value)}
                  placeholder="Search by Admin Item Code / SKU (e.g. SD-001), Product Name, Brand or Category..."
                  className="w-full pl-9 pr-20 py-2.5 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:outline-none focus:border-techla-500"
                />
                {adminSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setAdminSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-rose-500 hover:text-white text-slate-500 dark:text-slate-300 text-[10px] font-bold transition-colors flex items-center gap-1"
                  >
                    <i className="fa-solid fa-xmark" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
              {adminSearchQuery && (
                <div className="px-3.5 py-2 rounded-2xl bg-techla-50 dark:bg-techla-500/15 border border-techla-200 dark:border-techla-500/30 text-techla-700 dark:text-cyan-300 text-xs font-bold whitespace-nowrap flex items-center gap-1.5">
                  <i className="fa-solid fa-barcode text-xs" />
                  <span>{filteredProducts.length} match{filteredProducts.length === 1 ? '' : 'es'} found</span>
                </div>
              )}
            </div>

            {/* 2-Level Hierarchical Category Filter Bar */}
            <div className="space-y-2 text-xs">
              {/* Level 1: Main Store Cards */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => {
                    setSelectedFilterCardKey('all');
                    setSelectedCategoryFilter('All');
                  }}
                  className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all ${
                    selectedFilterCardKey === 'all'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                      : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10'
                  }`}
                >
                  All ({products.length})
                </button>
                {storeCards.map((card) => {
                  const cardCount = products.filter((p) => productBelongsToCard(p.category, card)).length;
                  const isCardActive = selectedFilterCardKey === card.cardKey;
                  return (
                    <button
                      key={card.cardKey}
                      onClick={() => {
                        setSelectedFilterCardKey(card.cardKey);
                        setSelectedCategoryFilter(card.name);
                      }}
                      className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                        isCardActive
                          ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                          : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-techla-500/40'
                      }`}
                    >
                      <i className={`fa-solid ${card.icon} text-[11px]`} />
                      <span>{card.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isCardActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-500'}`}>
                        {cardCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Level 2: Subcategories of the selected Main Store Card */}
              {selectedFilterCardKey !== 'all' && (() => {
                const activeFilterCard = storeCards.find((c) => c.cardKey === selectedFilterCardKey);
                if (!activeFilterCard) return null;
                return (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pl-1 scrollbar-none animate-in fade-in duration-150">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0 mr-1">
                      ↳ {activeFilterCard.name}:
                    </span>
                    <button
                      onClick={() => setSelectedCategoryFilter(activeFilterCard.name)}
                      className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all text-[11px] ${
                        selectedCategoryFilter === activeFilterCard.name
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10'
                      }`}
                    >
                      All {activeFilterCard.name}
                    </button>
                    {(activeFilterCard.subcategories || []).map((sub) => (
                      <button
                        key={sub}
                        onClick={() => setSelectedCategoryFilter(sub)}
                        className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all text-[11px] ${
                          selectedCategoryFilter === sub
                            ? 'bg-techla-600 text-white shadow-sm'
                            : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:border-techla-500/40'
                        }`}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Add / Edit Form */}
            {showAddProduct && (
              <form
                onSubmit={handleFormSubmit}
                className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-[#071126] border-2 border-techla-500/40 shadow-2xl space-y-4 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
                  <h3 className="text-base font-black text-slate-900 dark:text-white font-heading">
                    {editingProduct ? 'Edit Product Item' : 'Add Item to Store Catalog'}
                  </h3>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-techla-50 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-400">
                    {formData.category}
                  </span>
                </div>

                {productFormError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-bold flex items-center gap-2">
                    <i className="fa-solid fa-triangle-exclamation" />
                    <span>{productFormError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1">Product Name / Model *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Singer Inverter Refrigerator 240L / Samsung S24"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    />
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1 text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                      <i className="fa-solid fa-barcode text-[11px]" />
                      <span>Admin Item Code / SKU (Internal Only)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. SD-PH-001, HA-RF-04 (Hidden from customers)"
                      value={formData.itemCode}
                      onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 font-mono font-bold text-slate-900 dark:text-white placeholder:font-sans placeholder:font-normal"
                    />
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1">Brand</label>
                    <input
                      type="text"
                      placeholder="Singer, LG, Samsung, Panasonic, Philips..."
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    />
                  </div>

                  {/* 2-Step Cascading Category Hierarchy Selector */}
                  <div className="sm:col-span-2 lg:col-span-3 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <i className="fa-solid fa-sitemap text-techla-500" />
                        <span>Product Category Hierarchy *</span>
                      </label>
                      <span className="text-[11px] font-bold text-techla-600 dark:text-cyan-400">
                        {storeCards.find((c) => c.cardKey === selectedFormCardKey)?.name || 'Store'} → {formData.category}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Step 1: Main Store Card */}
                      <div>
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                          1. Select Main Card
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {storeCards.map((card) => {
                            const isSelected = selectedFormCardKey === card.cardKey;
                            return (
                              <button
                                key={card.cardKey}
                                type="button"
                                onClick={() => {
                                  setSelectedFormCardKey(card.cardKey);
                                  const firstSub = card.subcategories?.[0] || card.name;
                                  setFormData((prev) => ({ ...prev, category: firstSub }));
                                }}
                                className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 font-bold ${
                                  isSelected
                                    ? 'bg-techla-600 text-white border-techla-500 shadow-md shadow-techla-500/25'
                                    : 'bg-white dark:bg-[#071126] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-techla-500/50'
                                }`}
                              >
                                <i className={`fa-solid ${card.icon} text-sm`} />
                                <span className="text-[11px] leading-tight">{card.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Step 2: Subcategory inside the selected Main Card */}
                      <div>
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                          2. Select Subcategory ({storeCards.find((c) => c.cardKey === selectedFormCardKey)?.name})
                        </span>
                        {(() => {
                          const currentCard =
                            storeCards.find((c) => c.cardKey === selectedFormCardKey) || storeCards[0];
                          const subs = currentCard?.subcategories || [];
                          return (
                            <div className="space-y-2">
                              <select
                                value={formData.category}
                                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0d1b38] border border-slate-200 dark:border-white/10 font-bold text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
                              >
                                {subs.map((sub) => (
                                  <option key={sub} value={sub}>
                                    {sub}
                                  </option>
                                ))}
                                <option value={currentCard?.name || 'Smart Devices'}>
                                  {currentCard?.name} (General)
                                </option>
                                {/* Preserve existing custom category if editing an older product */}
                                {formData.category &&
                                  !subs.includes(formData.category) &&
                                  formData.category !== currentCard?.name && (
                                    <option value={formData.category}>{formData.category}</option>
                                  )}
                              </select>
                              <div className="flex flex-wrap gap-1.5">
                                {subs.map((sub) => (
                                  <button
                                    key={sub}
                                    type="button"
                                    onClick={() => setFormData({ ...formData, category: sub })}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                      formData.category === sub
                                        ? 'bg-techla-600 text-white shadow-sm'
                                        : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-techla-500/40'
                                    }`}
                                  >
                                    {sub}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1 text-slate-500">Regular Price (LKR)</label>
                    <input
                      type="number"
                      placeholder="e.g. 185000"
                      value={formData.originalPrice}
                      onChange={(e) => setFormData({ ...formData, originalPrice: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    />
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1 text-emerald-600 dark:text-emerald-400">Offer Price (LKR) *</label>
                    <input
                      type="number"
                      required
                      placeholder="e.g. 165000"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border-2 border-emerald-500/40 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1">Stock Availability *</label>
                    <select
                      value={formData.inStock ? 'true' : 'false'}
                      onChange={(e) => setFormData({ ...formData, inStock: e.target.value === 'true' })}
                      className={`w-full px-3.5 py-2 rounded-xl border font-bold ${
                        formData.inStock
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                      }`}
                    >
                      <option value="true">✅ In Stock</option>
                      <option value="false">❌ Sold Out</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1">Warranty</label>
                    <input
                      type="text"
                      placeholder="e.g. 10 Years Compressor / 2 Years Company Warranty"
                      value={formData.condition}
                      onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    />
                  </div>
                </div>

                {/* SMART COMPRESSED IMAGE UPLOAD + URL INPUT */}
                <div className="space-y-3 p-4 rounded-2xl bg-slate-100/70 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <i className="fa-solid fa-file-zipper text-techla-500" />
                      <span>Product Cover Image (Auto-Compress to WebP) *</span>
                    </label>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      ⚡ 5MB Photos auto-shrink down to &lt;90KB
                    </span>
                  </div>

                  {/* File Upload with Auto WebP Compressor */}
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-500 text-white font-bold text-xs flex items-center gap-2 shadow-md transition-all active:scale-95 shrink-0">
                      <i className="fa-solid fa-upload" />
                      <span>{compressingImage ? 'Optimizing & Compressing...' : 'Upload Image from Device'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={compressingImage}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setCompressingImage(true);
                          try {
                            const result = await compressAndOptimizeImage(file, 850, 850, 0.78, 65);
                            setFormData((prev) => ({
                              ...prev,
                              image: result.dataUrl,
                            }));
                            setImageCompressionInfo(result);
                          } catch (err) {
                            alert('Failed to compress image: ' + err.message);
                          } finally {
                            setCompressingImage(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>

                    <span className="text-xs text-slate-400 font-semibold">OR enter external Image URL below:</span>
                  </div>

                  {/* Compression Stats Feedback */}
                  {imageCompressionInfo && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <i className="fa-solid fa-circle-check text-sm" />
                        <span>
                          <strong>Optimized:</strong> {imageCompressionInfo.originalSizeKB} KB → <strong>{imageCompressionInfo.compressedSizeKB} KB</strong> ({imageCompressionInfo.savings}% Size Reduction!)
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500 text-white px-2 py-0.5 rounded">
                        Next-Gen WebP
                      </span>
                    </div>
                  )}

                  {/* Image URL Input & Preview */}
                  <div className="flex gap-3 items-center">
                    <input
                      type="text"
                      required
                      placeholder="https://... or auto-filled upon uploading file"
                      value={formData.image}
                      onChange={(e) => {
                        setFormData({ ...formData, image: e.target.value });
                        setImageCompressionInfo(null);
                      }}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs"
                    />

                    {formData.image && (
                      <div className="w-12 h-12 rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white shrink-0 p-1">
                        <img src={formData.image} alt="Preview" className="w-full h-full object-contain" />
                      </div>
                    )}
                  </div>
                </div>

                {/* MULTIPLE GALLERY PHOTOS SECTION */}
                <div className="space-y-3 p-4 rounded-2xl bg-slate-100/70 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <i className="fa-solid fa-images text-techla-500" />
                      <span>Product Gallery Photos (Add 2, 3 or more photos)</span>
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Select multiple photos from device • Auto-compress to WebP
                    </span>
                  </div>

                  {/* Multi-file Device Uploader */}
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all active:scale-95 shrink-0">
                      <i className="fa-solid fa-cloud-arrow-up text-cyan-400" />
                      <span>{compressingGallery ? 'Compressing Photos...' : '+ Upload Multiple Photos from Device'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        disabled={compressingGallery}
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length === 0) return;
                          setCompressingGallery(true);
                          try {
                            const newCompressedList = [];
                            let lastResult = null;
                            for (const file of files) {
                              const result = await compressAndOptimizeImage(file, 850, 850, 0.76, 60);
                              newCompressedList.push(result.dataUrl);
                              lastResult = result;
                            }
                            if (lastResult) setImageCompressionInfo(lastResult);
                            setFormData((prev) => {
                              const existing = Array.isArray(prev.images) ? prev.images : [];
                              const updated = [...existing, ...newCompressedList];
                              return {
                                ...prev,
                                images: updated,
                                // If no cover image yet, make first uploaded gallery image the cover
                                image: prev.image || updated[0] || '',
                              };
                            });
                          } catch (err) {
                            alert('Error optimizing gallery photos: ' + err.message);
                          } finally {
                            setCompressingGallery(false);
                            // reset file input
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>

                    <span className="text-xs text-slate-400 font-semibold">
                      ({formData.images ? formData.images.length : 0} photos attached)
                    </span>
                  </div>

                  {/* Gallery Thumbnails Grid with Delete & Set Cover */}
                  {formData.images && formData.images.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-2">
                      {formData.images.map((imgUrl, idx) => {
                        const isCover = formData.image === imgUrl || (!formData.image && idx === 0);
                        return (
                          <div
                            key={idx}
                            className={`relative group rounded-xl overflow-hidden border-2 aspect-square bg-white dark:bg-slate-900 p-1 flex items-center justify-center ${
                              isCover ? 'border-techla-500 shadow-md ring-2 ring-techla-500/30' : 'border-slate-200 dark:border-white/10'
                            }`}
                          >
                            <img src={imgUrl} alt={`gallery-${idx}`} className="w-full h-full object-contain rounded-lg" />
                            
                            {/* Badges */}
                            {isCover && (
                              <span className="absolute bottom-1 left-1 bg-techla-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded shadow">
                                Cover
                              </span>
                            )}

                            {/* Actions on hover */}
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-1">
                              {!isCover && (
                                <button
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, image: imgUrl }))}
                                  className="px-2 py-0.5 rounded bg-techla-600 hover:bg-techla-500 text-white text-[10px] font-bold"
                                  title="Make this photo the main cover"
                                >
                                  Set Cover
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setFormData((prev) => {
                                    const nextImages = prev.images.filter((_, i) => i !== idx);
                                    let nextCover = prev.image;
                                    if (prev.image === imgUrl) {
                                      nextCover = nextImages[0] || '';
                                    }
                                    return {
                                      ...prev,
                                      images: nextImages,
                                      image: nextCover,
                                    };
                                  });
                                }}
                                className="w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs flex items-center justify-center shadow"
                                title="Remove photo"
                              >
                                <i className="fa-solid fa-trash text-[10px]" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Optional Manual External URLs */}
                  <div className="pt-2">
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Or paste additional Image URLs (one per line):
                    </label>
                    <textarea
                      rows={2}
                      placeholder="https://...&#10;https://..."
                      value={formData.imagesInput}
                      onChange={(e) => setFormData({ ...formData, imagesInput: e.target.value })}
                      className="w-full px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* UNIVERSAL PRODUCT OPTIONS / PACKAGES / VARIANTS BUILDER (PCs, Laptops, Phones, Appliances) */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5">
                        <i className="fa-solid fa-layer-group text-techla-500" />
                        <span>Product Options / Packages / Variants (Optional)</span>
                      </label>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Add selectable options with separate prices &amp; photos — e.g. PC packages (CPU Only / Full Set 19&quot;, 22&quot;, 24&quot;), Laptop RAM/SSD tiers, Phone storage (128GB / 256GB), or Appliance sizes.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            variants: [
                              ...(prev.variants || []),
                              { label: '', price: prev.price || '', originalPrice: '', images: [] },
                            ],
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm"
                      >
                        <i className="fa-solid fa-plus text-[10px]" />
                        <span>Add Option</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            variants: [
                              { label: 'CPU Only', price: prev.price || '', originalPrice: prev.originalPrice || '', images: [] },
                              { label: 'Full Set + 19" Square Monitor', price: '', originalPrice: '', images: [] },
                              { label: 'Full Set + 22" Wide Monitor', price: '', originalPrice: '', images: [] },
                              { label: 'Full Set + 24" Wide Monitor', price: '', originalPrice: '', images: [] },
                            ],
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/10 hover:border-techla-500 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-[10px] font-bold"
                        title="Pre-fill 4 Desktop PC Monitor Packages"
                      >
                        🖥️ PC Preset
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            variants: [
                              { label: '8GB RAM / 256GB SSD', price: prev.price || '', originalPrice: '', images: [] },
                              { label: '16GB RAM / 512GB SSD', price: '', originalPrice: '', images: [] },
                              { label: '16GB RAM / 1TB SSD', price: '', originalPrice: '', images: [] },
                            ],
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/10 hover:border-techla-500 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-[10px] font-bold"
                        title="Pre-fill Laptop RAM/SSD Tiers"
                      >
                        💻 Laptop Preset
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            variants: [
                              { label: '128GB', price: prev.price || '', originalPrice: '', images: [] },
                              { label: '256GB', price: '', originalPrice: '', images: [] },
                              { label: '512GB', price: '', originalPrice: '', images: [] },
                            ],
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/10 hover:border-techla-500 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-[10px] font-bold"
                        title="Pre-fill Phone Storage Options"
                      >
                        📱 Storage Preset
                      </button>
                    </div>
                  </div>

                  {Array.isArray(formData.variants) && formData.variants.length > 0 && (
                    <div className="space-y-2.5 pt-1">
                      {formData.variants.map((variant, vIdx) => (
                        <div
                          key={vIdx}
                          className="p-3 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs">
                            <div className="sm:col-span-5">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Option #{vIdx + 1} Name *
                              </label>
                              <input
                                type="text"
                                placeholder='e.g. CPU Only, Full Set 22", 256GB, 16GB RAM'
                                value={variant.label}
                                onChange={(e) => {
                                  const next = [...formData.variants];
                                  next[vIdx] = { ...next[vIdx], label: e.target.value };
                                  setFormData({ ...formData, variants: next });
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold"
                              />
                            </div>

                            <div className="sm:col-span-3">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                                Selling Price (LKR) *
                              </label>
                              <input
                                type="number"
                                placeholder="e.g. 37930"
                                value={variant.price}
                                onChange={(e) => {
                                  const next = [...formData.variants];
                                  next[vIdx] = { ...next[vIdx], price: e.target.value };
                                  setFormData({ ...formData, variants: next });
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-emerald-500/30 text-xs font-bold"
                              />
                            </div>

                            <div className="sm:col-span-3">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Regular Price (Optional)
                              </label>
                              <input
                                type="number"
                                placeholder="Strike price"
                                value={variant.originalPrice}
                                onChange={(e) => {
                                  const next = [...formData.variants];
                                  next[vIdx] = { ...next[vIdx], originalPrice: e.target.value };
                                  setFormData({ ...formData, variants: next });
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = formData.variants.filter((_, i) => i !== vIdx);
                                  setFormData({ ...formData, variants: next });
                                }}
                                className="w-8 h-8 rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white flex items-center justify-center transition-colors"
                                title="Remove option"
                              >
                                <i className="fa-solid fa-trash-can text-xs" />
                              </button>
                            </div>
                          </div>

                          {/* Optional Option-Specific Photos Upload */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-white/5">
                            <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 text-[10px] font-bold inline-flex items-center gap-1.5 transition-colors">
                              <i className={`fa-solid ${compressingVariantIdx === vIdx ? 'fa-spinner fa-spin' : 'fa-images'}`} />
                              <span>
                                {compressingVariantIdx === vIdx
                                  ? 'Optimizing...'
                                  : `+ Option Photos (${variant.images?.length || 0})`}
                              </span>
                              <input
                                type="file"
                                multiple
                                accept="image/*"
                                className="hidden"
                                disabled={compressingVariantIdx === vIdx}
                                onChange={async (e) => {
                                  const files = Array.from(e.target.files || []);
                                  if (files.length === 0) return;
                                  setCompressingVariantIdx(vIdx);
                                  try {
                                    const compressed = [];
                                    for (const f of files) {
                                      const res = await compressAndOptimizeImage(f, 850, 850, 0.76, 60);
                                      compressed.push(res.dataUrl);
                                    }
                                    setFormData((prev) => {
                                      const next = [...(prev.variants || [])];
                                      const curImgs = Array.isArray(next[vIdx]?.images) ? next[vIdx].images : [];
                                      next[vIdx] = { ...next[vIdx], images: [...curImgs, ...compressed] };
                                      return { ...prev, variants: next };
                                    });
                                  } catch (err) {
                                    alert('Failed to optimize option photos: ' + err.message);
                                  } finally {
                                    setCompressingVariantIdx(null);
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>

                            {Array.isArray(variant.images) && variant.images.length > 0 ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {variant.images.map((vImg, viIdx) => (
                                  <div
                                    key={viIdx}
                                    className="relative w-9 h-9 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900"
                                  >
                                    <img src={vImg} alt="" className="w-full h-full object-contain" />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFormData((prev) => {
                                          const next = [...(prev.variants || [])];
                                          next[vIdx] = {
                                            ...next[vIdx],
                                            images: (next[vIdx].images || []).filter((_, k) => k !== viIdx),
                                          };
                                          return { ...prev, variants: next };
                                        });
                                      }}
                                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] flex items-center justify-center shadow"
                                      title="Remove option photo"
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400">
                                Uses main product photos if empty
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Product Description &amp; Specifications
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Tip: Press Enter for new lines / bullet points (drag corner to resize)
                    </span>
                  </div>
                  <textarea
                    rows={7}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder={"Write full product specifications, included items, and warranty details...\n- Processor / Model specs\n- Included accessories\n- Warranty coverage"}
                    className="w-full min-h-[160px] resize-y px-4 py-3 rounded-xl bg-white dark:bg-white/5 border border-slate-300 dark:border-white/15 text-sm leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 text-white font-bold text-xs shadow-md"
                  >
                    {editingProduct ? 'Save Changes' : 'Publish Product'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddProduct(false);
                      setEditingProduct(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Product Cards Grid with Sales / Popularity count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredProducts.map((p) => {
                const discountPct = p.discount || (p.originalPrice && p.originalPrice > p.price
                  ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
                  : null);

                return (
                  <div
                    key={p.id}
                    className="group rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-video sm:aspect-square w-full bg-slate-100 dark:bg-white/5 overflow-hidden flex items-center justify-center p-3">
                        {p.image ? (
                          <img src={p.image} alt={p.title} className="w-full h-full object-contain" />
                        ) : (
                          <i className="fa-solid fa-box text-3xl text-slate-400" />
                        )}

                        <div className="absolute top-2 left-2 flex flex-col gap-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shadow ${
                              p.inStock ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                            }`}
                          >
                            {p.inStock ? 'In Stock' : 'Sold Out'}
                          </span>

                          {p.specs?.itemCode && (
                            <span
                              className="px-2 py-0.5 rounded text-[9px] font-mono font-black tracking-wider bg-indigo-600 text-white shadow flex items-center gap-1"
                              title="Internal Admin Item Code (Hidden from customers)"
                            >
                              <i className="fa-solid fa-barcode text-[8px]" />
                              {p.specs.itemCode}
                            </span>
                          )}

                          {p.specs?.variants?.length > 1 && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-cyan-600 text-white shadow">
                              {p.specs.variants.length} Options
                            </span>
                          )}

                          {p.salesCount > 0 && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-purple-600 text-white shadow">
                              🔥 {p.salesCount} Sold
                            </span>
                          )}

                          {discountPct && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 shadow">
                              {discountPct}% OFF
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-bold text-techla-600 dark:text-cyan-400 uppercase tracking-wider truncate max-w-[150px]">
                            {p.category}
                          </span>
                          {p.brand && <span className="font-semibold">{p.brand}</span>}
                        </div>

                        <h4 className="font-heading font-bold text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-2">
                          {p.title}
                        </h4>

                        <div className="flex items-baseline gap-2 pt-0.5">
                          <span className="font-tech text-sm sm:text-base font-black text-slate-900 dark:text-white">
                            LKR {Number(p.price).toLocaleString()}
                          </span>
                          {p.originalPrice && p.originalPrice > p.price && (
                            <span className="font-tech text-[10px] text-slate-400 line-through">
                              LKR {Number(p.originalPrice).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-white/5 flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleToggleStock(p.id)}
                        title={p.inStock ? 'Currently In Stock — Click to mark Sold Out' : 'Currently Sold Out — Click to mark In Stock'}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 ${
                          p.inStock
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-rose-500 hover:text-white'
                            : 'bg-rose-500/10 text-rose-500 hover:bg-emerald-500 hover:text-white'
                        }`}
                      >
                        <i className={`fa-solid ${p.inStock ? 'fa-circle-check' : 'fa-ban'}`} />
                        <span>{p.inStock ? 'In Stock' : 'Sold Out'}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEditClick(p)}
                          className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-white/10 hover:bg-techla-500 hover:text-white text-slate-700 dark:text-slate-300 flex items-center justify-center transition-colors"
                          title="Edit"
                        >
                          <i className="fa-solid fa-pen-to-square text-[11px]" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p.id)}
                          className="w-7 h-7 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white flex items-center justify-center transition-colors"
                          title="Delete"
                        >
                          <i className="fa-solid fa-trash-can text-[11px]" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: CATEGORIES & ACCESSORIES MANAGER ==================== */}
        {activeTab === 'categories' && (
          <div className="space-y-6 animate-in fade-in">
            {/* MAIN 3 STOREFRONT CARDS SUBCATEGORY MANAGER */}
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border-2 border-techla-500/30 shadow-lg space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
                <div>
                  <h3 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <i className="fa-solid fa-grid-2 text-techla-500" />
                    <span>Home Page 3 Store Cards — Subcategory Manager</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Add or remove subcategories inside <strong>Smart Devices</strong>, <strong>Smart Accessories</strong>, and <strong>Home Appliances</strong> (e.g. add <code>Smart Boards</code> under Smart Devices). Changes sync live to the Add Product dropdown & customer store!
                  </p>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 self-start sm:self-auto shrink-0">
                  Live Store Synced
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {storeCards.map((card) => {
                  const accentClass =
                    card.cardKey === 'smart-devices'
                      ? 'from-blue-600 to-cyan-500'
                      : card.cardKey === 'smart-accessories'
                      ? 'from-violet-600 to-indigo-500'
                      : 'from-emerald-600 to-teal-500';
                  const isSaving = savingCardKey === card.cardKey;
                  const subs = card.subcategories || [];

                  return (
                    <div
                      key={card.cardKey}
                      className="rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 p-4 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${accentClass} text-white flex items-center justify-center shadow`}>
                              <i className={`fa-solid ${card.icon} text-sm`} />
                            </div>
                            <div>
                              <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                                {card.name}
                              </h4>
                              <span className="text-[10px] font-bold text-slate-400">
                                {subs.length} Subcategories
                              </span>
                            </div>
                          </div>
                          {isSaving && (
                            <i className="fa-solid fa-circle-notch fa-spin text-techla-500 text-xs" />
                          )}
                        </div>

                        {/* Add New Subcategory Input */}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder={
                              card.cardKey === 'smart-devices'
                                ? 'e.g. Smart Boards, Drones...'
                                : card.cardKey === 'smart-accessories'
                                ? 'e.g. USB Hubs, Stylus Pens...'
                                : 'e.g. Dishwashers, Rice Cookers...'
                            }
                            value={cardNewSubInputs[card.cardKey] || ''}
                            onChange={(e) =>
                              setCardNewSubInputs((prev) => ({
                                ...prev,
                                [card.cardKey]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCardSubcategory(card.cardKey);
                              }
                            }}
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-techla-500"
                          />
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleAddCardSubcategory(card.cardKey)}
                            className={`px-3 py-2 rounded-xl bg-gradient-to-r ${accentClass} text-white font-bold text-xs shadow-sm active:scale-95 transition-all shrink-0 disabled:opacity-50`}
                          >
                            + Add
                          </button>
                        </div>

                        {/* Current Subcategory Pills */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {subs.length === 0 ? (
                            <span className="text-[11px] text-slate-400 italic">
                              No subcategories yet. Add one above.
                            </span>
                          ) : (
                            subs.map((sub) => (
                              <span
                                key={sub}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-sm"
                              >
                                <span>{sub}</span>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleRemoveCardSubcategory(card.cardKey, sub)}
                                  className="text-slate-400 hover:text-rose-500 transition-colors"
                                  title={`Remove ${sub}`}
                                >
                                  <i className="fa-solid fa-xmark text-[10px]" />
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Header / Add Category Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm">
              <div>
                <h3 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <i className="fa-solid fa-folder-tree text-techla-500" />
                  <span>Category & Accessories Manager</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Create and manage main departments, 3 subcategory columns, and accessories lists in real-time.
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingCategory(null);
                  setCategoryFormData({
                    name: '',
                    icon: 'fa-layer-group',
                    columns: [
                      { title: 'ACCESSORIES', items: [] },
                      { title: 'MAIN ITEMS', items: [] },
                      { title: 'BRAND MODELS', items: [] },
                    ],
                  });
                  setShowAddCategory(!showAddCategory);
                }}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md hover:scale-105 active:scale-95 transition-all"
              >
                <i className={`fa-solid ${showAddCategory ? 'fa-xmark' : 'fa-plus'}`} />
                <span>{showAddCategory ? 'Close Editor' : '+ Add New Main Category'}</span>
              </button>
            </div>

            {/* Category Creation / Editing Form */}
            {showAddCategory && (
              <div className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-[#071126] border-2 border-techla-500/40 shadow-2xl space-y-5 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
                  <h4 className="font-heading font-black text-sm sm:text-base text-slate-900 dark:text-white">
                    {editingCategory ? `Edit Category: ${editingCategory.name}` : 'Create New Main Department & Accessories'}
                  </h4>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-techla-50 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-400">
                    Live Navbar Synced
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1">Category Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GAMING & ACCESSORIES, DRONES & CAMERAS"
                      value={categoryFormData.name}
                      onChange={(e) => setCategoryFormData({ ...categoryFormData, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold uppercase tracking-wider mb-1">FontAwesome Icon Class</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="fa-gamepad, fa-laptop, fa-mobile-screen, fa-camera"
                        value={categoryFormData.icon}
                        onChange={(e) => setCategoryFormData({ ...categoryFormData, icon: e.target.value })}
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                      />
                      <div className="w-10 h-10 rounded-xl bg-techla-50 dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center text-techla-600 dark:text-cyan-400 text-lg">
                        <i className={`fa-solid ${categoryFormData.icon || 'fa-layer-group'}`} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Subcategory Columns & Accessories Manager */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Subcategory Columns & Inner Accessories (Sense.lk 3-Column Layout)
                    </label>
                    <span className="text-[11px] text-slate-400 font-semibold">
                      {categoryFormData.columns.length} Columns Configured
                    </span>
                  </div>

                  {/* Columns Tabs */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {categoryFormData.columns.map((col, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveColIndex(idx)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                          activeColIndex === idx
                            ? 'bg-techla-600 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span>{col.title || `Column ${idx + 1}`}</span>
                        <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">
                          {col.items ? col.items.length : 0}
                        </span>
                      </button>
                    ))}

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="New Column Title..."
                        value={newColumnTitle}
                        onChange={(e) => setNewColumnTitle(e.target.value)}
                        className="px-2.5 py-1 rounded-lg text-xs bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 w-36"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newColumnTitle.trim()) return;
                          setCategoryFormData((prev) => ({
                            ...prev,
                            columns: [...prev.columns, { title: newColumnTitle.trim().toUpperCase(), items: [] }],
                          }));
                          setActiveColIndex(categoryFormData.columns.length);
                          setNewColumnTitle('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                      >
                        + Col
                      </button>
                    </div>
                  </div>

                  {/* Active Column Editor Box */}
                  {categoryFormData.columns[activeColIndex] && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase text-techla-600 dark:text-cyan-400">
                            Column Title:
                          </span>
                          <input
                            type="text"
                            value={categoryFormData.columns[activeColIndex].title}
                            onChange={(e) => {
                              const updated = [...categoryFormData.columns];
                              updated[activeColIndex].title = e.target.value.toUpperCase();
                              setCategoryFormData({ ...categoryFormData, columns: updated });
                            }}
                            className="px-2.5 py-1 rounded-lg font-bold text-xs bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 uppercase"
                          />
                        </div>

                        {categoryFormData.columns.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = categoryFormData.columns.filter((_, i) => i !== activeColIndex);
                              setCategoryFormData({ ...categoryFormData, columns: updated });
                              setActiveColIndex(Math.max(0, activeColIndex - 1));
                            }}
                            className="text-xs text-rose-500 hover:underline font-bold"
                          >
                            <i className="fa-solid fa-trash-can mr-1" /> Delete Column
                          </button>
                        )}
                      </div>

                      {/* Add Item / Accessory Input */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Add accessory / sub-item (e.g. Notebook Adapters, Fast Chargers, RAMs)..."
                          value={newSubItemInput}
                          onChange={(e) => setNewSubItemInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (!newSubItemInput.trim()) return;
                              const updated = [...categoryFormData.columns];
                              if (!updated[activeColIndex].items) updated[activeColIndex].items = [];
                              updated[activeColIndex].items.push(newSubItemInput.trim());
                              setCategoryFormData({ ...categoryFormData, columns: updated });
                              setNewSubItemInput('');
                            }
                          }}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newSubItemInput.trim()) return;
                            const updated = [...categoryFormData.columns];
                            if (!updated[activeColIndex].items) updated[activeColIndex].items = [];
                            updated[activeColIndex].items.push(newSubItemInput.trim());
                            setCategoryFormData({ ...categoryFormData, columns: updated });
                            setNewSubItemInput('');
                          }}
                          className="px-4 py-1.5 rounded-xl bg-techla-600 hover:bg-techla-500 text-white font-bold text-xs shrink-0"
                        >
                          + Add Item
                        </button>
                      </div>

                      {/* Pill List of Accessories in Column */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {categoryFormData.columns[activeColIndex].items?.map((item, itemIdx) => (
                          <span
                            key={itemIdx}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm"
                          >
                            <span>{item}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...categoryFormData.columns];
                                updated[activeColIndex].items = updated[activeColIndex].items.filter((_, i) => i !== itemIdx);
                                setCategoryFormData({ ...categoryFormData, columns: updated });
                              }}
                              className="text-slate-400 hover:text-rose-500 ml-1 text-xs"
                              title="Remove item"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Save Category Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!categoryFormData.name.trim()) {
                        alert('Please enter a category title');
                        return;
                      }
                      try {
                        const url = editingCategory
                          ? `${API_BASE_URL}/categories/${editingCategory.id}`
                          : `${API_BASE_URL}/categories`;
                        const method = editingCategory ? 'PUT' : 'POST';

                        const res = await fetch(url, {
                          method,
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify(categoryFormData),
                        });

                        if (res.ok) {
                          setShowAddCategory(false);
                          setEditingCategory(null);
                          invalidateClientCache('categories');
                          fetchCategories();
                        } else {
                          const errData = await res.json();
                          alert('Error: ' + (errData.error || 'Failed to save category'));
                        }
                      } catch (err) {
                        alert('Failed: ' + err.message);
                      }
                    }}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 text-white font-bold text-xs shadow-md active:scale-95 transition-all"
                  >
                    {editingCategory ? 'Update Category' : 'Save & Publish Category'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAddCategory(false);
                      setEditingCategory(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* List of Existing Categories with Columns & Items Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {categoriesList.map((cat) => (
                <div
                  key={cat.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4 hover:border-techla-500/50 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-techla-50 dark:bg-white/10 text-techla-600 dark:text-cyan-400 flex items-center justify-center text-lg">
                          <i className={`fa-solid ${cat.icon || 'fa-layer-group'}`} />
                        </div>
                        <div>
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                            {cat.name}
                          </h4>
                          <span className="text-[10px] text-slate-400 font-mono">
                            slug: {cat.slug} • order: {cat.order}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingCategory(cat);
                            setCategoryFormData({
                              name: cat.name,
                              icon: cat.icon || 'fa-layer-group',
                              columns: Array.isArray(cat.columns) && cat.columns.length > 0 ? cat.columns : [
                                { title: 'ACCESSORIES', items: [] },
                                { title: 'MAIN ITEMS', items: [] },
                                { title: 'BRAND MODELS', items: [] },
                              ],
                            });
                            setShowAddCategory(true);
                            window.scrollTo({ top: 300, behavior: 'smooth' });
                          }}
                          className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-500 hover:text-white text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                          title="Edit Category & Accessories"
                        >
                          <i className="fa-solid fa-pen-to-square text-xs" />
                        </button>

                        <button
                          onClick={async () => {
                            if (!window.confirm(`Delete category "${cat.name}" and all its accessories?`)) return;
                            try {
                              const res = await fetch(`${API_BASE_URL}/categories/${cat.id}`, {
                                method: 'DELETE',
                                headers: { Authorization: `Bearer ${token}` },
                              });
                              if (res.ok) {
                                invalidateClientCache('categories');
                                fetchCategories();
                              }
                            } catch (err) {
                              alert('Delete error: ' + err.message);
                            }
                          }}
                          className="w-8 h-8 rounded-xl bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 flex items-center justify-center transition-colors"
                          title="Delete Category"
                        >
                          <i className="fa-solid fa-trash-can text-xs" />
                        </button>
                      </div>
                    </div>

                    {/* Columns Preview */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      {Array.isArray(cat.columns) && cat.columns.map((col, cIdx) => (
                        <div key={cIdx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/5 space-y-1.5">
                          <span className="font-heading font-black text-[10px] text-techla-600 dark:text-cyan-400 uppercase tracking-wider block border-b border-slate-200 dark:border-white/5 pb-0.5">
                            {col.title} ({col.items?.length || 0})
                          </span>
                          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 line-clamp-4">
                            {col.items?.slice(0, 4).map((item, iIdx) => (
                              <li key={iIdx} className="truncate">• {item}</li>
                            ))}
                            {(col.items?.length || 0) > 4 && (
                              <li className="text-[10px] text-slate-400 font-semibold">+ {col.items.length - 4} more</li>
                            )}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <i className="fa-solid fa-circle-check text-[10px]" />
                    <span>Synchronized across Desktop Navbar & Mobile QuickBar</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: ORDERS ==================== */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {/* Order Status Filter Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {['ALL', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((st) => {
                const count = st === 'ALL' ? orders.length : orders.filter((o) => o.status === st).length;
                const isSelected = orderStatusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                        : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-techla-500/40'
                    }`}
                  >
                    <span>{st === 'ALL' ? 'All Orders' : st === 'DELIVERED' ? 'Delivered / Completed' : st}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Order Channel / Source Filter Bar (WhatsApp AI vs Website) */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'ALL', label: 'All Channels', icon: 'fa-solid fa-layer-group', count: orders.length, activeCls: 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' },
                { key: 'WHATSAPP_AI', label: 'WhatsApp AI Orders', icon: 'fa-brands fa-whatsapp', count: orders.filter(isWhatsAppAiOrder).length, activeCls: 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20' },
                { key: 'WEBSITE', label: 'Website (techla.lk) Orders', icon: 'fa-solid fa-globe', count: orders.filter((o) => !isWhatsAppAiOrder(o)).length, activeCls: 'bg-blue-600 text-white shadow-md shadow-blue-500/20' },
              ].map((src) => {
                const isSelected = orderSourceFilter === src.key;
                return (
                  <button
                    key={src.key}
                    type="button"
                    onClick={() => setOrderSourceFilter(src.key)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? src.activeCls
                        : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-emerald-500/40'
                    }`}
                  >
                    <i className={`${src.icon} text-xs`} />
                    <span>{src.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        isSelected ? 'bg-white/20 text-current' : 'bg-slate-100 dark:bg-white/10 text-slate-500'
                      }`}
                    >
                      {src.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {orders.filter((o) => {
              const statusOk = orderStatusFilter === 'ALL' || o.status === orderStatusFilter;
              const srcOk =
                orderSourceFilter === 'ALL' ||
                (orderSourceFilter === 'WHATSAPP_AI' ? isWhatsAppAiOrder(o) : !isWhatsAppAiOrder(o));
              return statusOk && srcOk;
            }).length === 0 ? (
              <div className="p-10 text-center rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-slate-400">
                <i className="fa-solid fa-box-open text-3xl mb-2" />
                <h4 className="font-bold text-sm">
                  {orderStatusFilter === 'ALL' && orderSourceFilter === 'ALL' ? 'No orders yet' : 'No matching orders'}
                </h4>
                <p className="text-xs mt-0.5">When customers place orders via Website or WhatsApp AI, they will show up here with source tags.</p>
              </div>
            ) : (
              orders
                .filter((o) => {
                  const statusOk = orderStatusFilter === 'ALL' || o.status === orderStatusFilter;
                  const srcOk =
                    orderSourceFilter === 'ALL' ||
                    (orderSourceFilter === 'WHATSAPP_AI' ? isWhatsAppAiOrder(o) : !isWhatsAppAiOrder(o));
                  return statusOk && srcOk;
                })
                .map((order) => {
                  const badge = getOrderStatusBadge(order.status);
                  const fromWaAi = isWhatsAppAiOrder(order);
                  return (
                    <div
                      key={order.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 dark:border-white/5 pb-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-black text-techla-600 dark:text-cyan-400">
                              #{order.id.slice(0, 8).toUpperCase()}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${badge.cls}`}
                            >
                              <i className={`fa-solid ${badge.icon} text-[9px]`} />
                              <span>{badge.label}</span>
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                fromWaAi
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25'
                              }`}
                            >
                              <i className={fromWaAi ? 'fa-brands fa-whatsapp text-[10px]' : 'fa-solid fa-globe text-[9px]'} />
                              <span>{fromWaAi ? 'WhatsApp AI' : 'Website'}</span>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                order.userId
                                  ? 'bg-blue-500/10 text-blue-500'
                                  : 'bg-purple-500/10 text-purple-400'
                              }`}
                            >
                              {order.userId ? 'Registered User' : 'Guest'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString()}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(order.id, 'DELIVERED')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                              title="Mark order as Delivered & unlock customer review"
                            >
                              <i className="fa-solid fa-check-double text-[10px]" />
                              <span>Mark Completed</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => sendWhatsAppOrderUpdate(order)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-white border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1.5 transition-all"
                            title={
                              order.status === 'DELIVERED'
                                ? 'Send WhatsApp Delivery Notice + Verified Feedback Link'
                                : 'Send WhatsApp Order Tracking Link'
                            }
                          >
                            <i className="fa-brands fa-whatsapp text-xs" />
                            <span>{order.status === 'DELIVERED' ? 'Send Review Link' : 'WhatsApp Status'}</span>
                          </button>

                          <select
                            value={order.status}
                            onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                            className="text-xs font-bold px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 focus:outline-none focus:border-techla-500 dark:bg-[#0c1a36]"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="CONFIRMED">CONFIRMED</option>
                            <option value="PROCESSING">PROCESSING</option>
                            <option value="SHIPPED">SHIPPED</option>
                            <option value="DELIVERED">DELIVERED (COMPLETED)</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>

                          {(order.status === 'CANCELLED' || order.status === 'DELIVERED') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(order)}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/30 text-[11px] font-bold flex items-center gap-1.5 transition-all active:scale-95"
                              title="Permanently delete this Cancelled / Completed order to free DB storage"
                            >
                              <i className="fa-solid fa-trash-can text-[10px]" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Customer:</span>
                          <p className="font-bold">{order.customerName}</p>
                          <a href={`tel:${order.customerPhone}`} className="text-techla-600 dark:text-cyan-400 font-bold block">
                            📞 {order.customerPhone}
                          </a>
                          {order.customerEmail && (
                            <span className="text-[10px] text-slate-500 break-all block">{order.customerEmail}</span>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Address &amp; Courier:</span>
                          <p className="text-slate-700 dark:text-slate-300">{order.shippingAddress}</p>
                          {order.notes && (
                            <p className="text-[10px] font-semibold text-sky-700 dark:text-cyan-300 mt-1 bg-sky-500/10 px-2 py-1 rounded-lg border border-sky-500/20">
                              📝 {order.notes}
                            </p>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Payment Method:</span>
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                            order.paymentMethod === 'cod'
                              ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                              : order.paymentMethod === 'koko'
                              ? 'bg-violet-500/10 text-violet-600 border border-violet-500/20'
                              : 'bg-techla-500/10 text-techla-600 dark:text-cyan-400 border border-techla-500/20'
                          }`}>
                            {order.paymentMethod === 'helapay'
                              ? 'LANKAQR'
                              : order.paymentMethod?.toUpperCase() || 'COD'}
                          </span>
                          {order.paymentReceipt && (
                            String(order.paymentReceipt).startsWith('data:image/') ||
                            String(order.paymentReceipt).startsWith('http') ? (
                              <button
                                type="button"
                                onClick={() => setPreviewSlipUrl(order.paymentReceipt)}
                                className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 transition-all"
                              >
                                <i className="fa-solid fa-receipt" />
                                <span>View Uploaded Slip</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-500 block truncate font-mono mt-0.5">
                                Ref: {order.paymentReceipt}
                              </span>
                            )
                          )}
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Amount:</span>
                          <p className="font-tech text-sm font-extrabold text-techla-600 dark:text-cyan-400">
                            LKR {Number(order.totalAmount).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 dark:border-white/5 pt-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          Items ({order.items?.length || 0}):
                        </span>
                        <div className="space-y-1">
                          {order.items?.map((item) => (
                            <div key={item.id} className="flex justify-between text-xs py-0.5">
                              <span className="truncate">{item.quantity}x {item.title}</span>
                              <span className="font-tech font-bold shrink-0 ml-2">
                                LKR {(item.price * item.quantity).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        )}

        {/* ==================== TAB: CUSTOMER REVIEWS APPROVAL ==================== */}
        {activeTab === 'reviews' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider mb-1.5">
                  <i className="fa-solid fa-shield-check" />
                  <span>Verified Buyer Moderation</span>
                </div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white font-heading">
                  Customer Product Feedback & Approval
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Only customers whose orders are marked <strong>DELIVERED</strong> can submit feedback. Reviews stay hidden until you click <strong>Approve & Publish</strong> — once approved, they appear directly under the ordered product!
                </p>
              </div>
              <button
                type="button"
                onClick={fetchReviewsAdmin}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-2 shrink-0 self-start sm:self-center"
              >
                <i className="fa-solid fa-rotate" />
                <span>Refresh</span>
              </button>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {[
                { key: 'ALL', label: 'All Reviews' },
                { key: 'PENDING', label: 'Pending Approval' },
                { key: 'APPROVED', label: 'Approved (Live)' },
                { key: 'REJECTED', label: 'Rejected / Hidden' },
              ].map((tab) => {
                const count =
                  tab.key === 'ALL'
                    ? reviewsList.length
                    : reviewsList.filter((r) => r.status === tab.key).length;
                const active = reviewStatusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setReviewStatusFilter(tab.key)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      active
                        ? 'bg-techla-600 text-white shadow-md shadow-techla-500/20'
                        : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {reviewsList.filter((r) => reviewStatusFilter === 'ALL' || r.status === reviewStatusFilter).length === 0 ? (
              <div className="p-10 text-center rounded-3xl bg-white dark:bg-[#071126] border-2 border-dashed border-slate-200 dark:border-white/10 text-slate-400">
                <i className="fa-solid fa-star text-3xl mb-2 text-amber-400/60" />
                <h4 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                  No customer feedback in this category yet
                </h4>
                <p className="text-xs mt-1 max-w-md mx-auto">
                  When an order is marked <strong>DELIVERED</strong>, customers can submit star ratings & comments from <strong>Track / My Orders</strong>, and they will appear here for your approval.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {reviewsList
                  .filter((r) => reviewStatusFilter === 'ALL' || r.status === reviewStatusFilter)
                  .map((rev) => {
                    const isUpdating = updatingReviewId === rev.id;
                    const statusBadge =
                      rev.status === 'APPROVED'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : rev.status === 'REJECTED'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';

                    return (
                      <div
                        key={rev.id}
                        className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${statusBadge}`}>
                                {rev.status === 'APPROVED'
                                  ? 'Approved • Live on Product'
                                  : rev.status === 'REJECTED'
                                  ? 'Rejected / Hidden'
                                  : 'Pending Approval'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                ✓ Verified Order #{rev.orderShortId || rev.orderId?.slice(0, 8).toUpperCase()}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(rev.createdAt).toLocaleDateString()} {new Date(rev.createdAt).toLocaleTimeString()}
                              </span>
                            </div>

                            <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                              Product: <span className="text-techla-600 dark:text-cyan-400">{rev.productTitle}</span>
                            </h4>

                            <div className="flex items-center gap-2 text-xs">
                              <div className="flex items-center gap-0.5 text-amber-400">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <i
                                    key={star}
                                    className={`fa-solid fa-star text-xs ${
                                      star <= Number(rev.rating || 0) ? 'text-amber-400' : 'text-slate-300 dark:text-slate-700'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="font-bold text-slate-700 dark:text-slate-200">
                                {rev.customerName}
                              </span>
                              {rev.customerPhone && (
                                <span className="text-slate-400 text-[11px]">({rev.customerPhone})</span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {rev.status !== 'APPROVED' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() => handleUpdateReviewStatus(rev.id, 'APPROVED')}
                                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                              >
                                <i className="fa-solid fa-check" />
                                <span>Approve & Publish</span>
                              </button>
                            )}
                            {rev.status !== 'REJECTED' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() => handleUpdateReviewStatus(rev.id, 'REJECTED')}
                                className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-700 dark:text-amber-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
                              >
                                <i className="fa-solid fa-eye-slash" />
                                <span>{rev.status === 'APPROVED' ? 'Hide' : 'Reject'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleDeleteReview(rev.id)}
                              className="w-9 h-9 rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white transition-colors flex items-center justify-center disabled:opacity-50"
                              title="Delete Review"
                            >
                              <i className="fa-solid fa-trash-can text-xs" />
                            </button>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          “{rev.comment}”
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: SETTINGS & PASSWORD ==================== */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* 1. Store Hotlines & Banner Config */}
            <form
              onSubmit={handleSaveSettings}
              className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
            >
              <div>
                <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <i className="fa-solid fa-phone text-techla-500" />
                  <span>Store Contact & Hotlines</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Change the sales numbers and notice bar displayed on Techla.lk.
                </p>
              </div>

              {settingsMsg && (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 text-xs font-bold text-techla-600 dark:text-cyan-400">
                  {settingsMsg}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-bold uppercase tracking-wider text-slate-400">
                      Hotline Phone Numbers (Display on Website)
                    </label>
                    <button
                      type="button"
                      onClick={() => setHotlineList((prev) => [...prev, ''])}
                      className="px-2.5 py-1 rounded-lg bg-techla-500/10 hover:bg-techla-500/20 text-techla-600 dark:text-cyan-400 font-bold text-[11px] flex items-center gap-1 transition-colors"
                    >
                      <i className="fa-solid fa-plus text-[10px]" />
                      <span>Add Number</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {hotlineList.map((num, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-7 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-black text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={num}
                          onChange={(e) => {
                            const next = hotlineList.map((item, i) => (i === idx ? e.target.value : item));
                            setHotlineList(next);
                            setSiteSettings((prev) => ({
                              ...prev,
                              hotlinePhone: joinPhoneList(next),
                            }));
                          }}
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                          placeholder={idx === 0 ? '+94 75 640 4100' : '+94 77 123 4567'}
                        />
                        {hotlineList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = hotlineList.filter((_, i) => i !== idx);
                              setHotlineList(next);
                              setSiteSettings((prev) => ({
                                ...prev,
                                hotlinePhone: joinPhoneList(next),
                              }));
                            }}
                            title="Remove number"
                            className="w-9 h-9 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0 transition-colors"
                          >
                            <i className="fa-solid fa-trash-can text-xs" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {joinPhoneList(hotlineList) && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Displayed on site as:{' '}
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {joinPhoneList(hotlineList)}
                      </span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    WhatsApp Number (Digits with country code, e.g. 94771234567)
                  </label>
                  <input
                    type="text"
                    value={siteSettings.whatsappNumber}
                    onChange={(e) => setSiteSettings({ ...siteSettings, whatsappNumber: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    placeholder="94771234567"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Store Email
                  </label>
                  <input
                    type="email"
                    value={siteSettings.storeEmail}
                    onChange={(e) => setSiteSettings({ ...siteSettings, storeEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    placeholder="support@techla.lk"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Top Notice Bar Text
                  </label>
                  <textarea
                    rows={2}
                    value={siteSettings.noticeBanner}
                    onChange={(e) => setSiteSettings({ ...siteSettings, noticeBanner: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={settingsLoading}
                className="w-full py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {settingsLoading ? 'Saving...' : 'Save Hotline & Store Settings'}
              </button>
            </form>

            {/* 2. Official Bank Accounts, QR & Payment Gateways (Koko / HelaPay) */}
            <form
              onSubmit={handleSaveSettings}
              className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <i className="fa-solid fa-building-columns text-emerald-500" />
                    <span>Bank Accounts, LankaQR &amp; Payment Methods</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Add unlimited bank accounts &amp; upload each bank&apos;s real QR image from your files (no fake auto-generated QR).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setBankAccountsList((prev) => [
                      ...prev,
                      {
                        id: `bank-${Date.now()}`,
                        bankName: '',
                        branchName: '',
                        accountName: '',
                        accountNumber: '',
                        qrImageUrl: '',
                      },
                    ])
                  }
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-extrabold text-[11px] flex items-center gap-1.5 shrink-0 transition-all"
                >
                  <i className="fa-solid fa-plus text-[10px]" />
                  <span>Add Bank Account</span>
                </button>
              </div>

              {settingsMsg && (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 text-xs font-bold text-techla-600 dark:text-cyan-400">
                  {settingsMsg}
                </div>
              )}

              <div className="space-y-4 text-xs">
                {/* 0. INDIVIDUAL PAYMENT METHOD ON / OFF TOGGLES */}
                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 space-y-2.5">
                  <span className="font-extrabold uppercase tracking-wider text-[11px] text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-toggle-on text-indigo-500" />
                    <span>Enable / Disable Checkout Payment Methods</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { key: 'cod', label: 'Cash on Delivery', icon: 'fa-truck-fast text-emerald-500' },
                      { key: 'bank', label: 'Bank Transfer', icon: 'fa-building-columns text-techla-500' },
                      { key: 'koko', label: 'Koko Pay (3×)', icon: 'fa-credit-card text-violet-500' },
                      { key: 'helapay', label: 'Pay with QR (LankaQR)', icon: 'fa-qrcode text-amber-500' },
                    ].map((opt) => (
                      <label
                        key={opt.key}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer select-none transition-all ${
                          paymentOptions[opt.key]
                            ? 'bg-white dark:bg-[#071126] border-indigo-400/50 text-slate-900 dark:text-white'
                            : 'bg-slate-100/70 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 line-through'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(paymentOptions[opt.key])}
                          onChange={(e) =>
                            setPaymentOptions((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-indigo-600 cursor-pointer shrink-0"
                        />
                        <i className={`fa-solid ${opt.icon} text-xs shrink-0`} />
                        <span className="font-bold text-[11px] leading-tight">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Unlimited Bank Accounts + Per-Account Real QR Upload & Bank Logo */}
                <div className="space-y-3">
                  {bankAccountsList.map((bank, bIdx) => {
                    const brand = getBankBrandMeta(bank.bankName);
                    return (
                    <div
                      key={bank.id || bIdx}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                          {bank.bankLogoUrl || brand.defaultLogo ? (
                            <img
                              src={bank.bankLogoUrl || brand.defaultLogo}
                              alt={bank.bankName || 'Bank'}
                              className="h-6 w-auto max-w-[54px] rounded-md object-contain bg-white border border-slate-200 p-0.5"
                            />
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[9px] font-black border ${brand.bg} ${brand.text} ${brand.border}`}
                            >
                              {brand.short}
                            </span>
                          )}
                          <span>Bank Account #{bIdx + 1}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label className="px-2 py-1 rounded-lg bg-white dark:bg-white/10 hover:bg-slate-100 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 font-bold text-[10px] cursor-pointer flex items-center gap-1">
                            <i className={`fa-solid ${uploadingBankLogoIdx === bIdx ? 'fa-spinner fa-spin' : 'fa-image'} text-[9px] text-techla-500`} />
                            <span>{bank.bankLogoUrl ? 'Change Logo' : 'Upload Logo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleBankLogoFileUpload(bIdx, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {bank.bankLogoUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setBankAccountsList((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, bankLogoUrl: '' } : item))
                                )
                              }
                              className="px-1.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold"
                              title="Reset to auto bank badge"
                            >
                              ×
                            </button>
                          )}
                          {bankAccountsList.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setBankAccountsList((prev) => prev.filter((_, i) => i !== bIdx))
                              }
                              className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 font-bold text-[10px] flex items-center gap-1"
                            >
                              <i className="fa-solid fa-trash-can text-[9px]" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-1">
                            Bank Name
                          </label>
                          <input
                            type="text"
                            value={bank.bankName || ''}
                            onChange={(e) =>
                              setBankAccountsList((prev) =>
                                prev.map((item, i) => (i === bIdx ? { ...item, bankName: e.target.value } : item))
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white"
                            placeholder="Bank of Ceylon / Commercial Bank"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-1">
                            Branch Name
                          </label>
                          <input
                            type="text"
                            value={bank.branchName || ''}
                            onChange={(e) =>
                              setBankAccountsList((prev) =>
                                prev.map((item, i) => (i === bIdx ? { ...item, branchName: e.target.value } : item))
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white"
                            placeholder="Matale / Ukuwela Branch"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-1">
                            Account Name / Beneficiary
                          </label>
                          <input
                            type="text"
                            value={bank.accountName || ''}
                            onChange={(e) =>
                              setBankAccountsList((prev) =>
                                prev.map((item, i) => (i === bIdx ? { ...item, accountName: e.target.value } : item))
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white"
                            placeholder="TECHLA (PVT) LTD"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-1">
                            Account Number
                          </label>
                          <input
                            type="text"
                            value={bank.accountNumber || ''}
                            onChange={(e) =>
                              setBankAccountsList((prev) =>
                                prev.map((item, i) => (i === bIdx ? { ...item, accountNumber: e.target.value } : item))
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-bold text-techla-600 dark:text-cyan-400 tracking-wider font-tech"
                            placeholder="0008634434"
                          />
                        </div>
                      </div>

                      {/* Real LankaQR / Bank QR Image File Upload (Optional per Bank) */}
                      <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {bank.qrImageUrl ? (
                            <img
                              src={bank.qrImageUrl}
                              alt={`${bank.bankName || 'Bank'} QR`}
                              className="w-14 h-14 rounded-xl object-contain bg-white border border-slate-200 p-1 shadow-sm"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-white dark:bg-white/5 border border-dashed border-slate-300 dark:border-white/20 flex items-center justify-center text-slate-400">
                              <i className="fa-solid fa-qrcode text-lg opacity-50" />
                            </div>
                          )}
                          <div>
                            <span className="font-extrabold text-[11px] text-slate-800 dark:text-slate-200 block">
                              Bank / LankaQR Image (Optional)
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                              {bank.qrImageUrl
                                ? '✅ Real QR uploaded — will show next to this bank at checkout.'
                                : 'No QR uploaded (only bank details will show at checkout).'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-xl bg-techla-600 hover:bg-techla-500 text-white font-extrabold text-[11px] cursor-pointer flex items-center gap-1.5 shadow-sm transition-all">
                            <i className={`fa-solid ${uploadingBankQrIdx === bIdx ? 'fa-spinner fa-spin' : 'fa-upload'} text-[10px]`} />
                            <span>
                              {uploadingBankQrIdx === bIdx
                                ? 'Uploading...'
                                : bank.qrImageUrl
                                ? 'Replace QR'
                                : 'Upload QR File'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleBankQrFileUpload(bIdx, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {bank.qrImageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setBankAccountsList((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, qrImageUrl: '' } : item))
                                )
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 font-bold text-[11px]"
                            >
                              Remove QR
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>

                {/* ISLAND-WIDE COURIER / DELIVERY PARTNERS & OPTIONAL CHARGES */}
                <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold uppercase tracking-wider text-[11px] text-sky-800 dark:text-cyan-300 flex items-center gap-1.5">
                      <i className="fa-solid fa-box-open text-sky-500" />
                      <span>Island-Wide Delivery Companies (Outside Matale)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDeliverySettings((prev) => ({
                          ...prev,
                          couriers: [
                            ...(prev.couriers || []),
                            {
                              id: `courier-${Date.now()}`,
                              name: '',
                              charge: 550,
                              eta: '1–3 Working Days',
                              enabled: true,
                            },
                          ],
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-[10px] flex items-center gap-1"
                    >
                      <i className="fa-solid fa-plus text-[9px]" />
                      <span>Add Courier</span>
                    </button>
                  </div>

                  {/* Hide / Show Delivery Charges Toggle */}
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-[#071126] border border-sky-500/25 cursor-pointer select-none">
                    <div>
                      <span className="font-extrabold text-[11px] text-slate-900 dark:text-white block">
                        Show Delivery Charges to Customers
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                        Turn OFF to hide LKR delivery fees on Product &amp; Checkout pages (courier names still show).
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(deliverySettings.showDeliveryCharges)}
                      onChange={(e) =>
                        setDeliverySettings((prev) => ({
                          ...prev,
                          showDeliveryCharges: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-sky-600 cursor-pointer shrink-0"
                    />
                  </label>

                  <div className="space-y-2">
                    {(deliverySettings.couriers || []).map((c, cIdx) => (
                      <div
                        key={c.id || cIdx}
                        className="p-2.5 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 space-y-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-5">
                            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                              Delivery Company
                            </label>
                            <input
                              type="text"
                              value={c.name || ''}
                              onChange={(e) =>
                                setDeliverySettings((prev) => ({
                                  ...prev,
                                  couriers: prev.couriers.map((item, i) =>
                                    i === cIdx ? { ...item, name: e.target.value } : item
                                  ),
                                }))
                              }
                              placeholder="Pronto Lanka / Koombiyo"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                              Charge (LKR)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={c.charge ?? 0}
                              onChange={(e) =>
                                setDeliverySettings((prev) => ({
                                  ...prev,
                                  couriers: prev.couriers.map((item, i) =>
                                    i === cIdx ? { ...item, charge: Number(e.target.value) || 0 } : item
                                  ),
                                }))
                              }
                              placeholder="550"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold text-techla-600 dark:text-cyan-400"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                              Est. Time
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={c.eta || ''}
                                onChange={(e) =>
                                  setDeliverySettings((prev) => ({
                                    ...prev,
                                    couriers: prev.couriers.map((item, i) =>
                                      i === cIdx ? { ...item, eta: e.target.value } : item
                                    ),
                                  }))
                                }
                                placeholder="1–3 Days"
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                              />
                              <input
                                type="checkbox"
                                checked={c.enabled !== false}
                                onChange={(e) =>
                                  setDeliverySettings((prev) => ({
                                    ...prev,
                                    couriers: prev.couriers.map((item, i) =>
                                      i === cIdx ? { ...item, enabled: e.target.checked } : item
                                    ),
                                  }))
                                }
                                title="Enable / Disable this courier"
                                className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDeliverySettings((prev) => ({
                                    ...prev,
                                    couriers: prev.couriers.filter((_, i) => i !== cIdx),
                                  }))
                                }
                                className="w-7 h-7 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 flex items-center justify-center shrink-0"
                                title="Remove courier"
                              >
                                <i className="fa-solid fa-trash-can text-[10px]" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <span className="font-extrabold uppercase tracking-wider text-[11px] text-amber-700 dark:text-amber-400 block flex items-center gap-1.5">
                    <i className="fa-solid fa-truck-fast text-amber-500" />
                    <span>Cash on Delivery Notice &amp; Payment Support Hotlines</span>
                  </span>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      Cash on Delivery Notice (Displayed on Checkout)
                    </label>
                    <input
                      type="text"
                      value={siteSettings.codAvailableArea || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, codAvailableArea: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                      placeholder="Matale & Surrounding Area Only (මාතලේ සහ ඒ අවට ප්‍රදේශ සඳහා පමණි)"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        Payment Support Hotlines (Checkout Call Now)
                      </label>
                      <button
                        type="button"
                        onClick={() => setPaymentHotlineList((prev) => [...prev, ''])}
                        className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 font-bold text-[10px] flex items-center gap-1 transition-colors"
                      >
                        <i className="fa-solid fa-plus text-[9px]" />
                        <span>Add Number</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {paymentHotlineList.map((num, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-6 h-8 rounded-lg bg-white/80 dark:bg-white/10 border border-amber-500/30 text-[10px] font-black text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={num}
                            onChange={(e) => {
                              const next = paymentHotlineList.map((item, i) => (i === idx ? e.target.value : item));
                              setPaymentHotlineList(next);
                              setSiteSettings((prev) => ({
                                ...prev,
                                paymentHotline: joinPhoneList(next),
                              }));
                            }}
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                            placeholder={idx === 0 ? '+94 75 640 4100' : '+94 77 123 4567'}
                          />
                          {paymentHotlineList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = paymentHotlineList.filter((_, i) => i !== idx);
                                setPaymentHotlineList(next);
                                setSiteSettings((prev) => ({
                                  ...prev,
                                  paymentHotline: joinPhoneList(next),
                                }));
                              }}
                              title="Remove number"
                              className="w-8 h-8 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 flex items-center justify-center shrink-0 transition-colors"
                            >
                              <i className="fa-solid fa-trash-can text-[11px]" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
                  <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-800 dark:text-slate-200 block">
                    Koko &amp; LankaQR Payment Settings
                  </span>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      Koko Instructions (Display at checkout)
                    </label>
                    <input
                      type="text"
                      value={siteSettings.kokoInstructions || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, kokoInstructions: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      LankaQR Instructions (Display at checkout)
                    </label>
                    <input
                      type="text"
                      value={siteSettings.helaPayInstructions || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, helaPayInstructions: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={settingsLoading}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {settingsLoading ? 'Saving...' : 'Save Bank & Payment Settings'}
              </button>
            </form>

            {/* 2. Admin Change Password Form */}
            <form
              onSubmit={handleChangePassword}
              className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
            >
              <div>
                <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <i className="fa-solid fa-lock text-amber-500" />
                  <span>Admin Security & Password</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Update your admin login password regularly to keep your store dashboard secure.
                </p>
              </div>

              {passwordMsg.text && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold ${
                    passwordMsg.type === 'success'
                      ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                      : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                  }`}
                >
                  {passwordMsg.text}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Current Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password (admin123)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    New Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new strong password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={passwordLoading}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {passwordLoading ? 'Updating...' : 'Update Admin Password'}
              </button>
            </form>

            {/* 3. Official Security Approval Email (Change Protected by 6-Digit 2FA Code) */}
            <OfficialApprovalEmailCard token={token} />

            {/* 4. Dedicated Contact Us Page Setup (Unlimited Department Phones & Emails) */}
            <AdminContactDirectoryCard token={token} />

          </div>
        )}

        {/* ==================== TAB: CUSTOMERS / REGISTERED USERS ==================== */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-white/5">
                <div>
                  <h3 className="text-lg font-black font-heading flex items-center gap-2">
                    <i className="fa-solid fa-users text-techla-500 text-xl" />
                    <span>Registered Customers & Accounts ({usersList.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    View customer profiles registered via Google OAuth or Email Sign-Up with their order history and contact details.
                  </p>
                </div>
                <button
                  onClick={fetchUsers}
                  disabled={loadingUsers}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-2 self-start sm:self-auto"
                >
                  <i className={`fa-solid fa-rotate ${loadingUsers ? 'animate-spin' : ''}`} />
                  <span>Refresh List</span>
                </button>
              </div>

              {loadingUsers ? (
                <div className="py-16 text-center text-slate-400">
                  <i className="fa-solid fa-circle-notch fa-spin text-3xl mb-3 text-techla-500" />
                  <p className="text-xs font-bold">Loading registered customer accounts...</p>
                </div>
              ) : usersList.length === 0 ? (
                <div className="py-16 text-center text-slate-400">
                  <i className="fa-solid fa-user-slash text-4xl mb-3 text-slate-300 dark:text-slate-600" />
                  <p className="text-sm font-bold">No registered customer accounts found yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-3">Customer / User</th>
                        <th className="p-3">Email Address</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Sign-in Method</th>
                        <th className="p-3">Role</th>
                        <th className="p-3">Orders</th>
                        <th className="p-3">Registered Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {usersList.map((u) => {
                        const isGoogle = !!u.googleId || (u.avatar && u.avatar.includes('googleusercontent.com'));
                        return (
                          <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors">
                            <td className="p-3">
                              <div className="flex items-center gap-3">
                                {u.avatar ? (
                                  <img
                                    src={u.avatar}
                                    alt={u.name || u.email}
                                    className="w-9 h-9 rounded-xl object-cover ring-2 ring-techla-500/20"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-techla-600 to-cyan-500 text-white flex items-center justify-center font-black text-sm uppercase shadow-sm">
                                    {(u.name || u.email || 'U')[0]}
                                  </div>
                                )}
                                <div>
                                  <p className="font-bold text-slate-900 dark:text-white">
                                    {u.name || 'Unnamed Customer'}
                                  </p>
                                  <p className="text-[10px] text-slate-400">ID: #{u.id}</p>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 font-semibold text-slate-600 dark:text-slate-300">
                              {u.email}
                            </td>
                            <td className="p-3 text-slate-500">
                              {u.phone || <span className="text-slate-400 italic">Not provided</span>}
                            </td>
                            <td className="p-3">
                              {isGoogle ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                  <i className="fa-brands fa-google text-xs" />
                                  Google Account
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                                  <i className="fa-solid fa-envelope text-xs" />
                                  Email & Password
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  u.role === 'ADMIN'
                                    ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                                    : 'bg-slate-100 dark:bg-white/5 text-slate-500'
                                }`}
                              >
                                {u.role}
                              </span>
                            </td>
                            <td className="p-3">
                              <span className="font-tech font-bold text-slate-900 dark:text-white px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                                {u._count?.orders ?? 0} orders
                              </span>
                            </td>
                            <td className="p-3 text-slate-400 text-[11px] whitespace-nowrap">
                              {new Date(u.createdAt).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB: AI DIGITAL MARKETING HUB (FB / IG / TIKTOK) ==================== */}
        {activeTab === 'marketing' && (
          <AdminMarketingHub token={token} products={products} storeCards={storeCards} />
        )}

        {/* ==================== TAB: 24/7 WHATSAPP AI SALES & ORDER AGENT ==================== */}
        {activeTab === 'whatsappai' && <AdminWhatsAppAI token={token} />}

        {/* ==================== TAB: ADMIN 2-STEP VERIFICATION (2FA) ==================== */}
        {activeTab === 'security2fa' && (
          <Admin2FASecurity token={token} />
        )}

        {/* ==================== TAB 4: SENSE.LK STYLE QUOTATION BUILDER ==================== */}
        {activeTab === 'quotation' && (
          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-white/5">
                <div>
                  <h3 className="text-lg font-black font-heading flex items-center gap-2">
                    <i className="fa-solid fa-file-invoice text-techla-500 text-xl" />
                    <span>Official Quotation Generator (Sense.lk Style)</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Generate corporate and customer quotations with Techla letterhead, 14-day validity, warranty terms, and instant PDF download.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setQuoteItems([]);
                      setQuoteCustomerName('');
                      setQuoteCompanyName('');
                      setQuotePhone('');
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 transition-all"
                  >
                    Reset Form
                  </button>
                  <button
                    onClick={() => {
                      if (quoteItems.length === 0) {
                        alert('Please add at least 1 item to the quotation.');
                        return;
                      }
                      setIsAdminQuotationModalOpen(true);
                    }}
                    disabled={quoteItems.length === 0}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-techla-500/25 flex items-center gap-2 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <i className="fa-solid fa-print text-sm" />
                    <span>Preview & Print Quotation ({quoteItems.length} Items)</span>
                  </button>
                </div>
              </div>

              {/* Client Information */}
              <div className="mt-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Customer / Corporate Client Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      value={quoteCustomerName}
                      onChange={(e) => setQuoteCustomerName(e.target.value)}
                      placeholder="e.g. Kasun Perera"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Company / Organization (Optional)
                    </label>
                    <input
                      type="text"
                      value={quoteCompanyName}
                      onChange={(e) => setQuoteCompanyName(e.target.value)}
                      placeholder="e.g. Perera Holdings (Pvt) Ltd"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={quotePhone}
                      onChange={(e) => setQuotePhone(e.target.value)}
                      placeholder="e.g. 077 123 4567"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={quoteEmail}
                      onChange={(e) => setQuoteEmail(e.target.value)}
                      placeholder="e.g. client@example.com"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Add Product from Catalog */}
              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-white/5 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-techla-600 dark:text-cyan-400 flex items-center gap-1.5">
                    <i className="fa-solid fa-boxes-stacked" />
                    <span>Option A: Pick from Store Inventory</span>
                  </h4>
                  <div className="flex gap-2">
                    <select
                      value={selectedProductToAdd}
                      onChange={(e) => setSelectedProductToAdd(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs"
                    >
                      <option value="">-- Choose a Product --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} - LKR {Number(p.price).toLocaleString()}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedProductToAdd) return;
                        const found = products.find((p) => p.id === selectedProductToAdd);
                        if (found) {
                          setQuoteItems((prev) => [
                            ...prev,
                            {
                              id: found.id + '-' + Date.now(),
                              title: found.title,
                              price: Number(found.price),
                              qty: 1,
                              condition: found.condition || 'Brand New (Official Warranty)',
                              category: found.category,
                            },
                          ]);
                          setSelectedProductToAdd('');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-techla-600 hover:bg-techla-500 text-white font-bold text-xs shrink-0 transition-all"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                {/* Add Custom / Quotation-only Item */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                    <i className="fa-solid fa-plus-circle" />
                    <span>Option B: Add Custom Item (Parts / Sourcing)</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Custom item name..."
                      value={customItemTitle}
                      onChange={(e) => setCustomItemTitle(e.target.value)}
                      className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Price (LKR)"
                      value={customItemPrice}
                      onChange={(e) => setCustomItemPrice(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs font-tech"
                    />
                    <input
                      type="text"
                      placeholder="Warranty (e.g. 2 Years)"
                      value={customItemWarranty}
                      onChange={(e) => setCustomItemWarranty(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!customItemTitle || !customItemPrice) {
                          alert('Please enter item name and price.');
                          return;
                        }
                        setQuoteItems((prev) => [
                          ...prev,
                          {
                            id: 'custom-' + Date.now(),
                            title: customItemTitle,
                            price: Number(customItemPrice),
                            qty: 1,
                            condition: customItemWarranty,
                            category: 'Custom Hardware',
                          },
                        ]);
                        setCustomItemTitle('');
                        setCustomItemPrice('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition-all"
                    >
                      + Add Item
                    </button>
                  </div>
                </div>
              </div>

              {/* Quotation Table */}
              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-white/5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Quotation Line Items ({quoteItems.length})
                  </h4>
                  {quoteItems.length > 0 && (
                    <span className="font-tech text-xs text-slate-500">
                      Subtotal: LKR {quoteItems.reduce((acc, i) => acc + (i.price * (i.qty || 1)), 0).toLocaleString()}
                    </span>
                  )}
                </div>

                {quoteItems.length === 0 ? (
                  <div className="p-8 text-center border-2 border-dashed border-slate-200 dark:border-white/10 rounded-2xl text-slate-400 text-xs">
                    <i className="fa-solid fa-file-circle-plus text-3xl mb-2 text-slate-300 dark:text-slate-600" />
                    <p>No products added to quotation yet. Use Option A or Option B above.</p>
                  </div>
                ) : (
                  <div className="border border-slate-200 dark:border-white/10 rounded-2xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 font-bold">
                        <tr>
                          <th className="p-3">#</th>
                          <th className="p-3">Product Description</th>
                          <th className="p-3">Warranty</th>
                          <th className="p-3 text-right">Unit Price (LKR)</th>
                          <th className="p-3 text-center">Qty</th>
                          <th className="p-3 text-right">Total (LKR)</th>
                          <th className="p-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {quoteItems.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                            <td className="p-3 text-slate-400 font-tech">{idx + 1}</td>
                            <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                              {item.title}
                            </td>
                            <td className="p-3 text-[11px] text-emerald-600 dark:text-emerald-400">
                              {item.condition || 'Official Warranty'}
                            </td>
                            <td className="p-3 text-right font-tech font-bold">
                              {Number(item.price).toLocaleString()}
                            </td>
                            <td className="p-3 text-center">
                              <div className="inline-flex items-center gap-1 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuoteItems((prev) =>
                                      prev.map((i) =>
                                        i.id === item.id ? { ...i, qty: Math.max(1, (i.qty || 1) - 1) } : i
                                      )
                                    );
                                  }}
                                  className="text-slate-500 hover:text-slate-900 font-bold px-1"
                                >
                                  -
                                </button>
                                <span className="font-tech font-bold">{item.qty || 1}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuoteItems((prev) =>
                                      prev.map((i) =>
                                        i.id === item.id ? { ...i, qty: (i.qty || 1) + 1 } : i
                                      )
                                    );
                                  }}
                                  className="text-slate-500 hover:text-slate-900 font-bold px-1"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="p-3 text-right font-tech font-bold text-techla-600 dark:text-cyan-400">
                              {(Number(item.price) * (item.qty || 1)).toLocaleString()}
                            </td>
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() => setQuoteItems((prev) => prev.filter((i) => i.id !== item.id))}
                                className="w-7 h-7 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white transition-colors"
                              >
                                <i className="fa-solid fa-trash-can text-xs" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* ==================== TAB: HERO BANNERS (SINGER.LK STYLE SLIDER) ==================== */}
        {activeTab === 'banners' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Header & Default Banner Toggle */}
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-black uppercase tracking-wider mb-2">
                  <i className="fa-solid fa-sparkles" />
                  <span>Seasonal Campaign Slider</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white font-heading">
                  Home Page Hero Banner Manager
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  Add, reorder, hide, or delete promotional banners (Christmas, Avurudu, Flash Sales, New Arrivals) — slides auto-rotate on the storefront just like Singer.lk. Recommended sizes:{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">Desktop: 1920 × 600 px (16:5)</span>
                  {' • '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">Mobile: 900 × 500 px (16:9)</span>.
                </p>
              </div>

              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 shrink-0">
                <div className="text-xs">
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    Include Default Techla Banner
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Show TECHLA classic hero alongside custom slides
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingBanners}
                  onClick={handleToggleDefaultBannerSlide}
                  className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                    showDefaultBannerSlide ? 'bg-techla-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  aria-label="Toggle default Techla hero slide"
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      showDefaultBannerSlide ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {bannerMsg.text && (
              <div
                className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                  bannerMsg.type === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                }`}
              >
                <i
                  className={`fa-solid ${
                    bannerMsg.type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-check'
                  }`}
                />
                <span>{bannerMsg.text}</span>
              </div>
            )}

            {/* Add / Edit Banner Slide Form */}
            <form
              onSubmit={handleBannerFormSubmit}
              className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border-2 border-techla-500/30 shadow-lg space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <i className={`fa-solid ${editingBannerId ? 'fa-pen-to-square text-amber-500' : 'fa-plus-circle text-techla-500'}`} />
                  <span>{editingBannerId ? 'Edit Banner Slide' : 'Add New Seasonal Banner Slide'}</span>
                </h3>
                {editingBannerId && (
                  <button
                    type="button"
                    onClick={resetBannerForm}
                    className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-white/20"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                {/* Banner Title */}
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Campaign / Banner Title (For Admin & SEO Alt Text)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Christmas Mega Sale 2026 — Gift Vouchers & Offers"
                    value={newBannerTitle}
                    onChange={(e) => setNewBannerTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
                  />
                </div>

                {/* Click Destination Link */}
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Click Action / Destination Link
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={
                        [
                          '',
                          '/catalog',
                          '/catalog/smart-devices',
                          '/catalog/smart-accessories',
                          '/catalog/home-appliances',
                          '/it-solutions',
                          '#custom-order',
                        ].includes(newBannerLinkUrl)
                          ? newBannerLinkUrl
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setNewBannerLinkUrl(e.target.value);
                        }
                      }}
                      className="sm:w-52 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-[#0d1930] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white font-semibold"
                    >
                      <option value="/catalog">All Products Catalog</option>
                      <option value="/catalog/smart-devices">Smart Devices</option>
                      <option value="/catalog/smart-accessories">Smart Accessories</option>
                      <option value="/catalog/home-appliances">Home Appliances</option>
                      <option value="/it-solutions">IT Solutions Page</option>
                      <option value="#custom-order">Custom Order Form</option>
                      <option value="">No Click Link (Image Only)</option>
                      <option value="__custom__">Custom URL...</option>
                    </select>
                    <input
                      type="text"
                      placeholder="/catalog/home-appliances or https://..."
                      value={newBannerLinkUrl}
                      onChange={(e) => setNewBannerLinkUrl(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
                    />
                  </div>
                </div>

                {/* Desktop Banner Upload / URL */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <i className="fa-solid fa-desktop text-techla-500" />
                      <span>Desktop Banner Image *</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-semibold">Best: 1920 × 600 px (16:5)</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3.5 py-2 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold cursor-pointer inline-flex items-center gap-2 transition-colors shadow-sm">
                      <i className={`fa-solid ${compressingBanner ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`} />
                      <span>{compressingBanner ? 'Optimizing...' : 'Upload Desktop Banner'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleDesktopBannerUpload}
                        disabled={compressingBanner}
                        className="hidden"
                      />
                    </label>
                    {newBannerImage && (
                      <button
                        type="button"
                        onClick={() => setNewBannerImage('')}
                        className="px-2.5 py-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white font-bold transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Or paste image URL (https://...)"
                    value={newBannerImage.startsWith('data:') ? '' : newBannerImage}
                    onChange={(e) => setNewBannerImage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />

                  {newBannerImage && (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 aspect-[16/5] bg-slate-900">
                      <img
                        src={newBannerImage}
                        alt="Desktop Banner Preview"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                        Desktop Preview
                      </span>
                    </div>
                  )}
                </div>

                {/* Optional Mobile Banner Upload / URL */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <i className="fa-solid fa-mobile-screen-button text-emerald-500" />
                      <span>Mobile Banner Image (Optional)</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-semibold">Best: 900 × 500 px (16:9)</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-white/15 hover:bg-slate-700 text-white font-bold cursor-pointer inline-flex items-center gap-2 transition-colors">
                      <i className={`fa-solid ${compressingMobileBanner ? 'fa-spinner fa-spin' : 'fa-mobile-screen'}`} />
                      <span>{compressingMobileBanner ? 'Optimizing...' : 'Upload Mobile Banner'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMobileBannerUpload}
                        disabled={compressingMobileBanner}
                        className="hidden"
                      />
                    </label>
                    {newBannerMobileImage && (
                      <button
                        type="button"
                        onClick={() => setNewBannerMobileImage('')}
                        className="px-2.5 py-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white font-bold transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Optional mobile image URL (https://...)"
                    value={newBannerMobileImage.startsWith('data:') ? '' : newBannerMobileImage}
                    onChange={(e) => setNewBannerMobileImage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />

                  {newBannerMobileImage && (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 aspect-[16/7] max-w-[260px] bg-slate-900">
                      <img
                        src={newBannerMobileImage}
                        alt="Mobile Banner Preview"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                        Mobile Preview
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {editingBannerId && (
                  <button
                    type="button"
                    onClick={resetBannerForm}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingBanners || compressingBanner || compressingMobileBanner}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-techla-500/25 disabled:opacity-50 inline-flex items-center gap-2 transition-all active:scale-95"
                >
                  <i className={`fa-solid ${savingBanners ? 'fa-spinner fa-spin' : editingBannerId ? 'fa-floppy-disk' : 'fa-plus'}`} />
                  <span>
                    {savingBanners
                      ? 'Saving...'
                      : editingBannerId
                      ? 'Save Banner Changes'
                      : 'Publish Banner Slide'}
                  </span>
                </button>
              </div>
            </form>

            {/* Saved Banner Slides List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                  <i className="fa-solid fa-layer-group text-techla-500" />
                  <span>Current Slider Pages ({heroBanners.length})</span>
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {heroBanners.filter((b) => b.active !== false).length} Active on Storefront
                </span>
              </div>

              {heroBanners.length === 0 ? (
                <div className="p-10 rounded-3xl bg-white dark:bg-[#071126] border-2 border-dashed border-slate-200 dark:border-white/10 text-center space-y-2">
                  <i className="fa-solid fa-images text-4xl text-slate-300 dark:text-slate-600" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    No Custom Seasonal Banners Added Yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Your website is currently displaying the default TECHLA Hero Banner. Upload your first Christmas, Avurudu, or Sale banner above to activate the Singer.lk-style carousel!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {heroBanners.map((banner, idx) => {
                    const isActive = banner.active !== false;
                    return (
                      <div
                        key={banner.id || idx}
                        className={`p-4 rounded-3xl bg-white dark:bg-[#071126] border transition-all flex flex-col lg:flex-row gap-4 items-stretch lg:items-center ${
                          isActive
                            ? 'border-slate-200 dark:border-white/10 shadow-sm'
                            : 'border-dashed border-slate-300 dark:border-white/10 opacity-65'
                        }`}
                      >
                        {/* Slide Preview */}
                        <div className="relative w-full lg:w-80 shrink-0 rounded-2xl overflow-hidden aspect-[16/5] bg-slate-900 border border-slate-200 dark:border-white/10">
                          <img
                            src={banner.image}
                            alt={banner.title || `Slide ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-2 left-2 flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-black">
                              Slide #{idx + 1}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                isActive
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-slate-600 text-slate-100'
                              }`}
                            >
                              {isActive ? 'Live' : 'Hidden'}
                            </span>
                          </div>
                          {banner.mobileImage && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-techla-600/90 text-white text-[9px] font-bold">
                              + Mobile Art
                            </span>
                          )}
                        </div>

                        {/* Slide Info */}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {banner.title || `Promo Banner ${idx + 1}`}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                            <i className="fa-solid fa-link text-[10px] text-techla-500" />
                            <span>
                              {banner.linkUrl ? banner.linkUrl : 'No click link (display only)'}
                            </span>
                          </p>
                        </div>

                        {/* Quick Controls */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || savingBanners}
                            onClick={() => handleMoveBanner(idx, -1)}
                            title="Move Slide Left / Earlier"
                            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 disabled:opacity-30 transition-colors flex items-center justify-center"
                          >
                            <i className="fa-solid fa-arrow-up text-xs" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === heroBanners.length - 1 || savingBanners}
                            onClick={() => handleMoveBanner(idx, 1)}
                            title="Move Slide Right / Later"
                            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 disabled:opacity-30 transition-colors flex items-center justify-center"
                          >
                            <i className="fa-solid fa-arrow-down text-xs" />
                          </button>

                          <button
                            type="button"
                            disabled={savingBanners}
                            onClick={() => handleToggleBannerActive(banner.id)}
                            className={`px-3 h-9 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                              isActive
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white'
                            }`}
                          >
                            <i className={`fa-solid ${isActive ? 'fa-eye-slash' : 'fa-eye'}`} />
                            <span>{isActive ? 'Hide' : 'Show'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={savingBanners}
                            onClick={() => handleEditBanner(banner)}
                            className="px-3 h-9 rounded-xl bg-techla-500/15 text-techla-700 dark:text-cyan-300 hover:bg-techla-600 hover:text-white text-xs font-bold transition-colors flex items-center gap-1.5"
                          >
                            <i className="fa-solid fa-pen-to-square" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={savingBanners}
                            onClick={() => handleDeleteBanner(banner)}
                            className="w-9 h-9 rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white transition-colors flex items-center justify-center"
                            title="Delete Slide"
                          >
                            <i className="fa-solid fa-trash-can text-xs" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Payment Slip Lightbox Preview Modal (Zero-download in-page view) */}
      {previewSlipUrl && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewSlipUrl('')}
        >
          <div
            className="relative max-w-lg w-full bg-white dark:bg-[#071126] rounded-3xl p-4 border border-slate-200 dark:border-white/15 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
              <span className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-receipt text-emerald-500" />
                <span>Uploaded Payment Slip</span>
              </span>
              <button
                type="button"
                onClick={() => setPreviewSlipUrl('')}
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-rose-500 hover:text-white flex items-center justify-center text-xs font-bold transition-all"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-slate-100 dark:bg-black/40 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewSlipUrl}
                alt="Customer Payment Slip"
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Admin Quotation Printable Modal */}
      {isAdminQuotationModalOpen && (
        <QuotationModal
          isOpen={isAdminQuotationModalOpen}
          onClose={() => setIsAdminQuotationModalOpen(false)}
          items={quoteItems}
          totalAmount={quoteItems.reduce((acc, i) => acc + (i.price * (i.qty || 1)), 0)}
        />
      )}
    </div>
  );
}
