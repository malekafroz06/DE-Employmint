// Job post options — copied from the recruiter "Post New Job" form
// (client/src/pages/AddJob.jsx). Keep the two in sync when options change.

export const JobChannels = [
  'Agency Channel', 'Bancassurance', 'Direct Sales', 'Digital/Online Sales',
  'Broker Channel', 'Corporate / Group Channel', 'POSP (Point of Sales Person)',
  'Worksite Marketing', 'Alternate Channels', 'Franchisee/Entrepreneurial',
  'Sub Broker', 'IAF', 'DSA',
]

export const SectorCategories = {
  'Capital Market': [
    'Stock Market', 'Asset Management', 'Portfolio Management',
    'Wealth Management', 'Alternative Investment Fund', 'Investment Banking',
  ],
  'NBFC Sector': [
    'Asset Finance Company (AFC)', 'Loan Company (LC)', 'Microfinance Institution (MFI)',
    'Housing Finance Company (HFC)', 'Gold Loan NBFC', 'Retail NBFC (Consumer Finance)',
  ],
  'Insurance Sector': ['Life Insurance', 'General Insurance'],
  'Prop Trading': ['Fundamental Analysis', 'Technical Analysis', 'Quant Analysis', 'Algo Trading'],
}

export const JobSectors = Object.keys(SectorCategories)

export const CategoryProducts = {
  'Stock Market': ['Equity', 'Commodity', 'Currency', 'PMS', 'AIF', 'Insurance', 'Bond', 'MF'],
  'Asset Management': ['Mutual Fund', 'SIP', 'ETF'],
  'Portfolio Management': ['Discretionary Portfolio Management', 'Non-Discretionary Portfolio Management'],
  'Wealth Management': ['Wealth Planning', 'Investment Advisory'],
  'Alternative Investment Fund': ['Private Equity', 'Venture Capital', 'Hedge Funds'],
  'Investment Banking': ['IPO Advisory', 'M&A', 'Capital Raising', 'Debt Syndication'],
  'Asset Finance Company (AFC)': [
    'Commercial Vehicle Loans', 'Construction Equipment Loans', 'Tractor Loan',
    'Used Commercial Vehicle Loan', 'Car Finance', 'Useed Car Finance',
    'Passenger Vehicle Finance', 'Machinery Finance', 'Equipment Finance',
  ],
  'Loan Company (LC)': ['Personal Loans', 'Business Loans', 'MSME Loans'],
  'Microfinance Institution (MFI)': ['Group Loans', 'Small Ticket Loans', 'Micro Loans', 'Women Group Lending', 'Rural Credit'],
  'Housing Finance Company (HFC)': ['Home Loans', 'Loan Against Property (LAP)', 'Affordable Housing Loans'],
  'Gold Loan NBFC': ['Gold Loans (Secured Loans)'],
  'Retail NBFC (Consumer Finance)': ['Consumer Durable Loans'],
  'Life Insurance': ['Term Plans', 'Endowment Plan', 'ULIPs'],
  'General Insurance': [
    'Motor Insurance', 'Health Insurance', 'Travel Insurance', 'Property Insurance',
    'Fire Insurance', 'Marine Insurance', 'Burglary Insurance',
  ],
  'Fundamental Analysis': ['Buy Side', 'Sell Side'],
  'Technical Analysis': ['Derivative', 'Non Derivative'],
  'Quant Analysis': ['Quant Modeling'],
  'Algo Trading': ['Algorithmic Trading Strategies'],
}

export const ExperienceLevels = ['Fresher', '1-3 years', '3-5 years', 'Above 5 years']

export const NoticePeriods = ['Immediate Joiner', '30 days', '60 days', '90 days']
