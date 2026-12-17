-- Restrict direct Data API access to the Engineering SST tables.
-- RLS and SECURITY DEFINER RPCs remain the authorization boundary for users;
-- service_role grants are intentionally untouched.
begin;

revoke all privileges on table
  public.engineering_service_categories,
  public.engineering_services,
  public.engineering_templates,
  public.engineering_template_versions,
  public.engineering_proposal_counters,
  public.engineering_proposals,
  public.engineering_proposal_items,
  public.engineering_proposal_sections,
  public.engineering_proposal_schedules,
  public.engineering_proposal_terms,
  public.engineering_proposal_responsibles,
  public.engineering_proposal_signatures,
  public.engineering_proposal_revisions,
  public.engineering_proposal_events,
  public.engineering_settings
from public, anon;

-- The UI reads catalog, proposal and history rows directly. Writes to proposals
-- remain exclusively through the existing SECURITY DEFINER RPCs.
revoke insert, update, delete, truncate, references, trigger
on table
  public.engineering_service_categories,
  public.engineering_services,
  public.engineering_templates,
  public.engineering_template_versions,
  public.engineering_proposals,
  public.engineering_proposal_items,
  public.engineering_proposal_sections,
  public.engineering_proposal_schedules,
  public.engineering_proposal_terms,
  public.engineering_proposal_responsibles,
  public.engineering_proposal_signatures,
  public.engineering_proposal_revisions,
  public.engineering_proposal_events,
  public.engineering_settings
from authenticated;

grant select on table
  public.engineering_service_categories,
  public.engineering_services,
  public.engineering_templates,
  public.engineering_template_versions,
  public.engineering_proposals,
  public.engineering_proposal_items,
  public.engineering_proposal_sections,
  public.engineering_proposal_schedules,
  public.engineering_proposal_terms,
  public.engineering_proposal_responsibles,
  public.engineering_proposal_signatures,
  public.engineering_proposal_revisions,
  public.engineering_proposal_events,
  public.engineering_settings
to authenticated;

revoke all privileges on table public.engineering_proposal_counters from authenticated;

commit;
