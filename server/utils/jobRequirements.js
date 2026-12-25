// Optional Age / Gender fields of a job post, shared by the recruiter and admin
// create/update handlers.

export const AGE_MIN_ALLOWED = 18;
export const AGE_MAX_ALLOWED = 70;
export const GENDERS = ['Any', 'Male', 'Female'];

const toAge = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};

// Returns { ageMin, ageMax, gender } or { error }
export const parseJobRequirements = ({ ageMin, ageMax, gender } = {}) => {
  const min = toAge(ageMin);
  const max = toAge(ageMax);
  for (const n of [min, max]) {
    if (n !== null && (Number.isNaN(n) || n < AGE_MIN_ALLOWED || n > AGE_MAX_ALLOWED)) {
      return { error: `Age must be between ${AGE_MIN_ALLOWED} and ${AGE_MAX_ALLOWED}` };
    }
  }
  if (min !== null && max !== null && min > max) {
    return { error: 'Minimum age cannot be more than maximum age' };
  }
  const g = GENDERS.find((x) => x.toLowerCase() === String(gender || '').trim().toLowerCase()) || 'Any';
  return { ageMin: min, ageMax: max, gender: g };
};
