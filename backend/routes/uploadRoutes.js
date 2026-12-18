const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage engine
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, uploadDir);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${Date.now()}${ext}`);
  }
});

function checkFileType(file, cb) {
  const filetypes = /jpg|jpeg|png|webp|avif/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error('Images only (jpg, jpeg, png, webp, avif)'));
  }
}

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  }
});

const getCloudinary = () => {
  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    const cloudinary = require('cloudinary').v2;
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
    return cloudinary;
  }
  return null;
};

// @desc    Upload an image (Cloudinary when configured, else optimized local storage)
// @route   POST /api/upload
// @access  Private/Admin
router.post('/', protect, adminOnly, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const cloudinary = getCloudinary();
    if (cloudinary) {
      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: 'asia-cafe',
        transformation: [{ width: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }]
      });

      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      return res.json({
        success: true,
        storage: 'cloudinary',
        imageUrl: result.secure_url,
        publicId: result.public_id
      });
    }

    const rawOrigin = (process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
    const fileUrl = rawOrigin ? `${rawOrigin}/uploads/${req.file.filename}` : `/uploads/${req.file.filename}`;
    res.json({
      success: true,
      storage: 'local',
      imageUrl: fileUrl,
      publicId: req.file.filename
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
});

// @desc    Delete an uploaded image from Cloudinary or local disk
// @route   DELETE /api/upload
// @access  Private/Admin
router.delete('/', protect, adminOnly, async (req, res, next) => {
  try {
    const publicId = req.query.publicId || req.body?.publicId || '';
    if (!publicId) {
      return res.status(400).json({ success: false, message: 'publicId is required' });
    }

    const cloudinary = getCloudinary();
    if (cloudinary && publicId.includes('asia-cafe/')) {
      const result = await cloudinary.uploader.destroy(publicId);
      return res.json({ success: true, result });
    }

    const safeFile = path.basename(publicId);
    const localPath = path.join(uploadDir, safeFile);
    if (fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
      return res.json({ success: true, message: 'Local image removed' });
    }

    res.json({ success: true, message: 'No matching local asset found to delete' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

