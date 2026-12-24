import { loadDemoDb, saveDemoDb } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthUserContext,
  LeadSource,
  LeadStage,
  Product,
  StageType,
} from '../types';
import { generateId, slugify } from '../utils/formatters';

function assertMasterAdmin(ctx: AuthUserContext): void {
  if (ctx.profile.role !== 'master_admin') {
    throw new Error('Forbidden: Only Master Admin can modify configuration.');
  }
}

/* ---------- STAGES ---------- */
export async function getStages(): Promise<LeadStage[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...loadDemoDb().lead_stages].sort((a, b) => a.sort_order - b.sort_order);
  }
  const { data, error } = await supabase
    .from('lead_stages')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as LeadStage[];
}

export async function saveStage(
  ctx: AuthUserContext,
  payload: {
    id?: string;
    name: string;
    description: string;
    stage_type: StageType;
    color: string;
    sort_order: number;
    is_active: boolean;
  }
): Promise<LeadStage> {
  assertMasterAdmin(ctx);
  const name = payload.name.trim();
  if (name.length < 2) throw new Error('Stage name must be at least 2 characters.');
  const slug = slugify(name);

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const now = new Date().toISOString();
    if (payload.id) {
      const idx = db.lead_stages.findIndex((s) => s.id === payload.id);
      if (idx === -1) throw new Error('Stage not found.');
      const dup = db.lead_stages.some((s) => s.id !== payload.id && s.name.toLowerCase() === name.toLowerCase());
      if (dup) throw new Error('A stage with that name already exists.');
      db.lead_stages[idx] = { ...db.lead_stages[idx], name, slug, description: payload.description.trim(), stage_type: payload.stage_type, color: payload.color, sort_order: payload.sort_order, is_active: payload.is_active, updated_at: now };
      saveDemoDb(db);
      return db.lead_stages[idx];
    }
    const dup = db.lead_stages.some((s) => s.name.toLowerCase() === name.toLowerCase());
    if (dup) throw new Error('A stage with that name already exists.');
    const created: LeadStage = {
      id: `stg-${generateId('stg')}`,
      name,
      slug,
      description: payload.description.trim(),
      stage_type: payload.stage_type,
      color: payload.color,
      sort_order: payload.sort_order,
      is_active: payload.is_active,
      created_at: now,
      updated_at: now,
    };
    db.lead_stages.push(created);
    saveDemoDb(db);
    return created;
  }

  if (payload.id) {
    const { data, error } = await supabase
      .from('lead_stages')
      .update({
        name,
        slug,
        description: payload.description.trim(),
        stage_type: payload.stage_type,
        color: payload.color,
        sort_order: payload.sort_order,
        is_active: payload.is_active,
      })
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as LeadStage;
  }

  const { data, error } = await supabase
    .from('lead_stages')
    .insert({
      name,
      slug,
      description: payload.description.trim(),
      stage_type: payload.stage_type,
      color: payload.color,
      sort_order: payload.sort_order,
      is_active: payload.is_active,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as LeadStage;
}

export async function reorderStages(ctx: AuthUserContext, orderedIds: string[]): Promise<void> {
  assertMasterAdmin(ctx);
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    orderedIds.forEach((id, index) => {
      const stg = db.lead_stages.find((s) => s.id === id);
      if (stg) {
        stg.sort_order = index + 1;
        stg.updated_at = new Date().toISOString();
      }
    });
    saveDemoDb(db);
    return;
  }
  await Promise.all(
    orderedIds.map((id, idx) =>
      supabase!.from('lead_stages').update({ sort_order: idx + 1 }).eq('id', id)
    )
  );
}

export async function deleteStageIfUnused(ctx: AuthUserContext, stageId: string): Promise<void> {
  assertMasterAdmin(ctx);
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const inUse =
      db.leads.some((l) => l.stage_id === stageId) ||
      db.lead_stage_history.some((h) => h.old_stage_id === stageId || h.new_stage_id === stageId);
    if (inUse) {
      throw new Error('Cannot delete a stage that is in use by leads or stage history. Deactivate it instead.');
    }
    db.lead_stages = db.lead_stages.filter((s) => s.id !== stageId);
    saveDemoDb(db);
    return;
  }
  const { count: leadCount } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .eq('stage_id', stageId);
  const { count: histCount } = await supabase
    .from('lead_stage_history')
    .select('id', { count: 'exact', head: true })
    .or(`old_stage_id.eq.${stageId},new_stage_id.eq.${stageId}`);
  if ((leadCount ?? 0) > 0 || (histCount ?? 0) > 0) {
    throw new Error('Cannot delete a stage that is in use by leads or history. Deactivate it instead.');
  }
  const { error } = await supabase.from('lead_stages').delete().eq('id', stageId);
  if (error) throw new Error(error.message);
}

/* ---------- PRODUCTS ---------- */
export async function getProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...loadDemoDb().products].sort((a, b) => a.name.localeCompare(b.name));
  }
  const { data, error } = await supabase.from('products').select('*').order('name');
  if (error) throw new Error(error.message);
  return (data ?? []) as Product[];
}

export async function saveProduct(
  ctx: AuthUserContext,
  payload: { id?: string; name: string; description: string; is_active: boolean }
): Promise<Product> {
  assertMasterAdmin(ctx);
  const name = payload.name.trim();
  if (name.length < 2) throw new Error('Product name must be at least 2 characters.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const now = new Date().toISOString();
    if (payload.id) {
      const idx = db.products.findIndex((p) => p.id === payload.id);
      if (idx === -1) throw new Error('Product not found.');
      if (db.products.some((p) => p.id !== payload.id && p.name.toLowerCase() === name.toLowerCase())) {
        throw new Error('A product with that name already exists.');
      }
      db.products[idx] = { ...db.products[idx], name, description: payload.description.trim(), is_active: payload.is_active, updated_at: now };
      saveDemoDb(db);
      return db.products[idx];
    }
    if (db.products.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('A product with that name already exists.');
    }
    const created: Product = {
      id: `prd-${generateId('prd')}`,
      name,
      description: payload.description.trim(),
      is_active: payload.is_active,
      created_at: now,
      updated_at: now,
    };
    db.products.push(created);
    saveDemoDb(db);
    return created;
  }

  if (payload.id) {
    const { data, error } = await supabase
      .from('products')
      .update({ name, description: payload.description.trim(), is_active: payload.is_active })
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Product;
  }
  const { data, error } = await supabase
    .from('products')
    .insert({ name, description: payload.description.trim(), is_active: payload.is_active })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Product;
}

/* ---------- LEAD SOURCES ---------- */
export async function getLeadSources(): Promise<LeadSource[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...loadDemoDb().lead_sources].sort((a, b) => a.name.localeCompare(b.name));
  }
  const { data, error } = await supabase.from('lead_sources').select('*').order('name');
  if (error) throw new Error(error.message);
  return (data ?? []) as LeadSource[];
}

export async function saveLeadSource(
  ctx: AuthUserContext,
  payload: { id?: string; name: string; description: string; is_active: boolean }
): Promise<LeadSource> {
  assertMasterAdmin(ctx);
  const name = payload.name.trim();
  if (name.length < 2) throw new Error('Source name must be at least 2 characters.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const now = new Date().toISOString();
    if (payload.id) {
      const idx = db.lead_sources.findIndex((s) => s.id === payload.id);
      if (idx === -1) throw new Error('Lead source not found.');
      if (db.lead_sources.some((s) => s.id !== payload.id && s.name.toLowerCase() === name.toLowerCase())) {
        throw new Error('A lead source with that name already exists.');
      }
      db.lead_sources[idx] = { ...db.lead_sources[idx], name, description: payload.description.trim(), is_active: payload.is_active, updated_at: now };
      saveDemoDb(db);
      return db.lead_sources[idx];
    }
    if (db.lead_sources.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('A lead source with that name already exists.');
    }
    const created: LeadSource = {
      id: `src-${generateId('src')}`,
      name,
      description: payload.description.trim(),
      is_active: payload.is_active,
      created_at: now,
      updated_at: now,
    };
    db.lead_sources.push(created);
    saveDemoDb(db);
    return created;
  }

  if (payload.id) {
    const { data, error } = await supabase
      .from('lead_sources')
      .update({ name, description: payload.description.trim(), is_active: payload.is_active })
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as LeadSource;
  }
  const { data, error } = await supabase
    .from('lead_sources')
    .insert({ name, description: payload.description.trim(), is_active: payload.is_active })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as LeadSource;
}
