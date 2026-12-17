import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import QrTableMenu from '../pages/QrTableMenu';
import MealBuilder from '../pages/MealBuilder';
import Kiosk from '../pages/Kiosk';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import API from '../api/api';

vi.mock('../api/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  }
}));

vi.mock('../context/SocketContext', () => ({
  useSocket: () => ({ socket: null, connected: false }),
  SocketProvider: ({ children }) => children
}));

describe('V3 Phase 2 Frontend: QR Table Ordering & Waiter/Ops Components', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('loads table QR menu, displays substitution option, adds to table tray & submits QR order', async () => {
    API.get.mockImplementation(async (url) => {
      if (url.startsWith('/ops/qr/orders/')) {
        return { data: { success: true, orders: [] } };
      }
      if (url.startsWith('/ops/qr/table/')) {
        return {
          data: {
            success: true,
            table: {
              _id: 'tbl1',
              tableNumber: 'T-05',
              label: 'Family Table 1',
              section: 'Family Lounge',
              capacity: 6,
              qrToken: 'ac-t05-abc'
            },
            restaurant: { name: 'ASIA CAFE', currency: 'PKR', taxPercent: 16, branchName: 'Main Branch' },
            categories: [{ _id: 'c1', name: 'Burgers', slug: 'burgers' }],
            products: [
              {
                _id: 'p1',
                name: 'Smoky BBQ Beef Burger',
                price: 1200,
                discountPrice: 0,
                image: '/images/menu/classic-smoky-bbq-beef-burger.jpg',
                category: { _id: 'c1', name: 'Burgers', slug: 'burgers' },
                substitutions: [
                  {
                    originalIngredient: 'Bun',
                    substituteIngredient: 'Gluten-Free Bun',
                    extraPricePaisa: 10000,
                    isAvailable: true
                  }
                ]
              }
            ]
          }
        };
      }
      return { data: { success: true } };
    });

    API.post.mockImplementation(async (url) => {
      if (url === '/ops/qr/order') {
        return {
          data: {
            success: true,
            order: {
              _id: 'ord99',
              orderNumber: 'AC-90901',
              trackingToken: 'tok123'
            }
          }
        };
      }
      return { data: { success: true } };
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/qr/ac-t05-abc']}>
              <Routes>
                <Route path="/qr/:qrToken" element={<QrTableMenu />} />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/ASIA CAFE — Table T-05/i)).toBeInTheDocument();
      expect(screen.getByText('Smoky BBQ Beef Burger')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /\+Gluten-Free Bun/i }));
    expect(screen.getByText(/Sub: Gluten-Free Bun/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Send Table T-05 Order/i }));
    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith(
        '/ops/qr/order',
        expect.objectContaining({
          qrToken: 'ac-t05-abc',
          orderItems: [expect.objectContaining({ product: 'p1', quantity: 1, substitution: 'Gluten-Free Bun' })]
        })
      );
      expect(screen.getByText(/Live Track #AC-90901/i)).toBeInTheDocument();
    });
  });

  it('renders MealBuilder images for all 4 slots and applies fallback when an image fails to load', async () => {
    API.get.mockImplementation(async (url) => {
      if (url === '/settings') {
        return { data: { success: true, settings: { taxPercentage: 16, deliveryFee: 150, freeDeliveryThreshold: 2500 } } };
      }
      if (url === '/meal-deals/options') {
        return {
          data: {
            success: true,
            slots: {
              mains: [{ _id: 'm1', name: 'Royal Grand Burger', price: 1000, image: '/images/menu/classic-smoky-bbq-beef-burger.jpg' }],
              sides: [{ _id: 's1', name: 'Crispy Fries', price: 350, image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=700' }],
              drinks: [{ _id: 'd1', name: 'Chilled Cola Can', price: 180, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=700' }],
              desserts: [{ _id: 'de1', name: 'NY Cheesecake', price: 650, image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=700' }]
            }
          }
        };
      }
      return { data: { success: true, products: [] } };
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/meal-builder']}>
              <MealBuilder />
            </MemoryRouter>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByAltText('Royal Grand Burger')).toBeInTheDocument();
      expect(screen.getByAltText('Crispy Fries')).toBeInTheDocument();
      expect(screen.getByAltText('Chilled Cola Can')).toBeInTheDocument();
      expect(screen.getByAltText('NY Cheesecake')).toBeInTheDocument();
    });

    const cheesecakeImg = screen.getByAltText('NY Cheesecake');
    fireEvent.error(cheesecakeImg);
    expect(cheesecakeImg.getAttribute('src')).toBe('/images/menu/classic-smoky-bbq-beef-burger.jpg');
  });

  it('renders Self-Service Kiosk (/kiosk), switches into Takeaway mode, adds item & completes with Kiosk Token', async () => {
    API.get.mockImplementation(async (url) => {
      if (url === '/settings') {
        return { data: { success: true, settings: { taxPercentage: 15, deliveryFee: 0, freeDeliveryThreshold: 0 } } };
      }
      if (url === '/ops/kiosk/catalog') {
        return {
          data: {
            success: true,
            kioskSettings: {
              enabled: true,
              idleTimeoutSeconds: 90,
              autoResetSeconds: 12,
              allowDineIn: true,
              allowTakeaway: true,
              allowCashAtCounter: true,
              allowOnlinePayment: true,
              welcomeTitle: 'Order Fresh at Touch Kiosk',
              welcomeSubtitle: 'Browse all 16 categories'
            },
            restaurant: { name: 'ASIA CAFE', taxPercent: 15 },
            categories: [{ _id: 'c1', name: 'Burgers', slug: 'burgers', image: '/images/menu/classic-smoky-bbq-beef-burger.jpg' }],
            products: [
              {
                _id: 'p1',
                name: 'Classic Smoky BBQ Beef Burger',
                price: 1100,
                discountPrice: 0,
                image: '/images/menu/classic-smoky-bbq-beef-burger.jpg',
                category: { _id: 'c1', name: 'Burgers', slug: 'burgers' },
                customizationOptions: { sizes: [], addOns: [], drinkOptions: [], removableIngredients: [] }
              }
            ],
            tables: [{ _id: 't1', tableNumber: 'T-01', section: 'Main Hall', capacity: 2, status: 'available' }],
            mealDeals: { mains: [], sides: [], drinks: [], desserts: [] },
            paymentConfig: { anyOnlineConfigured: false, activeProvider: 'none' }
          }
        };
      }
      return { data: { success: true } };
    });

    API.post.mockResolvedValueOnce({
      data: {
        success: true,
        kioskToken: 'K-101',
        order: {
          _id: 'ko1',
          orderNumber: 'AC-88101',
          kioskToken: 'K-101',
          orderType: 'pickup',
          paymentMethod: 'Cash at Counter',
          taxPrice: 165,
          totalPrice: 1265,
          orderItems: [{ name: 'Classic Smoky BBQ Beef Burger', quantity: 1, size: 'Regular', itemTotal: 1100 }]
        }
      }
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/kiosk']}>
              <Kiosk />
            </MemoryRouter>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Order Fresh at Touch Kiosk/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Takeaway/i }));
    await waitFor(() => {
      expect(screen.getByText('Classic Smoky BBQ Beef Burger')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Place Kiosk Order/i }));

    await waitFor(() => {
      expect(screen.getByText('K-101')).toBeInTheDocument();
      expect(screen.getByText(/Print Receipt/i)).toBeInTheDocument();
    });
  });
});
