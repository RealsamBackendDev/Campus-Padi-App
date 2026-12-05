const SCHOOL_SELECT = { id: true, name: true, shortName: true };

const isAdmin = (user) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

const ownsVendor = (user, vendor) => isAdmin(user) || vendor.ownerId === user.id;

exports.registerVendor = async (req, res) => {
  try {
    const { name, phone, email, location, address, openingTime, closingTime } = req.body;

    if (!name || !phone || !location) {
      return res.status(400).json({ message: 'Name, phone, and location are required.' });
    }

    const existingVendor = await prisma.vendor.findUnique({ where: { phone } });
    if (existingVendor) {
      return res.status(409).json({ message: 'Phone number already registered as a vendor.' });
    }

    const vendor = await prisma.vendor.create({
      data: {
        ownerId: req.user.id,
        name,
        phone,
        email: email || null,
        schoolId: req.user.schoolId,
        location,
        address: address || null,
        openingTime: openingTime || null,
        closingTime: closingTime || null,
        isOpen: true,
        isVerified: false,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        schoolId: true,
        school: { select: SCHOOL_SELECT },
        location: true,
        isOpen: true,
        isVerified: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: 'Vendor registered successfully. Pending verification.',
      data: vendor,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error registering vendor', error: error.message });
  }
};

exports.getVendors = async (req, res) => {
  try {
    const { location, page, limit } = req.query;

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;
    const skip = (currentPage - 1) * pageLimit;

    const where = {
      schoolId: req.user.schoolId,
      isVerified: true,
      isOpen: true,
    };

    if (location) {
      where.location = {
        contains: location,
        mode: 'insensitive',
      };
    }

    const [vendors, total] = await Promise.all([
      prisma.vendor.findMany({
        where,
        select: {
          id: true,
          name: true,
          phone: true,
          schoolId: true,
          school: { select: SCHOOL_SELECT },
          location: true,
          address: true,
          openingTime: true,
          closingTime: true,
          logoUrl: true,
          isOpen: true,
          rating: true,
          reviewCount: true,
          createdAt: true,
        },
        orderBy: { rating: 'desc' },
        skip,
        take: pageLimit,
      }),
      prisma.vendor.count({ where }),
    ]);

    res.json({
      message: 'Vendors retrieved successfully',
      data: vendors,
      meta: {
        page: currentPage,
        limit: pageLimit,
        total,
        pages: Math.ceil(total / pageLimit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving vendors', error: error.message });
  }
};

exports.getVendorById = async (req, res) => {
  try {
    const { id } = req.params;

    const vendor = await prisma.vendor.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        schoolId: true,
        school: { select: SCHOOL_SELECT },
        location: true,
        address: true,
        openingTime: true,
        closingTime: true,
        logoUrl: true,
        isOpen: true,
        rating: true,
        reviewCount: true,
        createdAt: true,
        menuItems: {
          where: { isAvailable: true },
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            category: true,
            imageUrl: true,
            isStudentSpecial: true,
            preparationTime: true,
          },
        },
      },
    });

    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found.' });
    }

    if (vendor.schoolId !== req.user.schoolId && !isAdmin(req.user)) {
      return res.status(403).json({ message: 'This vendor is not available for your school.' });
    }

    res.json({
      message: 'Vendor retrieved successfully',
      data: vendor,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving vendor', error: error.message });
  }
};

exports.verifyVendor = async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const { id } = req.params;

    const vendor = await prisma.vendor.update({
      where: { id },
      data: { isVerified: true },
      select: {
        id: true,
        name: true,
        phone: true,
        isVerified: true,
      },
    });

    res.json({
      message: 'Vendor verified successfully.',
      data: vendor,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error verifying vendor', error: error.message });
  }
};

exports.updateVendorSettings = async (req, res) => {
  try {
    const { id } = req.params;
    const { isOpen, logoUrl, description, openingTime, closingTime } = req.body;

    const vendor = await prisma.vendor.findUnique({
      where: { id },
      select: { id: true, ownerId: true },
    });

    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found.' });
    }

    if (!ownsVendor(req.user, vendor)) {
      return res.status(403).json({ message: 'You can only update your own vendor profile.' });
    }

    if (isOpen !== undefined && typeof isOpen !== 'boolean') {
      return res.status(400).json({ message: 'isOpen must be a boolean.' });
    }

    const updated = await prisma.vendor.update({
      where: { id },
      data: {
        ...(isOpen !== undefined && { isOpen }),
        ...(logoUrl !== undefined && { logoUrl }),
        ...(description !== undefined && { description }),
        ...(openingTime !== undefined && { openingTime }),
        ...(closingTime !== undefined && { closingTime }),
      },
      select: {
        id: true,
        name: true,
        isOpen: true,
        logoUrl: true,
        description: true,
        openingTime: true,
        closingTime: true,
      },
    });

    res.json({
      message: `Vendor settings updated.`,
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating vendor settings', error: error.message });
  }
};

exports.toggleOpenStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isOpen } = req.body;

    if (typeof isOpen !== 'boolean') {
      return res.status(400).json({ message: 'isOpen must be a boolean.' });
    }

    const vendor = await prisma.vendor.findUnique({
      where: { id },
      select: { id: true, ownerId: true },
    });

    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found.' });
    }

    if (!ownsVendor(req.user, vendor)) {
      return res.status(403).json({ message: 'You can only change your own vendor status.' });
    }

    const updated = await prisma.vendor.update({
      where: { id },
      data: { isOpen },
      select: {
        id: true,
        name: true,
        isOpen: true,
      },
    });

    res.json({
      message: `Vendor is now ${isOpen ? 'open' : 'closed'}.`,
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating vendor status', error: error.message });
  }
};

