const { z } = require('zod');

const uuid = z.string().uuid();
const phone = z.string().trim().min(10).max(15);
const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const auth = {
  register: z.object({
    phone: phone,
    password: z.string().min(8),
    name: z.string().trim().min(1).max(120),
    email: z.string().email().optional().or(z.literal('')),
    schoolId: z.string().min(1).optional(),
    school: z.string().min(1).optional(),
    department: z.string().trim().max(120).optional(),
    studentId: z.string().trim().max(60).optional(),
  }).refine((d) => d.schoolId || d.school, { message: 'schoolId (or school) is required' }),
  login: z.object({
    phone: z.string().min(1),
    password: z.string().min(1),
  }),
  updateProfile: z.object({
    department: z.string().trim().max(120).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().email().optional().or(z.literal('')),
  }).refine((d) => Object.keys(d).length > 0, { message: 'At least one field required' }),
};

const school = {
  list: z.object({
    state: z.string().trim().optional(),
    city: z.string().trim().optional(),
    search: z.string().trim().max(80).optional(),
    includeInactive: z.enum(['true', 'false']).optional(),
  }).merge(pagination),
};

const service = {
  create: z.object({
    category: z.string().trim().min(1).max(60),
    description: z.string().trim().min(5).max(2000),
    location: z.string().trim().min(1).max(120),
    budget: z.coerce.number().int().min(0).optional(),
  }),
};

const artisan = {
  register: z.object({
    name: z.string().trim().min(1).max(120),
    phone: phone,
    skills: z.array(z.string().trim().min(1)).min(1),
    schools: z.array(z.string().min(1)).min(1),
    location: z.string().trim().min(1).max(120),
    address: z.string().trim().max(240).optional(),
    bio: z.string().trim().max(1000).optional(),
  }),
  search: z.object({
    school: z.string().trim().optional(),
    includeNearby: z.enum(['true', 'false']).optional(),
  }).merge(pagination),
};

const review = {
  create: z.object({
    serviceRequestId: uuid,
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional(),
  }),
};

const printShop = {
  register: z.object({
    name: z.string().trim().min(1).max(120),
    phone: phone,
    school: z.string().min(1),
    location: z.string().trim().min(1).max(120),
    pricePerPage: z.coerce.number().int().min(0).optional(),
  }),
  createJob: z.object({
    shopId: uuid,
    pageCount: z.coerce.number().int().min(1),
    copies: z.coerce.number().int().min(1).default(1),
    binding: z.enum(['true', 'false']).optional(),
    colorPrint: z.enum(['true', 'false']).optional(),
  }),
  updateStatus: z.object({
    status: z.string().trim().min(1).max(40),
  }),
};

const material = {
  search: z.object({
    school: z.string().trim().optional(),
    courseCode: z.string().trim().optional(),
    department: z.string().trim().optional(),
  }).merge(pagination),
};

const accommodation = {
  create: z.object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(2000).optional(),
    price: z.coerce.number().int().min(0),
    pricePeriod: z.string().trim().max(20).optional(),
    location: z.string().trim().min(1).max(160),
    address: z.string().trim().max(240).optional(),
    type: z.string().trim().min(1).max(60),
    amenities: z.array(z.string().trim()).optional(),
    landlordName: z.string().trim().min(1).max(120),
    landlordPhone: phone,
  }),
  inquiry: z.object({
    accommodationId: uuid,
    message: z.string().trim().max(1000).optional(),
  }),
  availability: z.object({
    isAvailable: z.boolean(),
  }),
};

const tutor = {
  register: z.object({
    courses: z.array(z.string().trim().min(1)).min(1),
    rate: z.coerce.number().int().min(0),
    bio: z.string().trim().max(1000).optional(),
  }),
  bookSession: z.object({
    tutorId: uuid,
    courseCode: z.string().trim().min(1).max(40),
    scheduledAt: z.string().min(1),
    duration: z.coerce.number().int().min(15),
    location: z.string().trim().max(160).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
};

const ridePool = {
  create: z.object({
    fromLocation: z.string().trim().min(1).max(160),
    toLocation: z.string().trim().min(1).max(160),
    departureTime: z.string().min(1),
    maxRiders: z.coerce.number().int().min(1).max(50),
    pricePerRider: z.coerce.number().int().min(0),
    vehicleType: z.string().trim().min(1).max(40),
  }),
};

const safeWalk = {
  create: z.object({
    fromLocation: z.string().trim().min(1).max(160),
    toLocation: z.string().trim().min(1).max(160),
    departureTime: z.string().min(1),
    maxWalkers: z.coerce.number().int().min(1).max(50).optional(),
  }),
};

const resitSquad = {
  create: z.object({
    courseCode: z.string().trim().min(1).max(40),
    department: z.string().trim().min(1).max(120),
    schoolId: z.string().min(1),
    level: z.string().trim().min(1).max(20),
    maxMembers: z.coerce.number().int().min(2).max(100),
    description: z.string().trim().max(1000).optional(),
  }),
};

const groupProject = {
  create: z.object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(5).max(2000),
    courseCode: z.string().trim().min(1).max(40),
    department: z.string().trim().min(1).max(120),
    schoolId: z.string().min(1),
    maxMembers: z.coerce.number().int().min(2).max(100),
    skillsNeeded: z.array(z.string().trim()).optional(),
    deadline: z.string().optional(),
  }),
};

const vendor = {
  register: z.object({
    name: z.string().trim().min(1).max(120),
    phone: phone,
    schoolId: z.string().min(1),
    location: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).optional(),
    openingTime: z.string().trim().max(20).optional(),
    closingTime: z.string().trim().max(20).optional(),
  }),
};

const menu = {
  create: z.object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
    price: z.coerce.number().int().min(0),
    category: z.string().trim().min(1).max(60),
  }),
};

const foodOrder = {
  create: z.object({
    vendorId: uuid,
    items: z.array(z.object({
      menuItemId: uuid,
      quantity: z.coerce.number().int().min(1),
    })).min(1),
    pickupLocation: z.string().trim().max(160).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

const student = {
  updateProfile: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().email().optional().or(z.literal('')),
    department: z.string().trim().max(120).optional(),
    studentId: z.string().trim().max(60).optional(),
  }).refine((d) => Object.keys(d).length > 0, { message: 'At least one field required' }),
};

const admin = {
  statusFilter: z.object({
    status: z.string().trim().optional(),
  }).merge(pagination),
};

module.exports = {
  z,
  uuid,
  phone,
  pagination,
  auth,
  school,
  service,
  artisan,
  review,
  printShop,
  material,
  accommodation,
  tutor,
  ridePool,
  safeWalk,
  resitSquad,
  groupProject,
  vendor,
  menu,
  foodOrder,
  student,
  admin,
};