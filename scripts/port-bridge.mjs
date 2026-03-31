import net from 'node:net';

const listenPort = Number(process.env.LISTEN_PORT || '5600');
const targetHost = process.env.TARGET_HOST || '127.0.0.1';
const targetPort = Number(process.env.TARGET_PORT || '5601');

const server = net.createServer((clientSocket) => {
  const upstreamSocket = net.connect(targetPort, targetHost);

  clientSocket.pipe(upstreamSocket);
  upstreamSocket.pipe(clientSocket);

  const closeBoth = () => {
    clientSocket.destroy();
    upstreamSocket.destroy();
  };

  clientSocket.on('error', closeBoth);
  upstreamSocket.on('error', closeBoth);
});

server.on('error', (error) => {
  console.error(`Port bridge failed on ${listenPort} -> ${targetHost}:${targetPort}`);
  console.error(error);
  process.exit(1);
});

server.listen(listenPort, '0.0.0.0', () => {
  console.log(`Port bridge listening on ${listenPort} and forwarding to ${targetHost}:${targetPort}`);
});
