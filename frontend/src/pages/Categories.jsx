import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Search, X, RefreshCw } from 'lucide-react';
import API from '../api/api';

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCategories = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await API.get('/categories');
      setCategories(data?.categories || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load food categories right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const filtered = categories.filter((c) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      c.name?.toLowerCase().includes(q) ||
      c.description?.toLowerCase().includes(q) ||
      c.slug?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#DC2626]">
              <Layers className="w-3.5 h-3.5" /> Complete Restaurant Directory
            </span>
            <h1 className="font-heading font-black text-3xl sm:text-4xl text-[#0F172A] dark:text-white mt-1">
              All Food Categories ({categories.length})
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Select any category below to browse dishes freshly prepared by our kitchen.
            </p>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories (Burgers, BBQ...)"
              className="w-full pl-10 pr-9 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#DC2626]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear category search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#DC2626]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        {error ? (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-3xl p-8 text-center space-y-3">
            <p className="font-bold text-[#DC2626]">{error}</p>
            <button
              type="button"
              onClick={loadCategories}
              className="inline-flex items-center gap-1.5 bg-[#DC2626] text-white px-5 py-2.5 rounded-xl font-bold text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 rounded-3xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-12 text-center space-y-3">
            <h2 className="font-heading font-bold text-xl">No matching categories found</h2>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="bg-[#DC2626] text-white px-5 py-2.5 rounded-xl font-bold text-xs"
            >
              Show All Categories
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filtered.map((cat) => (
              <Link
                key={cat._id}
                to={`/menu?category=${cat.slug}`}
                className="group bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] dark:hover:border-[#F59E0B] rounded-3xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="relative h-44 bg-slate-100 dark:bg-slate-900 overflow-hidden">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                  <h2 className="absolute bottom-3 left-4 right-4 font-heading font-black text-xl text-white">
                    {cat.name}
                  </h2>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {cat.description || `Explore our freshly prepared ${cat.name} selection.`}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#DC2626] dark:text-[#F59E0B] group-hover:translate-x-1 transition-transform">
                    View {cat.name} Menu <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Categories;

