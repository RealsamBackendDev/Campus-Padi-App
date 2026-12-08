const KNOWN_SCHOOLS = {
  UI: { label: 'University of Ibadan', short: 'UI', primary: '#1B2A6B', accent: '#C9A227' },
  POLY_IBADAN: { label: 'The Polytechnic, Ibadan', short: 'Poly Ibadan', primary: '#1A1A1A', accent: '#D4AF37' },
  LEAD_CITY: { label: 'Lead City University', short: 'Lead City', primary: '#1D4ED8', accent: '#EC4899' },
  LAUTECH: { label: 'LAUTECH', short: 'LAUTECH', primary: '#7B1E1E', accent: '#C9A227' },
};

export const SCHOOLS = KNOWN_SCHOOLS;

const PALETTE = [
  ['#1B2A6B', '#C9A227'],
  ['#1D4ED8', '#EC4899'],
  ['#7B1E1E', '#C9A227'],
  ['#0F766E', '#F59E0B'],
  ['#7C3AED', '#F472B6'],
  ['#B45309', '#34D399'],
  ['#1E40AF', '#FBBF24'],
  ['#9D174D', '#60A5FA'],
];

const colorFromName = (name) => {
  let hash = 0;
  const str = String(name || '');
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
};

const keyFor = (school) => {
  if (!school) return null;
  if (typeof school === 'string') return school;
  return school.shortName || school.slug || school.name || school.id || null;
};

export const getSchoolTheme = (school) => {
  if (school && typeof school === 'object' && (school.primaryColor || school.primary_color || school.primary)) {
    const primary = school.primaryColor || school.primary_color || school.primary;
    const accent = school.accentColor || school.accent_color || school.accent || '#C9A227';
    return {
      label: school.name || school.label || keyFor(school) || 'CampusPadi',
      short: school.shortName || school.short_name || school.short || keyFor(school) || '',
      primary,
      accent,
    };
  }

  const key = keyFor(school);
  if (key && KNOWN_SCHOOLS[key]) return KNOWN_SCHOOLS[key];

  const byName = key
    ? Object.values(KNOWN_SCHOOLS).find((s) => s.label === key || s.short === key)
    : null;
  if (byName) return byName;

  const [primary, accent] = colorFromName(key || 'CampusPadi');
  return {
    label: (typeof school === 'object' && school.name) ? school.name : (key || 'CampusPadi'),
    short: (typeof school === 'object' && (school.shortName || school.short_name)) ? (school.shortName || school.short_name) : (key || ''),
    primary,
    accent,
  };
};

export const schoolKey = (school) => keyFor(school);