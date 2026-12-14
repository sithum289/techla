import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/api';
import { renderTechlaPromoPoster } from '../utils/posterGenerator';
import { DEFAULT_STORE_CARDS, productBelongsToCard } from '../constants/storeCards';

function PosterPreviewCard({ post, onUpdatePosterFields }) {
  const [aspect, setAspect] = useState('square'); // 'square' | 'vertical'
  const [posterUrl, setPosterUrl] = useState('');
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let active = true;
    setRendering(true);
    renderTechlaPromoPoster(post, aspect)
      .then((url) => {
        if (active) setPosterUrl(url);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [
    post.productImage,
    post.posterBadge,
    post.posterHeadline,
    post.posterSubheadline,
    post.productPrice,
    post.productOriginalPrice,
    post.productCategory,
    post.hotline,
    aspect,
  ]);

  const handleDownload = () => {
    if (!posterUrl) return;
    const link = document.createElement('a');
    const slug = String(post.productTitle || 'techla-promo')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 36);
    link.href = posterUrl;
    link.download = `techla-${slug}-${aspect === 'vertical' ? '9x16-tiktok' : '1x1-fb-ig'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <i className="fa-solid fa-wand-magic-sparkles text-techla-500" />
          <span>Auto Promo Poster</span>
        </span>
        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-white/10 p-0.5 text-[10px] font-extrabold">
          <button
            type="button"
            onClick={() => setAspect('square')}
            className={`px-2 py-1 rounded-md transition-all ${
              aspect === 'square'
                ? 'bg-techla-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            1:1 FB / IG
          </button>
          <button
            type="button"
            onClick={() => setAspect('vertical')}
            className={`px-2 py-1 rounded-md transition-all ${
              aspect === 'vertical'
                ? 'bg-techla-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            9:16 TikTok
          </button>
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#040b1c] flex items-center justify-center min-h-[260px]">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt="Branded TECHLA Promo Poster"
            className={`w-full object-contain ${aspect === 'vertical' ? 'max-h-[400px]' : 'max-h-[340px]'}`}
          />
        ) : (
          <div className="text-xs text-slate-400 py-16">Rendering poster...</div>
        )}
        {rendering && (
          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] text-cyan-300 font-bold">
            Updating...
          </span>
        )}
      </div>

      {/* Quick Poster Text Customizer */}
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={post.posterBadge || ''}
          onChange={(e) => onUpdatePosterFields('posterBadge', e.target.value)}
          placeholder="Badge (e.g. 12% OFF)"
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-bold"
        />
        <button
          type="button"
          onClick={handleDownload}
          disabled={!posterUrl}
          className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-cyan-500 hover:bg-slate-800 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-50"
        >
          <i className="fa-solid fa-download" />
          <span>Download PNG</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminMarketingHub({ token, products = [], storeCards = DEFAULT_STORE_CARDS }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [statusFilter, setStatusFilter] = useState('PENDING_APPROVAL');
  const [feedbackMsg, setFeedbackMsg] = useState({ type: '', text: '' });
  const [showApiConfig, setShowApiConfig] = useState(false);

  // Generator controls
  const [selectedProductId, setSelectedProductId] = useState('');
  const [mainCategoryFilter, setMainCategoryFilter] = useState('ALL');
  const [productCategoryFilter, setProductCategoryFilter] = useState('ALL');
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [language, setLanguage] = useState('english');
  const [tone, setTone] = useState('sales');
  const [selectedPlatforms, setSelectedPlatforms] = useState(['facebook', 'instagram', 'tiktok']);

  // Per-card UI state
  const [cardPlatformTab, setCardPlatformTab] = useState({});
  const [busyPostId, setBusyPostId] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [useBrandedPoster, setUseBrandedPoster] = useState(true);

  // Config state
  const [config, setConfig] = useState({
    requireAdminApproval: true,
    defaultLanguage: 'english',
    hasGeminiKey: false,
    geminiApiKeyMasked: '',
    facebookPageId: '',
    hasFacebookToken: false,
    facebookTokenMasked: '',
    instagramBusinessId: '',
    hasTiktokToken: false,
    tiktokTokenMasked: '',
    n8nWebhookUrl: '',
    agentIngestSecret: '',
  });
  const [configForm, setConfigForm] = useState({
    geminiApiKey: '',
    facebookPageId: '',
    facebookPageAccessToken: '',
    instagramBusinessId: '',
    tiktokAccessToken: '',
    n8nWebhookUrl: '',
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // High-Security 2FA Reveal State (sithumgimhan746@gmail.com exclusive OTP)
  const [revealStep, setRevealStep] = useState('locked'); // 'locked' | 'otp' | 'unlocked'
  const [revealChallengeId, setRevealChallengeId] = useState('');
  const [revealMaskedEmail, setRevealMaskedEmail] = useState('si***@gmail.com');
  const [revealOtp, setRevealOtp] = useState('');
  const [revealBusy, setRevealBusy] = useState(false);
  const [revealError, setRevealError] = useState('');
  const [revealedSecrets, setRevealedSecrets] = useState(null);
  const [revealSecondsLeft, setRevealSecondsLeft] = useState(0);

  const lockRevealedSecrets = useCallback(() => {
    setRevealStep('locked');
    setRevealChallengeId('');
    setRevealOtp('');
    setRevealError('');
    setRevealedSecrets(null);
    setRevealSecondsLeft(0);
    setConfigForm((prev) => ({
      ...prev,
      geminiApiKey: config.geminiApiKeyMasked || '',
      facebookPageAccessToken: config.facebookTokenMasked || '',
      tiktokAccessToken: config.tiktokTokenMasked || '',
    }));
  }, [config.geminiApiKeyMasked, config.facebookTokenMasked, config.tiktokTokenMasked]);

  useEffect(() => {
    if (revealStep !== 'unlocked' || revealSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setRevealSecondsLeft((sec) => {
        if (sec <= 1) {
          lockRevealedSecrets();
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [revealStep, revealSecondsLeft, lockRevealedSecrets]);

  useEffect(() => {
    if (!showApiConfig && revealStep !== 'locked') {
      lockRevealedSecrets();
    }
  }, [showApiConfig, revealStep, lockRevealedSecrets]);

  const handleRequestRevealOtp = async () => {
    setRevealBusy(true);
    setRevealError('');
    try {
      const res = await fetch(`${API_BASE_URL}/marketing/config/reveal/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send verification code');
      setRevealChallengeId(data.challengeId || '');
      setRevealMaskedEmail(data.maskedEmail || 'si***@gmail.com');
      setRevealOtp('');
      setRevealStep('otp');
    } catch (err) {
      setRevealError(err.message || 'Could not send 2FA code');
    } finally {
      setRevealBusy(false);
    }
  };

  const handleVerifyRevealOtp = async () => {
    const cleanCode = revealOtp.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      setRevealError('Please enter the 6-digit code sent to your email.');
      return;
    }
    setRevealBusy(true);
    setRevealError('');
    try {
      const res = await fetch(`${API_BASE_URL}/marketing/config/reveal/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ challengeId: revealChallengeId, code: cleanCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid verification code');
      const full = data.revealed || {};
      setRevealedSecrets(full);
      setConfigForm({
        geminiApiKey: full.geminiApiKey || '',
        facebookPageId: full.facebookPageId || '',
        facebookPageAccessToken: full.facebookPageAccessToken || '',
        instagramBusinessId: full.instagramBusinessId || '',
        tiktokAccessToken: full.tiktokAccessToken || '',
        n8nWebhookUrl: full.n8nWebhookUrl || '',
      });
      setRevealStep('unlocked');
      setRevealSecondsLeft(120);
      setRevealOtp('');
    } catch (err) {
      setRevealError(err.message || 'Verification failed');
    } finally {
      setRevealBusy(false);
    }
  };

  const inStockProducts = products.filter((p) => p && p.inStock !== false);
  const activeCards =
    Array.isArray(storeCards) && storeCards.length > 0 ? storeCards : DEFAULT_STORE_CARDS;
  const selectedMainCard =
    mainCategoryFilter === 'ALL'
      ? null
      : activeCards.find((c) => (c.cardKey || c.slug || c.name) === mainCategoryFilter) || null;

  // Products belonging to selected main category (Smart Devices / Smart Accessories / Home Appliances)
  const productsInMainCategory = selectedMainCard
    ? inStockProducts.filter((p) => productBelongsToCard(p.category, selectedMainCard))
    : inStockProducts;

  const categoryCounts = productsInMainCategory.reduce((acc, p) => {
    const cat = String(p.category || 'Other').trim();
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  // Show ALL subcategories defined in storeCards (even if 0 products yet) + any custom categories present in products
  const configuredSubs = selectedMainCard
    ? selectedMainCard.subcategories || []
    : activeCards.flatMap((c) => c.subcategories || []);
  const productCategories = Array.from(
    new Set([...configuredSubs, ...Object.keys(categoryCounts)])
  );

  const filteredInStockProducts = productsInMainCategory.filter((p) => {
    if (
      productCategoryFilter !== 'ALL' &&
      String(p.category || 'Other').trim().toLowerCase() !== productCategoryFilter.toLowerCase()
    ) {
      return false;
    }
    const q = productSearchQuery.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      p.title,
      p.brand,
      p.category,
      p.itemCode,
      p.price ? String(p.price) : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  useEffect(() => {
    if (filteredInStockProducts.length === 0) return;
    const stillVisible = filteredInStockProducts.some((p) => p.id === selectedProductId);
    if (!selectedProductId || !stillVisible) {
      setSelectedProductId(filteredInStockProducts[0].id);
    }
  }, [filteredInStockProducts, selectedProductId]);

  const fetchMarketingData = useCallback(async () => {
    setLoading(true);
    try {
      const [postsRes, cfgRes] = await Promise.all([
        fetch(`${API_BASE_URL}/marketing/posts`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/marketing/config`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (postsRes.ok) {
        const list = await postsRes.json();
        setPosts(Array.isArray(list) ? list : []);
      }
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        setConfig(cfg);
        setConfigForm({
          geminiApiKey: cfg.geminiApiKeyMasked || '',
          facebookPageId: cfg.facebookPageId || '',
          facebookPageAccessToken: cfg.facebookTokenMasked || '',
          instagramBusinessId: cfg.instagramBusinessId || '',
          tiktokAccessToken: cfg.tiktokTokenMasked || '',
          n8nWebhookUrl: cfg.n8nWebhookUrl || '',
        });
      }
    } catch (err) {
      console.error('Marketing fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchMarketingData();
  }, [token, fetchMarketingData]);

  const togglePlatform = (plat) => {
    setSelectedPlatforms((prev) =>
      prev.includes(plat)
        ? prev.length > 1
          ? prev.filter((p) => p !== plat)
          : prev
        : [...prev, plat]
    );
  };

  const handleGenerate = async (mode = 'single', batchCount = 3) => {
    if (mode === 'single' && !selectedProductId) {
      setFeedbackMsg({ type: 'error', text: 'Please select a product first.' });
      return;
    }
    setGenerating(true);
    setFeedbackMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/marketing/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: selectedProductId,
          mode,
          batchCount,
          language,
          tone,
          platforms: selectedPlatforms,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        const newPosts = Array.isArray(data.posts) ? data.posts : [];
        setPosts((prev) => [...newPosts, ...prev]);
        setStatusFilter('PENDING_APPROVAL');
        setFeedbackMsg({
          type: 'success',
          text: `🤖 ${data.message} Review & Approve below before publishing!`,
        });
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'Failed to generate AI campaign' });
      }
    } catch {
      setFeedbackMsg({ type: 'error', text: 'Network error contacting AI marketing service.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleFieldChange = (postId, field, value) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, [field]: value } : p)));
  };

  const handleSaveEdits = async (post) => {
    setBusyPostId(post.id);
    try {
      const res = await fetch(`${API_BASE_URL}/marketing/posts/${post.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          facebookCaption: post.facebookCaption,
          instagramCaption: post.instagramCaption,
          tiktokCaption: post.tiktokCaption,
          tiktokScript: post.tiktokScript,
          hashtags: post.hashtags,
          posterBadge: post.posterBadge,
          posterHeadline: post.posterHeadline,
          posterSubheadline: post.posterSubheadline,
          platforms: post.platforms,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPosts((prev) => prev.map((p) => (p.id === post.id ? updated : p)));
        setFeedbackMsg({ type: 'success', text: '✅ Draft edits saved!' });
      }
    } finally {
      setBusyPostId(null);
    }
  };

  const handleApprovalAction = async (post, action) => {
    setBusyPostId(post.id);
    setFeedbackMsg({ type: '', text: '' });
    try {
      // Save any pending text edits first before approving
      if (action === 'approve') {
        await fetch(`${API_BASE_URL}/marketing/posts/${post.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            facebookCaption: post.facebookCaption,
            instagramCaption: post.instagramCaption,
            tiktokCaption: post.tiktokCaption,
            tiktokScript: post.tiktokScript,
            hashtags: post.hashtags,
            posterBadge: post.posterBadge,
            posterHeadline: post.posterHeadline,
            posterSubheadline: post.posterSubheadline,
          }),
        });
      }

      const res = await fetch(`${API_BASE_URL}/marketing/posts/${post.id}/approval`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) {
        setPosts((prev) => prev.map((p) => (p.id === post.id ? data : p)));
        if (action === 'approve') {
          setStatusFilter('APPROVED');
          setFeedbackMsg({
            type: 'success',
            text: '✅ Post APPROVED by Admin! Now click "🚀 Publish Now (FB / IG / n8n)" below to post it live!',
          });
        } else if (action === 'mark_published') {
          setStatusFilter('PUBLISHED');
          setFeedbackMsg({ type: 'success', text: '🚀 Marked as Published!' });
        } else if (action === 'reject') {
          setFeedbackMsg({ type: 'info', text: 'Draft moved to Rejected.' });
        }
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'Action failed' });
      }
    } finally {
      setBusyPostId(null);
    }
  };

  const handlePublish = async (post) => {
    if (post.status !== 'APPROVED') {
      setFeedbackMsg({
        type: 'error',
        text: '🔒 Admin approval is strictly required before publishing!',
      });
      return;
    }
    setBusyPostId(post.id);
    setFeedbackMsg({ type: '', text: '' });
    try {
      let posterDataUrl = null;
      if (useBrandedPoster) {
        try {
          // JPEG 1080x1080 works natively on BOTH Facebook binary upload & Instagram Graph API!
          posterDataUrl = await renderTechlaPromoPoster(post, 'square', 'image/jpeg');
        } catch (err) {
          console.warn('Branded poster render skipped:', err);
        }
      }

      const res = await fetch(`${API_BASE_URL}/marketing/posts/${post.id}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetPlatforms: post.platforms,
          posterDataUrl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (p.id === post.id ? data.post : p)));
        if (data.published) setStatusFilter('PUBLISHED');
        setFeedbackMsg({
          type: data.published ? 'success' : 'error',
          text: data.published
            ? '🚀 Approved post published live to your connected channels!'
            : 'Some connected channels reported an error — check channel status on the card.',
        });
      } else {
        setFeedbackMsg({
          type: 'error',
          text: data.error || 'Failed to publish post',
        });
      }
    } catch {
      setFeedbackMsg({ type: 'error', text: 'Network error while publishing post.' });
    } finally {
      setBusyPostId(null);
    }
  };

  const handleDelete = async (postId) => {
    if (!window.confirm('Delete this marketing campaign draft?')) return;
    setBusyPostId(postId);
    try {
      const res = await fetch(`${API_BASE_URL}/marketing/posts/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      }
    } finally {
      setBusyPostId(null);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    setFeedbackMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/marketing/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(configForm),
      });
      const data = await res.json();
      if (res.ok && data.config) {
        setConfig(data.config);
        setFeedbackMsg({ type: 'success', text: `✅ ${data.message}` });
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'Failed to save API config' });
      }
    } catch {
      setFeedbackMsg({ type: 'error', text: 'Network error saving API settings' });
    } finally {
      setSavingConfig(false);
    }
  };

  const copyText = (key, text) => {
    navigator.clipboard?.writeText(text || '').then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    });
  };

  const counts = {
    PENDING_APPROVAL: posts.filter((p) => p.status === 'PENDING_APPROVAL').length,
    APPROVED: posts.filter((p) => p.status === 'APPROVED').length,
    PUBLISHED: posts.filter((p) => p.status === 'PUBLISHED').length,
    REJECTED: posts.filter((p) => p.status === 'REJECTED').length,
    ALL: posts.length,
  };

  const filteredPosts =
    statusFilter === 'ALL' ? posts : posts.filter((p) => p.status === statusFilter);

  const agentEndpointUrl = `${API_BASE_URL}/marketing/agent-draft`;

  return (
    <div className="space-y-6">
      {/* 1. STRICT HUMAN-IN-THE-LOOP PROTECTION BANNER */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-cyan-500/10 to-blue-500/15 border border-emerald-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <i className="fa-solid fa-shield-halved text-lg" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white">
                AI Digital Marketing Hub (Facebook • Instagram • TikTok)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
                Admin Approval Lock: ON
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              AI Agents (built-in or n8n) can <strong>ONLY create drafts</strong> in Pending Approval. Nothing is ever published to Facebook, Instagram, or TikTok until you review, edit &amp; click <strong>Approve</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
            config.hasGeminiKey
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
          }`}>
            <i className="fa-solid fa-sparkles mr-1" />
            {config.hasGeminiKey ? 'Gemini AI Active' : 'Built-in AI Engine'}
          </span>
          <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
            config.n8nWebhookUrl
              ? 'bg-violet-500/15 border-violet-500/30 text-violet-700 dark:text-violet-300'
              : config.facebookPageId && config.hasFacebookToken
              ? 'bg-blue-500/15 border-blue-500/30 text-blue-700 dark:text-blue-300'
              : 'bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400'
          }`}>
            <i className={`fa-brands fa-facebook mr-1`} />
            {config.n8nWebhookUrl
              ? 'FB Auto (Make.com)'
              : config.facebookPageId && config.hasFacebookToken
              ? 'FB Connected'
              : 'FB Manual'}
          </span>
          <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
            config.instagramBusinessId && config.hasFacebookToken
              ? 'bg-pink-500/15 border-pink-500/30 text-pink-700 dark:text-pink-300'
              : 'bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400'
          }`}>
            <i className="fa-brands fa-instagram mr-1" />
            {config.instagramBusinessId && config.hasFacebookToken ? 'IG Connected' : 'IG Manual'}
          </span>
          <button
            type="button"
            onClick={() => setShowApiConfig((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-extrabold text-xs flex items-center gap-1.5 shadow-sm hover:opacity-90 transition-all"
          >
            <i className="fa-solid fa-plug" />
            <span>{showApiConfig ? 'Hide API & n8n Setup' : 'API & n8n Agent Setup'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border flex items-center justify-between gap-2 ${
            feedbackMsg.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : feedbackMsg.type === 'info'
              ? 'bg-slate-100 dark:bg-white/10 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <span>{feedbackMsg.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg({ type: '', text: '' })}
            className="opacity-70 hover:opacity-100"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}

      {/* 2. OPTIONAL SOCIAL API, GEMINI & n8n AGENT SETUP PANEL */}
      {showApiConfig && (
        <form
          onSubmit={handleSaveConfig}
          className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-sliders text-techla-500" />
                <span>Connect Gemini AI, Facebook/Instagram API &amp; n8n Automation</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                All fields are optional — you can already generate AI posts &amp; posters right now! Add tokens below whenever you want 1-click auto-publish after Admin approval.
              </p>
            </div>

            {/* High-Security 2FA Reveal Control */}
            <div className="shrink-0">
              {revealStep === 'locked' && (
                <button
                  type="button"
                  onClick={handleRequestRevealOtp}
                  disabled={revealBusy}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-extrabold text-xs flex items-center gap-2 transition-all disabled:opacity-60"
                >
                  <i className={`fa-solid ${revealBusy ? 'fa-spinner fa-spin' : 'fa-shield-halved'}`} />
                  <span>{revealBusy ? 'Sending 2FA Code...' : 'View Full Keys (2FA)'}</span>
                </button>
              )}
              {revealStep === 'unlocked' && (
                <button
                  type="button"
                  onClick={lockRevealedSecrets}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs flex items-center gap-2 transition-all"
                >
                  <i className="fa-solid fa-lock" />
                  <span>Hide &amp; Re-Lock ({revealSecondsLeft}s)</span>
                </button>
              )}
            </div>
          </div>

          {/* 2FA Error Banner */}
          {revealError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-between gap-2">
              <span>
                <i className="fa-solid fa-triangle-exclamation mr-1.5" />
                {revealError}
              </span>
              <button type="button" onClick={() => setRevealError('')} className="opacity-70 hover:opacity-100">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          )}

          {/* 2FA Step: Enter 6-Digit Email Code */}
          {revealStep === 'otp' && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-black text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-key" />
                    <span>High-Security 2FA Verification Required</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    A one-time 6-digit code was sent exclusively to <strong>{revealMaskedEmail}</strong>. Enter it below to temporarily view all saved API keys &amp; tokens.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRevealStep('locked');
                    setRevealOtp('');
                    setRevealError('');
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={revealOtp}
                  onChange={(e) => setRevealOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleVerifyRevealOtp();
                    }
                  }}
                  placeholder="Enter 6-digit code"
                  className="w-44 px-3.5 py-2 rounded-xl bg-white dark:bg-[#050813] border border-amber-500/40 font-mono text-sm font-black tracking-[0.25em] text-center"
                />
                <button
                  type="button"
                  onClick={handleVerifyRevealOtp}
                  disabled={revealBusy || revealOtp.length !== 6}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  <i className={`fa-solid ${revealBusy ? 'fa-spinner fa-spin' : 'fa-unlock-keyhole'}`} />
                  <span>Verify &amp; Reveal</span>
                </button>
                <button
                  type="button"
                  onClick={handleRequestRevealOtp}
                  disabled={revealBusy}
                  className="px-3 py-2 rounded-xl bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-bold text-[11px]"
                >
                  Resend Code
                </button>
              </div>
            </div>
          )}

          {/* 2FA Unlocked Summary Vault Card */}
          {revealStep === 'unlocked' && revealedSecrets && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <i className="fa-solid fa-unlock-keyhole" />
                  <span>Full Saved Credentials Unlocked (Auto-locks in {revealSecondsLeft}s)</span>
                </span>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  Values are also loaded in the fields below
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {[
                  { key: 'revGemini', label: 'Google Gemini API Key', val: revealedSecrets.geminiApiKey },
                  { key: 'revWebhook', label: 'n8n / Make.com Webhook URL', val: revealedSecrets.n8nWebhookUrl },
                  { key: 'revFbId', label: 'Facebook Page ID', val: revealedSecrets.facebookPageId },
                  { key: 'revIgId', label: 'Instagram Business Account ID', val: revealedSecrets.instagramBusinessId },
                  { key: 'revMetaToken', label: 'Meta Page Access Token', val: revealedSecrets.facebookPageAccessToken },
                  { key: 'revAgentSecret', label: 'TECHLA_AGENT_SECRET', val: revealedSecrets.agentIngestSecret },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 bg-white dark:bg-[#050813] px-3 py-2 rounded-xl border border-emerald-500/20"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</div>
                      <div className="font-mono text-[11px] text-slate-800 dark:text-slate-100 break-all">
                        {item.val || <span className="italic text-slate-400">(Not set)</span>}
                      </div>
                    </div>
                    {item.val && (
                      <button
                        type="button"
                        onClick={() => copyText(item.key, item.val)}
                        className="text-[10px] font-extrabold px-2 py-1 rounded bg-slate-100 dark:bg-white/10 hover:bg-emerald-600 hover:text-white shrink-0"
                      >
                        {copiedKey === item.key ? 'Copied!' : 'Copy'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Google Gemini API Key (Optional — Free from aistudio.google.com)
              </label>
              <input
                type="text"
                value={configForm.geminiApiKey}
                onChange={(e) => setConfigForm({ ...configForm, geminiApiKey: e.target.value })}
                placeholder="AIzaSy... (Leave empty to use built-in TECHLA AI Engine)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                n8n / Zapier Approved-Post Webhook URL (For TikTok / Multi-Channel)
              </label>
              <input
                type="url"
                value={configForm.n8nWebhookUrl}
                onChange={(e) => setConfigForm({ ...configForm, n8nWebhookUrl: e.target.value })}
                placeholder="https://your-n8n-instance/webhook/techla-approved-post"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Facebook Page ID (Meta Graph API)
              </label>
              <input
                type="text"
                value={configForm.facebookPageId}
                onChange={(e) => setConfigForm({ ...configForm, facebookPageId: e.target.value })}
                placeholder="e.g. 104928374651234"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Instagram Business Account ID (Linked to FB Page — Optional)
              </label>
              <input
                type="text"
                value={configForm.instagramBusinessId}
                onChange={(e) => setConfigForm({ ...configForm, instagramBusinessId: e.target.value })}
                placeholder="e.g. 17841405793187218 (Add anytime once IG Business is created)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Meta Page Access Token (Used for Facebook Page &amp; Instagram Business)
              </label>
              <input
                type="text"
                value={configForm.facebookPageAccessToken}
                onChange={(e) => setConfigForm({ ...configForm, facebookPageAccessToken: e.target.value })}
                placeholder="EAAG... (Long-Lived Page Access Token from developers.facebook.com)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
          </div>

          {/* External n8n & Free Daily GitHub Auto-Draft Agent Endpoint */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2 text-xs">
            <div className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
              <i className="fa-solid fa-robot text-techla-500" />
              <span>Free Daily Auto-Draft Agent (9:00 AM SLT) &amp; n8n Secret</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Add the secret below to your GitHub Repo → <strong>Settings → Secrets → Actions</strong> as <code className="font-bold text-techla-600 dark:text-cyan-400">TECHLA_AGENT_SECRET</code> to receive 1 fresh AI campaign draft every morning at 9:00 AM SLT in <strong>Pending Approval</strong> (NEVER auto-publishes!).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
              <div className="flex items-center gap-2 bg-white dark:bg-[#050813] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10">
                <code className="text-[11px] text-techla-600 dark:text-cyan-400 truncate flex-1">
                  POST {API_BASE_URL}/marketing/agent-auto-draft
                </code>
                <button
                  type="button"
                  onClick={() => copyText('agentUrl', `${API_BASE_URL}/marketing/agent-auto-draft`)}
                  className="text-[10px] font-extrabold px-2 py-1 rounded bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white shrink-0"
                >
                  {copiedKey === 'agentUrl' ? 'Copied!' : 'Copy URL'}
                </button>
              </div>
              <div className="flex items-center gap-2 bg-white dark:bg-[#050813] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10">
                <code className="text-[11px] text-emerald-600 dark:text-emerald-400 truncate flex-1">
                  TECHLA_AGENT_SECRET: {config.agentIngestSecret || 'loading...'}
                </code>
                <button
                  type="button"
                  onClick={() => copyText('agentSecret', config.agentIngestSecret)}
                  className="text-[10px] font-extrabold px-2 py-1 rounded bg-slate-100 dark:bg-white/10 hover:bg-emerald-600 hover:text-white shrink-0"
                >
                  {copiedKey === 'agentSecret' ? 'Copied!' : 'Copy Secret'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-extrabold text-xs shadow-md disabled:opacity-50"
            >
              {savingConfig ? 'Saving Settings...' : 'Save Marketing API Settings'}
            </button>
          </div>
        </form>
      )}

      {/* 3. AI MARKETING AGENT GENERATOR PANEL */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
              <i className="fa-solid fa-robot text-techla-500" />
              <span>Generate AI Social Media Campaigns (Drafts Only — Needs Your Approval)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pick a TECHLA product or let the AI Agent auto-draft 3 store products at once with Facebook posts, Instagram captions, TikTok video scripts &amp; branded posters.
            </p>
          </div>
        </div>

        {/* Quick 2-Level Category Filter (Main Category → Subcategory) & Instant Product Search */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-3">
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              1. Main Category
            </label>
            <select
              value={mainCategoryFilter}
              onChange={(e) => {
                setMainCategoryFilter(e.target.value);
                setProductCategoryFilter('ALL');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
            >
              <option value="ALL" className="bg-white dark:bg-[#071126]">
                All Main Categories ({inStockProducts.length})
              </option>
              {activeCards.map((card) => {
                const cardId = card.cardKey || card.slug || card.name;
                const count = inStockProducts.filter((p) => productBelongsToCard(p.category, card)).length;
                return (
                  <option key={cardId} value={cardId} className="bg-white dark:bg-[#071126]">
                    {card.name} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              2. Subcategory
            </label>
            <select
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
            >
              <option value="ALL" className="bg-white dark:bg-[#071126]">
                {selectedMainCard
                  ? `All ${selectedMainCard.name} (${productsInMainCategory.length})`
                  : `All Subcategories (${productsInMainCategory.length})`}
              </option>
              {productCategories.map((cat) => (
                <option key={cat} value={cat} className="bg-white dark:bg-[#071126]">
                  {cat} ({categoryCounts[cat] || 0})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              3. Quick Search Product (Name, Specs, Code or Price)
            </label>
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
              <input
                type="text"
                value={productSearchQuery}
                onChange={(e) => setProductSearchQuery(e.target.value)}
                placeholder="Type e.g. i5 6th gen, i3, 16GB, SSD, Full Set, 79130..."
                className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white placeholder:text-slate-400"
              />
              {productSearchQuery && (
                <button
                  type="button"
                  onClick={() => setProductSearchQuery('')}
                  title="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg bg-slate-200 dark:bg-white/10 hover:bg-rose-500 hover:text-white text-slate-500 flex items-center justify-center transition-colors"
                >
                  <i className="fa-solid fa-xmark text-[11px]" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          {/* Product Selector */}
          <div className="md:col-span-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-bold uppercase tracking-wider text-slate-400">
                4. Select Target Product
              </label>
              <span className="text-[10px] font-extrabold text-techla-600 dark:text-cyan-400">
                {filteredInStockProducts.length} / {inStockProducts.length} matched
              </span>
            </div>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              disabled={filteredInStockProducts.length === 0}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white disabled:opacity-50"
            >
              {filteredInStockProducts.length === 0 ? (
                <option value="" className="bg-white dark:bg-[#071126]">
                  No matching products found — clear search or change category
                </option>
              ) : (
                filteredInStockProducts.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-[#071126]">
                    [{p.category}] {p.title} — LKR {Number(p.price || 0).toLocaleString()}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Language */}
          <div className="md:col-span-3">
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              Post Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
            >
              <option value="english" className="bg-white dark:bg-[#071126]">English (Default)</option>
              <option value="english_sinhala" className="bg-white dark:bg-[#071126]">English + සිංහල</option>
              <option value="sinhala" className="bg-white dark:bg-[#071126]">සිංහල (Sinhala)</option>
            </select>
          </div>

          {/* Campaign Goal */}
          <div className="md:col-span-2">
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              Campaign Style
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
            >
              <option value="sales" className="bg-white dark:bg-[#071126]">Hot Offer / Sales</option>
              <option value="promo" className="bg-white dark:bg-[#071126]">New Arrival</option>
              <option value="educational" className="bg-white dark:bg-[#071126]">Smart Buyer Guide</option>
            </select>
          </div>

          {/* Platforms */}
          <div className="md:col-span-2">
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              Platforms
            </label>
            <div className="flex items-center gap-1.5 pt-1">
              {[
                { key: 'facebook', icon: 'fa-brands fa-facebook', color: 'text-blue-600' },
                { key: 'instagram', icon: 'fa-brands fa-instagram', color: 'text-pink-500' },
                { key: 'tiktok', icon: 'fa-brands fa-tiktok', color: 'text-slate-900 dark:text-white' },
              ].map((pl) => {
                const active = selectedPlatforms.includes(pl.key);
                return (
                  <button
                    key={pl.key}
                    type="button"
                    onClick={() => togglePlatform(pl.key)}
                    title={pl.key}
                    className={`flex-1 py-2 rounded-xl border text-sm transition-all ${
                      active
                        ? 'bg-techla-50 dark:bg-techla-500/20 border-techla-500 shadow-sm'
                        : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 opacity-40'
                    }`}
                  >
                    <i className={`${pl.icon} ${pl.color}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerate('single', 1)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
          >
            <i className={`fa-solid ${generating ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
            <span>{generating ? 'AI Agent Drafting...' : 'Generate AI Campaign Draft'}</span>
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerate('batch', 3)}
            className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-cyan-500 hover:bg-slate-800 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-sm transition-all active:scale-95 disabled:opacity-50"
          >
            <i className="fa-solid fa-bolt" />
            <span>Auto-Draft 3 Store Products (3-Day Queue)</span>
          </button>
        </div>
      </div>

      {/* 4. APPROVAL QUEUE FILTER TABS */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'PENDING_APPROVAL', label: 'Pending Approval', icon: 'fa-clock', badge: 'bg-amber-500 text-slate-950' },
          { key: 'APPROVED', label: 'Approved (Ready)', icon: 'fa-circle-check', badge: 'bg-blue-600 text-white' },
          { key: 'PUBLISHED', label: 'Published', icon: 'fa-paper-plane', badge: 'bg-emerald-600 text-white' },
          { key: 'REJECTED', label: 'Rejected', icon: 'fa-ban', badge: 'bg-rose-500 text-white' },
          { key: 'ALL', label: 'All Drafts', icon: 'fa-layer-group', badge: 'bg-slate-500 text-white' },
        ].map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 border transition-all ${
                active
                  ? 'bg-techla-600 text-white border-techla-600 shadow-md'
                  : 'bg-white dark:bg-[#071126] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-techla-500/40'
              }`}
            >
              <i className={`fa-solid ${tab.icon}`} />
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${active ? 'bg-white/20 text-white' : tab.badge}`}>
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5. CAMPAIGN APPROVAL CARDS */}
      {loading ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-center text-sm text-slate-400">
          Loading AI marketing approval queue...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#071126] border border-dashed border-slate-300 dark:border-white/15 text-center space-y-2">
          <i className="fa-solid fa-bullhorn text-3xl text-slate-300 dark:text-slate-600" />
          <p className="font-heading font-bold text-sm text-slate-700 dark:text-slate-200">
            No campaigns in "{statusFilter.replace('_', ' ')}"
          </p>
          <p className="text-xs text-slate-400">
            Click <strong>Generate AI Campaign Draft</strong> or <strong>Auto-Draft 3 Store Products</strong> above — AI will prepare Facebook, Instagram &amp; TikTok drafts for your approval!
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPosts.map((post) => {
            const activeTab = cardPlatformTab[post.id] || 'facebook';
            const isBusy = busyPostId === post.id;
            const statusStyles = {
              PENDING_APPROVAL: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
              APPROVED: 'bg-blue-500/15 text-blue-700 dark:text-cyan-300 border-blue-500/30',
              PUBLISHED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
              REJECTED: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
            };

            const fullTikTokCopy = [
              `TIKTOK CAPTION:\n${post.tiktokCaption || ''}`,
              `\n--- 15-25s VIDEO SCRIPT ---`,
              ...(Array.isArray(post.tiktokScript)
                ? post.tiktokScript.map(
                    (s) => `${s.time}\nVisual: ${s.visual}\nAudio/Text: ${s.audio}`
                  )
                : []),
            ].join('\n\n');

            return (
              <div
                key={post.id}
                className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-5"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/10">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wider ${
                          statusStyles[post.status] || statusStyles.PENDING_APPROVAL
                        }`}
                      >
                        {post.status === 'PENDING_APPROVAL' && '⏳ Pending Admin Approval'}
                        {post.status === 'APPROVED' && '✅ Approved — Ready to Publish'}
                        {post.status === 'PUBLISHED' && '🚀 Published'}
                        {post.status === 'REJECTED' && '❌ Rejected'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                        {post.generatedEngine || 'AI Agent'} •{' '}
                        {post.language === 'english_sinhala'
                          ? 'ENGLISH + සිංහල'
                          : post.language === 'sinhala'
                          ? 'සිංහල'
                          : 'ENGLISH'}
                      </span>
                      {post.approvedBy && (
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          Approved by {post.approvedBy}
                        </span>
                      )}
                    </div>
                    <h4 className="font-heading font-black text-base text-slate-900 dark:text-white">
                      {post.productTitle}
                      <span className="ml-2 text-techla-600 dark:text-cyan-400 font-tech">
                        LKR {Number(post.productPrice || 0).toLocaleString()}
                      </span>
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(post.id)}
                    disabled={isBusy}
                    title="Delete Draft"
                    className="w-8 h-8 rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <i className="fa-solid fa-trash-can text-xs" />
                  </button>
                </div>

                {/* Main 2-Column Workspace: Poster Studio | Platform Copy Editor */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: Branded Poster */}
                  <div className="lg:col-span-4">
                    <PosterPreviewCard
                      post={post}
                      onUpdatePosterFields={(field, val) => handleFieldChange(post.id, field, val)}
                    />
                  </div>

                  {/* Right: FB / IG / TikTok Editable Tabs */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-xl bg-slate-100 dark:bg-white/5 p-1 gap-1">
                        {[
                          { key: 'facebook', label: 'Facebook Post', icon: 'fa-brands fa-facebook text-blue-600' },
                          { key: 'instagram', label: 'Instagram Caption', icon: 'fa-brands fa-instagram text-pink-500' },
                          { key: 'tiktok', label: 'TikTok Script & Caption', icon: 'fa-brands fa-tiktok' },
                        ].map((pt) => (
                          <button
                            key={pt.key}
                            type="button"
                            onClick={() =>
                              setCardPlatformTab((prev) => ({ ...prev, [post.id]: pt.key }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                              activeTab === pt.key
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                            }`}
                          >
                            <i className={pt.icon} />
                            <span>{pt.label}</span>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `${post.id}_${activeTab}`,
                            activeTab === 'facebook'
                              ? post.facebookCaption
                              : activeTab === 'instagram'
                              ? post.instagramCaption
                              : fullTikTokCopy
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <i className="fa-regular fa-copy" />
                        <span>
                          {copiedKey === `${post.id}_${activeTab}` ? 'Copied!' : 'Copy Text'}
                        </span>
                      </button>
                    </div>

                    {activeTab === 'facebook' && (
                      <textarea
                        rows={11}
                        value={post.facebookCaption || ''}
                        onChange={(e) => handleFieldChange(post.id, 'facebookCaption', e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-white resize-y"
                      />
                    )}

                    {activeTab === 'instagram' && (
                      <textarea
                        rows={11}
                        value={post.instagramCaption || ''}
                        onChange={(e) => handleFieldChange(post.id, 'instagramCaption', e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-white resize-y"
                      />
                    )}

                    {activeTab === 'tiktok' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                            TikTok / Reels Short Caption &amp; Hashtags
                          </label>
                          <textarea
                            rows={3}
                            value={post.tiktokCaption || ''}
                            onChange={(e) => handleFieldChange(post.id, 'tiktokCaption', e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400">
                            Scene-by-Scene TikTok / Reels Video Script (15–25s)
                          </label>
                          {(Array.isArray(post.tiktokScript) ? post.tiktokScript : []).map((scene, sIdx) => (
                            <div
                              key={sIdx}
                              className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs space-y-1"
                            >
                              <span className="inline-block px-2 py-0.5 rounded bg-techla-600/15 text-techla-700 dark:text-cyan-400 font-black text-[10px]">
                                {scene.time}
                              </span>
                              <p className="text-slate-600 dark:text-slate-300">
                                <strong className="text-slate-900 dark:text-white">Visual:</strong> {scene.visual}
                              </p>
                              <p className="text-slate-700 dark:text-slate-200">
                                <strong className="text-emerald-600 dark:text-emerald-400">Voice / Text:</strong> {scene.audio}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Publish Results Summary (When available) */}
                {post.publishResults && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-wrap gap-2 text-[11px]">
                    {Object.entries(post.publishResults).map(([channel, info]) => (
                      <span
                        key={channel}
                        className={`px-2.5 py-1 rounded-lg font-bold ${
                          info?.ok
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <strong className="uppercase">{channel}:</strong> {info?.message}
                      </span>
                    ))}
                  </div>
                )}

                {/* STRICT APPROVAL & PUBLISH ACTION BAR */}
                <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSaveEdits(post)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-floppy-disk" />
                      <span>Save Edits</span>
                    </button>

                    {post.status === 'PENDING_APPROVAL' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprovalAction(post, 'approve')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all active:scale-95"
                        >
                          <i className="fa-solid fa-circle-check" />
                          <span>Approve Post</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprovalAction(post, 'reject')}
                          className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
                        >
                          <i className="fa-solid fa-xmark" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {post.status === 'APPROVED' && (
                      <>
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-techla-50 dark:bg-techla-500/15 border border-techla-200 dark:border-techla-500/30 text-[11px] font-bold text-techla-700 dark:text-cyan-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={useBrandedPoster}
                            onChange={(e) => setUseBrandedPoster(e.target.checked)}
                            className="accent-techla-600 w-3.5 h-3.5"
                          />
                          <span>Publish Branded Poster</span>
                        </label>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePublish(post)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-techla-600 hover:from-blue-500 hover:to-techla-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95"
                        >
                          <i className={`fa-solid ${isBusy ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
                          <span>
                            {useBrandedPoster
                              ? 'Publish Branded Poster (FB / IG)'
                              : 'Publish Product Photo (FB / IG)'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprovalAction(post, 'mark_published')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
                        >
                          <i className="fa-solid fa-check-double" />
                          <span>Mark Posted Manually</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprovalAction(post, 'reset')}
                          className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300 font-bold text-xs"
                        >
                          Move to Pending
                        </button>
                      </>
                    )}

                    {(post.status === 'REJECTED' || post.status === 'PUBLISHED') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprovalAction(post, 'reset')}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <i className="fa-solid fa-rotate-left" />
                        <span>Move Back to Pending Approval</span>
                      </button>
                    )}
                  </div>

                  {post.status === 'PENDING_APPROVAL' && (
                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <i className="fa-solid fa-lock text-amber-500" />
                      <span>Publish Locked Until Admin Approves</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
