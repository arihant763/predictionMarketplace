/**
 * Socket.io Manager
 * Handles real-time stock price updates via WebSockets
 */
const socketIo = require('socket.io');
const stockDataService = require('./stockDataService');

let io;
const activeRooms = new Set(); // Track which stocks have active subscribers
let tickerInterval;

// Initialize Socket.io
function init(server) {
  io = socketIo(server, {
    cors: {
      origin: [process.env.FRONTEND_URL || "http://localhost:3000", "http://localhost:3000"],
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Join stock room
    socket.on('subscribe_stock', (symbol) => {
      if (!symbol) return;
      
      const room = `stock_${symbol}`;
      socket.join(room);
      activeRooms.add(symbol);
      console.log(`Socket ${socket.id} subscribed to ${symbol}`);
      
      // Send immediate update
      pushUpdateForStock(symbol);
    });

    // Leave stock room
    socket.on('unsubscribe_stock', (symbol) => {
      if (!symbol) return;
      
      const room = `stock_${symbol}`;
      socket.leave(room);
      console.log(`Socket ${socket.id} unsubscribed from ${symbol}`);
      
      // We don't remove from activeRooms immediately to simplify logic, 
      // or we could check if room is empty io.sockets.adapter.rooms.get(room)?.size
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });
  
  // Start the centralized ticker
  startTicker();
  
  return io;
}

// Fetch and emit updates for all active stocks
async function pushUpdateForStock(symbol) {
  try {
    const data = await stockDataService.getStockQuote(symbol);
    io.to(`stock_${symbol}`).emit('stock_update', data);
  } catch (error) {
    console.error(`Error pushing update for ${symbol}:`, error.message);
  }
}

// Central loop to push updates periodically to all active rooms
function startTicker() {
  if (tickerInterval) clearInterval(tickerInterval);
  
  tickerInterval = setInterval(async () => {
    // Only fetch for stocks that have subscribers
    // optimization: remove from activeRooms if no sockets in room
    
    for (const symbol of activeRooms) {
      const room = `stock_${symbol}`;
      const roomSize = io.sockets.adapter.rooms.get(room)?.size || 0;
      
      if (roomSize > 0) {
        await pushUpdateForStock(symbol);
      } else {
        // Cleanup if no listeners
        activeRooms.delete(symbol);
      }
    }
  }, 2000); // 2 seconds interval
}

module.exports = {
  init
};
