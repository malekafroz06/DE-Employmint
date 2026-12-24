import Resume from '../models/Resume.js';
import User from '../models/User.js';

// ─── Admin "CVs" list ─────────────────────────────────────────────────────────
// Every CV in the database, from both places one can come from:
//   • Resume — uploaded by recruiters (Bulk Upload / Resume Parse)
//   • User.resume — uploaded by the candidate on their own profile
// City, state and sector come from the profile parsed out of the CV (and any
// edits on top of it). Rows are sorted A→Z by name.
//
// The State, City and Sector columns have Excel-style filters. Each filter's list
// shows a count per value that respects the *other* filters (and the search),
// so e.g. the Sector list shows how many CVs each sector has in the chosen cities.
// The "summary" view groups CVs by State + City + Sector and shows a count instead.

const BLANK = '__blank__';
const BLANK_LABEL = '(Blanks)';
// Columns with an Excel-style filter (each row gets a normalised `${field}Key`)
const FIELDS = ['state', 'city', 'sector'];
const EMPTY_VALUES = new Set(['', 'n/a', 'na', '-', '--', 'null', 'undefined', 'not specified', 'none']);

const clean = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
const keyOf = (v) => {
  const k = clean(v).toLowerCase();
  return EMPTY_VALUES.has(k) ? BLANK : k;
};

// "Rahul_Sharma_Resume.pdf" → "Rahul Sharma" (same idea as the Candidate Library)
const nameFromFile = (fileName) => {
  let name = String(fileName || '').replace(/\.(pdf|docx?|txt)$/i, '');
  name = name.replace(/^\d{10,}-\d+-/, ''); // multer prefix "1790578208806-416017629-"
  name = name.replace(/[-_]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  ['resume', 'cv', 'curriculum', 'vitae', 'naukri', 'updated', 'latest', 'new', 'final', 'v1', 'v2', 'v3']
    .forEach((kw) => { name = name.replace(new RegExp(`\\b${kw}\\b`, 'gi'), ''); });
  name = name.replace(/\d+[a-z]?/gi, (m) => (/^\d/.test(m) ? '' : m)).replace(/\s+/g, ' ').trim();
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
};

const fileUrlOf = (p) => {
  const s = String(p || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return s.startsWith('/') ? s : `/${s}`;
};

const loadAllCvs = async () => {
  const [resumes, users] = await Promise.all([
    Resume.find({}, {
      fileName: 1, originalName: 1, uploadDate: 1, createdAt: 1, companyId: 1,
      'parsedData.name': 1, 'parsedData.email': 1,
      'candidateProfile.personal.city': 1, 'candidateProfile.personal.state': 1,
      'candidateProfile.professional.sector': 1,
    }).populate('companyId', 'name').lean(),
    User.find({ resume: { $nin: ['', null] } }, {
      name: 1, fullName: 1, firstName: 1, middleName: 1, surname: 1, email: 1, emailId: 1,
      city: 1, state: 1, sector: 1, otherSector: 1, resume: 1, createdAt: 1, updatedAt: 1,
    }).lean(),
  ]);

  const rows = [
    ...resumes.map((r) => ({
      id: String(r._id),
      source: 'recruiter',
      uploadedBy: r.companyId?.name || '',
      name: clean(r.parsedData?.name) || nameFromFile(r.originalName),
      email: clean(r.parsedData?.email),
      state: clean(r.candidateProfile?.personal?.state),
      city: clean(r.candidateProfile?.personal?.city),
      sector: clean(r.candidateProfile?.professional?.sector),
      uploadedAt: r.uploadDate || r.createdAt,
      fileUrl: r.fileName ? `/uploads/resumes/${r.fileName}` : '',
    })),
    ...users.map((u) => {
      const sector = clean(u.sector) === 'Other' && clean(u.otherSector) ? clean(u.otherSector) : clean(u.sector);
      const legacyName = clean(`${u.firstName || ''} ${u.middleName || ''} ${u.surname || ''}`);
      return {
        id: String(u._id),
        source: 'candidate',
        uploadedBy: '',
        name: clean(u.fullName) || legacyName || clean(u.name),
        email: clean(u.emailId || u.email),
        state: clean(u.state),
        city: clean(u.city),
        sector,
        uploadedAt: u.updatedAt || u.createdAt,
        fileUrl: fileUrlOf(u.resume),
      };
    }),
  ];

  rows.forEach((r) => {
    FIELDS.forEach((f) => {
      r[`${f}Key`] = keyOf(r[f]);
      if (r[`${f}Key`] === BLANK) r[f] = '';
    });
  });

  // A→Z by name; rows without a name go last
  rows.sort((a, b) => {
    if (!a.name !== !b.name) return a.name ? -1 : 1;
    return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id);
  });
  return rows;
};

// For each field, the spelling seen most often for every value ("Nadiad" beats "nadiad")
const buildLabels = (rows) => {
  const labels = {};
  FIELDS.forEach((f) => {
    const counts = new Map(); // key → Map(spelling → n)
    rows.forEach((r) => {
      const k = r[`${f}Key`];
      if (k === BLANK || !r[f]) return;
      if (!counts.has(k)) counts.set(k, new Map());
      const m = counts.get(k);
      m.set(r[f], (m.get(r[f]) || 0) + 1);
    });
    labels[f] = new Map(
      [...counts.entries()].map(([k, m]) => [k, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]])
    );
  });
  return (field, key) => (key === BLANK ? BLANK_LABEL : labels[field].get(key) || key);
};

const compareLabels = (a, b) => {
  if (a === b) return 0;
  if (a === BLANK_LABEL) return 1;
  if (b === BLANK_LABEL) return -1;
  return a.localeCompare(b, 'en', { sensitivity: 'base' });
};

// Excel-style filter list for one column: every value with its count
const facetOf = (rows, field, selected, labelOf) => {
  const counts = new Map();
  rows.forEach((r) => counts.set(r[`${field}Key`], (counts.get(r[`${field}Key`]) || 0) + 1));
  // Values already ticked stay in the list (with 0) so they can be unticked
  (selected || []).forEach((k) => { if (!counts.has(k)) counts.set(k, 0); });
  return [...counts.entries()]
    .map(([value, count]) => ({ value, label: labelOf(field, value), count }))
    .sort((a, b) => compareLabels(a.label, b.label));
};

const parseList = (raw) => {
  if (raw === undefined || raw === null || raw === '') return null;
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String) : null;
  } catch {
    return null;
  }
};

const stripKeys = ({ stateKey, cityKey, sectorKey, ...rest }) => rest;

// GET /api/admin/cvs
//   view      "list" (one row per CV, A→Z by name) | "summary" (one row per State + City + Sector with a count)
//   search    free text over name, email, state, city, sector, uploader
//   states / cities / sectors   JSON arrays of ticked filter values; missing = no filter
//   page, limit
export const getCvs = async (req, res) => {
  try {
    const view = req.query.view === 'summary' ? 'summary' : 'list';
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 25));
    const search = clean(req.query.search).toLowerCase();

    // null = no filter (everything); [] = nothing ticked
    const selected = {
      state: parseList(req.query.states),
      city: parseList(req.query.cities),
      sector: parseList(req.query.sectors),
    };
    const sets = Object.fromEntries(FIELDS.map((f) => [f, selected[f] && new Set(selected[f])]));
    const matches = (r, f) => !sets[f] || sets[f].has(r[`${f}Key`]);

    const all = await loadAllCvs();
    const labelOf = buildLabels(all);

    const searched = all.filter((r) =>
      !search ||
      [r.name, r.email, r.city, r.state, r.sector, r.uploadedBy].some((v) => v && v.toLowerCase().includes(search))
    );
    const filtered = searched.filter((r) => FIELDS.every((f) => matches(r, f)));

    // Each column's counts respect the search and the *other* two filters
    const facets = Object.fromEntries(
      FIELDS.map((f) => [
        f,
        facetOf(searched.filter((r) => FIELDS.every((g) => g === f || matches(r, g))), f, selected[f], labelOf),
      ])
    );

    let items;
    if (view === 'summary') {
      const groups = new Map();
      filtered.forEach((r) => {
        const id = `${r.stateKey}|${r.cityKey}|${r.sectorKey}`;
        let g = groups.get(id);
        if (!g) {
          g = {
            stateKey: r.stateKey, cityKey: r.cityKey, sectorKey: r.sectorKey,
            state: labelOf('state', r.stateKey), city: labelOf('city', r.cityKey), sector: labelOf('sector', r.sectorKey),
            count: 0,
          };
          groups.set(id, g);
        }
        g.count++;
      });
      items = [...groups.values()].sort((a, b) =>
        compareLabels(a.state, b.state) || compareLabels(a.city, b.city) || compareLabels(a.sector, b.sector)
      );
    } else {
      items = filtered;
    }

    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const current = Math.min(page, pages);
    const slice = items.slice((current - 1) * limit, current * limit);

    res.json({
      success: true,
      view,
      ...(view === 'summary' ? { groups: slice } : { cvs: slice.map(stripKeys) }),
      facets,
      totalCvs: filtered.length,
      totalAll: all.length,
      pagination: { total, page: current, pages, limit },
    });
  } catch (error) {
    console.error('Admin get CVs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

