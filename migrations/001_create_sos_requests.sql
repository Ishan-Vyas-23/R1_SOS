-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 001: Create sos_requests table
-- R1 Super App — SOS Service
-- ─────────────────────────────────────────────────────────────────────────────

-- Emergency type enum
DO $$ BEGIN
  CREATE TYPE emergency_type_enum AS ENUM (
    'MEDICAL',
    'SECURITY',
    'WOMAN_SAFETY',
    'LOST_CHILD',
    'FIRE',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- SOS status enum
DO $$ BEGIN
  CREATE TYPE sos_status_enum AS ENUM (
    'OPEN',
    'ACKNOWLEDGED',
    'IN_PROGRESS',
    'RESOLVED',
    'CANCELLED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Main SOS requests table
CREATE TABLE IF NOT EXISTS sos_requests (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Passenger identity (from JWT at request time)
  passenger_id       UUID        NOT NULL,
  passenger_name     VARCHAR(255),
  passenger_phone    VARCHAR(20),

  -- Location context
  station_code       VARCHAR(10),
  platform_number    VARCHAR(5),

  -- Emergency details
  emergency_type     emergency_type_enum NOT NULL,
  description        TEXT,

  -- Lifecycle
  status             sos_status_enum NOT NULL DEFAULT 'OPEN',

  -- Staff assignment (populated on ACKNOWLEDGE)
  assigned_staff_id   UUID,
  assigned_staff_name VARCHAR(255),

  -- Timestamps
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at        TIMESTAMPTZ,
  cancelled_at       TIMESTAMPTZ
);

-- Indexes for the most common query patterns
CREATE INDEX IF NOT EXISTS idx_sos_requests_passenger_id
  ON sos_requests (passenger_id);

CREATE INDEX IF NOT EXISTS idx_sos_requests_status
  ON sos_requests (status);

CREATE INDEX IF NOT EXISTS idx_sos_requests_created_at
  ON sos_requests (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sos_requests_status_created
  ON sos_requests (status, created_at ASC);
