import Company from '../models/Company.js';

// Stamp the employer's last sign-in time. A sub-user signing in counts for
// their parent company. Never blocks or fails the login itself.
export const recordCompanyLogin = (companyId) => {
  if (!companyId) return;
  Company.updateOne({ _id: companyId }, { $set: { lastLoginAt: new Date() } })
    .catch((err) => console.error('Could not record company login:', err.message));
};
