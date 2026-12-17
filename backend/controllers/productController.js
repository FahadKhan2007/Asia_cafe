const Product = require('../models/Product');
const Category = require('../models/Category');
const { recordAudit } = require('../services/auditService');

// @desc    Get all products with search, filters (veg, spice, bestSeller, newArrival), sorting & pagination
// @route   GET /api/products
// @access  Public
exports.getAllProducts = async (req, res, next) => {
  try {
    const {
      keyword,
      search,
      category,
      minPrice,
      maxPrice,
      isFeatured,
      featured,
      isBestSeller,
      bestSeller,
      isNewArrival,
      isAvailable,
      isVeg,
      spiceLevel,
      spicy,
      sortBy,
      sort: sortAlias,
      page = 1,
      limit = 12
    } = req.query;

    const query = {};
    const searchTerm = keyword || search;
    const featuredVal = isFeatured !== undefined ? isFeatured : featured;
    const bestSellerVal = isBestSeller !== undefined ? isBestSeller : bestSeller;
    const spiceVal = spiceLevel || (spicy === 'true' ? 'spicy' : '');
    const sortVal = sortBy || sortAlias;

    if (isAvailable !== undefined && isAvailable !== '') {
      query.isAvailable = isAvailable === 'true';
    }

    if (isVeg !== undefined && isVeg !== '' && isVeg !== 'all') {
      query.isVeg = isVeg === 'true';
    }

    if (spiceVal && spiceVal !== 'all') {
      if (spiceVal === 'spicy') {
        query.spiceLevel = { $in: ['Medium', 'Hot', 'Extra Hot'] };
      } else {
        query.spiceLevel = spiceVal;
      }
    }

    if (searchTerm) {
      query.$or = [
        { name: { $regex: searchTerm.trim(), $options: 'i' } },
        { description: { $regex: searchTerm.trim(), $options: 'i' } },
        { ingredients: { $regex: searchTerm.trim(), $options: 'i' } },
        { sku: { $regex: searchTerm.trim(), $options: 'i' } }
      ];
    }

    if (category && category !== 'all') {
      if (category.match(/^[0-9a-fA-F]{24}$/)) {
        query.category = category;
      } else {
        const slugAliases = {
          'fast-food': ['fried-chicken', 'sandwiches', 'shawarma', 'french-fries', 'fast-food-combos', 'snacks'],
          'drinks': ['cold-drinks', 'fresh-juices', 'coffee-and-tea'],
          'chinese': ['rice-and-biryani', 'pasta']
        };

        if (slugAliases[category]) {
          const cats = await Category.find({ slug: { $in: slugAliases[category] } });
          if (cats.length > 0) {
            query.category = { $in: cats.map((c) => c._id) };
          } else {
            return res.json({
              success: true,
              count: 0,
              totalCount: 0,
              totalPages: 0,
              currentPage: Number(page),
              products: []
            });
          }
        } else {
          const cat = await Category.findOne({ slug: category });
          if (cat) {
            query.category = cat._id;
          } else {
            return res.json({
              success: true,
              count: 0,
              totalCount: 0,
              totalPages: 0,
              currentPage: Number(page),
              products: []
            });
          }
        }
      }
    }

    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    if (featuredVal !== undefined && featuredVal !== '') {
      query.isFeatured = featuredVal === 'true';
    }
    if (bestSellerVal !== undefined && bestSellerVal !== '') {
      query.isBestSeller = bestSellerVal === 'true';
    }
    if (isNewArrival !== undefined && isNewArrival !== '') {
      query.isNewArrival = isNewArrival === 'true';
    }

    let sort = '-createdAt';
    if (sortVal === 'price-asc' || sortVal === 'price_asc') sort = 'price';
    else if (sortVal === 'price-desc' || sortVal === 'price_desc') sort = '-price';
    else if (sortVal === 'rating') sort = '-rating';
    else if (sortVal === 'name-asc') sort = 'name';
    else if (sortVal === 'name-desc') sort = '-name';
    else if (sortVal === 'popular' || sortVal === 'popularity') sort = '-numReviews';
    else if (sortVal === 'featured') sort = '-isFeatured -isBestSeller -rating';

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(500, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const totalCount = await Product.countDocuments(query);
    const totalPages = Math.ceil(totalCount / limitNum);

    const products = await Product.find(query)
      .populate('category', 'name slug')
      .sort(sort)
      .skip(skip)
      .limit(limitNum);

    res.json({
      success: true,
      count: products.length,
      totalCount,
      totalPages,
      currentPage: pageNum,
      pagination: {
        page: pageNum,
        totalPages,
        totalProducts: totalCount
      },
      products
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single product by ID or slug
// @route   GET /api/products/:identifier
// @access  Public
exports.getProduct = async (req, res, next) => {
  try {
    const { identifier } = req.params;
    let product;

    if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(identifier).populate('category', 'name slug');
    } else {
      product = await Product.findOne({ slug: identifier }).populate('category', 'name slug');
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const relatedProducts = await Product.find({
      category: product.category._id,
      _id: { $ne: product._id },
      isAvailable: true
    })
      .limit(4)
      .select('name slug price discountPrice image rating isVeg spiceLevel');

    res.json({
      success: true,
      product,
      relatedProducts
    });
  } catch (error) {
    next(error);
  }
};

exports.getFeaturedProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ isFeatured: true, isAvailable: true })
      .populate('category', 'name slug')
      .limit(12)
      .sort('-rating');
    res.json({ success: true, count: products.length, products });
  } catch (error) {
    next(error);
  }
};

exports.getBestSellers = async (req, res, next) => {
  try {
    const products = await Product.find({ isBestSeller: true, isAvailable: true })
      .populate('category', 'name slug')
      .limit(12)
      .sort('-numReviews');
    res.json({ success: true, count: products.length, products });
  } catch (error) {
    next(error);
  }
};

exports.createProduct = async (req, res, next) => {
  try {
    const {
      name,
      sku,
      description,
      price,
      discountPrice,
      category,
      image,
      imagePublicId,
      gallery,
      ingredients,
      isAvailable,
      stockQuantity,
      isVeg,
      isNewArrival,
      isFeatured,
      isBestSeller,
      preparationTime,
      calories,
      nutrition,
      spiceLevel,
      customizationOptions,
      inventoryRecipe
    } = req.body;

    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      return res.status(400).json({ success: false, message: 'Invalid category ID' });
    }

    const product = await Product.create({
      name,
      sku: sku || undefined,
      description,
      price: Number(price),
      discountPrice: Number(discountPrice) || 0,
      category,
      image,
      imagePublicId: imagePublicId || '',
      gallery: gallery || [],
      ingredients: ingredients || [],
      isAvailable: isAvailable !== undefined ? isAvailable : true,
      stockQuantity: stockQuantity !== undefined ? Number(stockQuantity) : 100,
      isVeg: Boolean(isVeg),
      isNewArrival: Boolean(isNewArrival),
      isFeatured: Boolean(isFeatured),
      isBestSeller: Boolean(isBestSeller),
      preparationTime: preparationTime || '15-20 mins',
      calories: Number(calories) || 0,
      nutrition: nutrition || { calories: Number(calories) || 0, protein: '24g', carbs: '38g', fat: '18g' },
      spiceLevel: spiceLevel || 'Mild',
      customizationOptions: customizationOptions || {
        sizes: [],
        addOns: [],
        drinkOptions: [],
        removableIngredients: []
      },
      inventoryRecipe: inventoryRecipe || []
    });

    const populated = await Product.findById(product._id).populate('category', 'name slug');

    res.status(201).json({
      success: true,
      product: populated
    });
  } catch (error) {
    next(error);
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const fields = [
      'name',
      'sku',
      'description',
      'price',
      'discountPrice',
      'category',
      'image',
      'imagePublicId',
      'gallery',
      'ingredients',
      'isAvailable',
      'stockQuantity',
      'isVeg',
      'isNewArrival',
      'isFeatured',
      'isBestSeller',
      'preparationTime',
      'calories',
      'nutrition',
      'spiceLevel',
      'customizationOptions',
      'inventoryRecipe'
    ];

    const previousSnapshot = {
      price: product.price,
      discountPrice: product.discountPrice,
      isAvailable: product.isAvailable,
      stockQuantity: product.stockQuantity
    };

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    });

    await product.save();
    const updated = await Product.findById(product._id).populate('category', 'name slug');

    if (
      req.body.price !== undefined ||
      req.body.discountPrice !== undefined ||
      req.body.isAvailable !== undefined
    ) {
      await recordAudit({
        req,
        action: 'PRODUCT_UPDATED',
        entityType: 'Product',
        entityId: product._id,
        previousValues: previousSnapshot,
        updatedValues: {
          price: updated.price,
          discountPrice: updated.discountPrice,
          isAvailable: updated.isAvailable,
          stockQuantity: updated.stockQuantity
        }
      });
    }

    res.json({
      success: true,
      product: updated
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    await product.deleteOne();

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
