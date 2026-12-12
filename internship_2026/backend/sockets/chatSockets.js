const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');

const configureChatSocket = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name email');
      if (!user) return next(new Error('User not found'));
      socket.data.user = user;
      next();
    } catch (error) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    try {
      const messages = await Message.find().populate('sender', 'name').sort({ createdAt: -1 }).limit(50).lean();
      socket.emit('chat:history', messages.reverse().map((message) => ({
        id: message._id.toString(),
        sender: message.sender?.name || 'User',
        text: message.text,
        createdAt: message.createdAt,
      })));
    } catch (error) {
      socket.emit('chat:error', 'Unable to load message history.');
    }

    socket.emit('chat:system', { text: 'Connected to the SECE live room.' });
    socket.on('chat:join', (name) => {
      socket.data.username = typeof name === 'string' && name.trim()
        ? name.trim().slice(0, 40)
        : socket.data.user.name;
      socket.broadcast.emit('chat:system', { text: `${socket.data.username} joined the room.` });
    });

    socket.on('chat:message', async (text) => {
      if (typeof text !== 'string' || !text.trim()) return;
      try {
        const message = await Message.create({ sender: socket.data.user._id, text: text.trim().slice(0, 500) });
        await message.populate('sender', 'name');
        io.emit('chat:message', {
          id: message._id.toString(),
          sender: message.sender.name,
          text: message.text,
          createdAt: message.createdAt,
        });
      } catch (error) {
        socket.emit('chat:error', 'Message could not be saved.');
      }
    });

    socket.on('disconnect', () => {
      if (socket.data.username) socket.broadcast.emit('chat:system', { text: `${socket.data.username} left the room.` });
    });
  });
};

module.exports = configureChatSocket;


