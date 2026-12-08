const EventEmitter = require('events');

/**
 * Custom domain EventEmitter for asynchronous parcel lifecycle events.
 */
class ParcelEmitter extends EventEmitter {}

// Export a single shared instance across the backend process
module.exports = new ParcelEmitter();
