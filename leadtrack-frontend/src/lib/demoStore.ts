import type {
  Agent,
  DevelopmentOfficer,
  FollowUp,
  Lead,
  LeadActivity,
  LeadSource,
  LeadStage,
  LeadStageHistory,
  Meeting,
  MonthlyTarget,
  NotificationItem,
  Product,
  Profile,
  Visit,
} from '../types';
import { getISTDateKey, getISTMonthKey, getRecentISTMonths } from '../utils/dateIST';

/**
 * Persistent Local Demo Store (used ONLY when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are not configured). Provides realistic dummy data and full CRUD persistence
 * across page refreshes while enforcing identical role & DO isolation rules.
 */

export interface DemoDatabase {
  profiles: Profile[];
  passwords: Record<string, string>; // Demo-only local auth lookup (never used in Supabase mode)
  development_officers: DevelopmentOfficer[];
  agents: Agent[];
  lead_stages: LeadStage[];
  products: Product[];
  lead_sources: LeadSource[];
  leads: Lead[];
  lead_stage_history: LeadStageHistory[];
  lead_activities: LeadActivity[];
  visits: Visit[];
  follow_ups: FollowUp[];
  meetings: Meeting[];
  monthly_targets: MonthlyTarget[];
  notifications: NotificationItem[];
}

const DEMO_DB_KEY = 'leadtrack_demo_db_v1';
const DEMO_SESSION_KEY = 'leadtrack_demo_session_v1';

export const DEMO_ACCOUNTS = [
  { roleLabel: 'Master Admin (Owner)', email: 'owner@leadtrack.demo', password: 'Password@123' },
  { roleLabel: 'DO Admin – North Zone (Arjun Nair)', email: 'arjun.do@leadtrack.demo', password: 'Password@123' },
  { roleLabel: 'DO Admin – South Zone (Meera Rao)', email: 'meera.do@leadtrack.demo', password: 'Password@123' },
  { roleLabel: 'Agent – Rohit Verma (North)', email: 'rohit.agent@leadtrack.demo', password: 'Password@123' },
  { roleLabel: 'Agent – Kavita Joshi (South)', email: 'kavita.agent@leadtrack.demo', password: 'Password@123' },
];

function daysAgoISO(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

function dateOffsetKey(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return getISTDateKey(d);
}

export function createSeedDemoDatabase(): DemoDatabase {
  const months = getRecentISTMonths(6);
  const curMonth = months[months.length - 1];
  const prevMonth = months[months.length - 2];
  const twoMonthsAgo = months[months.length - 3];
  const threeMonthsAgo = months[months.length - 4];
  const baseCreated = daysAgoISO(95);

  const profiles: Profile[] = [
    {
      id: 'prof-owner',
      full_name: 'Siddharth Menon',
      email: 'owner@leadtrack.demo',
      mobile: '9820010001',
      role: 'master_admin',
      is_active: true,
      created_at: baseCreated,
      updated_at: baseCreated,
    },
    {
      id: 'prof-do-1',
      full_name: 'Arjun Nair',
      email: 'arjun.do@leadtrack.demo',
      mobile: '9820010010',
      role: 'do_admin',
      is_active: true,
      created_at: baseCreated,
      updated_at: baseCreated,
    },
    {
      id: 'prof-do-2',
      full_name: 'Meera Rao',
      email: 'meera.do@leadtrack.demo',
      mobile: '9820010020',
      role: 'do_admin',
      is_active: true,
      created_at: baseCreated,
      updated_at: baseCreated,
    },
    {
      id: 'prof-agt-1',
      full_name: 'Rohit Verma',
      email: 'rohit.agent@leadtrack.demo',
      mobile: '9845011101',
      role: 'agent',
      is_active: true,
      created_at: daysAgoISO(85),
      updated_at: daysAgoISO(85),
    },
    {
      id: 'prof-agt-2',
      full_name: 'Ananya Iyer',
      email: 'ananya.agent@leadtrack.demo',
      mobile: '9845011102',
      role: 'agent',
      is_active: true,
      created_at: daysAgoISO(80),
      updated_at: daysAgoISO(80),
    },
    {
      id: 'prof-agt-3',
      full_name: 'Kavita Joshi',
      email: 'kavita.agent@leadtrack.demo',
      mobile: '9845022201',
      role: 'agent',
      is_active: true,
      created_at: daysAgoISO(75),
      updated_at: daysAgoISO(75),
    },
    {
      id: 'prof-agt-4',
      full_name: 'Vikram Patel',
      email: 'vikram.agent@leadtrack.demo',
      mobile: '9845022202',
      role: 'agent',
      is_active: true,
      created_at: daysAgoISO(70),
      updated_at: daysAgoISO(70),
    },
    {
      id: 'prof-agt-5',
      full_name: 'Neha Kulkarni',
      email: 'neha.agent@leadtrack.demo',
      mobile: '9845033301',
      role: 'agent',
      is_active: true,
      created_at: daysAgoISO(65),
      updated_at: daysAgoISO(65),
    },
  ];

  const passwords: Record<string, string> = {};
  for (const p of profiles) {
    passwords[p.email.toLowerCase()] = 'Password@123';
  }

  const development_officers: DevelopmentOfficer[] = [
    {
      id: 'do-1',
      profile_id: 'prof-do-1',
      do_code: 'DO-1001',
      branch_area: 'North Zone – Bengaluru',
      is_active: true,
      created_at: baseCreated,
      updated_at: baseCreated,
    },
    {
      id: 'do-2',
      profile_id: 'prof-do-2',
      do_code: 'DO-1002',
      branch_area: 'South Zone – Hyderabad',
      is_active: true,
      created_at: baseCreated,
      updated_at: baseCreated,
    },
  ];

  const agents: Agent[] = [
    { id: 'agt-1', profile_id: 'prof-agt-1', do_id: 'do-1', agent_code: 'AGT-2001', territory: 'Indiranagar & Koramangala', is_active: true, created_at: daysAgoISO(85), updated_at: daysAgoISO(85) },
    { id: 'agt-2', profile_id: 'prof-agt-2', do_id: 'do-1', agent_code: 'AGT-2002', territory: 'Whitefield & Marathahalli', is_active: true, created_at: daysAgoISO(80), updated_at: daysAgoISO(80) },
    { id: 'agt-3', profile_id: 'prof-agt-3', do_id: 'do-2', agent_code: 'AGT-3001', territory: 'Banjara Hills & Jubilee', is_active: true, created_at: daysAgoISO(75), updated_at: daysAgoISO(75) },
    { id: 'agt-4', profile_id: 'prof-agt-4', do_id: 'do-2', agent_code: 'AGT-3002', territory: 'Gachibowli & Madhapur', is_active: true, created_at: daysAgoISO(70), updated_at: daysAgoISO(70) },
    { id: 'agt-5', profile_id: 'prof-agt-5', do_id: null, agent_code: 'AGT-9001', territory: 'Direct Corporate Desk', is_active: true, created_at: daysAgoISO(65), updated_at: daysAgoISO(65) },
  ];

  const lead_stages: LeadStage[] = [
    { id: 'stg-new', name: 'New', slug: 'new', description: 'Newly captured customer lead', stage_type: 'open', sort_order: 1, color: '#64748B', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-contacted', name: 'Contacted', slug: 'contacted', description: 'Initial outreach completed', stage_type: 'open', sort_order: 2, color: '#2457A6', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-met', name: 'Met', slug: 'met', description: 'First meeting completed', stage_type: 'open', sort_order: 3, color: '#3B82F6', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-canvassing', name: 'Canvassing', slug: 'canvassing', description: 'Needs analysis in progress', stage_type: 'open', sort_order: 4, color: '#6366F1', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-do-meeting', name: 'DO Meeting', slug: 'do-meeting', description: 'Consultation with Development Officer', stage_type: 'open', sort_order: 5, color: '#D99A32', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-proposal', name: 'Proposal Submitted', slug: 'proposal-submitted', description: 'Proposal shared with customer', stage_type: 'open', sort_order: 6, color: '#0F766E', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-issued', name: 'Policy Issued', slug: 'policy-issued', description: 'Policy issued (Won)', stage_type: 'won', sort_order: 7, color: '#18865A', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'stg-lost', name: 'Lost', slug: 'lost', description: 'Lead closed without issuance', stage_type: 'lost', sort_order: 8, color: '#D34D4D', is_active: true, created_at: baseCreated, updated_at: baseCreated },
  ];

  const products: Product[] = [
    { id: 'prd-1', name: 'Term Protection Plan', description: 'Pure family financial protection plan', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'prd-2', name: 'Whole Life Shield', description: 'Lifelong coverage with structured milestones', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'prd-3', name: 'Endowment Savings Plan', description: 'Balanced long-term savings and protection', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'prd-4', name: 'Child Education Builder', description: 'Goal-focused education savings plan', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'prd-5', name: 'Retirement Annuity Plan', description: 'Post-retirement steady income plan', is_active: true, created_at: baseCreated, updated_at: baseCreated },
  ];

  const lead_sources: LeadSource[] = [
    { id: 'src-1', name: 'Referral', description: 'Referred by customer or contact', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'src-2', name: 'Existing Customer', description: 'Repeat inquiry or upgrade', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'src-3', name: 'Personal Contact', description: 'Network and family acquaintances', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'src-4', name: 'Campaign', description: 'Outreach camp or seminar', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'src-5', name: 'Walk-in', description: 'Direct branch inquiry', is_active: true, created_at: baseCreated, updated_at: baseCreated },
    { id: 'src-6', name: 'Other', description: 'Other channels', is_active: true, created_at: baseCreated, updated_at: baseCreated },
  ];

  const leadDefs: Array<{
    id: string; name: string; mobile: string; area: string; occ: string;
    src: string; prd: string; exp: number; act: number | null; stg: string;
    agt: string; doId: string | null; profId: string; notes: string;
    followOffset: number | null; createdDaysAgo: number; actDaysAgo: number; issuedDaysAgo?: number;
  }> = [
    // DO 1 – Rohit Verma
    { id: 'lead-1', name: 'Rajesh Sharma', mobile: '9880112201', area: 'Indiranagar', occ: 'Software Architect', src: 'src-1', prd: 'prd-1', exp: 65000, act: 62000, stg: 'stg-issued', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Preferred annual payout schedule.', followOffset: null, createdDaysAgo: 18, actDaysAgo: 3, issuedDaysAgo: 3 },
    { id: 'lead-2', name: 'Priya Nair', mobile: '9880112202', area: 'Koramangala', occ: 'Dentist', src: 'src-3', prd: 'prd-4', exp: 80000, act: null, stg: 'stg-proposal', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Child education plan proposal sent; awaiting signature.', followOffset: 0, createdDaysAgo: 12, actDaysAgo: 2 },
    { id: 'lead-3', name: 'Amit Deshmukh', mobile: '9880112203', area: 'HSR Layout', occ: 'Retail Owner', src: 'src-4', prd: 'prd-3', exp: 45000, act: null, stg: 'stg-do-meeting', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Requested joint discussion with DO.', followOffset: 2, createdDaysAgo: 9, actDaysAgo: 1 },
    { id: 'lead-4', name: 'Suresh Gowda', mobile: '9880112204', area: 'Indiranagar', occ: 'Civil Contractor', src: 'src-5', prd: 'prd-2', exp: 95000, act: null, stg: 'stg-canvassing', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'No response since last discussion.', followOffset: -5, createdDaysAgo: 26, actDaysAgo: 19 }, // Stale!
    { id: 'lead-5', name: 'Divya Krishnan', mobile: '9880112205', area: 'Domlur', occ: 'Chartered Accountant', src: 'src-2', prd: 'prd-5', exp: 120000, act: null, stg: 'stg-contacted', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Asked to reconnect this weekend.', followOffset: 0, createdDaysAgo: 4, actDaysAgo: 2 },
    { id: 'lead-6', name: 'Karan Malhotra', mobile: '9880112206', area: 'Koramangala', occ: 'Consultant', src: 'src-1', prd: 'prd-1', exp: 50000, act: null, stg: 'stg-new', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Fresh referral from Rajesh Sharma.', followOffset: 1, createdDaysAgo: 1, actDaysAgo: 1 },
    { id: 'lead-7', name: 'Mahesh Reddy', mobile: '9880112207', area: 'Bellandur', occ: 'Product Manager', src: 'src-3', prd: 'prd-1', exp: 70000, act: 70000, stg: 'stg-issued', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Completed issuance last month.', followOffset: null, createdDaysAgo: 42, actDaysAgo: 35, issuedDaysAgo: 35 },
    { id: 'lead-8', name: 'Sunita Kapoor', mobile: '9880112208', area: 'Jayanagar', occ: 'Teacher', src: 'src-5', prd: 'prd-3', exp: 30000, act: null, stg: 'stg-lost', agt: 'agt-1', doId: 'do-1', profId: 'prof-agt-1', notes: 'Deferred plan indefinitely.', followOffset: null, createdDaysAgo: 45, actDaysAgo: 28 },

    // DO 1 – Ananya Iyer
    { id: 'lead-9', name: 'Raghavendra Bhat', mobile: '9880113301', area: 'Whitefield', occ: 'Tech Lead', src: 'src-1', prd: 'prd-5', exp: 110000, act: 115000, stg: 'stg-issued', agt: 'agt-2', doId: 'do-1', profId: 'prof-agt-2', notes: 'Upgraded annuity option.', followOffset: null, createdDaysAgo: 16, actDaysAgo: 4, issuedDaysAgo: 4 },
    { id: 'lead-10', name: 'Meenakshi Sundaram', mobile: '9880113302', area: 'Marathahalli', occ: 'HR Director', src: 'src-2', prd: 'prd-4', exp: 60000, act: null, stg: 'stg-met', agt: 'agt-2', doId: 'do-1', profId: 'prof-agt-2', notes: 'Interested in 15-year horizon.', followOffset: 3, createdDaysAgo: 8, actDaysAgo: 3 },
    { id: 'lead-11', name: 'Prakash Jain', mobile: '9880113303', area: 'Whitefield', occ: 'Logistics Manager', src: 'src-4', prd: 'prd-2', exp: 55000, act: null, stg: 'stg-contacted', agt: 'agt-2', doId: 'do-1', profId: 'prof-agt-2', notes: 'Awaiting family callback.', followOffset: -3, createdDaysAgo: 24, actDaysAgo: 17 }, // Stale!
    { id: 'lead-12', name: 'Sneha Chatterjee', mobile: '9880113304', area: 'Brookefield', occ: 'UX Designer', src: 'src-3', prd: 'prd-1', exp: 42000, act: null, stg: 'stg-proposal', agt: 'agt-2', doId: 'do-1', profId: 'prof-agt-2', notes: 'Reviewing policy terms.', followOffset: 1, createdDaysAgo: 11, actDaysAgo: 2 },
    { id: 'lead-13', name: 'Deepak Mishra', mobile: '9880113305', area: 'KR Puram', occ: 'Pharmacist', src: 'src-5', prd: 'prd-3', exp: 38000, act: 38000, stg: 'stg-issued', agt: 'agt-2', doId: 'do-1', profId: 'prof-agt-2', notes: 'Issued successfully.', followOffset: null, createdDaysAgo: 68, actDaysAgo: 62, issuedDaysAgo: 62 },

    // DO 2 – Kavita Joshi
    { id: 'lead-14', name: 'Srinivas Rao', mobile: '9849022201', area: 'Banjara Hills', occ: 'Business Owner', src: 'src-1', prd: 'prd-2', exp: 150000, act: 150000, stg: 'stg-issued', agt: 'agt-3', doId: 'do-2', profId: 'prof-agt-3', notes: 'High-value whole life policy issued.', followOffset: null, createdDaysAgo: 15, actDaysAgo: 5, issuedDaysAgo: 5 },
    { id: 'lead-15', name: 'Lakshmi Narayan', mobile: '9849022202', area: 'Jubilee Hills', occ: 'Surgeon', src: 'src-2', prd: 'prd-5', exp: 180000, act: null, stg: 'stg-do-meeting', agt: 'agt-3', doId: 'do-2', profId: 'prof-agt-3', notes: 'DO joint consultation requested.', followOffset: 0, createdDaysAgo: 7, actDaysAgo: 1 },
    { id: 'lead-16', name: 'Harish Varma', mobile: '9849022203', area: 'Somajiguda', occ: 'Bank Manager', src: 'src-3', prd: 'prd-3', exp: 52000, act: null, stg: 'stg-met', agt: 'agt-3', doId: 'do-2', profId: 'prof-agt-3', notes: 'Waiting on salary bonus date.', followOffset: -6, createdDaysAgo: 28, actDaysAgo: 21 }, // Stale!
    { id: 'lead-17', name: 'Anitha Reddy', mobile: '9849022204', area: 'Panjagutta', occ: 'Architect', src: 'src-4', prd: 'prd-4', exp: 65000, act: null, stg: 'stg-new', agt: 'agt-3', doId: 'do-2', profId: 'prof-agt-3', notes: 'Captured at Hyderabad financial camp.', followOffset: 2, createdDaysAgo: 2, actDaysAgo: 2 },

    // DO 2 – Vikram Patel
    { id: 'lead-18', name: 'Nikhil Agarwal', mobile: '9849023301', area: 'Gachibowli', occ: 'Cloud Engineer', src: 'src-1', prd: 'prd-1', exp: 48000, act: null, stg: 'stg-canvassing', agt: 'agt-4', doId: 'do-2', profId: 'prof-agt-4', notes: 'Comparing coverage terms.', followOffset: 4, createdDaysAgo: 6, actDaysAgo: 3 },
    { id: 'lead-19', name: 'Ritu Saxena', mobile: '9849023302', area: 'Madhapur', occ: 'Analytics Lead', src: 'src-3', prd: 'prd-3', exp: 72000, act: 72000, stg: 'stg-issued', agt: 'agt-4', doId: 'do-2', profId: 'prof-agt-4', notes: 'Annual payment confirmed.', followOffset: null, createdDaysAgo: 40, actDaysAgo: 33, issuedDaysAgo: 33 },
    { id: 'lead-20', name: 'Venkatesh Murthy', mobile: '9849023303', area: 'Kondapur', occ: 'Operations Head', src: 'src-5', prd: 'prd-5', exp: 90000, act: null, stg: 'stg-lost', agt: 'agt-4', doId: 'do-2', profId: 'prof-agt-4', notes: 'Relocated abroad.', followOffset: null, createdDaysAgo: 55, actDaysAgo: 40 },

    // Direct Master Admin Agent – Neha Kulkarni
    { id: 'lead-21', name: 'Gautam Banerjee', mobile: '9811033301', area: 'Central Business District', occ: 'CFO', src: 'src-1', prd: 'prd-5', exp: 220000, act: 220000, stg: 'stg-issued', agt: 'agt-5', doId: null, profId: 'prof-agt-5', notes: 'Corporate retirement cover issued.', followOffset: null, createdDaysAgo: 10, actDaysAgo: 2, issuedDaysAgo: 2 },
    { id: 'lead-22', name: 'Pooja Bhandari', mobile: '9811033302', area: 'MG Road', occ: 'Startup Founder', src: 'src-2', prd: 'prd-1', exp: 85000, act: null, stg: 'stg-proposal', agt: 'agt-5', doId: null, profId: 'prof-agt-5', notes: 'Final review in progress.', followOffset: 1, createdDaysAgo: 5, actDaysAgo: 1 },
  ];

  const leads: Lead[] = leadDefs.map((d) => ({
    id: d.id,
    customer_name: d.name,
    mobile: d.mobile,
    area: d.area,
    occupation: d.occ,
    source_id: d.src,
    product_id: d.prd,
    expected_annual_premium: d.exp,
    actual_annual_premium: d.act,
    stage_id: d.stg,
    agent_id: d.agt,
    do_id: d.doId,
    notes: d.notes,
    next_follow_up_date: d.followOffset !== null ? dateOffsetKey(d.followOffset) : null,
    last_activity_at: daysAgoISO(d.actDaysAgo),
    policy_issued_at: d.issuedDaysAgo !== undefined ? daysAgoISO(d.issuedDaysAgo) : null,
    created_by: d.profId,
    created_at: daysAgoISO(d.createdDaysAgo),
    updated_at: daysAgoISO(d.actDaysAgo),
  }));

  const lead_stage_history: LeadStageHistory[] = leads.flatMap((l) => {
    const entries: LeadStageHistory[] = [
      {
        id: `hist-init-${l.id}`,
        lead_id: l.id,
        old_stage_id: null,
        new_stage_id: 'stg-new',
        changed_by: l.created_by,
        note: 'Lead created',
        created_at: l.created_at,
      },
    ];
    if (l.stage_id !== 'stg-new') {
      entries.push({
        id: `hist-cur-${l.id}`,
        lead_id: l.id,
        old_stage_id: 'stg-new',
        new_stage_id: l.stage_id,
        changed_by: l.created_by,
        note: l.actual_annual_premium ? `Policy issued with actual annual premium ₹${l.actual_annual_premium}` : 'Stage progressed',
        created_at: l.last_activity_at,
      });
    }
    return entries;
  });

  const lead_activities: LeadActivity[] = leads.flatMap((l) => {
    const items: LeadActivity[] = [
      {
        id: `act-create-${l.id}`,
        lead_id: l.id,
        activity_type: 'created',
        title: 'Lead created',
        description: `Captured lead for ${l.customer_name} (${l.area}).`,
        metadata: {},
        created_by: l.created_by,
        created_at: l.created_at,
      },
    ];
    if (l.stage_id !== 'stg-new') {
      const stage = lead_stages.find((s) => s.id === l.stage_id);
      items.push({
        id: `act-stg-${l.id}`,
        lead_id: l.id,
        activity_type: 'stage_change',
        title: `Stage changed: New → ${stage?.name ?? 'Updated'}`,
        description: l.notes || `Moved to ${stage?.name ?? 'next stage'}`,
        metadata: {},
        created_by: l.created_by,
        created_at: l.last_activity_at,
      });
    }
    return items;
  });

  const visits: Visit[] = [
    { id: 'vis-1', lead_id: 'lead-1', agent_id: 'agt-1', do_id: 'do-1', visit_date: dateOffsetKey(-5), notes: 'Collected KYC docs and finalized protection terms.', outcome: 'Positive – Ready for issuance', next_follow_up_date: null, created_by: 'prof-agt-1', created_at: daysAgoISO(5) },
    { id: 'vis-2', lead_id: 'lead-2', agent_id: 'agt-1', do_id: 'do-1', visit_date: dateOffsetKey(-2), notes: 'Walked through Child Education Builder options.', outcome: 'Proposal requested', next_follow_up_date: dateOffsetKey(0), created_by: 'prof-agt-1', created_at: daysAgoISO(2) },
    { id: 'vis-3', lead_id: 'lead-9', agent_id: 'agt-2', do_id: 'do-1', visit_date: dateOffsetKey(-6), notes: 'Discussed annuity payout schedule.', outcome: 'Agreed to proceed', next_follow_up_date: null, created_by: 'prof-agt-2', created_at: daysAgoISO(6) },
    { id: 'vis-4', lead_id: 'lead-14', agent_id: 'agt-3', do_id: 'do-2', visit_date: dateOffsetKey(-7), notes: 'Office meeting with customer and spouse.', outcome: 'Documents submitted', next_follow_up_date: null, created_by: 'prof-agt-3', created_at: daysAgoISO(7) },
    { id: 'vis-5', lead_id: 'lead-21', agent_id: 'agt-5', do_id: null, visit_date: dateOffsetKey(-3), notes: 'Executive briefing completed.', outcome: 'Signed proposal', next_follow_up_date: null, created_by: 'prof-agt-5', created_at: daysAgoISO(3) },
  ];

  const follow_ups: FollowUp[] = [
    { id: 'fu-1', lead_id: 'lead-2', agent_id: 'agt-1', do_id: 'do-1', scheduled_date: dateOffsetKey(0), scheduled_time: '11:30', notes: 'Confirm proposal signature.', status: 'pending', completed_at: null, outcome: null, created_by: 'prof-agt-1', created_at: daysAgoISO(2), updated_at: daysAgoISO(2) },
    { id: 'fu-2', lead_id: 'lead-5', agent_id: 'agt-1', do_id: 'do-1', scheduled_date: dateOffsetKey(0), scheduled_time: '16:00', notes: 'Share retirement plan summary.', status: 'pending', completed_at: null, outcome: null, created_by: 'prof-agt-1', created_at: daysAgoISO(2), updated_at: daysAgoISO(2) },
    { id: 'fu-3', lead_id: 'lead-4', agent_id: 'agt-1', do_id: 'do-1', scheduled_date: dateOffsetKey(-5), scheduled_time: '10:30', notes: 'Overdue check-in call.', status: 'pending', completed_at: null, outcome: null, created_by: 'prof-agt-1', created_at: daysAgoISO(19), updated_at: daysAgoISO(19) },
    { id: 'fu-4', lead_id: 'lead-6', agent_id: 'agt-1', do_id: 'do-1', scheduled_date: dateOffsetKey(2), scheduled_time: '14:00', notes: 'Introductory discovery call.', status: 'pending', completed_at: null, outcome: null, created_by: 'prof-agt-1', created_at: daysAgoISO(1), updated_at: daysAgoISO(1) },
    { id: 'fu-5', lead_id: 'lead-1', agent_id: 'agt-1', do_id: 'do-1', scheduled_date: dateOffsetKey(-4), scheduled_time: '15:00', notes: 'Thank-you call after issuance.', status: 'completed', completed_at: daysAgoISO(3), outcome: 'Customer satisfied; gave referral.', created_by: 'prof-agt-1', created_at: daysAgoISO(5), updated_at: daysAgoISO(3) },
    { id: 'fu-6', lead_id: 'lead-15', agent_id: 'agt-3', do_id: 'do-2', scheduled_date: dateOffsetKey(0), scheduled_time: '17:00', notes: 'Confirm DO meeting slot.', status: 'pending', completed_at: null, outcome: null, created_by: 'prof-agt-3', created_at: daysAgoISO(1), updated_at: daysAgoISO(1) },
    { id: 'fu-7', lead_id: 'lead-16', agent_id: 'agt-3', do_id: 'do-2', scheduled_date: dateOffsetKey(-6), scheduled_time: '12:00', notes: 'Reconnect post bonus payout.', status: 'pending', completed_at: null, outcome: null, created_by: 'prof-agt-3', created_at: daysAgoISO(21), updated_at: daysAgoISO(21) },
  ];

  const meetings: Meeting[] = [
    {
      id: 'mtg-1',
      lead_id: 'lead-3',
      requested_by_agent_id: 'agt-1',
      recipient_role: 'do_admin',
      recipient_profile_id: 'prof-do-1',
      do_id: 'do-1',
      meeting_date: dateOffsetKey(2),
      meeting_time: '15:00',
      reason: 'Joint customer pitch for Endowment Savings Plan',
      notes: 'Customer wants DO input on coverage tenure.',
      status: 'pending',
      response_reason: null,
      rescheduled_date: null,
      rescheduled_time: null,
      outcome: null,
      completed_at: null,
      created_at: daysAgoISO(1),
      updated_at: daysAgoISO(1),
    },
    {
      id: 'mtg-2',
      lead_id: 'lead-15',
      requested_by_agent_id: 'agt-3',
      recipient_role: 'do_admin',
      recipient_profile_id: 'prof-do-2',
      do_id: 'do-2',
      meeting_date: dateOffsetKey(1),
      meeting_time: '11:00',
      reason: 'High-value retirement annuity consultation',
      notes: 'Client available at Jubilee Hills office.',
      status: 'pending',
      response_reason: null,
      rescheduled_date: null,
      rescheduled_time: null,
      outcome: null,
      completed_at: null,
      created_at: daysAgoISO(1),
      updated_at: daysAgoISO(1),
    },
    {
      id: 'mtg-3',
      lead_id: 'lead-1',
      requested_by_agent_id: 'agt-1',
      recipient_role: 'do_admin',
      recipient_profile_id: 'prof-do-1',
      do_id: 'do-1',
      meeting_date: dateOffsetKey(-6),
      meeting_time: '16:30',
      reason: 'Closing review for Term Protection Plan',
      notes: 'All KYC prepared.',
      status: 'completed',
      response_reason: null,
      rescheduled_date: null,
      rescheduled_time: null,
      outcome: 'Approved and moved to Policy Issued.',
      completed_at: daysAgoISO(6),
      created_at: daysAgoISO(8),
      updated_at: daysAgoISO(6),
    },
    {
      id: 'mtg-4',
      lead_id: 'lead-12',
      requested_by_agent_id: 'agt-2',
      recipient_role: 'do_admin',
      recipient_profile_id: 'prof-do-1',
      do_id: 'do-1',
      meeting_date: dateOffsetKey(3),
      meeting_time: '10:30',
      reason: 'Proposal walkthrough with customer',
      notes: 'Needs quick call prior to joining.',
      status: 'accepted',
      response_reason: 'Confirmed slot.',
      rescheduled_date: null,
      rescheduled_time: null,
      outcome: null,
      completed_at: null,
      created_at: daysAgoISO(2),
      updated_at: daysAgoISO(1),
    },
    {
      id: 'mtg-5',
      lead_id: 'lead-22',
      requested_by_agent_id: 'agt-5',
      recipient_role: 'master_admin',
      recipient_profile_id: 'prof-owner',
      do_id: null,
      meeting_date: dateOffsetKey(2),
      meeting_time: '14:00',
      reason: 'Executive sign-off on corporate protection inquiry',
      notes: 'Startup founder prefers virtual briefing.',
      status: 'pending',
      response_reason: null,
      rescheduled_date: null,
      rescheduled_time: null,
      outcome: null,
      completed_at: null,
      created_at: daysAgoISO(1),
      updated_at: daysAgoISO(1),
    },
  ];

  const monthly_targets: MonthlyTarget[] = [
    { id: 'tgt-1', agent_id: 'agt-1', do_id: 'do-1', month_year: curMonth, leads_target: 10, meetings_target: 5, policies_target: 4, premium_target: 250000, set_by: 'prof-do-1', created_at: daysAgoISO(15), updated_at: daysAgoISO(15) },
    { id: 'tgt-2', agent_id: 'agt-2', do_id: 'do-1', month_year: curMonth, leads_target: 8, meetings_target: 4, policies_target: 3, premium_target: 200000, set_by: 'prof-do-1', created_at: daysAgoISO(15), updated_at: daysAgoISO(15) },
    { id: 'tgt-3', agent_id: 'agt-3', do_id: 'do-2', month_year: curMonth, leads_target: 10, meetings_target: 5, policies_target: 4, premium_target: 300000, set_by: 'prof-do-2', created_at: daysAgoISO(15), updated_at: daysAgoISO(15) },
    { id: 'tgt-4', agent_id: 'agt-4', do_id: 'do-2', month_year: curMonth, leads_target: 8, meetings_target: 4, policies_target: 2, premium_target: 150000, set_by: 'prof-do-2', created_at: daysAgoISO(15), updated_at: daysAgoISO(15) },
    { id: 'tgt-5', agent_id: 'agt-5', do_id: null, month_year: curMonth, leads_target: 6, meetings_target: 4, policies_target: 2, premium_target: 350000, set_by: 'prof-owner', created_at: daysAgoISO(15), updated_at: daysAgoISO(15) },
    { id: 'tgt-6', agent_id: 'agt-1', do_id: 'do-1', month_year: prevMonth, leads_target: 8, meetings_target: 4, policies_target: 2, premium_target: 150000, set_by: 'prof-do-1', created_at: daysAgoISO(45), updated_at: daysAgoISO(45) },
    { id: 'tgt-7', agent_id: 'agt-2', do_id: 'do-1', month_year: twoMonthsAgo, leads_target: 8, meetings_target: 4, policies_target: 2, premium_target: 120000, set_by: 'prof-do-1', created_at: daysAgoISO(75), updated_at: daysAgoISO(75) },
    { id: 'tgt-8', agent_id: 'agt-3', do_id: 'do-2', month_year: threeMonthsAgo, leads_target: 8, meetings_target: 4, policies_target: 2, premium_target: 180000, set_by: 'prof-do-2', created_at: daysAgoISO(100), updated_at: daysAgoISO(100) },
  ];

  // Ensure current month matches key cleanly
  void getISTMonthKey();

  const notifications: NotificationItem[] = [
    { id: 'not-1', user_id: 'prof-owner', title: 'Pending Meeting Request', message: 'Neha Kulkarni requested an executive briefing for Pooja Bhandari.', type: 'meeting', related_entity: 'meeting', related_id: 'mtg-5', is_read: false, created_at: daysAgoISO(1) },
    { id: 'not-2', user_id: 'prof-do-1', title: 'Pending Meeting Request', message: 'Rohit Verma requested a joint DO meeting for Amit Deshmukh.', type: 'meeting', related_entity: 'meeting', related_id: 'mtg-1', is_read: false, created_at: daysAgoISO(1) },
    { id: 'not-3', user_id: 'prof-do-1', title: 'Stale Lead Alert', message: '2 leads in your team have had no activity for 14+ days.', type: 'warning', related_entity: 'stale_leads', related_id: null, is_read: false, created_at: daysAgoISO(0) },
    { id: 'not-4', user_id: 'prof-do-2', title: 'Pending Meeting Request', message: 'Kavita Joshi requested a DO consultation for Lakshmi Narayan.', type: 'meeting', related_entity: 'meeting', related_id: 'mtg-2', is_read: false, created_at: daysAgoISO(1) },
    { id: 'not-5', user_id: 'prof-agt-1', title: 'Follow-ups Due Today', message: 'You have 2 customer follow-ups scheduled for today.', type: 'lead', related_entity: 'follow_ups', related_id: null, is_read: false, created_at: daysAgoISO(0) },
    { id: 'not-6', user_id: 'prof-agt-1', title: 'Policy Target Update', message: 'You are at 25% of your monthly issued policy target (1 / 4).', type: 'target', related_entity: 'performance', related_id: null, is_read: true, created_at: daysAgoISO(2) },
  ];

  return {
    profiles,
    passwords,
    development_officers,
    agents,
    lead_stages,
    products,
    lead_sources,
    leads,
    lead_stage_history,
    lead_activities,
    visits,
    follow_ups,
    meetings,
    monthly_targets,
    notifications,
  };
}

export function loadDemoDb(): DemoDatabase {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (!raw) {
      const fresh = createSeedDemoDatabase();
      saveDemoDb(fresh);
      return fresh;
    }
    return JSON.parse(raw) as DemoDatabase;
  } catch {
    const fresh = createSeedDemoDatabase();
    saveDemoDb(fresh);
    return fresh;
  }
}

export function saveDemoDb(db: DemoDatabase): void {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
}

export function resetDemoDb(): DemoDatabase {
  const fresh = createSeedDemoDatabase();
  saveDemoDb(fresh);
  return fresh;
}

export function getDemoSessionProfileId(): string | null {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setDemoSessionProfileId(profileId: string | null): void {
  if (profileId) {
    localStorage.setItem(DEMO_SESSION_KEY, profileId);
  } else {
    localStorage.removeItem(DEMO_SESSION_KEY);
  }
}
