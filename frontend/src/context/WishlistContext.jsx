import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../api/api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext();

export const WishlistProvider = ({ children }) => {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('asia_cafe_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('asia_cafe_favorites', JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (product) => {
    setFavorites((prev) => {
      const exists = prev.some((p) => p._id === product._id);
      const next = exists ? prev.filter((p) => p._id !== product._id) : [...prev, product];
      if (user) {
        API.put('/auth/wishlist', { productIds: next.map((p) => p._id) }).catch(() => {});
      }
      return next;
    });
  };

  const isFavorite = (productId) => favorites.some((p) => p._id === productId);

  return (
    <WishlistContext.Provider
      value={{
        favorites,
        toggleFavorite,
        isFavorite,
        totalFavoritesCount: favorites.length
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => useContext(WishlistContext);
