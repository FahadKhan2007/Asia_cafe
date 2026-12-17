const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');

const recalculateProductRating = async (productId) => {
  const approvedReviews = await Review.find({
    product: productId,
    $or: [{ status: 'approved' }, { status: { $exists: false } }]
  });
  const product = await Product.findById(productId);
  if (!product) return;

  if (approvedReviews.length > 0) {
    const avg =
      approvedReviews.reduce((sum, item) => sum + item.rating, 0) /
      approvedReviews.length;
    product.rating = parseFloat(avg.toFixed(1));
    product.numReviews = approvedReviews.length;
  } else {
    product.rating = 5.0;
    product.numReviews = 0;
  }
  await product.save();
};

// @desc    Add review for a product
// @route   POST /api/reviews/product/:productId
// @access  Private
exports.createReview = async (req, res, next) => {
  try {
    const { rating, comment, title, images } = req.body;
    const { productId } = req.params;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const alreadyReviewed = await Review.findOne({
      product: productId,
      user: req.user._id
    });

    if (alreadyReviewed) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this product'
      });
    }

    const orderHasProduct = await Order.findOne({
      user: req.user._id,
      orderStatus: { $in: ['Delivered', 'Picked Up'] },
      'orderItems.product': productId
    });

    const isVerifiedPurchase = Boolean(orderHasProduct);

    const review = await Review.create({
      product: productId,
      user: req.user._id,
      userName: req.user.name,
      rating: Number(rating),
      title: title || '',
      comment,
      images: images || [],
      isVerifiedPurchase,
      status: 'approved'
    });

    await recalculateProductRating(productId);

    res.status(201).json({
      success: true,
      review
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get approved reviews for a product
// @route   GET /api/reviews/product/:productId
// @access  Public
exports.getProductReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({
      product: req.params.productId,
      $or: [{ status: 'approved' }, { status: { $exists: false } }]
    })
      .sort('-createdAt')
      .populate('user', 'name avatar');

    res.json({
      success: true,
      count: reviews.length,
      reviews
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all reviews + rating statistics (Admin only)
// @route   GET /api/reviews
// @access  Private/Admin
exports.getAllReviewsAdmin = async (req, res, next) => {
  try {
    const reviews = await Review.find()
      .populate('product', 'name image slug')
      .populate('user', 'name email')
      .sort('-createdAt');

    const total = reviews.length;
    const avg = total > 0 ? parseFloat((reviews.reduce((s, r) => s + r.rating, 0) / total).toFixed(2)) : 0;
    const verifiedCount = reviews.filter((r) => r.isVerifiedPurchase).length;

    res.json({
      success: true,
      count: total,
      stats: {
        total,
        averageRating: avg,
        verifiedCount,
        approvedCount: reviews.filter((r) => r.status !== 'hidden').length,
        hiddenCount: reviews.filter((r) => r.status === 'hidden').length
      },
      reviews
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve / Hide review moderation (Admin only)
// @route   PUT /api/reviews/:id/status
// @access  Private/Admin
exports.updateReviewStatusAdmin = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'hidden', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid review status' });
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    review.status = status;
    await review.save();
    await recalculateProductRating(review.product);

    res.json({ success: true, review });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete review (Admin only)
// @route   DELETE /api/reviews/:id
// @access  Private/Admin
exports.deleteReviewAdmin = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const productId = review.product;
    await review.deleteOne();
    await recalculateProductRating(productId);

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
