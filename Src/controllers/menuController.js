const { toKobo } = require('../utils/money');

const isAdmin = (user) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

const loadManagedVendor = async (vendorId, user) => {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { id: true, ownerId: true, schoolId: true },
  });

  if (!vendor) {
    return { error: { status: 404, message: 'Vendor not found.' } };
  }

  if (!isAdmin(user) && vendor.ownerId !== user.id) {
    return { error: { status: 403, message: 'You can only manage your own menu.' } };
  }

  return { vendor };
};

const MENU_ITEM_SELECT = {
  id: true,
  name: true,
  description: true,
  price: true,
  category: true,
  imageUrl: true,
  isAvailable: true,
  isStudentSpecial: true,
  preparationTime: true,
};

exports.createMenuItem = async (req, res) => {
  try {
    const { vendorId, name, description, price, category, isStudentSpecial, preparationTime } =
      req.body;

    if (!vendorId || !name || price === undefined || !category) {
      return res
        .status(400)
        .json({ message: 'Vendor ID, name, price, and category are required.' });
    }

    const priceKobo = toKobo(price);
    if (priceKobo === null || priceKobo <= 0) {
      return res.status(400).json({ message: 'Price must be a positive amount in naira.' });
    }

    const { vendor, error } = await loadManagedVendor(vendorId, req.user);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const menuItem = await prisma.menuItem.create({
      data: {
        vendorId: vendor.id,
        name,
        description: description || null,
        price: priceKobo,
        category,
        imageUrl: req.file?.path || null,
        isStudentSpecial: Boolean(isStudentSpecial),
        preparationTime: preparationTime ? parseInt(preparationTime, 10) : null,
      },
      select: {
        ...MENU_ITEM_SELECT,
        vendor: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(201).json({
      message: 'Menu item created successfully.',
      data: menuItem,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating menu item', error: error.message });
  }
};

exports.getMenuItems = async (req, res) => {
  try {
    const { vendorId, category, isStudentSpecial, page, limit } = req.query;

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;
    const skip = (currentPage - 1) * pageLimit;

    const where = {
      isAvailable: true,
      vendor: {
        schoolId: req.user.schoolId,
        isVerified: true,
      },
    };

    if (vendorId) where.vendorId = vendorId;
    if (category) where.category = category;
    if (isStudentSpecial === 'true') where.isStudentSpecial = true;

    const [items, total] = await Promise.all([
      prisma.menuItem.findMany({
        where,
        select: {
          ...MENU_ITEM_SELECT,
          vendor: {
            select: {
              id: true,
              name: true,
              location: true,
              schoolId: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageLimit,
      }),
      prisma.menuItem.count({ where }),
    ]);

    res.json({
      message: 'Menu items retrieved successfully',
      data: items,
      meta: {
        page: currentPage,
        limit: pageLimit,
        total,
        pages: Math.ceil(total / pageLimit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving menu items', error: error.message });
  }
};

exports.updateMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, category, isAvailable, isStudentSpecial, preparationTime } =
      req.body;

    const existing = await prisma.menuItem.findUnique({
      where: { id },
      select: { id: true, vendorId: true },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Menu item not found.' });
    }

    const { error } = await loadManagedVendor(existing.vendorId, req.user);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    let priceKobo;
    if (price !== undefined) {
      priceKobo = toKobo(price);
      if (priceKobo === null || priceKobo <= 0) {
        return res.status(400).json({ message: 'Price must be a positive amount in naira.' });
      }
    }

    const menuItem = await prisma.menuItem.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(priceKobo !== undefined && { price: priceKobo }),
        ...(category !== undefined && { category }),
        ...(isAvailable !== undefined && { isAvailable }),
        ...(isStudentSpecial !== undefined && { isStudentSpecial }),
        ...(preparationTime !== undefined && {
          preparationTime: preparationTime === null ? null : parseInt(preparationTime, 10),
        }),
      },
      select: MENU_ITEM_SELECT,
    });

    res.json({
      message: 'Menu item updated successfully.',
      data: menuItem,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating menu item', error: error.message });
  }
};

exports.deleteMenuItem = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.menuItem.findUnique({
      where: { id },
      select: { id: true, vendorId: true },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Menu item not found.' });
    }

    const { error } = await loadManagedVendor(existing.vendorId, req.user);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    await prisma.menuItem.delete({ where: { id } });

    res.json({ message: 'Menu item deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting menu item', error: error.message });
  }
};
