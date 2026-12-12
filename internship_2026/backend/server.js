const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const helmet = require('helmet');
const cors = require('cors');
const app = express();
const server = http.createServer(app);
const errorHandler = require('./middleware/errorMiddleware');
const port = 3000;
require('dotenv').config({ path: __dirname + '/.env' });
const mongoose = require('mongoose');
const upload = require('./middleware/uploadmiddleware');
const { uploadFile } = require('./controller/uploadController');
const configureChatSocket = require('./sockets/chatSockets');
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST'],
  },
});

configureChatSocket(io);

app.use(helmet())

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
}));
app.use(express.json());
app.use('/api/ai', require('./routes/aiRoutes'));
app.get('/api/ai', (req, res) => {
  res.send('AI route is working!');
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));
app.post('/api/upload', upload.single('file'), uploadFile);
app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.use(errorHandler);

async function connectDB() {
  try {
    const rawMongoUri = process.env.MONGO_URI || process.env.MONGO_URL;
    const mongoUri = rawMongoUri?.replace(/([?&])authSource=(?=&|$)/, '$1authSource=admin');
    if (!mongoUri) {
      throw new Error('MONGO_URI or MONGO_URL is missing from .env');
    }
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('Error connecting to MongoDB:', err);
  }
}

server.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});

connectDB();

