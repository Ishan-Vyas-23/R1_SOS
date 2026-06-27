-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 002: Create sos_request_audit table
-- R1 Super App — SOS Service
-- ─────────────────────────────────────────────────────────────────────────────

-- Append-only audit log for every status transition and major action.
-- Rows are never updated or deleted — only inserted.
CREATE TABLE IF NOT EXISTS sos_request_audit (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Link back to the SOS request
  request_id    UUID        NOT NULL
                  REFERENCES sos_requests(id) ON DELETE CASCADE,

  -- What happened (e.g. CREATED, ACKNOWLEDGED, STATUS_CHANGED_TO_IN_PROGRESS, RESOLVED)
  action        VARCHAR(100) NOT NULL,

  -- Who performed the action (passenger or staff UUID from JWT)
  performed_by  UUID        NOT NULL,

  -- Snapshot of status before and after the action
  old_status    VARCHAR(50),
  new_status    VARCHAR(50),

  -- Optional free-text note from the actor
  note          TEXT,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookup of the full audit trail for a given request
CREATE INDEX IF NOT EXISTS idx_sos_audit_request_id
  ON sos_request_audit (request_id, created_at ASC);
