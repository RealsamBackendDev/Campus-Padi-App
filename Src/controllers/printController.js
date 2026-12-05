const { toKobo } = require('../utils/money');

const isAdmin = (user) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

const DEFAULT_PRICE_PER_PAGE_KOBO = 1000;
const BINDING_FEE_KOBO = 50000;
const COLOR_MULTIPLIER = 3;
const MAX_PAGE_COUNT = 2000;
const MAX_COPIES = 50;

exports.registerPrintShop = async (req, res) => {
  try {
    const { name, phone, email, location, address, openingTime, closingTime, pricePerPage } =
      req.body;

    if (!name || !phone || !location) {
      return res.status(400).json({ message: 'Name, phone, and location are required.' });
    }

    const existingShop = await prisma.printShop.findUnique({ where: { phone } });
    if (existingShop) {
      return res.status(409).json({ message: 'Phone number already registered as a print shop.' });
    }

    let pricePerPageKobo = DEFAULT_PRICE_PER_PAGE_KOBO;
    if (pricePerPage !== undefined && pricePerPage !== null && pricePerPage !== '') {
      const converted = toKobo(pricePerPage);
      if (converted === null || converted <= 0) {
        return res
          .status(400)
          .json({ message: 'pricePerPage must be a positive amount in naira.' });
      }
      pricePerPageKobo = converted;
    }

    const shop = await prisma.printShop.create({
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
        pricePerPage: pricePerPageKobo,
        isVerified: false,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        schoolId: true,
        location: true,
        pricePerPage: true,
        isVerified: true,
        createdAt: true,
      },
    });

    res
      .status(201)
      .json({ message: 'Print shop registered successfully. Pending verification.', data: shop });
  } catch (error) {
    res.status(500).json({ message: 'Error registering print shop', error: error.message });
  }
};

exports.searchPrintShops = async (req, res) => {
  try {
    const { location, includeNearby, page, limit } = req.query;
    const shouldIncludeNearby = includeNearby === 'true';

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;
    const skip = (currentPage - 1) * pageLimit;

    const where = { isVerified: true };

    if (!shouldIncludeNearby) {
      where.schoolId = req.user.schoolId;
    }

    if (location) {
      where.location = { contains: location, mode: 'insensitive' };
    }

    const [shops, total] = await Promise.all([
      prisma.printShop.findMany({
        where,
        select: {
          id: true,
          name: true,
          phone: true,
          schoolId: true,
          location: true,
          openingTime: true,
          closingTime: true,
          pricePerPage: true,
          rating: true,
          reviewCount: true,
        },
        orderBy: [{ rating: 'desc' }],
        skip,
        take: pageLimit,
      }),
      prisma.printShop.count({ where }),
    ]);

    res.json({
      message: 'Print shops retrieved successfully',
      data: shops,
      meta: {
        page: currentPage,
        limit: pageLimit,
        total,
        schoolId: req.user.schoolId,
        includeNearby: shouldIncludeNearby,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error searching print shops', error: error.message });
  }
};

exports.getPrintShopById = async (req, res) => {
  try {
    const { id } = req.params;

    const shop = await prisma.printShop.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        schoolId: true,
        location: true,
        address: true,
        openingTime: true,
        closingTime: true,
        pricePerPage: true,
        rating: true,
        reviewCount: true,
        isVerified: true,
        createdAt: true,
      },
    });

    if (!shop) {
      return res.status(404).json({ message: 'Print shop not found.' });
    }

    res.json({ message: 'Print shop retrieved successfully', data: shop });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving print shop', error: error.message });
  }
};

exports.verifyPrintShop = async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const { id } = req.params;

    const shop = await prisma.printShop.update({
      where: { id },
      data: { isVerified: true },
      select: { id: true, name: true, phone: true, isVerified: true },
    });

    res.json({ message: 'Print shop verified successfully.', data: shop });
  } catch (error) {
    res.status(500).json({ message: 'Error verifying print shop', error: error.message });
  }
};

exports.createPrintJob = async (req, res) => {
  try {
    const { shopId, pageCount, copies, binding, colorPrint } = req.body;
    const studentId = req.user.id;

    if (!shopId || !pageCount) {
      return res.status(400).json({ message: 'Shop ID and page count are required.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No document file provided.' });
    }

    const pages = parseInt(pageCount, 10);
    if (!Number.isInteger(pages) || pages < 1 || pages > MAX_PAGE_COUNT) {
      return res
        .status(400)
        .json({ message: `pageCount must be an integer between 1 and ${MAX_PAGE_COUNT}.` });
    }

    const numCopies = copies === undefined ? 1 : parseInt(copies, 10);
    if (!Number.isInteger(numCopies) || numCopies < 1 || numCopies > MAX_COPIES) {
      return res
        .status(400)
        .json({ message: `copies must be an integer between 1 and ${MAX_COPIES}.` });
    }

    const shop = await prisma.printShop.findUnique({
      where: { id: shopId },
      select: { id: true, schoolId: true, pricePerPage: true, isVerified: true },
    });

    if (!shop) {
      return res.status(404).json({ message: 'Print shop not found.' });
    }

    if (!shop.isVerified) {
      return res.status(400).json({ message: 'This print shop is not verified yet.' });
    }

    if (shop.schoolId !== req.user.schoolId) {
      return res.status(403).json({ message: 'This print shop is not available for your school.' });
    }

    const isBinding = binding === true || binding === 'true';
    const isColor = colorPrint === true || colorPrint === 'true';

    const pageRate = isColor ? shop.pricePerPage * COLOR_MULTIPLIER : shop.pricePerPage;
    let totalPrice = pages * numCopies * pageRate;
    if (isBinding) totalPrice += BINDING_FEE_KOBO;

    const job = await prisma.printJob.create({
      data: {
        shopId,
        studentId,
        documentUrl: req.file.path,
        pageCount: pages,
        copies: numCopies,
        binding: isBinding,
        colorPrint: isColor,
        totalPrice,
        status: 'PENDING',
      },
      select: {
        id: true,
        pageCount: true,
        copies: true,
        binding: true,
        colorPrint: true,
        totalPrice: true,
        status: true,
        createdAt: true,
        shop: { select: { name: true, phone: true, location: true } },
      },
    });

    res
      .status(201)
      .json({ message: 'Print job created. The shop will confirm your order.', data: job });
  } catch (error) {
    res.status(500).json({ message: 'Error creating print job', error: error.message });
  }
};

exports.getMyPrintJobs = async (req, res) => {
  try {
    const studentId = req.user.id;

    const jobs = await prisma.printJob.findMany({
      where: { studentId },
      select: {
        id: true,
        pageCount: true,
        copies: true,
        binding: true,
        colorPrint: true,
        totalPrice: true,
        status: true,
        pickupTime: true,
        createdAt: true,
        shop: { select: { name: true, phone: true, location: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ message: 'Print jobs retrieved successfully', data: jobs });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving print jobs', error: error.message });
  }
};

exports.getShopJobs = async (req, res) => {
  try {
    const { shopId } = req.params;

    const shop = await prisma.printShop.findUnique({
      where: { id: shopId },
      select: { id: true, ownerId: true },
    });

    if (!shop) {
      return res.status(404).json({ message: 'Print shop not found.' });
    }

    if (!isAdmin(req.user) && shop.ownerId !== req.user.id) {
      return res.status(403).json({ message: 'You can only view jobs for your own shop.' });
    }

    const jobs = await prisma.printJob.findMany({
      where: { shopId },
      select: {
        id: true,
        pageCount: true,
        copies: true,
        binding: true,
        colorPrint: true,
        totalPrice: true,
        status: true,
        createdAt: true,
        student: { select: { name: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ message: 'Shop jobs retrieved successfully', data: jobs });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving shop jobs', error: error.message });
  }
};

exports.updatePrintJobStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, pickupTime } = req.body;

    const validStatuses = ['CONFIRMED', 'READY', 'COMPLETED', 'CANCELLED'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${validStatuses.join(', ')}` });
    }

    const job = await prisma.printJob.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        studentId: true,
        pickupTime: true,
        shop: { select: { ownerId: true } },
      },
    });

    if (!job) {
      return res.status(404).json({ message: 'Print job not found.' });
    }

    const isShopOwner = job.shop.ownerId === req.user.id;

    if (status === 'CANCELLED') {
      if (job.studentId !== req.user.id && !isShopOwner && !isAdmin(req.user)) {
        return res
          .status(403)
          .json({ message: 'Only the student or the shop can cancel this job.' });
      }
    } else if (!isShopOwner && !isAdmin(req.user)) {
      return res
        .status(403)
        .json({ message: 'Only the print shop can update fulfilment status.' });
    }

    if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
      return res.status(400).json({ message: `This job is already ${job.status.toLowerCase()}.` });
    }

    const updated = await prisma.printJob.update({
      where: { id },
      data: {
        status,
        pickupTime: pickupTime ? new Date(pickupTime) : job.pickupTime,
      },
      select: {
        id: true,
        status: true,
        totalPrice: true,
        pickupTime: true,
      },
    });

    res.json({ message: `Print job ${status.toLowerCase()}.`, data: updated });
  } catch (error) {
    res.status(500).json({ message: 'Error updating print job status', error: error.message });
  }
};
