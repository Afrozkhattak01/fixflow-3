// Test-only configuration (the real secret comes from .env in normal runs).
process.env.JWT_SECRET = 'test-only-secret-for-jest-0123456789';
process.env.JWT_EXPIRES_IN = '1h';
process.env.SEED_ON_START = 'false'; // tests seed explicitly
