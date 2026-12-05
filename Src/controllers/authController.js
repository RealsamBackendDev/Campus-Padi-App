const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const MIN_PASSWORD_LENGTH = 8;

const SCHOOL_SELECT = { id: true, name: true, shortName: true };

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      phone: user.phone,
      role: user.role,
      schoolId: user.schoolId,
      name: user.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const findActiveSchool = async (value) => {
  if (!value || typeof value !== 'string') return null;

  const or = [{ shortName: value }, { slug: value }];
  if (UUID_PATTERN.test(value)) or.push({ id: value });

  return prisma.school.findFirst({
    where: { isActive: true, OR: or },
  });
};

exports.register = async (req, res) => {
  try {
    const { phone, password, name, email, schoolId, school: schoolInput, department, studentId } = req.body;
    const resolvedSchoolId = schoolId || schoolInput;

    if (!phone || !password || !name || !resolvedSchoolId) {
      return res
        .status(400)
        .json({ message: 'Phone, password, name, and schoolId are required.' });
    }

    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      return res
        .status(400)
        .json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    }

    const school = await findActiveSchool(resolvedSchoolId);
    if (!school) {
      return res.status(400).json({ message: 'Invalid or inactive schoolId.' });
    }

    const existingUser = await prisma.user.findUnique({ where: { phone } });
    if (existingUser) {
      return res.status(409).json({ message: 'Phone number already registered.' });
    }

    if (studentId) {
      const existingId = await prisma.user.findUnique({ where: { studentId } });
      if (existingId) {
        return res.status(409).json({ message: 'Student ID already registered.' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        phone,
        password: hashedPassword,
        name,
        email: email || null,
        schoolId: school.id,
        department: department || null,
        studentId: studentId || null,
        role: 'STUDENT',
      },
      select: {
        id: true,
        phone: true,
        name: true,
        email: true,
        role: true,
        schoolId: true,
        school: { select: SCHOOL_SELECT },
        department: true,
        studentId: true,
        isVerified: true,
        createdAt: true,
      },
    });

    const token = generateToken(user);

    res.status(201).json({
      message: 'Registration successful',
      data: { user, token },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error registering user', error: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ message: 'Phone and password are required.' });
    }

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { school: { select: SCHOOL_SELECT } },
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid phone number or password.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({ message: 'Invalid phone number or password.' });
    }

    const token = generateToken(user);

    res.json({
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          phone: user.phone,
          name: user.name,
          email: user.email,
          role: user.role,
          schoolId: user.schoolId,
          school: user.school,
          department: user.department,
          studentId: user.studentId,
          isVerified: user.isVerified,
        },
        token,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error logging in', error: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        phone: true,
        name: true,
        email: true,
        role: true,
        schoolId: true,
        school: { select: SCHOOL_SELECT },
        department: true,
        studentId: true,
        profileImage: true,
        isVerified: true,
        createdAt: true,
        artisanProfile: {
          select: {
            id: true,
            skills: true,
            isVerified: true,
            rating: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    res.json({
      message: 'Profile retrieved successfully',
      data: user,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving profile', error: error.message });
  }
};
