import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ArrowRight } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import FoodCard from '../components/ui/FoodCard';

const Favorites = () => {
  const { favorites } = useWishlist();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <Heart className="w-7 h-7 text-[#DC2626] fill-[#DC2626]" />
          <h1 className="font-heading font-black text-3xl text-[#0F172A] dark:text-white">
            Saved Favorites ({favorites.length})
          </h1>
        </div>

        {favorites.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-12 text-center space-y-4">
            <h2 className="font-bold text-xl">No favorites saved yet</h2>
            <p className="text-sm text-slate-500">Tap the heart icon on any burger, pizza, or drink to save it here.</p>
            <Link to="/menu" className="inline-flex items-center gap-2 bg-[#DC2626] text-white px-6 py-3 rounded-xl font-bold text-xs">
              Explore Menu <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {favorites.map((p) => (
              <FoodCard key={p._id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Favorites;
