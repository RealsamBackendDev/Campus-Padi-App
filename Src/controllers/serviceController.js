const { toKobo } = require('../utils/money');

const isAdmin = (user) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

const loadArtisanProfile = async (userId) => {
  return prisma.artisan.findFirst({
    where: { userId },
    select: {
      id: true,
      schools: { select: { id: true } },
    },
  });
};

exports.createServiceRequest = async (req, res) => {
  try {
    const { category, description, location, budget, scheduledAt } = req.body;
    const studentId = req.user.id;

    if (!category || !description || !location) {
      return res.status(400).json({ message: 'Category, description, and location are required.' });
    }

    if (description.length < 10) {
      return res.status(400).json({ message: 'Description must be at least 10 characters.' });
    }

    let budgetKobo = null;
    if (budget !== undefined && budget !== null && budget !== '') {
      budgetKobo = toKobo(budget);
      if (budgetKobo === null) {
        return res.status(400).json({ message: 'Budget must be a non-negative amount in naira.' });
      }
    }

    const request = await prisma.serviceRequest.create({
      data: {
        studentId,
        schoolId: req.user.schoolId,
        category,
        description,
        location,
        budget: budgetKobo,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        status: 'PENDING',
      },
      select: {
        id: true,
        schoolId: true,
        category: true,
        description: true,
        location: true,
        budget: true,
        status: true,
        createdAt: true,
        student: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    });

    res.status(201).json({
      message: 'Service request created. Artisans will be notified.',
      data: request,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating service request', error: error.message });
  }
};

exports.getMyRequests = async (req, res) => {
  try {
    const studentId = req.user.id;
    const { status, page, limit } = req.query;

    const where = { studentId };
    if (status) where.status = status;

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;

    const [requests, total] = await Promise.all([
      prisma.serviceRequest.findMany({
        where,
        select: {
          id: true,
          category: true,
          description: true,
          location: true,
          status: true,
          price: true,
          budget: true,
          createdAt: true,
          artisan: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
          review: {
            select: {
              id: true,
              rating: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (currentPage - 1) * pageLimit,
        take: pageLimit,
      }),
      prisma.serviceRequest.count({ where }),
    ]);

    res.json({
      message: 'Requests retrieved successfully',
      data: requests,
      meta: { page: currentPage, limit: pageLimit, total },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving requests', error: error.message });
  }
};

exports.getArtisanRequests = async (req, res) => {
  try {
    const artisan = await loadArtisanProfile(req.user.id);

    if (!artisan) {
      return res.status(403).json({ message: 'You are not registered as an artisan.' });
    }

    const { status, page, limit } = req.query;
    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;

    const schoolIds = artisan.schools.map((school) => school.id);

    const where = {
      schoolId: { in: schoolIds },
      OR: [{ artisanId: artisan.id }, { artisanId: null }],
    };

    if (status) {
      where.status = status;
    } else {
      where.status = { in: ['PENDING', 'ACCEPTED'] };
    }

    const [requests, total] = await Promise.all([
      prisma.serviceRequest.findMany({
        where,
        select: {
          id: true,
          schoolId: true,
          category: true,
          description: true,
          location: true,
          budget: true,
          status: true,
          createdAt: true,
          student: {
            select: {
              name: true,
              phone: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (currentPage - 1) * pageLimit,
        take: pageLimit,
      }),
      prisma.serviceRequest.count({ where }),
    ]);

    res.json({
      message: 'Artisan requests retrieved successfully',
      data: requests,
      meta: { page: currentPage, limit: pageLimit, total },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving artisan requests', error: error.message });
  }
};

exports.acceptRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const artisan = await loadArtisanProfile(req.user.id);

    if (!artisan) {
      return res.status(403).json({ message: 'You are not registered as an artisan.' });
    }

    const request = await prisma.serviceRequest.findUnique({
      where: { id },
      select: { id: true, schoolId: true, status: true, artisanId: true },
    });

    if (!request) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    const servesSchool = artisan.schools.some((school) => school.id === request.schoolId);
    if (!servesSchool) {
      return res.status(403).json({ message: 'This request is not in a school you serve.' });
    }

    if (request.status !== 'PENDING' || request.artisanId) {
      return res.status(409).json({ message: 'This request has already been taken.' });
    }

    const { count } = await prisma.serviceRequest.updateMany({
      where: { id, status: 'PENDING', artisanId: null },
      data: { artisanId: artisan.id, status: 'ACCEPTED' },
    });

    if (count === 0) {
      return res.status(409).json({ message: 'This request has already been taken.' });
    }

    const updated = await prisma.serviceRequest.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        artisanId: true,
        student: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    });

    res.json({
      message: 'Request accepted. Contact the student to arrange details.',
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error accepting request', error: error.message });
  }
};

exports.startWork = async (req, res) => {
  try {
    const { id } = req.params;
    const artisan = await loadArtisanProfile(req.user.id);

    if (!artisan) {
      return res.status(403).json({ message: 'You are not registered as an artisan.' });
    }

    const { count } = await prisma.serviceRequest.updateMany({
      where: { id, artisanId: artisan.id, status: 'ACCEPTED' },
      data: { status: 'IN_PROGRESS' },
    });

    if (count === 0) {
      return res
        .status(409)
        .json({ message: 'Only accepted requests you own can be started.' });
    }

    const updated = await prisma.serviceRequest.findUnique({ where: { id } });

    res.json({
      message: 'Work started.',
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error starting work', error: error.message });
  }
};

exports.completeRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { price } = req.body;
    const artisan = await loadArtisanProfile(req.user.id);

    if (!artisan) {
      return res.status(403).json({ message: 'You are not registered as an artisan.' });
    }

    const request = await prisma.serviceRequest.findFirst({
      where: { id, artisanId: artisan.id },
      select: { id: true, status: true, price: true, budget: true },
    });

    if (!request) {
      return res.status(403).json({ message: 'You can only complete your own requests.' });
    }

    if (request.status !== 'IN_PROGRESS') {
      return res
        .status(409)
        .json({ message: 'Only requests that are in progress can be completed.' });
    }

    let priceKobo = request.price;
    if (price !== undefined && price !== null && price !== '') {
      priceKobo = toKobo(price);
      if (priceKobo === null) {
        return res.status(400).json({ message: 'Price must be a non-negative amount in naira.' });
      }
    }

    if (priceKobo !== null && request.budget !== null && priceKobo > request.budget) {
      return res.status(400).json({ message: 'Price cannot exceed the agreed budget.' });
    }

    const updated = await prisma.serviceRequest.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        price: priceKobo,
        priceApproved: false,
        completedAt: new Date(),
      },
      select: {
        id: true,
        status: true,
        price: true,
        completedAt: true,
        studentId: true,
        artisanId: true,
      },
    });

    res.json({
      message: 'Request completed. Student can now leave a review.',
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error completing request', error: error.message });
  }
};

exports.cancelRequest = async (req, res) => {
  try {
    const { id } = req.params;

    const { count } = await prisma.serviceRequest.updateMany({
      where: { id, studentId: req.user.id, status: 'PENDING' },
      data: { status: 'CANCELLED' },
    });

    if (count === 0) {
      return res
        .status(403)
        .json({ message: 'You can only cancel your own pending requests.' });
    }

    const updated = await prisma.serviceRequest.findUnique({ where: { id } });

    res.json({
      message: 'Request cancelled.',
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error cancelling request', error: error.message });
  }
};

exports.getRequestById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const request = await prisma.serviceRequest.findUnique({
      where: { id },
      select: {
        id: true,
        schoolId: true,
        category: true,
        description: true,
        location: true,
        budget: true,
        price: true,
        status: true,
        scheduledAt: true,
        completedAt: true,
        createdAt: true,
        studentId: true,
        student: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        artisan: {
          select: {
            id: true,
            userId: true,
            name: true,
            phone: true,
            skills: true,
          },
        },
        review: {
          select: {
            id: true,
            rating: true,
            comment: true,
          },
        },
      },
    });

    if (!request) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    const isAuthorized =
      request.studentId === userId ||
      request.artisan?.userId === userId ||
      isAdmin(req.user);

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to view this request.' });
    }

    res.json({
      message: 'Request retrieved successfully',
      data: request,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving request', error: error.message });
  }
};

exports.approvePrice = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const request = await prisma.serviceRequest.findFirst({
      where: { id, studentId: userId, status: 'COMPLETED' },
    });

    if (!request) {
      return res.status(404).json({ message: 'Completed request not found.' });
    }

    await prisma.serviceRequest.update({
      where: { id },
      data: { priceApproved: true },
    });

    res.json({ message: 'Price approved. You can now make payment.' });
  } catch (error) {
    res.status(500).json({ message: 'Error approving price', error: error.message });
  }
};

exports.disputePrice = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const request = await prisma.serviceRequest.findFirst({
      where: { id, studentId: userId, status: 'COMPLETED' },
    });

    if (!request) {
      return res.status(404).json({ message: 'Completed request not found.' });
    }

    await prisma.serviceRequest.update({
      where: { id },
      data: { status: 'IN_PROGRESS', price: null, completedAt: null, priceApproved: false },
    });

    res.json({ message: 'Price disputed. The job has been reopened for the artisan to re-quote.' });
  } catch (error) {
    res.status(500).json({ message: 'Error disputing price', error: error.message });
  }
};
