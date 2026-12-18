const { z } = require('zod');

const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message
    }));
    return res.status(400).json({
      success: false,
      message: errors[0]?.message || 'Validation error',
      errors
    });
  }
  req.body = result.data;
  next();
};

const isValidPakPhone = (val) => {
  if (!val) return false;
  const cleaned = String(val).replace(/[\s\-()]/g, '');
  // Matches +923001234567, 03001234567, 923001234567, or +924212345678
  return /^(?:\+92|92|0)?3\d{9}$|^(?:\+92|92|0)\d{9,10}$/.test(cleaned);
};

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .default('')
    .refine((v) => !v || isValidPakPhone(v), 'Enter a valid Pakistani phone number (e.g. +92 300 1234567 or 03001234567)'),
  referralCode: z.string().trim().max(24).optional().default('')
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  totpCode: z.string().trim().max(16).optional().default(''),
  recoveryCode: z.string().trim().max(24).optional().default('')
});

const createOrderSchema = z.object({
  orderItems: z
    .array(
      z.object({
        product: z.string().min(1, 'Product ID is required'),
        name: z.string().optional(),
        image: z.string().optional(),
        price: z.number().optional(),
        quantity: z.coerce.number().int().min(1).max(99),
        size: z.string().optional().default('Regular'),
        drinkChoice: z.string().optional().default(''),
        spiceChoice: z.string().optional().default(''),
        addOns: z
          .array(
            z.object({
              name: z.string(),
              price: z.number().optional()
            })
          )
          .optional()
          .default([]),
        removedIngredients: z.array(z.string()).optional().default([]),
        specialInstructions: z.string().max(400).optional().default(''),
        comboGroupId: z.string().max(80).optional().default(''),
        comboLabel: z.string().max(120).optional().default('')
      })
    )
    .min(1, 'Order must contain at least one item'),
  customerInfo: z.object({
    name: z.string().trim().min(2, 'Customer name is required').max(80),
    email: z.string().trim().email('Valid customer email is required'),
    phone: z
      .string()
      .trim()
      .min(7, 'Valid phone number is required')
      .max(30)
      .refine(isValidPakPhone, 'Enter a valid Pakistani phone number (e.g. +92 300 1234567 or 03001234567)')
  }),
  orderType: z.enum(['delivery', 'pickup', 'dine-in']).optional().default('delivery'),
  pickupTime: z.string().max(60).optional().default(''),
  isScheduled: z.boolean().optional().default(false),
  scheduledFor: z.string().optional().nullable(),
  branchId: z.string().optional().nullable(),
  tableNumber: z.string().max(30).optional().default(''),
  idempotencyKey: z.string().max(120).optional().default(''),
  deliveryZone: z.string().max(80).optional().default(''),
  shippingAddress: z
    .object({
      address: z.string().trim().max(250).optional().default(''),
      city: z.string().trim().max(80).optional().default(''),
      area: z.string().trim().max(100).optional().default(''),
      landmark: z.string().trim().max(140).optional().default(''),
      postalCode: z.string().trim().max(20).optional().default(''),
      deliveryInstructions: z.string().trim().max(400).optional().default('')
    })
    .optional()
    .default({}),
  giftCardCode: z.string().trim().max(40).optional().default(''),
  paymentMethod: z
    .enum(['Cash on Delivery', 'Online Payment'])
    .optional()
    .default('Cash on Delivery'),
  paymentProvider: z.string().optional().default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  redeemPoints: z.coerce.number().int().min(0).optional().default(0),
  notes: z.string().max(400).optional().default('')
});

const reservationSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required').max(80),
  customerEmail: z.string().trim().email('Valid email is required'),
  customerPhone: z.string().trim().min(6, 'Phone number is required').max(30),
  date: z.string().min(1, 'Reservation date is required'),
  time: z.string().min(1, 'Reservation time is required'),
  guests: z.coerce.number().int().min(1, 'At least 1 guest').max(30, 'Max 30 guests online'),
  tableArea: z.enum(['Indoor Lounge', 'Family Hall', 'Outdoor Patio', 'VIP Booth']).optional().default('Indoor Lounge'),
  specialRequests: z.string().max(400).optional().default('')
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional().default(''),
  subject: z.string().trim().min(2).max(120),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(2000)
});

const newsletterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase()
});

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  createOrderSchema,
  reservationSchema,
  contactSchema,
  newsletterSchema
};
