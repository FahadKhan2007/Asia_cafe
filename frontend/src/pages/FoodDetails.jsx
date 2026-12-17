import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Star,
  Clock,
  Heart,
  SlidersHorizontal,
  Plus,
  Minus,
  ShoppingBag,
  Flame,
  ArrowLeft,
  CheckCircle2
} from 'lucide-react';
import API from '../api/api';
import FoodCard from '../components/ui/FoodCard';
import FoodCustomizerModal from '../components/ui/FoodCustomizerModal';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const FoodDetails = () => {
  const { slug } = useParams();
  const { addToCart } = useCart();
  const { toggleFavorite, isFavorite } = useWishlist();
  const { user } = useAuth();
  const { toast } = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await API.get(`/products/${slug}`);
        const prod = data.product;
        setProduct(prod);
        setRelated(data.relatedProducts || []);
        setReviews(data.reviews || []);

        if (prod?._id) {
          // Track recently viewed in localStorage and MongoDB
          try {
            const existing = JSON.parse(localStorage.getItem('asia_cafe_recent') || '[]');
            const filtered = [prod, ...existing.filter((p) => p._id !== prod._id)].slice(0, 12);
            localStorage.setItem('asia_cafe_recent', JSON.stringify(filtered));
          } catch {
            // ignore
          }
          if (user) {
            API.post(`/auth/recently-viewed/${prod._id}`).catch(() => {});
          }
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Food item not found');
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [slug, user?._id]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!product?._id) return;
    setSubmittingReview(true);
    try {
      const { data } = await API.post(`/reviews/product/${product._id}`, {
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment
      });
      if (data.review) {
        setReviews((prev) => [data.review, ...prev]);
      }
      setReviewTitle('');
      setReviewComment('');
      toast.success('Thank you! Your review has been published.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-96 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-heading font-black text-2xl">{error || 'Item not found'}</h2>
        <Link to="/menu" className="inline-block bg-[#DC2626] text-white px-6 py-3 rounded-xl font-bold text-sm">
          Back to Menu
        </Link>
      </div>
    );
  }

  const hasDiscount = product.discountPrice > 0 && product.discountPrice < product.price;
  const activePrice = hasDiscount ? product.discountPrice : product.price;
  const favorite = isFavorite(product._id);

  return (
    <div className="bg-slate-50 dark:bg-[#0F172A] min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <Link
          to="/menu"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#DC2626]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Menu
        </Link>

        {/* Main Detail Grid */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-lg grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 relative bg-slate-100 dark:bg-slate-900 aspect-[4/3] lg:aspect-auto lg:min-h-[380px]">
            <img
              src={product.image}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
              }}
              className="w-full h-full object-cover max-h-[520px]"
            />
            <button
              onClick={() => toggleFavorite(product)}
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/90 dark:bg-slate-900/90 flex items-center justify-center shadow-lg"
            >
              <Heart className={`w-5 h-5 ${favorite ? 'text-[#DC2626] fill-[#DC2626]' : 'text-slate-600 dark:text-slate-300'}`} />
            </button>
          </div>

          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-[#DC2626] text-white text-xs font-black px-3 py-1 rounded-full">
                  {product.category?.name || 'Special'}
                </span>
                <span className="text-xs font-mono text-slate-500">SKU: {product.sku}</span>
                {product.isVeg ? (
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                    Vegetarian
                  </span>
                ) : null}
              </div>

              <h1 className="font-heading font-black text-3xl sm:text-4xl text-[#0F172A] dark:text-white">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1 text-[#F59E0B]">
                  <Star className="w-4 h-4 fill-[#F59E0B]" /> {Number(product.rating || 4.8).toFixed(1)} ({reviews.length} reviews)
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4 text-[#DC2626]" /> {product.preparationTime || '15 mins'}
                </span>
                {product.spiceLevel !== 'None' && (
                  <span className="flex items-center gap-1 text-[#DC2626]">
                    <Flame className="w-4 h-4" /> Spice: {product.spiceLevel}
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-black text-[#DC2626] dark:text-[#F59E0B]">
                  {formatPKR(activePrice)}
                </span>
                {hasDiscount && (
                  <span className="text-base text-slate-400 line-through">{formatPKR(product.price)}</span>
                )}
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{product.description}</p>

              {/* Ingredients */}
              {product.ingredients?.length > 0 && (
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2">Key Ingredients</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {product.ingredients.map((ing) => (
                      <span
                        key={ing}
                        className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {ing}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Nutrition Facts */}
              {product.nutrition && (
                <div className="grid grid-cols-4 gap-2 pt-2">
                  {[
                    { label: 'Calories', val: `${product.nutrition.calories || product.calories || 420} kcal` },
                    { label: 'Protein', val: product.nutrition.protein || '24g' },
                    { label: 'Carbs', val: product.nutrition.carbs || '38g' },
                    { label: 'Fat', val: product.nutrition.fat || '16g' }
                  ].map((n) => (
                    <div
                      key={n.label}
                      className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-center"
                    >
                      <p className="text-[10px] uppercase font-bold text-slate-500">{n.label}</p>
                      <p className="text-xs font-black text-[#0F172A] dark:text-white mt-0.5">{n.val}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Purchase Controls */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-3">
              <div className="flex items-center justify-center gap-4 bg-slate-100 dark:bg-slate-900 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-slate-700">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-black text-base min-w-[20px] text-center">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(25, q + 1))} aria-label="Increase">
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!product.isAvailable}
                onClick={() => {
                  addToCart(product, qty, { size: product.customizationOptions?.sizes?.[0]?.name || 'Regular' });
                  toast.success(`Added ${qty}x ${product.name} to cart`);
                }}
                className="flex-1 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white py-3.5 px-6 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#DC2626]/25"
              >
                <ShoppingBag className="w-4 h-4" /> Quick Add • {formatPKR(activePrice * qty)}
              </button>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="bg-[#F59E0B] hover:bg-[#D97706] text-[#0F172A] py-3.5 px-5 rounded-xl font-black text-sm flex items-center justify-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4" /> Customize
              </button>
            </div>
          </div>
        </div>

        {/* Reviews & Add Review */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-heading font-black text-2xl">Customer Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-sm text-slate-500">
                No reviews yet. Be the first to review {product.name}!
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev._id}
                  className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{rev.userName || 'Verified Customer'}</span>
                      {rev.isVerifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Verified Order
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                      ))}
                    </div>
                  </div>
                  {rev.title && <h4 className="font-bold text-sm">{rev.title}</h4>}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
              <h3 className="font-heading font-bold text-lg">Write a Review</h3>
              {!user ? (
                <p className="text-xs text-slate-500">
                  Please <Link to="/login" className="text-[#DC2626] font-bold underline">sign in</Link> to post a verified review.
                </p>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Rating</label>
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{r} Stars</option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Headline (e.g. Perfectly Flame Grilled!)"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs"
                  />
                  <textarea
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share how it tasted..."
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="w-full bg-[#DC2626] hover:bg-[#B91C1C] text-white py-3 rounded-xl font-bold text-xs"
                  >
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="space-y-6">
            <h2 className="font-heading font-black text-2xl">You May Also Love</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {related.slice(0, 4).map((item) => (
                <FoodCard key={item._id} product={item} />
              ))}
            </div>
          </div>
        )}
      </div>

      <FoodCustomizerModal product={product} isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
};

export default FoodDetails;
