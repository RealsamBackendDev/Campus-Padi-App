exports.createReview = async (req, res) => {
  try {
    const { serviceRequestId, rating, comment } = req.body;
    const reviewerId = req.user.id;

    if (!serviceRequestId || !rating) {
      return res.status(400).json({ message: 'Service request ID and rating are required.' });
    }

    const numericRating = parseInt(rating, 10);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const serviceRequest = await prisma.serviceRequest.findUnique({
      where: { id: serviceRequestId },
      include: {
        review: true,
        artisan: { select: { id: true, userId: true } },
      },
    });

    if (!serviceRequest) {
      return res.status(404).json({ message: 'Service request not found.' });
    }

    if (serviceRequest.status !== 'COMPLETED') {
      return res.status(400).json({ message: 'You can only review completed requests.' });
    }

    if (serviceRequest.review) {
      return res.status(409).json({ message: 'You have already reviewed this request.' });
    }

    if (serviceRequest.studentId !== reviewerId) {
      return res.status(403).json({ message: 'Only the request owner can leave a review.' });
    }

    if (!serviceRequest.artisanId || !serviceRequest.artisan) {
      return res.status(400).json({ message: 'No artisan assigned to this request.' });
    }

    if (!serviceRequest.artisan.userId) {
      return res
        .status(400)
        .json({ message: 'This artisan has no linked account and cannot be reviewed yet.' });
    }

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          serviceRequestId,
          reviewerId,
          revieweeId: serviceRequest.artisan.userId,
          artisanId: serviceRequest.artisanId,
          rating: numericRating,
          comment: comment || null,
        },
      });

      const aggregate = await tx.review.aggregate({
        where: { artisanId: serviceRequest.artisanId },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.artisan.update({
        where: { id: serviceRequest.artisanId },
        data: {
          rating: Number((aggregate._avg.rating || 0).toFixed(2)),
          reviewCount: aggregate._count.rating,
        },
      });

      return created;
    });

    res.status(201).json({
      message: 'Review submitted successfully.',
      data: review,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating review', error: error.message });
  }
};

exports.getArtisanReviews = async (req, res) => {
  try {
    const { artisanId } = req.params;
    const { page, limit } = req.query;
    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where: { artisanId },
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          reviewer: {
            select: {
              name: true,
              school: { select: { id: true, name: true, shortName: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (currentPage - 1) * pageLimit,
        take: pageLimit,
      }),
      prisma.review.count({ where: { artisanId } }),
    ]);

    res.json({
      message: 'Reviews retrieved successfully',
      data: reviews,
      meta: { page: currentPage, limit: pageLimit, total },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving reviews', error: error.message });
  }
};
