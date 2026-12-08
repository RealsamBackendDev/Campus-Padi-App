import { ApiError } from './api'
import type { Credentials, School, Session, User } from './api'

const SCHOOLS: School[] = [
  {
    id: '6f1c1d1e-0000-4000-8000-000000000001',
    name: 'University of Ibadan',
    shortName: 'UI',
    slug: 'university-of-ibadan',
    state: 'Oyo',
    city: 'Ibadan',
    type: 'UNIVERSITY',
  },
  {
    id: '6f1c1d1e-0000-4000-8000-000000000002',
    name: 'The Polytechnic, Ibadan',
    shortName: 'POLY_IBADAN',
    slug: 'the-polytechnic-ibadan',
    state: 'Oyo',
    city: 'Ibadan',
    type: 'POLYTECHNIC',
  },
  {
    id: '6f1c1d1e-0000-4000-8000-000000000003',
    name: 'Lead City University',
    shortName: 'LEAD_CITY',
    slug: 'lead-city-university',
    state: 'Oyo',
    city: 'Ibadan',
    type: 'UNIVERSITY',
  },
  {
    id: '6f1c1d1e-0000-4000-8000-000000000004',
    name: 'Ladoke Akintola University of Technology',
    shortName: 'LAUTECH',
    slug: 'lautech',
    state: 'Oyo',
    city: 'Ogbomoso',
    type: 'UNIVERSITY',
  },
]

type DemoProfile = {
  name: string
  role: User['role']
  department: string
  studentId: string | null
}

const DEMO_USERS: Record<string, DemoProfile> = {
  '08123456789': {
    name: 'Tunde Adeyemi',
    role: 'STUDENT',
    department: 'Computer Science',
    studentId: 'UI/2021/1042',
  },
  '08000000000': {
    name: 'CampusPadi Admin',
    role: 'ADMIN',
    department: 'Administration',
    studentId: null,
  },
  '07012345678': {
    name: 'Bola Okonkwo',
    role: 'ARTISAN',
    department: 'Campus Workshop',
    studentId: null,
  },
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function mockLogin({ phone, password }: Credentials): Promise<Session> {
  await wait(320)

  if (!phone || typeof password !== 'string' || password.length < 8) {
    throw new ApiError('Invalid phone number or password.', 401)
  }

  const profile: DemoProfile = DEMO_USERS[phone] ?? {
    name: 'New Student',
    role: 'STUDENT',
    department: 'Undeclared',
    studentId: null,
  }

  const homeSchool = SCHOOLS[0]

  const user: User = {
    id: `mock-${phone}`,
    phone,
    name: profile.name,
    email: null,
    role: profile.role,
    schoolId: homeSchool.id,
    school: { id: homeSchool.id, name: homeSchool.name, shortName: homeSchool.shortName },
    department: profile.department,
    studentId: profile.studentId,
    isVerified: true,
  }

  return { user, token: 'mock-session-token' }
}

export async function mockSchools(): Promise<School[]> {
  await wait(260)
  return SCHOOLS
}
