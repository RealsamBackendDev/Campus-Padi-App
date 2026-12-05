const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const naira = (amount) => Math.round(amount * 100);

const SCHOOLS = [
  {
    name: 'University of Ibadan',
    shortName: 'UI',
    slug: 'university-of-ibadan',
    state: 'Oyo',
    city: 'Ibadan',
    type: 'UNIVERSITY',
  },
  {
    name: 'The Polytechnic, Ibadan',
    shortName: 'POLY_IBADAN',
    slug: 'the-polytechnic-ibadan',
    state: 'Oyo',
    city: 'Ibadan',
    type: 'POLYTECHNIC',
  },
  {
    name: 'Lead City University',
    shortName: 'LEAD_CITY',
    slug: 'lead-city-university',
    state: 'Oyo',
    city: 'Ibadan',
    type: 'UNIVERSITY',
  },
  {
    name: 'Ladoke Akintola University of Technology',
    shortName: 'LAUTECH',
    slug: 'lautech',
    state: 'Oyo',
    city: 'Ogbomoso',
    type: 'UNIVERSITY',
  },
];

async function main() {
  const schools = {};
  for (const school of SCHOOLS) {
    schools[school.shortName] = await prisma.school.upsert({
      where: { shortName: school.shortName },
      update: { name: school.name, slug: school.slug, state: school.state, city: school.city, type: school.type },
      create: school,
    });
  }

  const ui = schools.UI;

  const admin = await prisma.user.upsert({
    where: { phone: '08000000000' },
    update: {},
    create: {
      phone: '08000000000',
      password: await bcrypt.hash('admin123', 12),
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      schoolId: ui.id,
      isVerified: true,
    },
  });

  const student = await prisma.user.upsert({
    where: { phone: '08123456789' },
    update: {},
    create: {
      phone: '08123456789',
      password: await bcrypt.hash('student123', 12),
      name: 'Test Student',
      role: 'STUDENT',
      schoolId: ui.id,
      department: 'Computer Science',
      studentId: 'U2018/001',
      isVerified: true,
    },
  });

  const artisanUser = await prisma.user.upsert({
    where: { phone: '07012345678' },
    update: {},
    create: {
      phone: '07012345678',
      password: await bcrypt.hash('artisan123', 12),
      name: 'Emeka the Plumber',
      role: 'ARTISAN',
      schoolId: ui.id,
      isVerified: true,
    },
  });

  const artisan1 = await prisma.artisan.upsert({
    where: { phone: '07012345678' },
    update: {},
    create: {
      userId: artisanUser.id,
      name: 'Emeka the Plumber',
      phone: '07012345678',
      skills: ['plumbing', 'pipe_fitting'],
      schools: { connect: [{ id: schools.UI.id }, { id: schools.POLY_IBADAN.id }] },
      location: 'Agbowo',
      address: '12 Agbowo Road, Ibadan',
      bio: 'Professional plumber with 5 years experience. Available 24/7 for emergencies.',
      isVerified: true,
      rating: 5,
      reviewCount: 1,
    },
  });

  await prisma.artisan.upsert({
    where: { phone: '07087654321' },
    update: {},
    create: {
      name: 'Amina Electricals',
      phone: '07087654321',
      skills: ['electrical', 'generator_repair'],
      schools: { connect: [{ id: schools.UI.id }] },
      location: 'Bodija',
      address: '5 Bodija Estate, Ibadan',
      bio: 'Licensed electrician. Specializes in house wiring and generator repairs.',
      isVerified: true,
      rating: 4.8,
      reviewCount: 0,
    },
  });

  await prisma.artisan.upsert({
    where: { phone: '07011111111' },
    update: {},
    create: {
      name: 'Tunde Phone Repair',
      phone: '07011111111',
      skills: ['phone_repair', 'laptop_repair'],
      schools: { connect: [{ id: schools.UI.id }, { id: schools.LEAD_CITY.id }] },
      location: 'Sango',
      address: 'Sango Market Road, Ibadan',
      bio: 'I fix all kinds of phones and laptops. Screen replacement expert.',
      isVerified: false,
    },
  });

  const existingRequest = await prisma.serviceRequest.findFirst({
    where: { studentId: student.id, artisanId: artisan1.id },
  });

  if (!existingRequest) {
    const request = await prisma.serviceRequest.create({
      data: {
        studentId: student.id,
        schoolId: ui.id,
        category: 'plumbing',
        description: 'My hostel bathroom pipe is leaking badly. Need urgent repair.',
        location: 'Agbowo',
        budget: naira(2000),
        status: 'COMPLETED',
        artisanId: artisan1.id,
        price: naira(2500),
        completedAt: new Date(),
      },
    });

    await prisma.review.create({
      data: {
        serviceRequestId: request.id,
        reviewerId: student.id,
        revieweeId: artisanUser.id,
        artisanId: artisan1.id,
        rating: 5,
        comment: 'Emeka came quickly and fixed the leak perfectly. Highly recommended!',
      },
    });
  }

  console.log('Seed complete');
  console.log(`Schools: ${SCHOOLS.map((s) => s.shortName).join(', ')}`);
  console.log(`Admin:   ${admin.phone} / admin123`);
  console.log(`Student: ${student.phone} / student123`);
  console.log('Artisan: 07012345678 / artisan123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
