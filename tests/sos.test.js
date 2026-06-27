'use strict';

/**
 * SOS Service — Integration Tests
 *
 * Tests run against the Express app directly via supertest.
 * No live database is required — all DB calls are mocked via jest.mock().
 *
 * Coverage:
 *  - POST   /api/sos                  (create)
 *  - GET    /api/sos/my-requests      (passenger history)
 *  - GET    /api/sos/:id              (single request)
 *  - PATCH  /api/sos/:id/cancel       (passenger cancel)
 *  - GET    /api/sos/open             (authority queue)
 *  - GET    /api/sos/all              (authority full list)
 *  - PATCH  /api/sos/:id/acknowledge  (authority acknowledge)
 *  - PATCH  /api/sos/:id/status       (authority status update)
 *  - PATCH  /api/sos/:id/resolve      (authority resolve)
 *  - Status transition guard          (invalid transition → 409)
 *  - Role guard                       (tourist hitting authority route → 403)
 *  - Auth guard                       (no token → 401)
 */

const request = require('supertest');
const jwt = require('jsonwebtoken');

// ── Mock the DB pool so tests never need a real PostgreSQL ────────────────────
jest.mock('../src/config/db', () => ({
  pool: { query: jest.fn() },
  checkDbConnection: jest.fn().mockResolvedValue(true),
}));

const app = require('../src/app');
const { pool } = require('../src/config/db');

// ── JWT helpers ───────────────────────────────────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret';
const JWT_ISSUER = process.env.JWT_ISSUER || 'r1-auth-service';

const makeToken = (overrides = {}) =>
  jwt.sign(
    {
      sub: 'user-uuid-001',
      name: 'Test User',
      phone: '9999999999',
      role: 'TOURIST',
      ...overrides,
    },
    JWT_SECRET,
    { issuer: JWT_ISSUER, expiresIn: '1h' }
  );

const touristToken = makeToken({ role: 'TOURIST', sub: 'passenger-uuid-001' });
const staffToken = makeToken({ role: 'STATION_STAFF', sub: 'staff-uuid-001', name: 'Staff One' });
const rpfToken = makeToken({ role: 'RPF', sub: 'rpf-uuid-001' });

// ── Fixtures ──────────────────────────────────────────────────────────────────
const openRequest = {
  id: 'sos-uuid-001',
  passenger_id: 'passenger-uuid-001',
  passenger_name: 'Test User',
  passenger_phone: '9999999999',
  station_code: 'ADI',
  platform_number: '3',
  emergency_type: 'MEDICAL',
  description: 'Feeling unwell',
  status: 'OPEN',
  assigned_staff_id: null,
  assigned_staff_name: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  resolved_at: null,
  cancelled_at: null,
};

const acknowledgedRequest = { ...openRequest, status: 'ACKNOWLEDGED', assigned_staff_id: 'staff-uuid-001' };
const inProgressRequest = { ...openRequest, status: 'IN_PROGRESS' };
const resolvedRequest = { ...openRequest, status: 'RESOLVED', resolved_at: new Date().toISOString() };
const cancelledRequest = { ...openRequest, status: 'CANCELLED', cancelled_at: new Date().toISOString() };
const auditRow = { id: 'audit-uuid-001', request_id: 'sos-uuid-001', action: 'CREATED' };

beforeEach(() => {
  jest.clearAllMocks();
});

// ─────────────────────────────────────────────────────────────────────────────
// AUTH GUARD
// ─────────────────────────────────────────────────────────────────────────────
describe('Auth guard', () => {
  it('returns 401 when no token is provided', async () => {
    const res = await request(app).post('/api/sos').send({ emergency_type: 'MEDICAL' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 401 for an expired/invalid token', async () => {
    const res = await request(app)
      .post('/api/sos')
      .set('Authorization', 'Bearer invalid.token.here')
      .send({ emergency_type: 'MEDICAL' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ROLE GUARD
// ─────────────────────────────────────────────────────────────────────────────
describe('Role guard', () => {
  it('returns 403 when a TOURIST hits an authority-only route (GET /open)', async () => {
    const res = await request(app)
      .get('/api/sos/open')
      .set('Authorization', `Bearer ${touristToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('returns 403 when STATION_STAFF tries to create an SOS (TOURIST only)', async () => {
    const res = await request(app)
      .post('/api/sos')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ emergency_type: 'FIRE' });
    expect(res.status).toBe(403);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/sos — create
// ─────────────────────────────────────────────────────────────────────────────
describe('POST /api/sos', () => {
  it('creates an SOS request and returns 201', async () => {
    // createRequest insert + audit insert
    pool.query
      .mockResolvedValueOnce({ rows: [openRequest] })  // INSERT sos_requests
      .mockResolvedValueOnce({ rows: [auditRow] });     // INSERT audit

    const res = await request(app)
      .post('/api/sos')
      .set('Authorization', `Bearer ${touristToken}`)
      .send({
        emergency_type: 'MEDICAL',
        station_code: 'ADI',
        platform_number: '3',
        description: 'Feeling unwell',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.emergency_type).toBe('MEDICAL');
    expect(res.body.data.status).toBe('OPEN');
  });

  it('returns 400 when emergency_type is missing', async () => {
    const res = await request(app)
      .post('/api/sos')
      .set('Authorization', `Bearer ${touristToken}`)
      .send({ description: 'No type given' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.details[0].field).toBe('emergency_type');
  });

  it('returns 400 for an invalid emergency_type value', async () => {
    const res = await request(app)
      .post('/api/sos')
      .set('Authorization', `Bearer ${touristToken}`)
      .send({ emergency_type: 'EARTHQUAKE' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/sos/my-requests
// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/sos/my-requests', () => {
  it('returns the passenger their own requests', async () => {
    pool.query.mockResolvedValueOnce({ rows: [openRequest] });

    const res = await request(app)
      .get('/api/sos/my-requests')
      .set('Authorization', `Bearer ${touristToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data[0].passenger_id).toBe('passenger-uuid-001');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/sos/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/sos/:id', () => {
  it('allows a passenger to fetch their own request', async () => {
    pool.query.mockResolvedValueOnce({ rows: [openRequest] });

    const res = await request(app)
      .get('/api/sos/sos-uuid-001')
      .set('Authorization', `Bearer ${touristToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe('sos-uuid-001');
  });

  it('returns 403 when a passenger tries to fetch another passenger\'s request', async () => {
    const otherRequest = { ...openRequest, passenger_id: 'someone-else-uuid' };
    pool.query.mockResolvedValueOnce({ rows: [otherRequest] });

    const res = await request(app)
      .get('/api/sos/sos-uuid-001')
      .set('Authorization', `Bearer ${touristToken}`);

    expect(res.status).toBe(403);
  });

  it('allows authority to fetch any request', async () => {
    const otherRequest = { ...openRequest, passenger_id: 'someone-else-uuid' };
    pool.query.mockResolvedValueOnce({ rows: [otherRequest] });

    const res = await request(app)
      .get('/api/sos/sos-uuid-001')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
  });

  it('returns 404 for a non-existent ID', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .get('/api/sos/non-existent-id')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/sos/:id/cancel
// ─────────────────────────────────────────────────────────────────────────────
describe('PATCH /api/sos/:id/cancel', () => {
  it('allows a passenger to cancel their own OPEN request', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [openRequest] })       // findById
      .mockResolvedValueOnce({ rows: [cancelledRequest] })  // updateStatus
      .mockResolvedValueOnce({ rows: [auditRow] });          // insertAudit

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/cancel')
      .set('Authorization', `Bearer ${touristToken}`)
      .send({ note: 'False alarm' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
  });

  it('returns 409 when trying to cancel an already RESOLVED request', async () => {
    pool.query.mockResolvedValueOnce({ rows: [resolvedRequest] });

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/cancel')
      .set('Authorization', `Bearer ${touristToken}`)
      .send({});

    expect(res.status).toBe(409);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/sos/open
// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/sos/open', () => {
  it('returns open requests for authority roles', async () => {
    pool.query.mockResolvedValueOnce({ rows: [openRequest] });

    const res = await request(app)
      .get('/api/sos/open')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data[0].status).toBe('OPEN');
  });

  it('works for RPF role too', async () => {
    pool.query.mockResolvedValueOnce({ rows: [openRequest] });

    const res = await request(app)
      .get('/api/sos/open')
      .set('Authorization', `Bearer ${rpfToken}`);

    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/sos/all
// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/sos/all', () => {
  it('returns all requests for authority', async () => {
    pool.query.mockResolvedValueOnce({ rows: [openRequest, resolvedRequest] });

    const res = await request(app)
      .get('/api/sos/all')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/sos/:id/acknowledge
// ─────────────────────────────────────────────────────────────────────────────
describe('PATCH /api/sos/:id/acknowledge', () => {
  it('acknowledges an OPEN request and assigns the staff member', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [openRequest] })            // findById
      .mockResolvedValueOnce({ rows: [acknowledgedRequest] })    // updateStatus
      .mockResolvedValueOnce({ rows: [auditRow] });               // insertAudit

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/acknowledge')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ note: 'On my way' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ACKNOWLEDGED');
    expect(res.body.data.assigned_staff_id).toBe('staff-uuid-001');
  });

  it('returns 409 when acknowledging an already ACKNOWLEDGED request', async () => {
    pool.query.mockResolvedValueOnce({ rows: [acknowledgedRequest] });

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/acknowledge')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({});

    expect(res.status).toBe(409);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/sos/:id/status
// ─────────────────────────────────────────────────────────────────────────────
describe('PATCH /api/sos/:id/status', () => {
  it('moves an ACKNOWLEDGED request to IN_PROGRESS', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [acknowledgedRequest] })  // findById
      .mockResolvedValueOnce({ rows: [inProgressRequest] })    // updateStatus
      .mockResolvedValueOnce({ rows: [auditRow] });              // insertAudit

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/status')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'IN_PROGRESS', note: 'Dispatched to platform 3' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('IN_PROGRESS');
  });

  it('returns 409 for an invalid transition (OPEN → RESOLVED)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [openRequest] });

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/status')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'RESOLVED' });

    expect(res.status).toBe(409);
  });

  it('returns 400 when status field is missing from body', async () => {
    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/status')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({});

    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/sos/:id/resolve
// ─────────────────────────────────────────────────────────────────────────────
describe('PATCH /api/sos/:id/resolve', () => {
  it('resolves an IN_PROGRESS request', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [inProgressRequest] })  // findById
      .mockResolvedValueOnce({ rows: [resolvedRequest] })    // updateStatus
      .mockResolvedValueOnce({ rows: [auditRow] });            // insertAudit

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/resolve')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ note: 'Passenger assisted, situation under control' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('RESOLVED');
  });

  it('returns 409 when trying to resolve a CANCELLED request', async () => {
    pool.query.mockResolvedValueOnce({ rows: [cancelledRequest] });

    const res = await request(app)
      .patch('/api/sos/sos-uuid-001/resolve')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({});

    expect(res.status).toBe(409);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Health check
// ─────────────────────────────────────────────────────────────────────────────
describe('GET /health', () => {
  it('returns 200 with db connected', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});
