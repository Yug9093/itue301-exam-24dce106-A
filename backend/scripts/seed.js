require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');

/**
 * Seeds initial Gujarat regional hubs and a default agent account directly in MongoDB.
 * Note: register endpoint forces role: "customer", so agent accounts are provisioned here.
 */
async function seed() {
  await connectDB();

  const hubs = [
    { name: 'Changa Central Hub', city: 'Anand', pincode: '388421', isOperational: true },
    { name: 'Ahmedabad West Hub', city: 'Ahmedabad', pincode: '380015', isOperational: true },
    { name: 'Vadodara Express Hub', city: 'Vadodara', pincode: '390007', isOperational: true },
    { name: 'Surat Ring Road Hub', city: 'Surat', pincode: '395002', isOperational: true },
    { name: 'Rajkot Saurashtra Hub', city: 'Rajkot', pincode: '360001', isOperational: false },
  ];

  for (const hub of hubs) {
    await Hub.updateOne({ name: hub.name }, { $setOnInsert: hub }, { upsert: true });
  }

  const agentEmail = 'agent@swiftparcel.in';
  const existingAgent = await Customer.findOne({ email: agentEmail });
  if (!existingAgent) {
    const hashedPassword = await bcrypt.hash('Agent@123', 10);
    await Customer.create({
      name: 'Rohan Desai (Agent)',
      email: agentEmail,
      password: hashedPassword,
      phone: '9876543211',
      role: 'agent',
    });
    console.log('Seeded agent account: agent@swiftparcel.in / Agent@123');
  } else {
    console.log('Agent account already exists: agent@swiftparcel.in');
  }

  console.log('Hubs and agent seed complete.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed error:', err.message);
  process.exit(1);
});
