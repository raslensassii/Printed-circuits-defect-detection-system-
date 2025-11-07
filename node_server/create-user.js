require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

// Define same schema as in your server
const userSchema = new mongoose.Schema({
  username: { type: String, unique: true },
  passwordHash: String,
});
const User = mongoose.model('User', userSchema);

async function createUser() {
  await mongoose.connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  // Delete the broken user if exists
  await User.deleteOne({ username: 'admin' });

  const passwordHash = await bcrypt.hash('admin123', 10);
  const user = new User({ username: 'admin', passwordHash });
  await user.save();

  console.log('✅ User "admin" created with password "admin123"');
  mongoose.disconnect();
}

createUser().catch(err => console.error('❌ Error:', err));
