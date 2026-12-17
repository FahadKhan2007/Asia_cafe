import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../api/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { success: true, settings: { deliveryCharge: 150, freeDeliveryThreshold: 2500, taxPercentage: 15, deliveryZones: [] } } }),
    post: vi.fn().mockResolvedValue({ data: { success: true } }),
    put: vi.fn().mockResolvedValue({ data: { success: true } })
  }
}));

import { formatPKR } from '../utils/currency';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import FoodCard from '../components/ui/FoodCard';
import FoodCustomizerModal from '../components/ui/FoodCustomizerModal';
import OrderTimeline from '../components/ui/OrderTimeline';

const AllProviders = ({ children }) => (
  <MemoryRouter>
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>{children}</WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  </MemoryRouter>
);

const sampleProduct = {
  _id: 'prod-1',
  name: 'Asia Royal Burger',
  slug: 'asia-royal-burger',
  description: 'Flame grilled beef burger with smoked sauce',
  price: 1200,
  discountPrice: 1000,
  image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
  category: { name: 'Burgers', slug: 'burgers' },
  rating: 4.9,
  numReviews: 42,
  isAvailable: true,
  stockQuantity: 50,
  spiceLevel: 'Medium',
  customizationOptions: {
    sizes: [
      { name: 'Regular', extraPrice: 0 },
      { name: 'Double Patty', extraPrice: 350 }
    ],
    addOns: [{ name: 'Extra Cheddar Cheese', price: 150 }],
    drinkOptions: [],
    removableIngredients: ['No Pickles']
  }
};

describe('Currency & UI Components', () => {
  it('formats PKR currency cleanly', () => {
    expect(formatPKR(1500)).toBe('Rs. 1,500');
    expect(formatPKR(0)).toBe('Rs. 0');
  });

  it('renders FoodCard with PKR price and triggers Add to Cart feedback', () => {
    render(
      <AllProviders>
        <FoodCard product={sampleProduct} />
      </AllProviders>
    );

    expect(screen.getByText('Asia Royal Burger')).toBeInTheDocument();
    expect(screen.getByText('Rs. 1,000')).toBeInTheDocument();

    const addBtn = screen.getByRole('button', { name: /add to cart/i });
    fireEvent.click(addBtn);
    expect(screen.getByText(/Asia Royal Burger added to cart!/i)).toBeInTheDocument();
  });

  it('updates live PKR total inside FoodCustomizerModal when choosing size & add-ons', () => {
    render(
      <AllProviders>
        <FoodCustomizerModal product={sampleProduct} isOpen={true} onClose={() => {}} />
      </AllProviders>
    );

    expect(screen.getByText('Rs. 1,000')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Double Patty'));
    expect(screen.getByText('Rs. 1,350')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Extra Cheddar Cheese'));
    expect(screen.getByText('Rs. 1,500')).toBeInTheDocument();
  });

  it('renders OrderTimeline for both delivery and cancelled states', () => {
    const { rerender } = render(<OrderTimeline currentStatus="Preparing" orderType="delivery" />);
    expect(screen.getByText('Preparing')).toBeInTheDocument();
    expect(screen.getByText('Out for Delivery')).toBeInTheDocument();

    rerender(<OrderTimeline currentStatus="Cancelled" orderType="delivery" />);
    expect(screen.getByText(/Order Cancelled/i)).toBeInTheDocument();
  });
});
