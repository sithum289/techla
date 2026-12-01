const prisma = require('../db');
const { getCache, setCache, invalidateCache } = require('../utils/cache');

/**
 * Public: Get all products with filtering & search (RAM-cached for fast loading)
 */
exports.getAllProducts = async (req, res) => {
  try {
    const { category, search, inStock, featured } = req.query;
    const cacheKey = `products:${category || ''}:${search || ''}:${inStock || ''}:${featured || ''}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    let where = {};

    if (category && category !== 'all' && category !== 'All Products') {
      where.category = { equals: category, mode: 'insensitive' };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (inStock !== undefined) {
      where.inStock = inStock === 'true';
    }

    if (featured !== undefined) {
      where.featured = featured === 'true';
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    setCache(cacheKey, products, 60000);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.setHeader('X-Cache', 'MISS');
    res.json(products);
  } catch (error) {
    console.error('Fetch products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
};

/**
 * Admin: Create product
 */
exports.createProduct = async (req, res) => {
  try {
    const {
      title,
      category,
      price,
      originalPrice,
      discount,
      stock,
      inStock,
      images,
      image,
      brand,
      description,
      condition,
      featured,
      itemCode,
      specs,
    } = req.body;

    if (!title || String(title).trim().length < 2 || !category || price === undefined) {
      return res.status(400).json({ error: 'Product name (min 2 chars), category, and valid price are required' });
    }

    const numericPrice = Number(price);
    const numericOriginalPrice = originalPrice ? Number(originalPrice) : null;
    const numericStock = stock !== undefined ? Number(stock) : 0;

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: 'Offer / selling price must be greater than 0' });
    }
    if (numericOriginalPrice !== null && (!Number.isFinite(numericOriginalPrice) || numericOriginalPrice < numericPrice)) {
      return res.status(400).json({ error: 'Regular price must be greater than or equal to offer price' });
    }
    if (!Number.isInteger(numericStock) || numericStock < 0) {
      return res.status(400).json({ error: 'Stock quantity must be a whole number (0 or more)' });
    }

    // Prepare images array
    let imagesArr = Array.isArray(images) ? images : [];
    if (imagesArr.length === 0 && image) {
      imagesArr = [image];
    }
    const coverImage = image || (imagesArr.length > 0 ? imagesArr[0] : '');

    // Calculate discount % if originalPrice is provided
    let calculatedDiscount = discount ? Number(discount) : null;
    if (!calculatedDiscount && originalPrice && Number(originalPrice) > Number(price)) {
      calculatedDiscount = Math.round(((Number(originalPrice) - Number(price)) / Number(originalPrice)) * 100);
    }

    // Merge internal Admin Item Code / SKU inside specs JSON (no schema migration required)
    const baseSpecs = specs && typeof specs === 'object' ? { ...specs } : {};
    if (itemCode !== undefined && String(itemCode).trim()) {
      baseSpecs.itemCode = String(itemCode).trim();
    }

    const product = await prisma.product.create({
      data: {
        title,
        category,
        price: Number(price),
        originalPrice: originalPrice ? Number(originalPrice) : null,
        discount: calculatedDiscount,
        stock: Number(stock) || 0,
        inStock: inStock !== undefined ? inStock : (Number(stock) > 0),
        images: imagesArr,
        image: coverImage,
        brand: brand || '',
        description: description || '',
        specs: Object.keys(baseSpecs).length > 0 ? baseSpecs : undefined,
        condition: condition || 'Brand New',
        featured: Boolean(featured),
      },
    });

    invalidateCache('products:');
    res.status(201).json(product);
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
};

/**
 * Admin: Update product
 */
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      category,
      price,
      originalPrice,
      discount,
      stock,
      inStock,
      images,
      image,
      brand,
      description,
      condition,
      featured,
      itemCode,
      specs,
    } = req.body;

    if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
      return res.status(400).json({ error: 'Offer / selling price must be greater than 0' });
    }
    if (originalPrice && price !== undefined && Number(originalPrice) < Number(price)) {
      return res.status(400).json({ error: 'Regular price must be greater than or equal to offer price' });
    }
    if (stock !== undefined && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) {
      return res.status(400).json({ error: 'Stock quantity must be a whole number (0 or more)' });
    }

    let imagesArr = Array.isArray(images) ? images : undefined;
    const coverImage = image || (imagesArr && imagesArr.length > 0 ? imagesArr[0] : undefined);

    let calculatedDiscount = discount !== undefined ? Number(discount) : undefined;
    if (originalPrice && Number(originalPrice) > Number(price)) {
      calculatedDiscount = Math.round(((Number(originalPrice) - Number(price)) / Number(originalPrice)) * 100);
    }

    let nextSpecs = undefined;
    if (itemCode !== undefined || specs !== undefined) {
      const existing = await prisma.product.findUnique({ where: { id }, select: { specs: true } });
      const merged = {
        ...(existing?.specs && typeof existing.specs === 'object' ? existing.specs : {}),
        ...(specs && typeof specs === 'object' ? specs : {}),
      };
      if (itemCode !== undefined) {
        const trimmed = String(itemCode).trim();
        if (trimmed) {
          merged.itemCode = trimmed;
        } else {
          delete merged.itemCode;
        }
      }
      nextSpecs = merged;
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        title,
        category,
        price: price !== undefined ? Number(price) : undefined,
        originalPrice: originalPrice !== undefined ? (originalPrice ? Number(originalPrice) : null) : undefined,
        discount: calculatedDiscount,
        stock: stock !== undefined ? Number(stock) : undefined,
        inStock: inStock !== undefined ? inStock : undefined,
        images: imagesArr,
        image: coverImage,
        brand,
        description,
        specs: nextSpecs,
        condition,
        featured,
      },
    });

    invalidateCache('products:');
    res.json(product);
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
};

/**
 * Admin: Toggle Stock Status
 */
exports.toggleStock = async (req, res) => {
  try {
    const { id } = req.params;
    const current = await prisma.product.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ error: 'Product not found' });

    const updated = await prisma.product.update({
      where: { id },
      data: { inStock: !current.inStock },
    });

    invalidateCache('products:');
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle stock status' });
  }
};

/**
 * Admin: Delete product
 */
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.product.delete({ where: { id } });
    invalidateCache('products:');
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
};
