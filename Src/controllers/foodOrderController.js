const { toKobo } = require('../utils/money');

const isAdmin = (user) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'];

const STATUS_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

exports.createFoodOrder = async (req, res) => {
  try {
    const { vendorId, items, pickupLocation, notes, deliveryFee } = req.body;
    const studentId = req.user.id;

    if (!vendorId || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Vendor ID and at least one item are required.' });
    }

    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { id: true, schoolId: true, isOpen: true, isVerified: true },
    });

    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found.' });
    }

    if (!vendor.isVerified) {
      return res.status(400).json({ message: 'This vendor is not verified yet.' });
    }

    if (!vendor.isOpen) {
      return res.status(400).json({ message: 'This vendor is currently closed.' });
    }

    if (vendor.schoolId !== req.user.schoolId) {
      return res.status(403).json({ message: 'This vendor is not available for your school.' });
    }

    let feeKobo = 0;
    if (deliveryFee !== undefined && deliveryFee !== null && deliveryFee !== '') {
      feeKobo = toKobo(deliveryFee);
      if (feeKobo === null) {
        return res.status(400).json({ message: 'deliveryFee must be a non-negative amount.' });
      }
    }

    let itemsTotal = 0;
    const orderItemsData = [];

    for (const item of items) {
      const { menuItemId, quantity } = item;

      const itemQty = parseInt(quantity, 10);
      if (!menuItemId || !Number.isInteger(itemQty) || itemQty < 1) {
        return res
          .status(400)
          .json({ message: 'Each item must have a menuItemId and an integer quantity >= 1.' });
      }

      const menuItem = await prisma.menuItem.findUnique({
        where: { id: menuItemId },
        select: { id: true, vendorId: true, price: true, isAvailable: true },
      });

      if (!menuItem || !menuItem.isAvailable) {
        return res.status(404).json({ message: `Menu item ${menuItemId} not found or unavailable.` });
      }

      if (menuItem.vendorId !== vendorId) {
        return res.status(400).json({ message: 'All items must belong to the same vendor.' });
      }

      const subtotal = menuItem.price * itemQty;
      itemsTotal += subtotal;

      orderItemsData.push({
        menuItemId,
        quantity: itemQty,
        unitPrice: menuItem.price,
        subtotal,
      });
    }

    const order = await prisma.foodOrder.create({
      data: {
        studentId,
        vendorId,
        totalAmount: itemsTotal + feeKobo,
        deliveryFee: feeKobo,
        pickupLocation: pickupLocation || null,
        notes: notes || null,
        status: 'PENDING',
        items: {
          create: orderItemsData,
        },
      },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        deliveryFee: true,
        pickupLocation: true,
        notes: true,
        createdAt: true,
        vendor: {
          select: {
            id: true,
            name: true,
            phone: true,
            location: true,
          },
        },
        items: {
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            subtotal: true,
            menuItem: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json({
      message: 'Food order placed successfully.',
      data: order,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error placing food order', error: error.message });
  }
};

exports.getMyFoodOrders = async (req, res) => {
  try {
    const studentId = req.user.id;
    const { status, page, limit } = req.query;

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;

    const where = { studentId };
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      prisma.foodOrder.findMany({
        where,
        select: {
          id: true,
          status: true,
          totalAmount: true,
          deliveryFee: true,
          pickupLocation: true,
          notes: true,
          createdAt: true,
          vendor: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },
          items: {
            select: {
              quantity: true,
              unitPrice: true,
              subtotal: true,
              menuItem: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (currentPage - 1) * pageLimit,
        take: pageLimit,
      }),
      prisma.foodOrder.count({ where }),
    ]);

    res.json({
      message: 'Food orders retrieved successfully',
      data: orders,
      meta: { page: currentPage, limit: pageLimit, total },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving food orders', error: error.message });
  }
};

exports.getVendorOrders = async (req, res) => {
  try {
    const { vendorId } = req.params;
    const { status, page, limit } = req.query;

    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { id: true, ownerId: true },
    });

    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found.' });
    }

    if (!isAdmin(req.user) && vendor.ownerId !== req.user.id) {
      return res.status(403).json({ message: 'You can only view orders for your own vendor.' });
    }

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;

    const where = { vendorId };
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      prisma.foodOrder.findMany({
        where,
        select: {
          id: true,
          status: true,
          totalAmount: true,
          deliveryFee: true,
          pickupLocation: true,
          notes: true,
          createdAt: true,
          student: {
            select: {
              name: true,
              phone: true,
            },
          },
          items: {
            select: {
              quantity: true,
              unitPrice: true,
              subtotal: true,
              menuItem: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (currentPage - 1) * pageLimit,
        take: pageLimit,
      }),
      prisma.foodOrder.count({ where }),
    ]);

    res.json({
      message: 'Vendor orders retrieved successfully',
      data: orders,
      meta: { page: currentPage, limit: pageLimit, total },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving vendor orders', error: error.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status.' });
    }

    const existing = await prisma.foodOrder.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        studentId: true,
        vendor: { select: { ownerId: true } },
      },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const isVendorOwner = existing.vendor.ownerId === req.user.id;
    const isStudent = existing.studentId === req.user.id;

    if (!isAdmin(req.user) && !isVendorOwner && !isStudent) {
      return res.status(403).json({ message: 'Not authorized to update this order.' });
    }

    if (status === 'CANCELLED' && !isStudent && !isVendorOwner && !isAdmin(req.user)) {
      return res.status(403).json({ message: 'Not authorized to cancel this order.' });
    }

    if (!isVendorOwner && !isAdmin(req.user) && status !== 'CANCELLED') {
      return res
        .status(403)
        .json({ message: 'Only the vendor can move an order through fulfilment.' });
    }

    const allowed = STATUS_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(status)) {
      return res
        .status(400)
        .json({ message: `Cannot move an order from ${existing.status} to ${status}.` });
    }

    const order = await prisma.foodOrder.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        student: {
          select: {
            name: true,
            phone: true,
          },
        },
        vendor: {
          select: {
            name: true,
          },
        },
      },
    });

    res.json({
      message: `Order status updated to ${status}.`,
      data: order,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating order status', error: error.message });
  }
};

exports.getStudentSpecials = async (req, res) => {
  try {
    const items = await prisma.menuItem.findMany({
      where: {
        isStudentSpecial: true,
        isAvailable: true,
        vendor: {
          schoolId: req.user.schoolId,
          isVerified: true,
          isOpen: true,
        },
      },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        category: true,
        imageUrl: true,
        preparationTime: true,
        vendor: {
          select: {
            id: true,
            name: true,
            location: true,
          },
        },
      },
      orderBy: { price: 'asc' },
      take: 50,
    });

    res.json({
      message: 'Student specials retrieved successfully',
      data: items,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving student specials', error: error.message });
  }
};
