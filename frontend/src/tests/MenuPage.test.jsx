import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const MOCK_CATEGORIES = Array.from({ length: 8 }, (_, idx) => ({
  _id: `cat-${idx + 1}`,
  name: `Category ${idx + 1}`,
  slug: `category-${idx + 1}`,
  description: `Tasty items in Category ${idx + 1}`,
  image: `https://example.com/cat-${idx + 1}.jpg`
}));

vi.mock('../api/api', () => ({
  default: {
    get: vi.fn((url) => {
      if (url.startsWith('/categories')) {
        return Promise.resolve({
          data: {
            success: true,
            categories: MOCK_CATEGORIES
          }
        });
      }
      if (url.startsWith('/products')) {
        return Promise.resolve({
          data: {
            success: true,
            products: [
              {
                _id: 'prod1',
                name: 'Classic Zinger Burger',
                slug: 'classic-zinger-burger',
                description: 'Crispy zinger fillet',
                price: 650,
                image: 'https://example.com/z.jpg',
                category: { _id: 'cat-1', name: 'Category 1', slug: 'category-1' },
                isAvailable: true,
                stockQuantity: 20
              }
            ],
            pagination: { page: 1, totalPages: 1, totalProducts: 1 }
          }
        });
      }
      if (url.startsWith('/coupons/public')) {
        return Promise.resolve({
          data: {
            success: true,
            coupons: [
              { _id: 'cp1', code: 'ASIA15', discountType: 'percentage', discountAmount: 15, minOrderAmount: 1000, description: '15% OFF' }
            ]
          }
        });
      }
      return Promise.resolve({ data: { success: true, recommendations: [], coupons: [] } });
    }),
    post: vi.fn().mockResolvedValue({ data: { success: true } }),
    put: vi.fn().mockResolvedValue({ data: { success: true } })
  }
}));

import { ThemeProvider } from '../context/ThemeContext';
import { LanguageProvider } from '../context/LanguageContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { SocketProvider } from '../context/SocketContext';
import Menu from '../pages/Menu';
import Home from '../pages/Home';
import Categories from '../pages/Categories';
import Offers from '../pages/Offers';
import OrderTracking from '../pages/OrderTracking';
import AboutUs from '../pages/AboutUs';
import FAQ from '../pages/FAQ';
import Navbar from '../components/layout/Navbar';

const Providers = ({ children, initialEntries = ['/'] }) => (
  <MemoryRouter initialEntries={initialEntries}>
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <SocketProvider>{children}</SocketProvider>
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  </MemoryRouter>
);

describe('Menu, Home Popular Categories & Categories Navigation', () => {
  it('renders categories and menu items cleanly on Menu page', async () => {
    render(
      <Providers initialEntries={['/menu']}>
        <Menu />
      </Providers>
    );

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Category 1' })).toBeInTheDocument();
        expect(screen.getByText('Classic Zinger Burger')).toBeInTheDocument();
      },
      { timeout: 4000 }
    );
  });

  it('shows strictly 5 categories in Home Popular Categories section and links to /categories', async () => {
    render(
      <Providers initialEntries={['/']}>
        <Home />
      </Providers>
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /view all 8 categories/i })).toHaveAttribute('href', '/categories');
    });

    expect(document.querySelector('a[href="/menu?category=category-1"]')).toBeInTheDocument();
    expect(document.querySelector('a[href="/menu?category=category-5"]')).toBeInTheDocument();
    expect(document.querySelector('a[href="/menu?category=category-6"]')).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/menu?category=category-8"]')).not.toBeInTheDocument();
  });

  it('displays a separate Categories link in Navbar and lists all categories on Categories page', async () => {
    render(
      <Providers initialEntries={['/categories']}>
        <Navbar />
        <Categories />
      </Providers>
    );

    const navLink = screen.getByRole('link', { name: 'Categories' });
    expect(navLink).toHaveAttribute('href', '/categories');

    await waitFor(() => {
      expect(screen.getByText('Category 1')).toBeInTheDocument();
      expect(screen.getByText('Category 8')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /Category 8/i })).toHaveAttribute('href', '/menu?category=category-8');
  });

  it('supports clicking all Navbar buttons, Menu Categories dropdown, Deals, Track Order, and Light/Dark Mode toggle', async () => {
    localStorage.setItem('asia_cafe_theme', 'light');
    render(
      <Providers initialEntries={['/']}>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/offers" element={<Offers />} />
          <Route path="/track-order" element={<OrderTracking />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/faq" element={<FAQ />} />
        </Routes>
      </Providers>
    );

    expect(document.documentElement.classList.contains('dark')).toBe(false);

    // Toggle Dark Mode & back to Light Mode
    const themeBtn = screen.getByRole('button', { name: /Toggle Light or Dark mode/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');

    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');

    // Open Menu Categories dropdown from Navbar
    const dropdownBtn = screen.getByRole('button', { name: /Toggle Menu Categories Dropdown/i });
    fireEvent.click(dropdownBtn);
    await waitFor(() => {
      expect(screen.getByText(/Menu Categories \(8\)/i)).toBeInTheDocument();
      const cat1Links = screen.getAllByRole('link', { name: /Category 1/i });
      expect(cat1Links.length).toBeGreaterThanOrEqual(1);
      expect(cat1Links[0]).toHaveAttribute('href', '/menu?category=category-1');
    });

    // Click Deals link in Navbar
    fireEvent.click(screen.getByRole('link', { name: 'Deals' }));
    await waitFor(() => {
      expect(screen.getByText(/Hot Deals & Promo Codes/i)).toBeInTheDocument();
      expect(screen.getByText('ASIA15')).toBeInTheDocument();
    });

    // Click Track Order link in Navbar
    fireEvent.click(screen.getByRole('link', { name: 'Track Order' }));
    await waitFor(() => {
      expect(screen.getByText(/Track Your Order Live/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'AC-39182' })).toBeInTheDocument();
    });
  });

  it('renders AboutUs and FAQ with Light/Dark theme support instead of legacy dark-only palette', () => {
    render(
      <Providers initialEntries={['/about']}>
        <AboutUs />
        <FAQ />
      </Providers>
    );

    expect(screen.getByText(/THE STORY BEHIND/i)).toBeInTheDocument();
    expect(screen.getByText(/Frequently Asked Questions/i)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('bg-[#171717]');
    expect(document.body.innerHTML).not.toContain('$3.99');
  });
});
