'use strict';

// Provide the minimum env vars needed for app.js to boot without a .env file.
// These must match what auth.middleware.js uses to verify tokens in tests.
process.env.PORT = '4003';
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'r1_sos_test';
process.env.DB_USER = 'postgres';
process.env.DB_PASSWORD = 'test';
process.env.JWT_SECRET = 'test_secret';
process.env.JWT_ISSUER = 'r1-auth-service';
process.env.SERVICE_NAME = 'sos-service-test';
