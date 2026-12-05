exports.KOBO_PER_NAIRA = 100;

exports.toKobo = (value) => {
  if (value === null || value === undefined || value === '') return null;

  const naira =
    typeof value === 'string' ? Number(value.replace(/,/g, '').trim()) : Number(value);

  if (!Number.isFinite(naira) || naira < 0) return null;

  return Math.round(naira * exports.KOBO_PER_NAIRA);
};

exports.fromKobo = (kobo) => {
  if (!Number.isFinite(kobo)) return null;
  return kobo / exports.KOBO_PER_NAIRA;
};
