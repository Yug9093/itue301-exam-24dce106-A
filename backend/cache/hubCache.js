const NodeCache = require('node-cache');

// Shared in-memory cache with 60-second TTL for hub listings
const hubCache = new NodeCache({ stdTTL: 60 });

const HUBS_CACHE_KEY = 'hubs:all';

module.exports = {
  hubCache,
  HUBS_CACHE_KEY,
};
