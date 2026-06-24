const { createServer } = require("http");
const next = require("next");
const { Server } = require("socket.io");
const socketHandler = require("./utils/socketHandler");

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(httpServer, {
    transports: ["websocket"],
    cors: {
      origin: true,
      credentials: true,
    },
  });

  global._io = io;

  io.on("connection", (socket) => {
    socketHandler(io, socket);
  });

  httpServer.listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});
