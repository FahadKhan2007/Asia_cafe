import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  X,
  Flame,
  Leaf,
  Award,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import API from '../api/api';
import FoodCard from '../components/ui/FoodCard';

const Menu = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalProducts: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [dietFilter, setDietFilter] = useState(searchParams.get('diet') || 'all'); // all | veg | nonveg
  const [spicyOnly, setSpicyOnly] = useState(searchParams.get('spicy') === 'true');
  const [bestSellerOnly, setBestSellerOnly] = useState(searchParams.get('bestSeller') === 'true');
  const [featuredOnly, setFeaturedOnly] = useState(searchParams.get('featured') === 'true');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const selectCategorySlug = (slug) => {
    setCategory(slug);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (slug && slug !== 'all') {
      next.set('category', slug);
    } else {
      next.delete('category');
    }
    next.delete('page');
    setSearchParams(next);
  };

  useEffect(() => {
    const catParam = searchParams.get('category') || 'all';
    const searchParam = searchParams.get('search') || '';
    const sortParam = searchParams.get('sort') || 'featured';
    const pageParam = Number(searchParams.get('page')) || 1;
    setCategory(catParam);
    setSearch(searchParam);
    setSort(sortParam);
    setBestSellerOnly(searchParams.get('bestSeller') === 'true');
    setFeaturedOnly(searchParams.get('featured') === 'true');
    setPage(pageParam);
  }, [searchParams]);

  const fetchCategories = () => {
    API.get('/categories')
      .then((res) => setCategories(res.data?.categories || []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('limit', '16');
        if (category && category !== 'all') params.set('category', category);
        if (search.trim()) params.set('keyword', search.trim());
        if (sort) params.set('sortBy', sort);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (dietFilter === 'veg') params.set('isVeg', 'true');
        if (dietFilter === 'nonveg') params.set('isVeg', 'false');
        if (spicyOnly) params.set('spiceLevel', 'spicy');
        if (bestSellerOnly) params.set('isBestSeller', 'true');
        if (featuredOnly) params.set('isFeatured', 'true');

        const { data } = await API.get(`/products?${params.toString()}`);
        setProducts(data.products || []);
        setPagination(
          data.pagination || {
            page: data.currentPage || 1,
            totalPages: data.totalPages || 1,
            totalProducts: data.totalCount || data.products?.length || 0
          }
        );
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load menu items right now.');
      } finally {
        setLoading(false);
      }
    };

    if (!search.trim()) {
      fetchProducts();
      return undefined;
    }

    const debounce = setTimeout(fetchProducts, 200);
    return () => clearTimeout(debounce);
  }, [category, search, sort, maxPrice, dietFilter, spicyOnly, bestSellerOnly, featuredOnly, page, reloadNonce]);

  const clearAllFilters = () => {
    setCategory('all');
    setSearch('');
    setSort('featured');
    setMaxPrice('');
    setDietFilter('all');
    setSpicyOnly(false);
    setBestSellerOnly(false);
    setFeaturedOnly(false);
    setPage(1);
    setSearchParams({});
    if (categories.length === 0) fetchCategories();
    setReloadNonce((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-[#DC2626]">
                16 Categories • 160 Gourmet Dishes
              </span>
              <h1 className="font-heading font-black text-3xl sm:text-4xl text-[#0F172A] dark:text-white mt-1">
                Explore Our Full Menu
              </h1>
            </div>

            {/* Live Search */}
            <div className="relative w-full lg:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search burgers, pizzas, biryani, SKU..."
                className="w-full pl-10 pr-9 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#DC2626]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#DC2626]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Horizontal Category Pills */}
          <div className="flex gap-2 overflow-x-auto pb-2 pt-5 scrollbar-none">
            <button
              type="button"
              onClick={() => selectCategorySlug('all')}
              className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all ${
                category === 'all'
                  ? 'bg-[#DC2626] text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              All Items
            </button>
            {categories.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => selectCategorySlug(c.slug)}
                className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all ${
                  category === c.slug
                    ? 'bg-[#DC2626] text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Filter & Sorting Toolbar */}
          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
              </span>

              <button
                type="button"
                onClick={() => {
                  setDietFilter((d) => (d === 'veg' ? 'all' : 'veg'));
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 ${
                  dietFilter === 'veg'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Leaf className="w-3.5 h-3.5" /> Veg Only
              </button>

              <button
                type="button"
                onClick={() => {
                  setDietFilter((d) => (d === 'nonveg' ? 'all' : 'nonveg'));
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  dietFilter === 'nonveg'
                    ? 'bg-[#DC2626] border-[#DC2626] text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Non-Veg
              </button>

              <button
                type="button"
                onClick={() => {
                  setSpicyOnly((v) => !v);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 ${
                  spicyOnly
                    ? 'bg-[#DC2626] border-[#DC2626] text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5" /> Spicy
              </button>

              <button
                type="button"
                onClick={() => {
                  setBestSellerOnly((v) => !v);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 ${
                  bestSellerOnly
                    ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0F172A]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Award className="w-3.5 h-3.5" /> Best Sellers
              </button>

              <select
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-white"
              >
                <option value="">Any Price (PKR)</option>
                <option value="500">Under Rs. 500</option>
                <option value="1000">Under Rs. 1,000</option>
                <option value="1500">Under Rs. 1,500</option>
                <option value="2500">Under Rs. 2,500</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-white"
              >
                <option value="featured">Sort: Recommended</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="popularity">Most Popular</option>
                <option value="rating">Highest Rated</option>
                <option value="newest">Newest Arrivals</option>
              </select>

              {(category !== 'all' || search || maxPrice || dietFilter !== 'all' || spicyOnly || bestSellerOnly || featuredOnly) && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-bold text-[#DC2626] hover:underline px-2"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Results Meta */}
        {!loading && !error && (
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Showing {products.length} of {pagination.totalProducts || products.length} dishes (Page {pagination.page} of {pagination.totalPages || 1})
          </p>
        )}

        {/* States & Product Grid */}
        {error ? (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-2xl p-8 text-center">
            <p className="font-bold text-[#DC2626]">{error}</p>
            <button onClick={clearAllFilters} className="mt-3 text-xs font-bold underline">
              Try Again
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="h-80 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse border border-slate-200 dark:border-slate-700" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-12 text-center space-y-3">
            <h3 className="font-heading font-bold text-xl">No dishes match those filters</h3>
            <p className="text-sm text-slate-500">Try clearing your search or price filters to see all 160 dishes.</p>
            <button
              onClick={clearAllFilters}
              className="bg-[#DC2626] text-white px-6 py-2.5 rounded-xl font-bold text-xs"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <FoodCard key={product._id} product={product} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-4 py-2 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-bold">
              Page {page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Menu;
