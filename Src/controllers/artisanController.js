const SCHOOL_SELECT = { id: true, name: true, shortName: true };

const isAdmin = (user) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const resolveSchools = async (values) => {
  const schools = [];

  for (const value of values) {
    if (typeof value !== 'string' || !value.trim()) return null;

    const or = [{ shortName: value }, { slug: value }];
    if (UUID_PATTERN.test(value)) or.push({ id: value });

    const school = await prisma.school.findFirst({
      where: { isActive: true, OR: or },
      select: { id: true },
    });

    if (!school) return null;
    if (!schools.some((s) => s.id === school.id)) schools.push(school);
  }

  return schools;
};

exports.registerArtisan = async (req, res) => {
  try {
    const { name, phone, email, skills, location, address, bio } = req.body;
    const schoolValues = req.body.schoolIds || req.body.schools;

    if (!name || !phone || !skills || !schoolValues || !location) {
      return res
        .status(400)
        .json({ message: 'Name, phone, skills, schoolIds, and location are required.' });
    }

    if (!Array.isArray(skills) || skills.length === 0) {
      return res.status(400).json({ message: 'Skills must be a non-empty array.' });
    }

    if (!Array.isArray(schoolValues) || schoolValues.length === 0) {
      return res.status(400).json({ message: 'schoolIds must be a non-empty array.' });
    }

    const schools = await resolveSchools(schoolValues);
    if (!schools) {
      return res.status(400).json({ message: 'One or more schools are invalid or inactive.' });
    }

    const existingArtisan = await prisma.artisan.findUnique({ where: { phone } });
    if (existingArtisan) {
      return res.status(409).json({ message: 'Phone number already registered as an artisan.' });
    }

    const linkedProfile = await prisma.artisan.findUnique({ where: { userId: req.user.id } });
    if (linkedProfile) {
      return res.status(409).json({ message: 'You already have an artisan profile.' });
    }

    const artisan = await prisma.artisan.create({
      data: {
        userId: req.user.id,
        name,
        phone,
        email: email || null,
        skills,
        schools: { connect: schools.map((school) => ({ id: school.id })) },
        location,
        address: address || null,
        bio: bio || null,
        isVerified: false,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        skills: true,
        schools: { select: SCHOOL_SELECT },
        location: true,
        isVerified: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: 'Artisan registered successfully. Pending verification.',
      data: artisan,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error registering artisan', error: error.message });
  }
};

exports.searchArtisans = async (req, res) => {
  try {
    const { skill, location, includeNearby, minRating, page, limit } = req.query;

    const studentSchoolId = req.user?.schoolId;
    const shouldIncludeNearby = includeNearby === 'true';

    const currentPage = parseInt(page) || 1;
    const pageLimit = parseInt(limit) || 20;
    const skip = (currentPage - 1) * pageLimit;

    const where = { isVerified: true };

    if (studentSchoolId && !shouldIncludeNearby) {
      where.schools = { some: { id: studentSchoolId } };
    }

    if (skill) {
      where.skills = { has: skill };
    }

    if (location) {
      where.location = {
        contains: location,
        mode: 'insensitive',
      };
    }

    if (minRating) {
      where.rating = { gte: parseFloat(minRating) };
    }

    const [artisans, total] = await Promise.all([
      prisma.artisan.findMany({
        where,
        select: {
          id: true,
          name: true,
          phone: true,
          skills: true,
          schools: { select: SCHOOL_SELECT },
          location: true,
          address: true,
          bio: true,
          profileImage: true,
          rating: true,
          reviewCount: true,
          createdAt: true,
        },
        orderBy: [{ rating: 'desc' }, { reviewCount: 'desc' }],
        skip,
        take: pageLimit,
      }),
      prisma.artisan.count({ where }),
    ]);

    res.json({
      message: 'Artisans retrieved successfully',
      data: artisans,
      meta: {
        page: currentPage,
        limit: pageLimit,
        total,
        pages: Math.ceil(total / pageLimit),
        schoolId: studentSchoolId,
        includeNearby: shouldIncludeNearby,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error searching artisans', error: error.message });
  }
};

exports.getArtisanById = async (req, res) => {
  try {
    const { id } = req.params;

    const artisan = await prisma.artisan.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        skills: true,
        schools: { select: SCHOOL_SELECT },
        location: true,
        address: true,
        bio: true,
        profileImage: true,
        rating: true,
        reviewCount: true,
        isVerified: true,
        createdAt: true,
        reviews: {
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            reviewer: {
              select: {
                name: true,
                school: { select: SCHOOL_SELECT },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        serviceRequests: {
          where: { status: 'COMPLETED' },
          select: {
            id: true,
            category: true,
            description: true,
            completedAt: true,
          },
          take: 5,
        },
      },
    });

    if (!artisan) {
      return res.status(404).json({ message: 'Artisan not found.' });
    }

    res.json({
      message: 'Artisan retrieved successfully',
      data: artisan,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving artisan', error: error.message });
  }
};

exports.verifyArtisan = async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const { id } = req.params;

    const artisan = await prisma.artisan.update({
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
      message: 'Artisan verified successfully.',
      data: artisan,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error verifying artisan', error: error.message });
  }
};

exports.getPendingArtisans = async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const artisans = await prisma.artisan.findMany({
      where: { isVerified: false },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        phone: true,
        skills: true,
        schools: { select: SCHOOL_SELECT },
        location: true,
        verificationDoc: true,
        createdAt: true,
      },
    });

    res.json({
      message: 'Pending artisans retrieved successfully',
      data: artisans,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving pending artisans', error: error.message });
  }
};

exports.uploadVerificationDoc = async (req, res) => {
  try {
    const { id } = req.params;

    if (!req.file) {
      return res.status(400).json({ message: 'No document file provided.' });
    }

    const existing = await prisma.artisan.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Artisan not found.' });
    }

    if (!isAdmin(req.user) && existing.userId !== req.user.id) {
      return res
        .status(403)
        .json({ message: 'You can only upload documents for your own artisan profile.' });
    }

    const artisan = await prisma.artisan.update({
      where: { id },
      data: { verificationDoc: req.file.path },
      select: {
        id: true,
        name: true,
        verificationDoc: true,
        isVerified: true,
      },
    });

    res.status(200).json({
      message: 'Verification document uploaded successfully.',
      data: artisan,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error uploading verification document', error: error.message });
  }
};
