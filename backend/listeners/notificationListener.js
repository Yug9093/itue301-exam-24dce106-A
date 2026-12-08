const parcelEvents = require('../events/parcelEvents');

/**
 * Simulates an asynchronous 2-second SMS notification when a parcel is booked.
 * All errors are caught and logged so background failures never crash the Express server.
 */
parcelEvents.on('parcel-booked', async ({ trackingId, destinationCity, email }) => {
  try {
    console.log(
      `[NOTIFY] start [${new Date().toISOString()}] trackingId=${trackingId} destination=${destinationCity} email=${email}`
    );

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log(
      `[NOTIFY] done [${new Date().toISOString()}] trackingId=${trackingId} email=${email}`
    );
  } catch (err) {
    console.error(`[NOTIFY] error [${new Date().toISOString()}]:`, err.message);
  }
});

// Defensive error listener so unhandled emitter errors never bring down the process
parcelEvents.on('error', (err) => {
  console.error(`[NOTIFY] emitter error [${new Date().toISOString()}]:`, err.message);
});
