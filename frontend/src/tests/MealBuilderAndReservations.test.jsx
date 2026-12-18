import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();

vi.mock('../api/api', () => ({
  default: {
    get: (...args) => mockGet(...args),
    post: (...args) => mockPost(...args),
    put: (...args) => mockPut(...args)
  }
}));

import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { LanguageProvider } from '../context/LanguageContext';
import MealBuilder from '../pages/MealBuilder';
import Reservations from '../pages/Reservations';

const Providers = ({ children }) => (
  <MemoryRouter>
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>{children}</WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  </MemoryRouter>
);

const ThemeProbe = () => {
  const { theme, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme-val">{theme}</span>
      <button type="button" onClick={toggleTheme}>
        Toggle Theme
      </button>
    </div>
  );
};

describe('Meal Builder, Table Reservations Availability & Theme Toggle', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
  });

  it('toggles Light Mode and Dark Mode and updates document root class', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );
    expect(screen.getByTestId('theme-val').textContent).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(screen.getByText('Toggle Theme'));
    expect(screen.getByTestId('theme-val').textContent).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('renders Meal Builder with meal size, dish customization options, and combo cart addition', async () => {
    mockGet.mockImplementation((url) => {
      if (url.includes('/meal-deals/options')) {
        return Promise.resolve({
          data: {
            success: true,
            slots: {
              mains: [
                {
                  _id: 'm1',
                  name: 'Smoky Beef Burger',
                  slug: 'smoky-beef-burger',
                  price: 900,
                  discountPrice: 0,
                  image: '/images/menu/classic-smoky-bbq-beef-burger.jpg',
                  spiceLevel: 'Medium',
                  category: { name: 'Burgers', slug: 'burgers' },
                  customizationOptions: {
                    sizes: [
                      { name: 'Regular', extraPrice: 0 },
                      { name: 'Large', extraPrice: 250 }
                    ],
                    addOns: [{ name: 'Extra Cheddar', price: 120 }],
                    removableIngredients: ['No Pickles']
                  }
                }
              ],
              sides: [
                {
                  _id: 's1',
                  name: 'Crispy Cajun Fries',
                  slug: 'crispy-cajun-fries',
                  price: 350,
                  discountPrice: 0,
                  image: '/images/menu/crispy-cajun-sweet-potato-fries.jpg',
                  spiceLevel: 'Mild',
                  category: { name: 'French Fries', slug: 'french-fries' },
                  customizationOptions: { sizes: [], addOns: [], removableIngredients: [] }
                }
              ],
              drinks: [],
              desserts: []
            }
          }
        });
      }
      return Promise.resolve({
        data: { success: true, settings: { deliveryCharge: 150, freeDeliveryThreshold: 2500, taxPercentage: 15, deliveryZones: [] }, products: [] }
      });
    });

    mockPost.mockResolvedValue({
      data: {
        success: true,
        slotCount: 2,
        discountPercent: 8,
        itemsSubtotalPKR: 1250,
        comboDiscountPKR: 100,
        finalComboPricePKR: 1150,
        items: [{ product: 'm1', name: 'Smoky Beef Burger', price: 900 }, { product: 's1', name: 'Crispy Cajun Fries', price: 350 }]
      }
    });

    render(
      <Providers>
        <MealBuilder />
      </Providers>
    );

    await waitFor(() => expect(screen.getByText('Smoky Beef Burger')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Smoky Beef Burger'));
    await waitFor(() => expect(screen.getByText(/Extra Cheddar/i)).toBeInTheDocument());

    fireEvent.click(screen.getByText(/Extra Cheddar/i));
    fireEvent.click(screen.getByText('No Pickles'));
    fireEvent.click(screen.getByText('Crispy Cajun Fries'));

    await waitFor(() => expect(screen.getByText(/8% Combo Savings/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Add Customized Meal to Cart/i }));
    expect(screen.getByText(/Added 2-item customized combo to cart!/i)).toBeInTheDocument();
  });

  it('displays live zone availability and reservation lookup on Reserve Table page', async () => {
    mockGet.mockImplementation((url) => {
      if (url.includes('/reservations/availability')) {
        return Promise.resolve({
          data: {
            success: true,
            zones: {
              'Indoor Lounge': { tablesRemaining: 4, seatsRemaining: 16, available: true },
              'Family Hall': { tablesRemaining: 2, seatsRemaining: 10, available: true },
              'Outdoor Patio': { tablesRemaining: 3, seatsRemaining: 12, available: true },
              'VIP Booth': { tablesRemaining: 0, seatsRemaining: 0, available: false }
            }
          }
        });
      }
      if (url.includes('/reservations/lookup')) {
        return Promise.resolve({
          data: {
            success: true,
            reservation: {
              reservationNumber: 'RSV-77889',
              status: 'Confirmed',
              date: '2027-01-10',
              time: '08:00 PM',
              guests: 4,
              tableArea: 'Family Hall'
            }
          }
        });
      }
      return Promise.resolve({ data: { success: true, settings: { deliveryZones: [] }, products: [] } });
    });

    render(
      <Providers>
        <Reservations />
      </Providers>
    );

    await waitFor(() => expect(screen.getByText(/Slot Full/i)).toBeInTheDocument());
    expect(screen.getByText(/4 table\(s\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Reference \(e\.g\. RSV-12345\)/i), {
      target: { value: 'RSV-77889' }
    });
    fireEvent.change(screen.getByPlaceholderText(/Booking Email/i), {
      target: { value: 'guest@asiacafe.test' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Check Status/i }));

    await waitFor(() => expect(screen.getByText('RSV-77889')).toBeInTheDocument());
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });
});
